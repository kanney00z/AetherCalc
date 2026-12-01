export type PromptPayIdType = 'mobile' | 'national_id' | 'ewallet';

export interface ParsedPromptPayId {
  valid: boolean;
  type: PromptPayIdType | null;
  cleaned: string;
  formatted: string;
  error?: string;
}

export function parsePromptPayId(input: string): ParsedPromptPayId {
  const digits = input.replace(/\D/g, '');

  if (!digits) {
    return {
      valid: false,
      type: null,
      cleaned: '',
      formatted: '',
      error: 'กรุณากรอกเบอร์มือถือหรือเลขประจำตัวพร้อมเพย์',
    };
  }

  // 10-digit Thai mobile phone number starting with 0
  if (digits.length === 10 && digits.startsWith('0')) {
    return {
      valid: true,
      type: 'mobile',
      cleaned: digits,
      formatted: `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}`,
    };
  }

  // 13-digit Thai National ID / Tax ID
  if (digits.length === 13) {
    return {
      valid: true,
      type: 'national_id',
      cleaned: digits,
      formatted: `${digits[0]}-${digits.slice(1, 5)}-${digits.slice(5, 10)}-${digits.slice(10, 12)}-${digits[12]}`,
    };
  }

  // 15-digit e-Wallet ID
  if (digits.length === 15) {
    return {
      valid: true,
      type: 'ewallet',
      cleaned: digits,
      formatted: `${digits.slice(0, 3)}-${digits.slice(3, 7)}-${digits.slice(7, 11)}-${digits.slice(11)}`,
    };
  }

  return {
    valid: false,
    type: null,
    cleaned: digits,
    formatted: digits,
    error: 'ต้องเป็นเบอร์มือถือ 10 หลัก (ขึ้นต้นด้วย 0), เลขบัตร/ผู้เสียภาษี 13 หลัก หรือ e-Wallet 15 หลัก',
  };
}

function formatTlv(tag: string, value: string): string {
  const length = value.length.toString().padStart(2, '0');
  return `${tag}${length}${value}`;
}

function crc16Ccitt(payload: string): string {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

/**
 * Generates an EMVCo-compliant Thai PromptPay QR payload string.
 */
export function generatePromptPayPayload(promptPayId: string, amount?: number): string {
  const parsed = parsePromptPayId(promptPayId);
  if (!parsed.valid || !parsed.type) {
    throw new Error(parsed.error ?? 'หมายเลขพร้อมเพย์ไม่ถูกต้อง');
  }

  const aid = formatTlv('00', 'A000000677010111');
  let targetTlv = '';

  if (parsed.type === 'mobile') {
    const intlMobile = `0066${parsed.cleaned.slice(1)}`;
    targetTlv = formatTlv('01', intlMobile);
  } else if (parsed.type === 'national_id') {
    targetTlv = formatTlv('02', parsed.cleaned);
  } else {
    targetTlv = formatTlv('03', parsed.cleaned);
  }

  const merchantInfo = formatTlv('29', `${aid}${targetTlv}`);

  const hasValidAmount = typeof amount === 'number' && Number.isFinite(amount) && amount > 0;
  const payloadParts = [
    formatTlv('00', '01'), // Payload Format Indicator
    formatTlv('01', hasValidAmount ? '12' : '11'), // 12 = Dynamic (with amount), 11 = Static
    merchantInfo,
    formatTlv('53', '764'), // THB Currency
  ];

  if (hasValidAmount) {
    const formattedAmount = amount.toFixed(2);
    payloadParts.push(formatTlv('54', formattedAmount));
  }

  payloadParts.push(formatTlv('58', 'TH'));

  const payloadWithoutCrc = `${payloadParts.join('')}6304`;
  const crc = crc16Ccitt(payloadWithoutCrc);
  return `${payloadWithoutCrc}${crc}`;
}
