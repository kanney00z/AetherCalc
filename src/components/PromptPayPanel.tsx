import { useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  Check,
  Download,
  Maximize2,
  Pencil,
  QrCode,
  X,
} from 'lucide-react';
import { formatNumberDisplay, ThemePalette } from '../utils/mathEngine';
import {
  generatePromptPayPayload,
  parsePromptPayId,
} from '../utils/promptpay';
import { soundEngine } from '../utils/soundEngine';

const STORAGE_PP_ID = 'aethercalc_promptpay_id_v1';
const STORAGE_PP_NAME = 'aethercalc_promptpay_name_v1';

function safeGetStorage(key: string): string {
  try {
    return localStorage.getItem(key) ?? '';
  } catch {
    return '';
  }
}

function safeSetStorage(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Ignore storage quota/privacy errors
  }
}

interface PromptPayPanelProps {
  calculatedAmount: number;
  palette: ThemePalette;
  fxEnabled: boolean;
  onEmitFx: (x: number, y: number) => void;
  openModalTrigger?: number;
}

export function PromptPayPanel({
  calculatedAmount,
  palette,
  fxEnabled,
  onEmitFx,
  openModalTrigger = 0,
}: PromptPayPanelProps) {
  const [promptPayId, setPromptPayId] = useState<string>(() =>
    safeGetStorage(STORAGE_PP_ID)
  );
  const [shopName, setShopName] = useState<string>(() =>
    safeGetStorage(STORAGE_PP_NAME)
  );

  const [draftId, setDraftId] = useState(promptPayId);
  const [draftName, setDraftName] = useState(shopName);
  const [isEditing, setIsEditing] = useState(() => !safeGetStorage(STORAGE_PP_ID));
  const [formError, setFormError] = useState<string | null>(null);

  const [includeVat, setIncludeVat] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [isFullscreenScan, setIsFullscreenScan] = useState(false);
  const prevTriggerRef = useRef(openModalTrigger);

  useEffect(() => {
    if (openModalTrigger !== prevTriggerRef.current) {
      prevTriggerRef.current = openModalTrigger;
      if (openModalTrigger > 0 && promptPayId && !isEditing) {
        setIsFullscreenScan(true);
      }
    }
  }, [openModalTrigger, promptPayId, isEditing]);

  useEffect(() => {
    if (!isFullscreenScan) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsFullscreenScan(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isFullscreenScan]);

  const parsedId = useMemo(() => parsePromptPayId(promptPayId), [promptPayId]);

  const payableAmount = useMemo(() => {
    if (!Number.isFinite(calculatedAmount) || calculatedAmount <= 0) return 0;
    const base = includeVat ? calculatedAmount * 1.07 : calculatedAmount;
    return Math.round(base * 100) / 100;
  }, [calculatedAmount, includeVat]);

  const payload = useMemo(() => {
    if (!parsedId.valid) return '';
    try {
      return generatePromptPayPayload(
        parsedId.cleaned,
        payableAmount > 0 ? payableAmount : undefined
      );
    } catch {
      return '';
    }
  }, [parsedId, payableAmount]);

  useEffect(() => {
    let active = true;
    if (!payload) {
      setQrDataUrl('');
      return;
    }

    QRCode.toDataURL(payload, {
      width: 560,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#090D16',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });

    return () => {
      active = false;
    };
  }, [payload]);

  const handleSaveConfig = (e: React.FormEvent) => {
    e.preventDefault();
    const check = parsePromptPayId(draftId);
    if (!check.valid) {
      soundEngine.play('error');
      setFormError(check.error ?? 'หมายเลขพร้อมเพย์ไม่ถูกต้อง');
      return;
    }

    soundEngine.play('equals');
    const cleanName = draftName.trim();
    setPromptPayId(check.cleaned);
    setShopName(cleanName);
    safeSetStorage(STORAGE_PP_ID, check.cleaned);
    safeSetStorage(STORAGE_PP_NAME, cleanName);
    setFormError(null);
    setIsEditing(false);
  };

  const handleDownloadQr = async (e: React.MouseEvent<HTMLButtonElement>) => {
    if (!qrDataUrl) return;
    soundEngine.play('function');
    onEmitFx(e.clientX, e.clientY);

    // Composite a clean receipt-ready PNG card with shop name and THB amount
    const canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 820;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Header band
    ctx.fillStyle = '#0B1220';
    ctx.fillRect(0, 0, canvas.width, 112);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 30px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('พร้อมเพย์ · PromptPay QR', canvas.width / 2, 54);

    ctx.fillStyle = '#94A3B8';
    ctx.font = '20px sans-serif';
    ctx.fillText(shopName || parsedId.formatted, canvas.width / 2, 88);

    const img = new Image();
    img.onload = () => {
      ctx.drawImage(img, 80, 144, 480, 480);

      ctx.fillStyle = '#0F172A';
      ctx.font = 'bold 46px monospace';
      ctx.textAlign = 'center';
      const amountLabel =
        payableAmount > 0
          ? `฿ ${payableAmount.toLocaleString('en-US', {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })}`
          : 'สแกนเพื่อกรอกยอดเงิน';
      ctx.fillText(amountLabel, canvas.width / 2, 692);

      ctx.fillStyle = '#64748B';
      ctx.font = '20px monospace';
      ctx.fillText(`PromptPay: ${parsedId.formatted}`, canvas.width / 2, 742);

      const link = document.createElement('a');
      link.download = `promptpay-${payableAmount > 0 ? payableAmount.toFixed(2) : 'qr'}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
    };
    img.src = qrDataUrl;
  };

  if (isEditing || !parsedId.valid) {
    return (
      <div className="space-y-4">
        <div className="rounded-xl border border-slate-800/80 bg-[#070B13] p-4">
          <div className="mb-3 flex items-center gap-2 text-sm font-medium text-slate-200">
            <QrCode className={`h-4 w-4 ${palette.textClass}`} />
            <span>ตั้งค่าพร้อมเพย์สำหรับรับเงิน</span>
          </div>
          <p className="mb-4 text-xs leading-relaxed text-slate-400">
            กรอกเบอร์มือถือหรือเลขประจำตัวพร้อมเพย์ของคุณ ระบบจะสร้าง QR Code รับเงินให้อัตโนมัติทันทีที่คำนวณราคาเสร็จ
          </p>

          <form onSubmit={handleSaveConfig} className="space-y-3">
            <div>
              <label
                htmlFor="promptpay-id-input"
                className="mb-1.5 block text-xs font-medium text-slate-300"
              >
                เบอร์มือถือ / เลขประจำตัวพร้อมเพย์
              </label>
              <input
                id="promptpay-id-input"
                type="text"
                inputMode="numeric"
                value={draftId}
                onChange={(e) => {
                  setDraftId(e.target.value);
                  setFormError(null);
                }}
                placeholder="เช่น 0812345678 หรือเลข 13 หลัก"
                className={`w-full rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2.5 font-mono-tabular text-sm text-white outline-none focus:border-slate-600 ${palette.ringClass}`}
              />
            </div>

            <div>
              <label
                htmlFor="promptpay-name-input"
                className="mb-1.5 block text-xs font-medium text-slate-300"
              >
                ชื่อร้านค้าหรือผู้รับเงิน (ไม่บังคับ)
              </label>
              <input
                id="promptpay-name-input"
                type="text"
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                placeholder="เช่น ร้านกาแฟอวกาศ"
                className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2.5 text-sm text-white outline-none focus:border-slate-600"
              />
            </div>

            {formError && (
              <p className="text-xs font-medium text-rose-400">▲ {formError}</p>
            )}

            <div className="flex items-center gap-2 pt-1">
              <button
                type="submit"
                style={{
                  background: `linear-gradient(135deg, ${palette.primaryHex}, ${palette.secondaryHex})`,
                }}
                className="flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-slate-950 transition-all hover:brightness-110 cursor-pointer"
              >
                <Check className="h-4 w-4" />
                บันทึกและสร้าง QR Code
              </button>
              {parsedId.valid && (
                <button
                  type="button"
                  onClick={() => {
                    setDraftId(promptPayId);
                    setDraftName(shopName);
                    setFormError(null);
                    setIsEditing(false);
                  }}
                  className="min-h-[42px] rounded-xl border border-slate-800 bg-slate-900 px-3.5 py-2 text-xs text-slate-300 hover:bg-slate-800 cursor-pointer"
                >
                  ยกเลิก
                </button>
              )}
            </div>
          </form>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="space-y-3.5">
        {/* Merchant & Amount Summary Bar */}
        <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-800/80 bg-[#070B13] px-3.5 py-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="truncate text-xs font-medium text-slate-200">
                {shopName || 'พร้อมเพย์ PromptPay'}
              </span>
              <span className="font-mono-tabular text-[11px] text-slate-500">
                · {parsedId.formatted}
              </span>
            </div>
            <div className={`mt-0.5 font-mono-tabular text-2xl font-bold ${palette.textClass}`}>
              {payableAmount > 0
                ? `฿${formatNumberDisplay(payableAmount)}`
                : '฿0.00'}
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={(e) => {
                soundEngine.play('function');
                onEmitFx(e.clientX, e.clientY);
                setIncludeVat((v) => !v);
              }}
              className={`min-h-[34px] rounded-lg border px-2.5 font-mono-tabular text-xs font-medium transition-colors cursor-pointer ${
                includeVat
                  ? `${palette.borderClass} ${palette.softBgClass} ${palette.textClass}`
                  : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-slate-200'
              }`}
              title="เพิ่ม VAT 7% จากยอดคำนวณ"
            >
              +VAT 7%
            </button>
            <button
              type="button"
              onClick={() => {
                setDraftId(promptPayId);
                setDraftName(shopName);
                setIsEditing(true);
              }}
              aria-label="แก้ไขเลขพร้อมเพย์"
              title="แก้ไขเลขพร้อมเพย์"
              className="flex h-[34px] w-[34px] items-center justify-center rounded-lg border border-slate-800 bg-slate-900 text-slate-400 transition-colors hover:border-slate-700 hover:text-white cursor-pointer"
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* High-contrast Scan-Ready QR Frame */}
        <div className="relative flex flex-col items-center justify-center rounded-2xl border border-slate-800/90 bg-[#070B13] p-4">
          {qrDataUrl ? (
            <div className="relative rounded-2xl bg-white p-3 shadow-lg">
              <img
                src={qrDataUrl}
                alt={`PromptPay QR Code ยอด ${payableAmount.toFixed(2)} บาท`}
                className="h-48 w-48 select-none sm:h-52 sm:w-52"
              />
              {/* Subtle futuristic optical scan line when FX enabled */}
              {fxEnabled && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-3 top-3 h-0.5 animate-[scanSweep_2.6s_ease-in-out_infinite] opacity-70"
                  style={{
                    background: `linear-gradient(90deg, transparent, ${palette.primaryHex}, transparent)`,
                    boxShadow: `0 0 10px ${palette.primaryHex}`,
                  }}
                />
              )}
            </div>
          ) : (
            <div className="flex h-52 w-52 items-center justify-center rounded-2xl border border-dashed border-slate-800 text-xs text-slate-500">
              กำลังสร้าง QR Code...
            </div>
          )}

          <p className="mt-3 text-center text-xs text-slate-400">
            {payableAmount > 0
              ? `สแกนจ่าย ${payableAmount.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} บาท ได้ทุกแอปธนาคาร`
              : 'คิดเลขยอดมากกว่า 0 บนเครื่องคิดเลข เพื่อล็อกราคาใน QR อัตโนมัติ'}
          </p>

          <div className="mt-3 grid w-full grid-cols-2 gap-2">
            <button
              type="button"
              onClick={(e) => {
                soundEngine.play('function');
                onEmitFx(e.clientX, e.clientY);
                setIsFullscreenScan(true);
              }}
              className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border ${palette.borderClass} ${palette.softBgClass} px-3 py-2 text-xs font-medium text-white transition-all hover:brightness-125 whitespace-nowrap cursor-pointer`}
            >
              <Maximize2 className="h-3.5 w-3.5" />
              จอสแกนเต็มตา
            </button>
            <button
              type="button"
              onClick={handleDownloadQr}
              className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-slate-700 hover:bg-slate-800 whitespace-nowrap cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              บันทึกรูป QR
            </button>
          </div>
        </div>
      </div>

      {/* Customer Counter Fullscreen Scan Modal */}
      {isFullscreenScan && qrDataUrl && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="หน้าจอสแกนชำระเงินพร้อมเพย์"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
          onClick={() => setIsFullscreenScan(false)}
        >
          <div
            className="relative w-full max-w-sm rounded-3xl border border-slate-800 bg-[#0B0F18] p-6 text-center shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setIsFullscreenScan(false)}
              aria-label="ปิดหน้าต่างสแกน"
              className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-xl border border-slate-800 bg-slate-900 text-slate-300 hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>

            <h3 className="text-base font-semibold text-white">
              สแกนจ่ายผ่านพร้อมเพย์
            </h3>
            <p className="mt-1 text-xs text-slate-400">
              {shopName || parsedId.formatted}
            </p>

            <div className="mx-auto my-5 inline-block rounded-2xl bg-white p-4 shadow-xl">
              <img
                src={qrDataUrl}
                alt="PromptPay Fullscreen QR"
                className="h-64 w-64 select-none"
              />
            </div>

            <div className={`font-mono-tabular text-3xl font-bold ${palette.textClass}`}>
              {payableAmount > 0
                ? `฿ ${payableAmount.toLocaleString('en-US', {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}`
                : 'กรอกยอดเงินในแอปธนาคาร'}
            </div>

            <p className="mt-1.5 font-mono-tabular text-xs text-slate-500">
              PromptPay · {parsedId.formatted}
            </p>

            <button
              type="button"
              onClick={() => setIsFullscreenScan(false)}
              className="mt-5 w-full min-h-[44px] rounded-xl border border-slate-800 bg-slate-900 py-2.5 text-sm font-medium text-slate-200 hover:bg-slate-800 cursor-pointer"
            >
              ปิดหน้าต่าง
            </button>
          </div>
        </div>
      )}
    </>
  );
}
