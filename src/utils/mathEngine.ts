export type AngleUnit = 'DEG' | 'RAD';

export type AccentTheme = 'cyan' | 'amber' | 'violet';

export interface ThemePalette {
  id: AccentTheme;
  label: string;
  primaryHex: string;
  secondaryHex: string;
  glowRgba: string;
  textClass: string;
  borderClass: string;
  bgClass: string;
  ringClass: string;
  softBgClass: string;
}

export const ACCENT_PALETTES: Record<AccentTheme, ThemePalette> = {
  cyan: {
    id: 'cyan',
    label: 'ออปติคัล ไซอัน',
    primaryHex: '#22d3ee',
    secondaryHex: '#0284c7',
    glowRgba: 'rgba(34, 211, 238, 0.28)',
    textClass: 'text-cyan-400',
    borderClass: 'border-cyan-400/40',
    bgClass: 'bg-cyan-500',
    ringClass: 'focus-visible:ring-cyan-400',
    softBgClass: 'bg-cyan-500/10',
  },
  amber: {
    id: 'amber',
    label: 'โซลาร์ แอมเบอร์',
    primaryHex: '#f59e0b',
    secondaryHex: '#d97706',
    glowRgba: 'rgba(245, 158, 11, 0.28)',
    textClass: 'text-amber-400',
    borderClass: 'border-amber-400/40',
    bgClass: 'bg-amber-500',
    ringClass: 'focus-visible:ring-amber-400',
    softBgClass: 'bg-amber-500/10',
  },
  violet: {
    id: 'violet',
    label: 'ควอนตัม ไวโอเลต',
    primaryHex: '#a78bfa',
    secondaryHex: '#7c3aed',
    glowRgba: 'rgba(167, 139, 250, 0.28)',
    textClass: 'text-violet-400',
    borderClass: 'border-violet-400/40',
    bgClass: 'bg-violet-500',
    ringClass: 'focus-visible:ring-violet-400',
    softBgClass: 'bg-violet-500/10',
  },
};

type TokenType =
  | 'NUMBER'
  | 'IDENT'
  | 'OP'
  | 'LPAREN'
  | 'RPAREN'
  | 'FACTORIAL'
  | 'PERCENT';

interface Token {
  type: TokenType;
  value: string;
}

const FUNCTIONS = new Set([
  'sin',
  'cos',
  'tan',
  'asin',
  'acos',
  'atan',
  'sinh',
  'cosh',
  'tanh',
  'log',
  'ln',
  'sqrt',
  'cbrt',
  'abs',
  'exp',
]);

function factorial(n: number): number {
  if (!Number.isFinite(n) || n < 0 || !Number.isInteger(n)) {
    throw new Error('แฟกทอเรียลต้องเป็นจำนวนเต็มไม่ติดลบ');
  }
  if (n > 170) return Infinity;
  let res = 1;
  for (let i = 2; i <= n; i++) {
    res *= i;
  }
  return res;
}

