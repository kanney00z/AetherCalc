import { useState } from 'react';
import { Check, Copy, Trash2, History } from 'lucide-react';
import { ThemePalette } from '../utils/mathEngine';

export interface HistoryItem {
  id: string;
  expression: string;
  result: string;
  rawResult: number;
  timestamp: string;
}

interface HistoryPanelProps {
  items: HistoryItem[];
  onSelect: (item: HistoryItem) => void;
  onClear: () => void;
  palette: ThemePalette;
}

export function HistoryPanel({ items, onSelect, onClear, palette }: HistoryPanelProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCopy = (e: React.MouseEvent, item: HistoryItem) => {
    e.stopPropagation();
    navigator.clipboard?.writeText(String(item.rawResult));
    setCopiedId(item.id);
    setTimeout(() => setCopiedId(null), 1400);
  };

  return (
    <section className="flex flex-col rounded-2xl border border-slate-800/90 bg-[#0B0F18]/90 p-4 backdrop-blur-md">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <History className="h-4 w-4 text-slate-400" />
          <h2 className="text-sm font-semibold tracking-tight text-slate-100">
            ประวัติการคำนวณ
          </h2>
          {items.length > 0 && (
            <span className="font-mono-tabular text-xs text-slate-500">
              · {items.length} รายการ
            </span>
          )}
        </div>

        {items.length > 0 && (
          <button
            type="button"
            onClick={onClear}
            className="flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-slate-400 transition-colors hover:bg-slate-800/70 hover:text-rose-400 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
            ล้างทั้งหมด
          </button>
        )}
      </div>

      {items.length === 0 ? (
        <div className="flex h-48 flex-col items-center justify-center rounded-xl border border-dashed border-slate-800/80 px-4 text-center">
          <p className="text-sm text-slate-400">ยังไม่มีรายการคำนวณ</p>
          <p className="mt-1 text-xs text-slate-500">
            กดปุ่ม = หรือ Enter เพื่อบันทึกผลลัพธ์ลงในแถบประวัติ
          </p>
        </div>
      ) : (
        <ul className="custom-scrollbar max-h-64 space-y-2 overflow-y-auto pr-1">
          {items.map((item) => (
            <li key={item.id}>
              <div
                role="button"
                tabIndex={0}
                onClick={() => onSelect(item)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelect(item);
                  }
                }}
                className="group flex w-full items-center justify-between gap-3 rounded-xl border border-slate-800/70 bg-slate-950/60 px-3.5 py-2.5 text-left transition-colors hover:border-slate-700 hover:bg-slate-900/90 cursor-pointer"
              >
                <div className="min-w-0 flex-1">
                  <div className="truncate font-mono-tabular text-xs text-slate-400">
                    {item.expression}
                  </div>
                  <div className={`mt-0.5 truncate font-mono-tabular text-base font-semibold ${palette.textClass}`}>
                    = {item.result}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-mono-tabular text-[11px] text-slate-500">
                    {item.timestamp}
                  </span>
                  <button
                    type="button"
                    onClick={(e) => handleCopy(e, item)}
                    aria-label="คัดลอกคำตอบ"
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-transparent text-slate-400 transition-colors hover:border-slate-700 hover:bg-slate-800 hover:text-white cursor-pointer"
                  >
                    {copiedId === item.id ? (
                      <Check className="h-3.5 w-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
