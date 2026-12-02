import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Check,
  Copy,
  Delete,
  QrCode,
  Sparkles,
  Volume2,
  VolumeX,
  WifiOff,
} from 'lucide-react';
import {
  ACCENT_PALETTES,
  AccentTheme,
  AngleUnit,
  evaluateExpression,
  formatNumberDisplay,
} from './utils/mathEngine';
import { soundEngine, SoundKind } from './utils/soundEngine';
import { ParticleCanvas, ParticleCanvasHandle } from './components/ParticleCanvas';
import { HistoryItem, HistoryPanel } from './components/HistoryPanel';
import { PromptPayPanel } from './components/PromptPayPanel';
import { PWAInstallButton } from './components/PWAInstallButton';
import { useOnlineStatus } from './hooks/usePWAInstall';

const HarmonicVisualizer = lazy(() =>
  import('./components/HarmonicVisualizer').then((m) => ({
    default: m.HarmonicVisualizer,
  }))
);
const UnitConverter = lazy(() =>
  import('./components/UnitConverter').then((m) => ({
    default: m.UnitConverter,
  }))
);

type CalcMode = 'standard' | 'scientific' | 'converter';

const STORAGE_HISTORY_KEY = 'aethercalc_history_v1';
const STORAGE_THEME_KEY = 'aethercalc_theme_v1';

