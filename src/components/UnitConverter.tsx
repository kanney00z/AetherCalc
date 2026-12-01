import { useMemo, useState } from 'react';
import { ArrowLeftRight, Copy, Check } from 'lucide-react';
import { formatNumberDisplay, ThemePalette, UNIT_CATEGORIES } from '../utils/mathEngine';
import { soundEngine } from '../utils/soundEngine';

interface UnitConverterProps {
  palette: ThemePalette;
  onEmitFx: (x: number, y: number) => void;
}

export function UnitConverter({ palette, onEmitFx }: UnitConverterProps) {
  const [categoryId, setCategoryId] = useState(
    () => UNIT_CATEGORIES[0]?.id ?? 'length'
  );
  const category = useMemo(
    () => UNIT_CATEGORIES.find((c) => c.id === categoryId) ?? UNIT_CATEGORIES[0],
    [categoryId]
  );

  const [fromUnitId, setFromUnitId] = useState(
    () => UNIT_CATEGORIES[0]?.units[2]?.id ?? UNIT_CATEGORIES[0]?.units[0]?.id ?? 'm'
  );
  const [toUnitId, setToUnitId] = useState(
    () => UNIT_CATEGORIES[0]?.units[3]?.id ?? UNIT_CATEGORIES[0]?.units[1]?.id ?? 'km'
  );
  const [rawInput, setRawInput] = useState('100');
  const [copied, setCopied] = useState(false);

  const handleCategoryChange = (newId: string, e: React.MouseEvent<HTMLButtonElement>) => {
    soundEngine.play('function');
    onEmitFx(e.clientX, e.clientY);
    const nextCat = UNIT_CATEGORIES.find((c) => c.id === newId) ?? UNIT_CATEGORIES[0];
    setCategoryId(newId);
    setFromUnitId(nextCat.units[0]?.id ?? '');
    setToUnitId(nextCat.units[1]?.id ?? nextCat.units[0]?.id ?? '');
  };

  const fromUnit = category.units.find((u) => u.id === fromUnitId) ?? category.units[0];
  const toUnit = category.units.find((u) => u.id === toUnitId) ?? category.units[1] ?? category.units[0];

  const convertedValue = useMemo(() => {
    const parsed = parseFloat(rawInput);
    if (Number.isNaN(parsed)) return 0;
    const base = fromUnit.toBase(parsed);
    return toUnit.fromBase(base);
  }, [rawInput, fromUnit, toUnit]);

  const handleSwap = (e: React.MouseEvent<HTMLButtonElement>) => {
    soundEngine.play('operator');
    onEmitFx(e.clientX, e.clientY);
    setFromUnitId(toUnit.id);
    setToUnitId(fromUnit.id);
  };

  const handleCopy = () => {
    navigator.clipboard?.writeText(String(convertedValue));
    setCopied(true);
    soundEngine.play('equals');
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-1.5">
        {UNIT_CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={(e) => handleCategoryChange(cat.id, e)}
            className={`rounded-lg border px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              category.id === cat.id
                ? `${palette.borderClass} ${palette.softBgClass} text-white`
                : 'border-slate-800 bg-slate-900/60 text-slate-400 hover:border-slate-700 hover:text-slate-200'
            }`}
          >
            {cat.label}
          </button>
        ))}
      </div>

      <div className="space-y-3 rounded-xl border border-slate-800/80 bg-[#070B13] p-4">
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label htmlFor="unit-from-val" className="text-xs text-slate-400">
              ค่าต้นทาง
            </label>
            <select
              value={fromUnit.id}
              onChange={(e) => {
                soundEngine.play('digit');
                setFromUnitId(e.target.value);
              }}
              aria-label="หน่วยต้นทาง"
              className="rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-200 outline-none focus:border-slate-600 cursor-pointer"
            >
              {category.units.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.label} ({u.symbol})
                </option>
              ))}
            </select>
          </div>
          <input
            id="unit-from-val"
            type="number"
            value={rawInput}
            onChange={(e) => {
              soundEngine.play('digit', e.target.value.length);
              setRawInput(e.target.value);
            }}
            className="w-full rounded-xl border border-slate-800 bg-slate-950/90 px-4 py-3 font-mono-tabular text-2xl font-semibold text-white outline-none focus:border-slate-600"
          />
        </div>

        <div className="flex justify-center">
          <button
            type="button"
            onClick={handleSwap}
            aria-label="สลับหน่วย"
            className="keycap-btn flex h-10 w-10 items-center justify-center rounded-xl border border-slate-700/80 bg-slate-900 text-slate-200 hover:border-slate-500 hover:text-white cursor-pointer"
          >
            <ArrowLeftRight className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400">ผลลัพธ์การแปลง</span>
            <select
              value={toUnit.id}
              onChange={(e) => {
                soundEngine.play('digit');
                setToUnitId(e.target.value);
              }}
              aria-label="หน่วยปลายทาง"
              className="rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-200 outline-none focus:border-slate-600 cursor-pointer"
            >
              {category.units.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.label} ({u.symbol})
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/90 px-4 py-3">
            <div className={`truncate font-mono-tabular text-2xl font-semibold ${palette.textClass}`}>
              {formatNumberDisplay(convertedValue)}
              <span className="ml-2 text-sm font-normal text-slate-400">{toUnit.symbol}</span>
            </div>
            <button
              type="button"
              onClick={handleCopy}
              aria-label="คัดลอกผลลัพธ์"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-800 bg-slate-900 text-slate-300 transition-colors hover:border-slate-700 hover:text-white cursor-pointer"
            >
              {copied ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