function tokenize(expr: string): Token[] {
  const normalized = expr
    .replaceAll(',', '')
    .replaceAll('×', '*')
    .replaceAll('÷', '/')
    .replaceAll('−', '-')
    .replaceAll('√', 'sqrt')
    .replaceAll('π', 'pi');

  const rawTokens: Token[] = [];
  let i = 0;

  while (i < normalized.length) {
    const ch = normalized[i];

    if (/\s/.test(ch)) {
      i++;
      continue;
    }

    // Number literal (including scientific notation e.g. 1.5e-3)
    if (/[0-9.]/.test(ch)) {
      let numStr = '';
      let hasDot = false;
      while (i < normalized.length && /[0-9.]/.test(normalized[i])) {
        if (normalized[i] === '.') {
          if (hasDot) throw new Error('รูปแบบทศนิยมไม่ถูกต้อง');
          hasDot = true;
        }
        numStr += normalized[i];
        i++;
      }
      // Scientific notation e/E followed by optional +/- and digits
      if (
        i < normalized.length &&
        (normalized[i] === 'e' || normalized[i] === 'E')
      ) {
        const nextChar = normalized[i + 1];
        const nextNext = normalized[i + 2];
        if (
          (nextChar && /[0-9]/.test(nextChar)) ||
          ((nextChar === '+' || nextChar === '-') &&
            nextNext &&
            /[0-9]/.test(nextNext))
        ) {
          numStr += normalized[i];
          i++;
          if (normalized[i] === '+' || normalized[i] === '-') {
            numStr += normalized[i];
            i++;
          }
          while (i < normalized.length && /[0-9]/.test(normalized[i])) {
            numStr += normalized[i];
            i++;
          }
        }
      }
      rawTokens.push({ type: 'NUMBER', value: numStr });
      continue;
    }

    // Identifiers (sin, cos, pi, e, ans, x)
    if (/[a-zA-Z]/.test(ch)) {
      let id = '';
      while (i < normalized.length && /[a-zA-Z]/.test(normalized[i])) {
        id += normalized[i];
        i++;
      }
      rawTokens.push({ type: 'IDENT', value: id.toLowerCase() });
      continue;
    }

    if (ch === '(') {
      rawTokens.push({ type: 'LPAREN', value: '(' });
      i++;
      continue;
    }

    if (ch === ')') {
      rawTokens.push({ type: 'RPAREN', value: ')' });
      i++;
      continue;
    }

    if (ch === '!') {
      rawTokens.push({ type: 'FACTORIAL', value: '!' });
      i++;
      continue;
    }

    if (ch === '%') {
      rawTokens.push({ type: 'PERCENT', value: '%' });
      i++;
      continue;
    }

    if ('+-*/^'.includes(ch)) {
      rawTokens.push({ type: 'OP', value: ch });
      i++;
      continue;
    }

    throw new Error(`สัญลักษณ์ไม่รู้จัก: ${ch}`);
  }

  // Insert implicit multiplication tokens where appropriate:
  // NUMBER followed by IDENT or LPAREN
  // RPAREN, FACTORIAL, PERCENT, or constant IDENT followed by NUMBER, IDENT, or LPAREN
  const tokens: Token[] = [];
  for (let idx = 0; idx < rawTokens.length; idx++) {
    const curr = rawTokens[idx];
    const prev = tokens[tokens.length - 1];

    if (prev) {
      const prevIsValueEnd =
        prev.type === 'NUMBER' ||
        prev.type === 'RPAREN' ||
        prev.type === 'FACTORIAL' ||
        prev.type === 'PERCENT' ||
        (prev.type === 'IDENT' && !FUNCTIONS.has(prev.value));

      const currIsValueStart =
        curr.type === 'NUMBER' ||
        curr.type === 'LPAREN' ||
        curr.type === 'IDENT';

      if (prevIsValueEnd && currIsValueStart) {
        tokens.push({ type: 'OP', value: '*' });
      }
    }
    tokens.push(curr);
  }

  return tokens;
}

