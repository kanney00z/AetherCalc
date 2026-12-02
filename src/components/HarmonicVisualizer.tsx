import { useEffect, useRef, useState } from 'react';
import { Activity, LineChart } from 'lucide-react';
import { AngleUnit, evaluateExpression, ThemePalette } from '../utils/mathEngine';

interface HarmonicVisualizerProps {
  currentValue: number;
  expression: string;
  angleUnit: AngleUnit;
  pulseKey: number;
  palette: ThemePalette;
  fxEnabled: boolean;
}

type VisualMode = 'harmonic' | 'graph';

const PRESET_GRAPHS = [
  { label: 'sin(x)', expr: 'sin(x)' },
  { label: 'cos(x)·x/4', expr: 'cos(x) * x / 4' },
  { label: 'x² / 5 - 2', expr: 'x^2 / 5 - 2' },
  { label: 'sin(2x) + cos(x)', expr: 'sin(2*x) + cos(x)' },
];

export function HarmonicVisualizer({
  currentValue,
  expression,
  angleUnit,
  pulseKey,
  palette,
  fxEnabled,
}: HarmonicVisualizerProps) {
  const [mode, setMode] = useState<VisualMode>('harmonic');
  const [graphExpr, setGraphExpr] = useState('sin(x) + 0.35 * cos(3*x)');
  const [hoverCoord, setHoverCoord] = useState<{ x: number; y: number; px: number; py: number } | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pulseEnergyRef = useRef(0);

  useEffect(() => {
    if (pulseKey > 0) {
      pulseEnergyRef.current = 1;
    }
  }, [pulseKey]);

  // If user types an expression containing 'x', offer quick sync
  const hasVariableX = /\bx\b/i.test(expression);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    let rafId = 0;
    let phase = 0;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, rect.width * dpr);
      canvas.height = Math.max(1, rect.height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);

    const draw = () => {
      const rect = canvas.getBoundingClientRect();
      const w = rect.width;
      const h = rect.height;
      if (w <= 0 || h <= 0) {
        rafId = requestAnimationFrame(draw);
        return;
      }

      ctx.clearRect(0, 0, w, h);

      // Draw subtle precision coordinate grid
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
      ctx.lineWidth = 1;
      const step = 28;
      for (let gx = (w / 2) % step; gx < w; gx += step) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, h);
        ctx.stroke();
      }
      for (let gy = (h / 2) % step; gy < h; gy += step) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(w, gy);
        ctx.stroke();
      }

      // Center axis lines
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.2)';
      ctx.beginPath();
      ctx.moveTo(0, h / 2);
      ctx.lineTo(w, h / 2);
      ctx.moveTo(w / 2, 0);
      ctx.lineTo(w / 2, h);
      ctx.stroke();

      if (mode === 'harmonic') {
        const reduced = mq.matches || !fxEnabled;
        if (!reduced) {
          phase += 0.045 + pulseEnergyRef.current * 0.08;
        }
        pulseEnergyRef.current *= 0.93;

        const safeVal = Number.isFinite(currentValue) ? currentValue : 0;
        const logMag = Math.log10(Math.abs(safeVal) + 1);
        const freq = 1.6 + (logMag % 4.5);
        const baseAmp = Math.min(h * 0.3, 14 + logMag * 10 + pulseEnergyRef.current * 22);

        // Secondary ghost harmonic wave
        ctx.beginPath();
        for (let px = 0; px <= w; px += 2) {
          const norm = (px / w) * Math.PI * 2;
          const envelope = Math.sin((px / w) * Math.PI);
          const y =
            h / 2 +
            Math.sin(norm * (freq * 1.5) - phase * 1.3) *
              (baseAmp * 0.52) *
              envelope;
          if (px === 0) ctx.moveTo(px, y);
          else ctx.lineTo(px, y);
        }
        ctx.strokeStyle = palette.secondaryHex;
        ctx.globalAlpha = 0.35;
        ctx.lineWidth = 1.5;
        ctx.stroke();

        // Primary luminous harmonic wave
        ctx.beginPath();
        for (let px = 0; px <= w; px += 2) {
          const norm = (px / w) * Math.PI * 2;
          const envelope = Math.sin((px / w) * Math.PI);
          const harmonic =
            Math.sin(norm * freq + phase) +
            0.35 * Math.cos(norm * freq * 2.1 - phase * 0.7);
          const y = h / 2 + harmonic * baseAmp * 0.72 * envelope;
          if (px === 0) ctx.moveTo(px, y);
          else ctx.lineTo(px, y);
        }
        ctx.strokeStyle = palette.primaryHex;
        if (fxEnabled) {
          ctx.globalAlpha = 0.16;
          ctx.lineWidth = 6;
          ctx.stroke();
        }
        ctx.globalAlpha = 0.95;
        ctx.lineWidth = 2.1;
        ctx.stroke();
        ctx.globalAlpha = 1;
      } else {
        // Mathematical f(x) Graph Plotter: x in [-8, 8], y in [-5, 5]
        const xMin = -8;
        const xMax = 8;
        const yMin = -5;
        const yMax = 5;

        ctx.beginPath();
        let penDown = false;
        let prevPy = 0;

        for (let px = 0; px <= w; px += 2) {
          const xVal = xMin + (px / w) * (xMax - xMin);
          try {
            const yVal = evaluateExpression(graphExpr, 'RAD', currentValue, xVal);
            if (!Number.isFinite(yVal)) {
              penDown = false;
              continue;
            }
            const py = h - ((yVal - yMin) / (yMax - yMin)) * h;
            if (Math.abs(py - prevPy) > h * 0.8) {
              penDown = false;
            }
            if (!penDown) {
              ctx.moveTo(px, py);
              penDown = true;
            } else {
              ctx.lineTo(px, py);
            }
            prevPy = py;
          } catch {
            penDown = false;
          }
        }

        ctx.strokeStyle = palette.primaryHex;
        if (fxEnabled) {
          ctx.globalAlpha = 0.16;
          ctx.lineWidth = 6;
          ctx.stroke();
        }
        ctx.globalAlpha = 0.95;
        ctx.lineWidth = 2.1;
        ctx.stroke();
        ctx.globalAlpha = 1;

        // Crosshair probe on hover
        if (hoverCoord) {
          ctx.strokeStyle = 'rgba(248, 250, 252, 0.35)';
          ctx.setLineDash([4, 4]);
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(hoverCoord.px, 0);
          ctx.lineTo(hoverCoord.px, h);
          ctx.moveTo(0, hoverCoord.py);
          ctx.lineTo(w, hoverCoord.py);
          ctx.stroke();
          ctx.setLineDash([]);

          ctx.beginPath();
          ctx.arc(hoverCoord.px, hoverCoord.py, 4.5, 0, Math.PI * 2);
          ctx.fillStyle = palette.primaryHex;
          ctx.fill();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
      }

      if (mode === 'harmonic' && fxEnabled && !mq.matches) {
        rafId = requestAnimationFrame(draw);
      }
    };

    rafId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, [mode, currentValue, angleUnit, graphExpr, palette, fxEnabled, hoverCoord]);

  const handleCanvasMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (mode !== 'graph') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const xMin = -8;
    const xMax = 8;
    const yMin = -5;
    const yMax = 5;
    const xVal = xMin + (px / rect.width) * (xMax - xMin);
    try {
      const yVal = evaluateExpression(graphExpr, 'RAD', currentValue, xVal);
      if (Number.isFinite(yVal)) {
        const py = rect.height - ((yVal - yMin) / (yMax - yMin)) * rect.height;
        setHoverCoord({ x: xVal, y: yVal, px, py });
      } else {
        setHoverCoord(null);
      }
    } catch {
      setHoverCoord(null);
    }
  };

  return (
    <section>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className={`text-sm font-semibold tracking-tight text-slate-100`}>
            {mode === 'harmonic' ? 'คลื่นสัญญาณคณิตศาสตร์' : 'กราฟฟังก์ชัน f(x)'}
          </span>
        </div>

        <div className="flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-950/70 p-1">
          <button
            type="button"
            onClick={() => setMode('harmonic')}
            className={`flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              mode === 'harmonic'
                ? 'bg-slate-800 text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Activity className="h-3.5 w-3.5" />
            คลื่นฮาร์มอนิก
          </button>
          <button
            type="button"
            onClick={() => setMode('graph')}
            className={`flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              mode === 'graph'
                ? 'bg-slate-800 text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <LineChart className="h-3.5 w-3.5" />
            พล็อตกราฟ
          </button>
        </div>
      </div>

      {mode === 'graph' && (
        <div className="mb-3 space-y-2">
          <div className="flex items-center gap-2">
            <label htmlFor="graph-expr-input" className="font-mono-tabular text-xs text-slate-400 shrink-0">
              f(x) =
            </label>
            <input
              id="graph-expr-input"
              type="text"
              value={graphExpr}
              onChange={(e) => setGraphExpr(e.target.value)}
              placeholder="เช่น sin(x) * x / 3"
              className={`w-full rounded-lg border border-slate-800 bg-slate-950/80 px-3 py-1.5 font-mono-tabular text-xs text-slate-100 outline-none focus:border-slate-600 ${palette.ringClass}`}
            />
            {hasVariableX && (
              <button
                type="button"
                onClick={() => setGraphExpr(expression)}
                className="rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs text-slate-200 hover:bg-slate-700 whitespace-nowrap shrink-0 cursor-pointer"
              >
                ใช้สูตรหลัก
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {PRESET_GRAPHS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => setGraphExpr(preset.expr)}
                className="rounded-md border border-slate-800/80 bg-slate-900/70 px-2 py-1 font-mono-tabular text-[11px] text-slate-300 transition-colors hover:border-slate-700 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="relative h-44 w-full overflow-hidden rounded-xl border border-slate-800/80 bg-[#060911]">
        <canvas
          ref={canvasRef}
          onMouseMove={handleCanvasMove}
          onMouseLeave={() => setHoverCoord(null)}
          className={`h-full w-full ${mode === 'graph' ? 'cursor-crosshair' : ''}`}
        />

        {mode === 'harmonic' ? (
          <div className="pointer-events-none absolute bottom-2.5 left-3 right-3 flex items-center justify-between font-mono-tabular text-[11px] text-slate-400">
            <span>ค่าปัจจุบัน: {Number.isFinite(currentValue) ? currentValue.toPrecision(6) : '0'}</span>
            <span>โหมดมุม: {angleUnit}</span>
          </div>
        ) : (
          <div className="pointer-events-none absolute bottom-2.5 left-3 right-3 flex items-center justify-between font-mono-tabular text-[11px] text-slate-300">
            <span>ช่วงแกน x: [-8, 8] · y: [-5, 5]</span>
            {hoverCoord ? (
              <span className={palette.textClass}>
                x: {hoverCoord.x.toFixed(2)}, y: {hoverCoord.y.toFixed(2)}
              </span>
            ) : (
              <span className="text-slate-500">เลื่อนเมาส์เพื่อดูพิกัด</span>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