export default function App() {
  const [mode, setMode] = useState<CalcMode>('scientific');
  const [angleUnit, setAngleUnit] = useState<AngleUnit>('DEG');
  const [secondFn, setSecondFn] = useState(false);

  const [expression, setExpression] = useState<string>('');
  const [displayResult, setDisplayResult] = useState<string>('0');
  const [lastAnswer, setLastAnswer] = useState<number>(0);
  const [justEvaluated, setJustEvaluated] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [memoryValue, setMemoryValue] = useState<number>(0);

  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [fxEnabled, setFxEnabled] = useState<boolean>(true);
  const [accentTheme, setAccentTheme] = useState<AccentTheme>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_THEME_KEY) as AccentTheme | null;
      return saved && ACCENT_PALETTES[saved] ? saved : 'cyan';
    } catch {
      return 'cyan';
    }
  });

  const [history, setHistory] = useState<HistoryItem[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_HISTORY_KEY);
      return raw ? (JSON.parse(raw) as HistoryItem[]) : [];
    } catch {
      return [];
    }
  });

  const [activeKeyId, setActiveKeyId] = useState<string | null>(null);
  const [pulseKey, setPulseKey] = useState<number>(0);
  const [copiedResult, setCopiedResult] = useState<boolean>(false);
  const [rightTab, setRightTab] = useState<'qr' | 'visualizer'>('qr');
  const [qrModalTrigger, setQrModalTrigger] = useState<number>(0);

  // Interactive spotlight & subtle 3D tilt refs
  const chassisRef = useRef<HTMLDivElement | null>(null);
  const spotlightRef = useRef<HTMLDivElement | null>(null);
  const particleRef = useRef<ParticleCanvasHandle | null>(null);
  const equalsBtnRef = useRef<HTMLButtonElement | null>(null);
  const qrStageRef = useRef<HTMLDivElement | null>(null);

  const palette = ACCENT_PALETTES[accentTheme];
  const isOnline = useOnlineStatus();

  useEffect(() => {
    soundEngine.setEnabled(soundEnabled);
  }, [soundEnabled]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_HISTORY_KEY, JSON.stringify(history));
    } catch {
      // Ignore storage errors
    }
  }, [history]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_THEME_KEY, accentTheme);
    } catch {
      // Ignore storage errors
    }
  }, [accentTheme]);

  // Live preview evaluation as user types
  const livePreview = useMemo(() => {
    if (!expression.trim() || justEvaluated) return null;
    try {
      const val = evaluateExpression(expression, angleUnit, lastAnswer);
      return { value: val, formatted: formatNumberDisplay(val) };
    } catch {
      return null;
    }
  }, [expression, angleUnit, lastAnswer, justEvaluated]);

  const activeNumericValue = useMemo(() => {
    if (livePreview) return livePreview.value;
    if (justEvaluated) {
      const cleaned = Number(displayResult.replaceAll(',', ''));
      return Number.isFinite(cleaned) ? cleaned : lastAnswer;
    }
    const stripped = expression.trim().replace(/[+\-−×÷*/^]+$/, '').trim();
    if (stripped) {
      try {
        return evaluateExpression(stripped, angleUnit, lastAnswer);
      } catch {
        return 0;
      }
    }
    return 0;
  }, [livePreview, justEvaluated, displayResult, lastAnswer, expression, angleUnit]);

  const emitKeyEffect = useCallback(
    (
      kind: SoundKind,
      event?: React.MouseEvent<HTMLElement>,
      pitchOffset = 0,
      intensity: 'normal' | 'major' = 'normal'
    ) => {
      soundEngine.play(kind, pitchOffset);
      setPulseKey((k) => k + 1);

      if (event) {
        const rect = event.currentTarget.getBoundingClientRect();
        const cx = event.clientX || rect.left + rect.width / 2;
        const cy = event.clientY || rect.top + rect.height / 2;
        particleRef.current?.emitBurst(cx, cy, palette.primaryHex, intensity);
      } else if (intensity === 'major' && equalsBtnRef.current) {
        const rect = equalsBtnRef.current.getBoundingClientRect();
        particleRef.current?.emitBurst(
          rect.left + rect.width / 2,
          rect.top + rect.height / 2,
          palette.primaryHex,
          'major'
        );
      }
    },
    [palette.primaryHex]
  );

  const tiltRafRef = useRef<number>(0);

  const handleChassisMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!fxEnabled || !chassisRef.current || !spotlightRef.current) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const clientX = e.clientX;
    const clientY = e.clientY;
    if (tiltRafRef.current) return;

    tiltRafRef.current = requestAnimationFrame(() => {
      tiltRafRef.current = 0;
      if (!chassisRef.current || !spotlightRef.current) return;
      const rect = chassisRef.current.getBoundingClientRect();
      const x = clientX - rect.left;
      const y = clientY - rect.top;

      spotlightRef.current.style.opacity = '1';
      spotlightRef.current.style.background = `radial-gradient(460px circle at ${x}px ${y}px, ${palette.glowRgba}, transparent 65%)`;

      const rx = ((y - rect.height / 2) / rect.height) * -3.2;
      const ry = ((x - rect.width / 2) / rect.width) * 3.2;
      chassisRef.current.style.transform = `perspective(1200px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;
    });
  };

  const handleChassisMouseLeave = () => {
    if (tiltRafRef.current) {
      cancelAnimationFrame(tiltRafRef.current);
      tiltRafRef.current = 0;
    }
    if (spotlightRef.current) {
      spotlightRef.current.style.opacity = '0';
    }
    if (chassisRef.current) {
      chassisRef.current.style.transform = 'perspective(1200px) rotateX(0deg) rotateY(0deg)';
    }
  };

  const appendToken = useCallback(
    (token: string, isOperator = false) => {
      setErrorMsg(null);
      setExpression((prev) => {
        if (justEvaluated) {
          setJustEvaluated(false);
          if (isOperator) {
            const base = displayResult === 'Error' ? '0' : displayResult.replaceAll(',', '');
            return `${base}${token}`;
          }
          return token;
        }
        return prev + token;
      });
    },
    [justEvaluated, displayResult]
  );

  const handleDigit = useCallback(
    (digit: string, e?: React.MouseEvent<HTMLButtonElement>) => {
      emitKeyEffect('digit', e, Number(digit) || 5);
      setErrorMsg(null);

      setExpression((prev) => {
        if (justEvaluated) {
          setJustEvaluated(false);
          return digit === '.' ? '0.' : digit;
        }
        if (prev === '0' && digit !== '.') return digit;
        if (digit === '.') {
          // Prevent multiple dots in the current number segment
          const segments = prev.split(/[+\-×÷*/^()%]/);
          const lastSeg = segments[segments.length - 1] ?? '';
          if (lastSeg.includes('.')) return prev;
          if (!lastSeg) return prev + '0.';
        }
        return prev + digit;
      });
    },
    [emitKeyEffect, justEvaluated]
  );

  const handleOperator = useCallback(
    (op: string, e?: React.MouseEvent<HTMLButtonElement>) => {
      emitKeyEffect('operator', e);
      setErrorMsg(null);

      setExpression((prev) => {
        if (justEvaluated) {
          setJustEvaluated(false);
          const base = displayResult === 'Error' ? '0' : displayResult.replaceAll(',', '');
          return `${base} ${op} `;
        }
        if (!prev.trim()) {
          if (op === '−' || op === '-') return '-';
          return `0 ${op} `;
        }
        // Replace trailing binary operator if user changes mind
        const trimmed = prev.trimEnd();
        const lastChar = trimmed.slice(-1);
        if (['+', '−', '-', '×', '÷', '*', '/', '^'].includes(lastChar)) {
          return trimmed.slice(0, -1).trimEnd() + ` ${op} `;
        }
        return `${prev} ${op} `;
      });
    },
    [emitKeyEffect, justEvaluated, displayResult]
  );

  const handleFunction = useCallback(
    (fnToken: string, e?: React.MouseEvent<HTMLButtonElement>) => {
      emitKeyEffect('function', e);
      appendToken(fnToken, false);
    },
    [emitKeyEffect, appendToken]
  );

  const handleToggleSign = useCallback(
    (e?: React.MouseEvent<HTMLButtonElement>) => {
      emitKeyEffect('operator', e);
      setErrorMsg(null);
      if (justEvaluated) {
        const val = -lastAnswer;
        setJustEvaluated(true);
        setLastAnswer(val);
        setDisplayResult(formatNumberDisplay(val));
        setExpression(String(val));
        return;
      }
      setExpression((prev) => {
        const trimmed = prev.trim();
        if (!trimmed) return '-';
        if (trimmed.startsWith('-(') && trimmed.endsWith(')')) {
          return trimmed.slice(2, -1);
        }
        if (/^-?[0-9.]+$/.test(trimmed)) {
          return trimmed.startsWith('-') ? trimmed.slice(1) : `-${trimmed}`;
        }
        return `-(${trimmed})`;
      });
    },
    [emitKeyEffect, justEvaluated, lastAnswer]
  );

  const handleBackspace = useCallback(
    (e?: React.MouseEvent<HTMLButtonElement>) => {
      emitKeyEffect('clear', e);
      setErrorMsg(null);
      if (justEvaluated) {
        setJustEvaluated(false);
        setExpression('');
        setDisplayResult('0');
        return;
      }
      setExpression((prev) => {
        const trimmed = prev.endsWith(' ') ? prev.trimEnd() : prev;
        // Remove multi-char function names cleanly
        const fnMatches = ['asin(', 'acos(', 'atan(', 'sqrt(', 'cbrt(', 'sin(', 'cos(', 'tan(', 'log(', 'abs(', 'exp(', 'ln(', 'Ans'];
        for (const fn of fnMatches) {
          if (trimmed.endsWith(fn)) {
            return trimmed.slice(0, -fn.length);
          }
        }
        return trimmed.slice(0, -1);
      });
    },
    [emitKeyEffect, justEvaluated]
  );

  const handleClear = useCallback(
    (e?: React.MouseEvent<HTMLButtonElement>) => {
      emitKeyEffect('clear', e);
      setExpression('');
      setDisplayResult('0');
      setErrorMsg(null);
      setJustEvaluated(false);
    },
    [emitKeyEffect]
  );

  const handleEvaluate = useCallback(
    (e?: React.MouseEvent<HTMLButtonElement>) => {
      const targetExpr = expression.trim();
      if (!targetExpr) return;

      try {
        const val = evaluateExpression(targetExpr, angleUnit, lastAnswer);
        const formatted = formatNumberDisplay(val);

        emitKeyEffect('equals', e, 0, 'major');
        setDisplayResult(formatted);
        setLastAnswer(val);
        setJustEvaluated(true);
        setErrorMsg(null);

        const now = new Date();
        const timeStr = now.toLocaleTimeString('th-TH', {
          hour: '2-digit',
          minute: '2-digit',
        });

        setHistory((prev) => [
          {
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            expression: targetExpr,
            result: formatted,
            rawResult: val,
            timestamp: timeStr,
          },
          ...prev.slice(0, 39),
        ]);
      } catch (err) {
        soundEngine.play('error');
        setErrorMsg(err instanceof Error ? err.message : 'สมการไม่ถูกต้อง');
      }
    },
    [expression, angleUnit, lastAnswer, emitKeyEffect]
  );

  const handleMemory = (action: 'MC' | 'MR' | 'M+' | 'M-', e: React.MouseEvent<HTMLButtonElement>) => {
    emitKeyEffect('function', e);
    const val = activeNumericValue;
    if (action === 'MC') setMemoryValue(0);
    if (action === 'MR') {
      appendToken(String(memoryValue), false);
    }
    if (action === 'M+') setMemoryValue((m) => m + val);
    if (action === 'M-') setMemoryValue((m) => m - val);
  };

  const handleCopyDisplay = () => {
    const valToCopy = livePreview ? String(livePreview.value) : displayResult.replaceAll(',', '');
    navigator.clipboard?.writeText(valToCopy);
    setCopiedResult(true);
    soundEngine.play('function');
    setTimeout(() => setCopiedResult(false), 1400);
  };

  // Full keyboard listener when in calculator modes
  useEffect(() => {
    if (mode === 'converter') return;

    const flashKey = (id: string) => {
      setActiveKeyId(id);
      setTimeout(() => setActiveKeyId((curr) => (curr === id ? null : curr)), 140);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (document.querySelector('[role="dialog"]')) return;
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      const key = e.key;
      if (/^[0-9]$/.test(key)) {
        e.preventDefault();
        flashKey(key);
        handleDigit(key);
      } else if (key === '.') {
        e.preventDefault();
        flashKey('.');
        handleDigit('.');
      } else if (key === '+') {
        e.preventDefault();
        flashKey('+');
        handleOperator('+');
      } else if (key === '-') {
        e.preventDefault();
        flashKey('−');
        handleOperator('−');
      } else if (key === '*') {
        e.preventDefault();
        flashKey('×');
        handleOperator('×');
      } else if (key === '/') {
        e.preventDefault();
        flashKey('÷');
        handleOperator('÷');
      } else if (key === '^') {
        e.preventDefault();
        flashKey('^');
        handleOperator('^');
      } else if (key === '%') {
        e.preventDefault();
        flashKey('%');
        handleFunction('%');
      } else if (key === '(' || key === ')') {
        e.preventDefault();
        flashKey(key);
        handleFunction(key);
      } else if (key === 'Enter' || key === '=') {
        e.preventDefault();
        flashKey('=');
        handleEvaluate();
      } else if (key === 'Backspace') {
        e.preventDefault();
        flashKey('BS');
        handleBackspace();
      } else if (key === 'Escape' || key === 'Delete') {
        e.preventDefault();
        flashKey('AC');
        handleClear();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    mode,
    handleDigit,
    handleOperator,
    handleFunction,
    handleEvaluate,
    handleBackspace,
    handleClear,
  ]);

  const sciButtons = [
    {
      id: '2nd',
      label: '2nd',
      active: secondFn,
      onClick: (e: React.MouseEvent<HTMLButtonElement>) => {
        emitKeyEffect('function', e);
        setSecondFn((s) => !s);
      },
    },
    {
      id: 'sin',
      label: secondFn ? 'asin' : 'sin',
      onClick: (e: React.MouseEvent<HTMLButtonElement>) =>
        handleFunction(secondFn ? 'asin(' : 'sin(', e),
    },
    {
      id: 'cos',
      label: secondFn ? 'acos' : 'cos',
      onClick: (e: React.MouseEvent<HTMLButtonElement>) =>
        handleFunction(secondFn ? 'acos(' : 'cos(', e),
    },
    {
      id: 'tan',
      label: secondFn ? 'atan' : 'tan',
      onClick: (e: React.MouseEvent<HTMLButtonElement>) =>
        handleFunction(secondFn ? 'atan(' : 'tan(', e),
    },
    {
      id: 'log',
      label: secondFn ? '10ˣ' : 'log',
      onClick: (e: React.MouseEvent<HTMLButtonElement>) =>
        handleFunction(secondFn ? '10^' : 'log(', e),
    },
    {
      id: 'ln',
      label: secondFn ? 'eˣ' : 'ln',
      onClick: (e: React.MouseEvent<HTMLButtonElement>) =>
        handleFunction(secondFn ? 'exp(' : 'ln(', e),
    },
    {
      id: '(',
      label: '(',
      onClick: (e: React.MouseEvent<HTMLButtonElement>) => handleFunction('(', e),
    },
    {
      id: ')',
      label: ')',
      onClick: (e: React.MouseEvent<HTMLButtonElement>) => handleFunction(')', e),
    },
    {
      id: 'sqrt',
      label: secondFn ? '∛x' : '√x',
      onClick: (e: React.MouseEvent<HTMLButtonElement>) =>
        handleFunction(secondFn ? 'cbrt(' : '√(', e),
    },
    {
      id: 'pow2',
      label: secondFn ? 'x³' : 'x²',
      onClick: (e: React.MouseEvent<HTMLButtonElement>) =>
        handleFunction(secondFn ? '^3' : '^2', e),
    },
    {
      id: '^',
      label: 'xʸ',
      onClick: (e: React.MouseEvent<HTMLButtonElement>) => handleOperator('^', e),
    },
    {
      id: 'fact',
      label: 'n!',
      onClick: (e: React.MouseEvent<HTMLButtonElement>) => handleFunction('!', e),
    },
    {
      id: 'pi',
      label: 'π',
      onClick: (e: React.MouseEvent<HTMLButtonElement>) => handleFunction('π', e),
    },
    {
      id: 'e',
      label: 'e',
      onClick: (e: React.MouseEvent<HTMLButtonElement>) => handleFunction('e', e),
    },
    {
      id: 'inv',
      label: '1/x',
      onClick: (e: React.MouseEvent<HTMLButtonElement>) => handleFunction('1/(', e),
    },
    {
      id: 'abs',
      label: '|x|',
      onClick: (e: React.MouseEvent<HTMLButtonElement>) => handleFunction('abs(', e),
    },
    {
      id: 'ans',
      label: 'Ans',
      onClick: (e: React.MouseEvent<HTMLButtonElement>) => handleFunction('Ans', e),
    },
    {
      id: 'deg',
      label: angleUnit,
      active: true,
      onClick: (e: React.MouseEvent<HTMLButtonElement>) => {
        emitKeyEffect('function', e);
        setAngleUnit((u) => (u === 'DEG' ? 'RAD' : 'DEG'));
      },
    },
  ];

  return (
    <div className="relative min-h-screen w-full overflow-x-hidden bg-[#06080D] text-slate-100">
      {/* Calibrated background optical grid + zero-blur ambient radial glow */}
      <div className="optical-grid-bg pointer-events-none fixed inset-0 z-0" aria-hidden="true" />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 z-0 h-[440px] opacity-30 transition-opacity duration-500"
        style={{
          background: `radial-gradient(ellipse 65% 75% at 50% 0%, ${palette.glowRgba}, transparent 75%)`,
        }}
      />

      {/* Interactive Optical Particle & Shockwave Canvas */}
      <ParticleCanvas ref={particleRef} enabled={fxEnabled} accentColor={palette.primaryHex} />

      {/* Top Navigation Bar (3-zone contract) */}
      <header className="relative z-20 mx-auto flex max-w-6xl items-center justify-between gap-4 border-b border-slate-800/80 px-4 py-3.5 sm:px-6">
        <a
          href="#top"
          className="text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0"
        >
          AetherCalc
        </a>

        <nav
          aria-label="โหมดการทำงาน"
          className="hidden sm:flex items-center gap-1 rounded-xl border border-slate-800/90 bg-[#0B0F18]/90 p-1"
        >
          <button
            type="button"
            onClick={() => {
              soundEngine.play('function');
              setMode('standard');
            }}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              mode === 'standard'
                ? 'bg-slate-800 text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            มาตรฐาน
          </button>
          <button
            type="button"
            onClick={() => {
              soundEngine.play('function');
              setMode('scientific');
            }}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              mode === 'scientific'
                ? 'bg-slate-800 text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            วิทยาศาสตร์
          </button>
          <button
            type="button"
            onClick={() => {
              soundEngine.play('function');
              setMode('converter');
            }}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              mode === 'converter'
                ? 'bg-slate-800 text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            แปลงหน่วย
          </button>
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          {/* Theme accent selector */}
          <div
            role="group"
            aria-label="เลือกโทนแสง"
            className="flex items-center gap-1.5 rounded-lg border border-slate-800/90 bg-[#0B0F18] px-2 py-1.5"
          >
            {(Object.keys(ACCENT_PALETTES) as AccentTheme[]).map((themeKey) => {
              const p = ACCENT_PALETTES[themeKey];
              const isSelected = accentTheme === themeKey;
              return (
                <button
                  key={themeKey}
                  type="button"
                  title={p.label}
                  aria-label={p.label}
                  onClick={() => {
                    soundEngine.play('function');
                    setAccentTheme(themeKey);
                  }}
                  className={`h-4 w-4 rounded-full transition-transform cursor-pointer ${
                    isSelected ? 'scale-115 ring-2 ring-white/80 ring-offset-2 ring-offset-[#0B0F18]' : 'opacity-60 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: p.primaryHex }}
                />
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setSoundEnabled((s) => !s)}
            aria-label={soundEnabled ? 'ปิดเสียงเอฟเฟค' : 'เปิดเสียงเอฟเฟค'}
            title={soundEnabled ? 'ปิดเสียง' : 'เปิดเสียง'}
            className={`flex h-9 w-9 items-center justify-center rounded-lg border transition-colors cursor-pointer ${
              soundEnabled
                ? 'border-slate-700 bg-slate-900 text-slate-200 hover:border-slate-600'
                : 'border-slate-800 bg-slate-950 text-slate-500 hover:text-slate-300'
            }`}
          >
            {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.play('function');
              setFxEnabled((f) => !f);
            }}
            aria-label={fxEnabled ? 'ปิดเอฟเฟคแสง' : 'เปิดเอฟเฟคแสง'}
            title={fxEnabled ? 'ปิดเอฟเฟคแสง' : 'เปิดเอฟเฟคแสง'}
            className={`flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              fxEnabled
                ? `${palette.borderClass} ${palette.softBgClass} text-white`
                : 'border-slate-800 bg-slate-950 text-slate-500 hover:text-slate-300'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span className="hidden md:inline">เอฟเฟค</span>
          </button>

          <PWAInstallButton palette={palette} />
        </div>
      </header>

      {/* Mobile mode tabs */}
      <div className="relative z-20 mx-auto flex max-w-6xl justify-center px-4 pt-3 sm:hidden">
        <div className="grid w-full grid-cols-3 gap-1 rounded-xl border border-slate-800/90 bg-[#0B0F18]/90 p-1">
          {(
            [
              { id: 'standard', label: 'มาตรฐาน' },
              { id: 'scientific', label: 'วิทยาศาสตร์' },
              { id: 'converter', label: 'แปลงหน่วย' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                soundEngine.play('function');
                setMode(item.id);
              }}
              className={`min-h-[40px] rounded-lg px-2 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                mode === item.id
                  ? 'bg-slate-800 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Main Asymmetric Split Console */}
      <main className="relative z-10 mx-auto grid max-w-6xl grid-cols-1 items-start gap-6 px-4 py-5 sm:px-6 lg:grid-cols-12 lg:py-8">
        {/* Left Stage: Futuristic Precision Calculator Chassis */}
        <div className="lg:col-span-7">
          <div
            ref={chassisRef}
            onMouseMove={handleChassisMouseMove}
            onMouseLeave={handleChassisMouseLeave}
            className="relative overflow-hidden rounded-3xl border border-slate-800/90 bg-[#0B0F18]/95 p-4 shadow-2xl transition-transform duration-200 ease-out sm:p-6"
          >
            {/* Dynamic cursor optical spotlight layer */}
            <div
              ref={spotlightRef}
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-0 opacity-0 transition-opacity duration-300"
            />

            <div className="relative z-10">
              {mode === 'converter' ? (
                <div>
                  <div className="mb-4 flex items-center justify-between">
                    <h1 className="text-lg font-semibold tracking-tight text-white">
                      ตัวแปลงหน่วยความแม่นยำสูง
                    </h1>
                    <span className="font-mono-tabular text-xs text-slate-400">
                      6 หมวดหมู่ · คำนวณทันที
                    </span>
                  </div>
                  <Suspense
                    fallback={
                      <div className="flex h-56 items-center justify-center text-xs text-slate-400">
                        กำลังโหลดตัวแปลงหน่วย...
                      </div>
                    }
                  >
                    <UnitConverter
                      palette={palette}
                      onEmitFx={(x, y) =>
                        particleRef.current?.emitBurst(x, y, palette.primaryHex, 'normal')
                      }
                    />
                  </Suspense>
                </div>
              ) : (
                <>
                  {/* Optical Glass Display Screen */}
                  <div className="mb-4 rounded-2xl border border-slate-800/90 bg-[#050810] p-4 sm:p-5">
                    {/* Clean unboxed metadata strip */}
                    <div className="mb-2.5 flex items-center justify-between gap-2 text-xs text-slate-400">
                      <div className="flex items-center gap-3 font-mono-tabular">
                        <button
                          type="button"
                          onClick={(e) => {
                            emitKeyEffect('function', e);
                            setAngleUnit((u) => (u === 'DEG' ? 'RAD' : 'DEG'));
                          }}
                          className={`rounded px-1.5 py-0.5 font-medium transition-colors hover:bg-slate-800 cursor-pointer ${palette.textClass}`}
                        >
                          {angleUnit}
                        </button>
                        {memoryValue !== 0 && (
                          <span className="text-slate-300">
                            M = {formatNumberDisplay(memoryValue)}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={(e) => {
                            emitKeyEffect('function', e);
                            setRightTab('qr');
                            if (window.innerWidth < 1024) {
                              qrStageRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                            } else {
                              setQrModalTrigger((n) => n + 1);
                            }
                          }}
                          className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${palette.borderClass} ${palette.softBgClass} ${palette.textClass} hover:brightness-125`}
                        >
                          <QrCode className="h-3.5 w-3.5" />
                          <span>QR รับเงิน</span>
                        </button>

                        <button
                          type="button"
                          onClick={handleCopyDisplay}
                          className="flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs text-slate-400 transition-colors hover:bg-slate-800/80 hover:text-white cursor-pointer"
                        >
                          {copiedResult ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-emerald-400" />
                              <span className="text-emerald-400">คัดลอกแล้ว</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" />
                              <span>คัดลอก</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    {/* Expression Input Tape */}
                    <div className="custom-scrollbar min-h-[28px] w-full overflow-x-auto text-right font-mono-tabular text-sm text-slate-400 whitespace-nowrap sm:text-base">
                      {expression || '0'}
                    </div>

                    {/* Primary Animated Result Readout */}
                    <div className="mt-2 flex min-h-[56px] items-end justify-end overflow-hidden">
                      <div
                        key={justEvaluated ? `eval-${displayResult}` : 'typing'}
                        className={`w-full truncate text-right font-mono-tabular text-4xl font-semibold tracking-tight text-white sm:text-5xl ${
                          justEvaluated ? 'animate-result-pop' : ''
                        }`}
                      >
                        {justEvaluated
                          ? displayResult
                          : livePreview
                            ? livePreview.formatted
                            : expression
                              ? expression
                              : '0'}
                      </div>
                    </div>

                    {/* Live Preview or Explicit Error Line */}
                    <div className="mt-2 flex min-h-[20px] items-center justify-end">
                      {errorMsg ? (
                        <span className="font-sans text-xs font-medium text-rose-400">
                          ▲ {errorMsg}
                        </span>
                      ) : livePreview && !justEvaluated ? (
                        <span className={`font-mono-tabular text-xs ${palette.textClass}`}>
                          = {livePreview.formatted}
                        </span>
                      ) : (
                        <span className="text-xs text-slate-500">
                          รองรับคีย์บอร์ด · กด Enter เพื่อคำนวณ
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Scientific Function Matrix (GPU CSS Grid Expandable) */}
                  <div
                    className={`sci-collapse ${mode === 'scientific' ? 'is-open' : ''}`}
                    aria-hidden={mode !== 'scientific'}
                  >
                    <div className="sci-collapse-inner">
                      <div className="mb-3 grid grid-cols-6 gap-2">
                        {sciButtons.map((btn) => (
                          <button
                            key={btn.id}
                            type="button"
                            tabIndex={mode === 'scientific' ? 0 : -1}
                            onClick={btn.onClick}
                            className={`keycap-btn min-h-[42px] rounded-xl border font-mono-tabular text-xs font-medium transition-colors cursor-pointer sm:text-[13px] ${
                              activeKeyId === btn.id ? 'is-pressed' : ''
                            } ${
                              btn.active
                                ? `${palette.borderClass} ${palette.softBgClass} ${palette.textClass}`
                                : 'border-slate-800/90 bg-slate-900/75 text-slate-300 hover:border-slate-700 hover:bg-slate-800/90 hover:text-white'
                            }`}
                          >
                            {btn.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Memory & Backspace Row */}
                  <div className="mb-2.5 grid grid-cols-5 gap-2">
                    {(['MC', 'MR', 'M+', 'M-'] as const).map((mem) => (
                      <button
                        key={mem}
                        type="button"
                        onClick={(e) => handleMemory(mem, e)}
                        className="keycap-btn min-h-[40px] rounded-xl border border-slate-800/80 bg-slate-950/80 font-mono-tabular text-xs font-medium text-slate-400 hover:border-slate-700 hover:text-slate-100 cursor-pointer"
                      >
                        {mem}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={handleBackspace}
                      aria-label="ลบตัวอักษร"
                      className={`keycap-btn flex min-h-[40px] items-center justify-center rounded-xl border border-slate-800/80 bg-slate-950/80 text-slate-300 hover:border-slate-700 hover:text-white cursor-pointer ${
                        activeKeyId === 'BS' ? 'is-pressed' : ''
                      }`}
                    >
                      <Delete className="h-4 w-4" />
                    </button>
                  </div>

                  {/* Primary 4x5 Tactile Keypad */}
                  <div className="grid grid-cols-4 gap-2.5">
                    {/* Row 1 */}
                    <button
                      type="button"
                      onClick={handleClear}
                      className={`keycap-btn min-h-[54px] rounded-2xl border border-rose-500/25 bg-rose-500/10 font-mono-tabular text-base font-semibold text-rose-300 hover:border-rose-500/40 hover:bg-rose-500/20 cursor-pointer ${
                        activeKeyId === 'AC' ? 'is-pressed border-rose-400' : ''
                      }`}
                    >
                      AC
                    </button>
                    <button
                      type="button"
                      onClick={handleToggleSign}
                      className="keycap-btn min-h-[54px] rounded-2xl border border-slate-800 bg-slate-900/85 font-mono-tabular text-lg font-medium text-slate-200 hover:border-slate-700 hover:bg-slate-800 cursor-pointer"
                    >
                      ±
                    </button>
                    <button
                      type="button"
                      onClick={(e) => handleFunction('%', e)}
                      className={`keycap-btn min-h-[54px] rounded-2xl border border-slate-800 bg-slate-900/85 font-mono-tabular text-lg font-medium text-slate-200 hover:border-slate-700 hover:bg-slate-800 cursor-pointer ${
                        activeKeyId === '%' ? 'is-pressed' : ''
                      }`}
                    >
                      %
                    </button>
                    <button
                      type="button"
                      onClick={(e) => handleOperator('÷', e)}
                      className={`keycap-btn min-h-[54px] rounded-2xl border ${palette.borderClass} ${palette.softBgClass} font-mono-tabular text-xl font-semibold ${palette.textClass} hover:brightness-125 cursor-pointer ${
                        activeKeyId === '÷' ? 'is-pressed' : ''
                      }`}
                    >
                      ÷
                    </button>

                    {/* Row 2 */}
                    {['7', '8', '9'].map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={(e) => handleDigit(d, e)}
                        className={`keycap-btn min-h-[56px] rounded-2xl border border-slate-800/90 bg-slate-900/60 font-mono-tabular text-xl font-medium text-white hover:border-slate-700 hover:bg-slate-800/90 cursor-pointer ${
                          activeKeyId === d ? 'is-pressed border-slate-500 bg-slate-800' : ''
                        }`}
                      >
                        {d}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={(e) => handleOperator('×', e)}
                      className={`keycap-btn min-h-[56px] rounded-2xl border ${palette.borderClass} ${palette.softBgClass} font-mono-tabular text-xl font-semibold ${palette.textClass} hover:brightness-125 cursor-pointer ${
                        activeKeyId === '×' ? 'is-pressed' : ''
                      }`}
                    >
                      ×
                    </button>

                    {/* Row 3 */}
                    {['4', '5', '6'].map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={(e) => handleDigit(d, e)}
                        className={`keycap-btn min-h-[56px] rounded-2xl border border-slate-800/90 bg-slate-900/60 font-mono-tabular text-xl font-medium text-white hover:border-slate-700 hover:bg-slate-800/90 cursor-pointer ${
                          activeKeyId === d ? 'is-pressed border-slate-500 bg-slate-800' : ''
                        }`}
                      >
                        {d}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={(e) => handleOperator('−', e)}
                      className={`keycap-btn min-h-[56px] rounded-2xl border ${palette.borderClass} ${palette.softBgClass} font-mono-tabular text-xl font-semibold ${palette.textClass} hover:brightness-125 cursor-pointer ${
                        activeKeyId === '−' ? 'is-pressed' : ''
                      }`}
                    >
                      −
                    </button>

                    {/* Row 4 */}
                    {['1', '2', '3'].map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={(e) => handleDigit(d, e)}
                        className={`keycap-btn min-h-[56px] rounded-2xl border border-slate-800/90 bg-slate-900/60 font-mono-tabular text-xl font-medium text-white hover:border-slate-700 hover:bg-slate-800/90 cursor-pointer ${
                          activeKeyId === d ? 'is-pressed border-slate-500 bg-slate-800' : ''
                        }`}
                      >
                        {d}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={(e) => handleOperator('+', e)}
                      className={`keycap-btn min-h-[56px] rounded-2xl border ${palette.borderClass} ${palette.softBgClass} font-mono-tabular text-xl font-semibold ${palette.textClass} hover:brightness-125 cursor-pointer ${
                        activeKeyId === '+' ? 'is-pressed' : ''
                      }`}
                    >
                      +
                    </button>

                    {/* Row 5 */}
                    <button
                      type="button"
                      onClick={(e) => handleDigit('0', e)}
                      className={`keycap-btn col-span-2 min-h-[56px] rounded-2xl border border-slate-800/90 bg-slate-900/60 font-mono-tabular text-xl font-medium text-white hover:border-slate-700 hover:bg-slate-800/90 cursor-pointer ${
                        activeKeyId === '0' ? 'is-pressed border-slate-500 bg-slate-800' : ''
                      }`}
                    >
                      0
                    </button>
                    <button
                      type="button"
                      onClick={(e) => handleDigit('.', e)}
                      className={`keycap-btn min-h-[56px] rounded-2xl border border-slate-800/90 bg-slate-900/60 font-mono-tabular text-2xl font-medium text-white hover:border-slate-700 hover:bg-slate-800/90 cursor-pointer ${
                        activeKeyId === '.' ? 'is-pressed border-slate-500 bg-slate-800' : ''
                      }`}
                    >
                      .
                    </button>
                    <button
                      ref={equalsBtnRef}
                      type="button"
                      onClick={handleEvaluate}
                      style={{
                        background: `linear-gradient(135deg, ${palette.primaryHex}, ${palette.secondaryHex})`,
                        boxShadow: fxEnabled ? `0 8px 28px -6px ${palette.glowRgba}` : undefined,
                      }}
                      className={`keycap-btn min-h-[56px] rounded-2xl border border-white/20 font-mono-tabular text-2xl font-bold text-slate-950 hover:brightness-110 cursor-pointer ${
                        activeKeyId === '=' ? 'is-pressed brightness-125' : ''
                      }`}
                    >
                      =
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Right Stage: PromptPay QR Payment / Harmonic Visualizer & History Tape */}
        <div ref={qrStageRef} className="space-y-6 lg:col-span-5">
          <div className="rounded-2xl border border-slate-800/90 bg-[#0B0F18]/95 p-4">
            <div className="mb-3.5 flex items-center justify-between gap-2">
              <div className="flex w-full items-center gap-1 rounded-xl border border-slate-800 bg-slate-950/75 p-1">
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.play('function');
                    setRightTab('qr');
                  }}
                  className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    rightTab === 'qr'
                      ? 'bg-slate-800 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <QrCode className="h-3.5 w-3.5" />
                  QR รับเงินพร้อมเพย์
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.play('function');
                    setRightTab('visualizer');
                  }}
                  className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    rightTab === 'visualizer'
                      ? 'bg-slate-800 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Activity className="h-3.5 w-3.5" />
                  คลื่น & กราฟ
                </button>
              </div>
            </div>

            {rightTab === 'qr' ? (
              <PromptPayPanel
                calculatedAmount={activeNumericValue}
                palette={palette}
                fxEnabled={fxEnabled}
                openModalTrigger={qrModalTrigger}
                onEmitFx={(x, y) =>
                  particleRef.current?.emitBurst(x, y, palette.primaryHex, 'normal')
                }
              />
            ) : (
              <Suspense
                fallback={
                  <div className="flex h-52 items-center justify-center text-xs text-slate-400">
                    กำลังโหลดคลื่น & กราฟ...
                  </div>
                }
              >
                <HarmonicVisualizer
                  currentValue={activeNumericValue}
                  expression={expression}
                  angleUnit={angleUnit}
                  pulseKey={pulseKey}
                  palette={palette}
                  fxEnabled={fxEnabled}
                />
              </Suspense>
            )}
          </div>

          <HistoryPanel
            items={history}
            palette={palette}
            onClear={() => {
              soundEngine.play('clear');
              setHistory([]);
            }}
            onSelect={(item) => {
              soundEngine.play('function');
              setExpression(item.expression);
              setDisplayResult(item.result);
              setLastAnswer(item.rawResult);
              setJustEvaluated(false);
              setErrorMsg(null);
              if (mode === 'converter') setMode('scientific');
            }}
          />
        </div>
      </main>

      {!isOnline && (
        <div
          role="status"
          className="fixed bottom-4 left-4 z-40 flex items-center gap-2 rounded-xl border border-amber-500/40 bg-[#0B0F18]/95 px-3.5 py-2 text-xs font-medium text-amber-300 shadow-lg backdrop-blur-md"
        >
          <WifiOff className="h-3.5 w-3.5" />
          <span>โหมดออฟไลน์ · คิดเลขและสร้าง QR พร้อมเพย์ได้ตามปกติ</span>
        </div>
      )}
    </div>
  );
}