export function evaluateExpression(
  expression: string,
  angleUnit: AngleUnit = 'DEG',
  ansValue = 0,
  xValue?: number
): number {
  const trimmed = expression.trim();
  if (!trimmed) return 0;

  // Auto-balance trailing unclosed parentheses for live preview convenience
  let openCount = 0;
  for (const ch of trimmed) {
    if (ch === '(') openCount++;
    else if (ch === ')') openCount = Math.max(0, openCount - 1);
  }
  const balanced = trimmed + ')'.repeat(openCount);

  const tokens = tokenize(balanced);
  if (tokens.length === 0) return 0;

  let pos = 0;
  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  const toRad = (val: number) =>
    angleUnit === 'DEG' ? (val * Math.PI) / 180 : val;
  const fromRad = (val: number) =>
    angleUnit === 'DEG' ? (val * 180) / Math.PI : val;

  function parseExpression(): number {
    let left = parseTerm();
    while (peek()?.type === 'OP' && (peek().value === '+' || peek().value === '-')) {
      const op = consume().value;
      const right = parseTerm();
      left = op === '+' ? left + right : left - right;
    }
    return left;
  }

  function parseTerm(): number {
    let left = parseUnary();
    while (peek()?.type === 'OP' && (peek().value === '*' || peek().value === '/')) {
      const op = consume().value;
      const right = parseUnary();
      if (op === '/') {
        if (right === 0) throw new Error('ไม่สามารถหารด้วยศูนย์ได้');
        left = left / right;
      } else {
        left = left * right;
      }
    }
    return left;
  }

  function parseUnary(): number {
    if (peek()?.type === 'OP' && (peek().value === '+' || peek().value === '-')) {
      const op = consume().value;
      const val = parseUnary();
      return op === '-' ? -val : val;
    }
    return parsePower();
  }

  function parsePower(): number {
    const base = parsePostfix();
    if (peek()?.type === 'OP' && peek().value === '^') {
      consume();
      const exponent = parseUnary();
      return Math.pow(base, exponent);
    }
    return base;
  }

  function parsePostfix(): number {
    let val = parsePrimary();
    while (
      peek()?.type === 'FACTORIAL' ||
      peek()?.type === 'PERCENT'
    ) {
      const tok = consume();
      if (tok.type === 'FACTORIAL') {
        val = factorial(val);
      } else {
        val = val / 100;
      }
    }
    return val;
  }

  function parsePrimary(): number {
    const tok = peek();
    if (!tok) throw new Error('นิพจน์ไม่สมบูรณ์');

    if (tok.type === 'NUMBER') {
      consume();
      const num = Number(tok.value);
      if (Number.isNaN(num)) throw new Error('ตัวเลขไม่ถูกต้อง');
      return num;
    }

    if (tok.type === 'LPAREN') {
      consume();
      const val = parseExpression();
      if (peek()?.type !== 'RPAREN') {
        throw new Error('วงเล็บไม่สมดุล');
      }
      consume();
      return val;
    }

    if (tok.type === 'IDENT') {
      consume();
      const name = tok.value;
      if (name === 'pi') return Math.PI;
      if (name === 'e') return Math.E;
      if (name === 'ans') return ansValue;
      if (name === 'x') {
        if (xValue !== undefined) return xValue;
        throw new Error('ตัวแปร x ใช้สำหรับโหมดกราฟ');
      }

      if (FUNCTIONS.has(name)) {
        // Require argument in parentheses or directly parse unary
        let arg: number;
        if (peek()?.type === 'LPAREN') {
          consume();
          arg = parseExpression();
          if (peek()?.type !== 'RPAREN') throw new Error('วงเล็บไม่สมดุล');
          consume();
        } else {
          arg = parseUnary();
        }

        switch (name) {
          case 'sin': {
            const r = Math.sin(toRad(arg));
            return Math.abs(r) < 1e-14 ? 0 : r;
          }
          case 'cos': {
            const r = Math.cos(toRad(arg));
            return Math.abs(r) < 1e-14 ? 0 : r;
          }
          case 'tan': {
            const c = Math.cos(toRad(arg));
            if (Math.abs(c) < 1e-14) throw new Error('ค่า tan ไม่นิยาม');
            const r = Math.tan(toRad(arg));
            return Math.abs(r) < 1e-14 ? 0 : r;
          }
          case 'asin': {
            if (arg < -1 || arg > 1) throw new Error('ค่า asin ต้องอยู่ระหว่าง -1 ถึง 1');
            return fromRad(Math.asin(arg));
          }
          case 'acos': {
            if (arg < -1 || arg > 1) throw new Error('ค่า acos ต้องอยู่ระหว่าง -1 ถึง 1');
            return fromRad(Math.acos(arg));
          }
          case 'atan':
            return fromRad(Math.atan(arg));
          case 'sinh':
            return Math.sinh(arg);
          case 'cosh':
            return Math.cosh(arg);
          case 'tanh':
            return Math.tanh(arg);
          case 'log':
            if (arg <= 0) throw new Error('log ต้องมากกว่า 0');
            return Math.log10(arg);
          case 'ln':
            if (arg <= 0) throw new Error('ln ต้องมากกว่า 0');
            return Math.log(arg);
          case 'sqrt':
            if (arg < 0) throw new Error('รากที่สองต้องไม่ติดลบ');
            return Math.sqrt(arg);
          case 'cbrt':
            return Math.cbrt(arg);
          case 'abs':
            return Math.abs(arg);
          case 'exp':
            return Math.exp(arg);
        }
      }

      throw new Error(`ไม่รู้จักฟังก์ชัน: ${name}`);
    }

    throw new Error('รูปแบบนิพจน์ไม่ถูกต้อง');
  }

  const result = parseExpression();
  if (pos < tokens.length) {
    throw new Error('รูปแบบนิพจน์ไม่ถูกต้อง');
  }
  if (!Number.isFinite(result)) {
    throw new Error('ผลลัพธ์เกินขอบเขตที่คำนวณได้');
  }

  // Eliminate tiny IEEE-754 floating-point drift (e.g. 0.1 + 0.2)
  return Number(result.toPrecision(13));
}

export function formatNumberDisplay(num: number): string {
  if (!Number.isFinite(num)) return 'Error';
  if (Object.is(num, -0)) num = 0;

  const abs = Math.abs(num);
  if (abs !== 0 && (abs >= 1e12 || abs < 1e-8)) {
    return num.toExponential(6).replace(/\.?0+e/, 'e');
  }

  const str = Number(num.toPrecision(12)).toString();
  const [intPart, decPart] = str.split('.');
  const formattedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return decPart !== undefined ? `${formattedInt}.${decPart}` : formattedInt;
}

export interface UnitCategory {
  id: string;
  label: string;
  units: {
    id: string;
    label: string;
    symbol: string;
    toBase: (v: number) => number;
    fromBase: (v: number) => number;
  }[];
}

export const UNIT_CATEGORIES: UnitCategory[] = [
  {
    id: 'length',
    label: 'ความยาว',
    units: [
      { id: 'mm', label: 'มิลลิเมตร', symbol: 'mm', toBase: (v) => v / 1000, fromBase: (v) => v * 1000 },
      { id: 'cm', label: 'เซนติเมตร', symbol: 'cm', toBase: (v) => v / 100, fromBase: (v) => v * 100 },
      { id: 'm', label: 'เมตร', symbol: 'm', toBase: (v) => v, fromBase: (v) => v },
      { id: 'km', label: 'กิโลเมตร', symbol: 'km', toBase: (v) => v * 1000, fromBase: (v) => v / 1000 },
      { id: 'in', label: 'นิ้ว', symbol: 'in', toBase: (v) => v * 0.0254, fromBase: (v) => v / 0.0254 },
      { id: 'ft', label: 'ฟุต', symbol: 'ft', toBase: (v) => v * 0.3048, fromBase: (v) => v / 0.3048 },
      { id: 'mi', label: 'ไมล์', symbol: 'mi', toBase: (v) => v * 1609.344, fromBase: (v) => v / 1609.344 },
    ],
  },
  {
    id: 'weight',
    label: 'น้ำหนัก',
    units: [
      { id: 'mg', label: 'มิลลิกรัม', symbol: 'mg', toBase: (v) => v / 1e6, fromBase: (v) => v * 1e6 },
      { id: 'g', label: 'กรัม', symbol: 'g', toBase: (v) => v / 1000, fromBase: (v) => v * 1000 },
      { id: 'kg', label: 'กิโลกรัม', symbol: 'kg', toBase: (v) => v, fromBase: (v) => v },
      { id: 't', label: 'ตัน', symbol: 't', toBase: (v) => v * 1000, fromBase: (v) => v / 1000 },
      { id: 'lb', label: 'ปอนด์', symbol: 'lb', toBase: (v) => v * 0.45359237, fromBase: (v) => v / 0.45359237 },
      { id: 'oz', label: 'ออนซ์', symbol: 'oz', toBase: (v) => v * 0.0283495231, fromBase: (v) => v / 0.0283495231 },
    ],
  },
  {
    id: 'temp',
    label: 'อุณหภูมิ',
    units: [
      { id: 'c', label: 'เซลเซียส', symbol: '°C', toBase: (v) => v, fromBase: (v) => v },
      { id: 'f', label: 'ฟาเรนไฮต์', symbol: '°F', toBase: (v) => ((v - 32) * 5) / 9, fromBase: (v) => (v * 9) / 5 + 32 },
      { id: 'k', label: 'เคลวิน', symbol: 'K', toBase: (v) => v - 273.15, fromBase: (v) => v + 273.15 },
    ],
  },
  {
    id: 'speed',
    label: 'ความเร็ว',
    units: [
      { id: 'mps', label: 'เมตร/วินาที', symbol: 'm/s', toBase: (v) => v, fromBase: (v) => v },
      { id: 'kmh', label: 'กม./ชม.', symbol: 'km/h', toBase: (v) => v / 3.6, fromBase: (v) => v * 3.6 },
      { id: 'mph', label: 'ไมล์/ชม.', symbol: 'mph', toBase: (v) => v * 0.44704, fromBase: (v) => v / 0.44704 },
      { id: 'kn', label: 'นอต', symbol: 'kn', toBase: (v) => v * 0.514444, fromBase: (v) => v / 0.514444 },
      { id: 'mach', label: 'มัค', symbol: 'Mach', toBase: (v) => v * 343, fromBase: (v) => v / 343 },
    ],
  },
  {
    id: 'data',
    label: 'ข้อมูลดิจิทัล',
    units: [
      { id: 'b', label: 'ไบต์', symbol: 'B', toBase: (v) => v, fromBase: (v) => v },
      { id: 'kb', label: 'กิโลไบต์', symbol: 'KB', toBase: (v) => v * 1024, fromBase: (v) => v / 1024 },
      { id: 'mb', label: 'เมกะไบต์', symbol: 'MB', toBase: (v) => v * 1024 ** 2, fromBase: (v) => v / 1024 ** 2 },
      { id: 'gb', label: 'กิกะไบต์', symbol: 'GB', toBase: (v) => v * 1024 ** 3, fromBase: (v) => v / 1024 ** 3 },
      { id: 'tb', label: 'เทราไบต์', symbol: 'TB', toBase: (v) => v * 1024 ** 4, fromBase: (v) => v / 1024 ** 4 },
    ],
  },
  {
    id: 'area',
    label: 'พื้นที่',
    units: [
      { id: 'sqm', label: 'ตร.เมตร', symbol: 'm²', toBase: (v) => v, fromBase: (v) => v },
      { id: 'sqkm', label: 'ตร.กม.', symbol: 'km²', toBase: (v) => v * 1e6, fromBase: (v) => v / 1e6 },
      { id: 'rai', label: 'ไร่ (ไทย)', symbol: 'ไร่', toBase: (v) => v * 1600, fromBase: (v) => v / 1600 },
      { id: 'ngan', label: 'งาน (ไทย)', symbol: 'งาน', toBase: (v) => v * 400, fromBase: (v) => v / 400 },
      { id: 'wah', label: 'ตร.วา (ไทย)', symbol: 'ตร.วา', toBase: (v) => v * 4, fromBase: (v) => v / 4 },
      { id: 'sqft', label: 'ตร.ฟุต', symbol: 'ft²', toBase: (v) => v * 0.09290304, fromBase: (v) => v / 0.09290304 },
    ],
  },
];
