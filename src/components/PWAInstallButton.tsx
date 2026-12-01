import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  Check,
  Copy,
  Download,
  Share,
  Smartphone,
  X,
} from 'lucide-react';
import { ThemePalette } from '../utils/mathEngine';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { soundEngine } from '../utils/soundEngine';

interface PWAInstallButtonProps {
  palette: ThemePalette;
}

export function PWAInstallButton({ palette }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [appQrUrl, setAppQrUrl] = useState('');
  const [copiedUrl, setCopiedUrl] = useState(false);

  const appUrl =
    typeof window !== 'undefined' ? window.location.origin : '';

  useEffect(() => {
    if (!showGuide || !appUrl) return;
    let active = true;
    QRCode.toDataURL(appUrl, {
      width: 320,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: { dark: '#090D16', light: '#FFFFFF' },
    })
      .then((url) => {
        if (active) setAppQrUrl(url);
      })
      .catch(() => {});

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowGuide(false);
    };
    window.addEventListener('keydown', onKey);

    return () => {
      active = false;
      window.removeEventListener('keydown', onKey);
    };
  }, [showGuide, appUrl]);

  if (isInstalled) {
    return null;
  }

  const handlePrimaryClick = async () => {
    soundEngine.play('function');
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  const handleCopyUrl = () => {
    if (!appUrl) return;
    navigator.clipboard?.writeText(appUrl);
    soundEngine.play('equals');
    setCopiedUrl(true);
    setTimeout(() => setCopiedUrl(false), 1600);
  };

  return (
    <>
      <button
        type="button"
        onClick={handlePrimaryClick}
        title="ติดตั้งแอปลงในมือถือ"
        className={`flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
          isInstallable
            ? `${palette.borderClass} ${palette.softBgClass} ${palette.textClass} hover:brightness-125`
            : 'border-slate-700/90 bg-slate-900 text-slate-200 hover:border-slate-600 hover:text-white'
        }`}
      >
        {isInstallable ? (
          <Download className="h-3.5 w-3.5" />
        ) : (
          <Smartphone className="h-3.5 w-3.5" />
        )}
        <span>{isInstallable ? 'ติดตั้งแอป' : 'ลงมือถือ'}</span>
      </button>

      {showGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="วิธีติดตั้งแอปลงในมือถือ"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="relative w-full max-w-md rounded-3xl border border-slate-800 bg-[#0B0F18] p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              aria-label="ปิดหน้าต่าง"
              className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-xl border border-slate-800 bg-slate-900 text-slate-300 hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>

            <h3 className="text-base font-semibold text-white">
              ติดตั้ง AetherCalc ลงในมือถือ
            </h3>
            <p className="mt-1 text-xs text-slate-400">
              ใช้งานแบบเต็มหน้าจอเหมือนแอปจริง และเปิดคิดเลขได้แม้ไม่มีอินเทอร์เน็ต
            </p>

            {/* Quick scan QR to open on phone if currently on desktop */}
            {!isIOS && appQrUrl && (
              <div className="mt-4 flex items-center gap-4 rounded-2xl border border-slate-800/80 bg-[#070B13] p-3.5">
                <div className="shrink-0 rounded-xl bg-white p-1.5">
                  <img
                    src={appQrUrl}
                    alt="QR Code เปิดแอปบนมือถือ"
                    className="h-24 w-24"
                  />
                </div>
                <div className="min-w-0 flex-1 space-y-2">
                  <p className="text-xs font-medium text-slate-200">
                    เปิดบนมือถือได้ทันที
                  </p>
                  <p className="text-[11px] leading-relaxed text-slate-400">
                    ใช้กล้องมือถือสแกน QR นี้ หรือคัดลอกลิงก์ไปเปิดใน Safari / Chrome บนมือถือ
                  </p>
                  <button
                    type="button"
                    onClick={handleCopyUrl}
                    className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800 cursor-pointer"
                  >
                    {copiedUrl ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-400" />
                        <span className="text-emerald-400">คัดลอกลิงก์แล้ว</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>คัดลอกลิงก์แอป</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}

            <div className="mt-4 space-y-3 text-xs leading-relaxed text-slate-300">
              <div className="rounded-xl border border-slate-800/80 bg-slate-950/60 p-3.5">
                <p className={`font-semibold ${palette.textClass}`}>
                  สำหรับ iPhone / iPad (Safari)
                </p>
                <ol className="mt-1.5 list-decimal space-y-1 pl-4 text-slate-300">
                  <li>
                    เปิดลิงก์แอปใน <span className="font-medium text-white">Safari</span>
                  </li>
                  <li className="flex flex-wrap items-center gap-1">
                    <span>แตะปุ่มแชร์</span>
                    <Share className="inline h-3.5 w-3.5 text-slate-200" />
                    <span>ที่แถบด้านล่าง</span>
                  </li>
                  <li>
                    เลื่อนลงแล้วเลือก <span className="font-medium text-white">เพิ่มไปยังหน้าจอโฮม (Add to Home Screen)</span>
                  </li>
                </ol>
              </div>

              <div className="rounded-xl border border-slate-800/80 bg-slate-950/60 p-3.5">
                <p className={`font-semibold ${palette.textClass}`}>
                  สำหรับ Android (Chrome)
                </p>
                <ol className="mt-1.5 list-decimal space-y-1 pl-4 text-slate-300">
                  <li>
                    เปิดลิงก์แอปใน <span className="font-medium text-white">Google Chrome</span>
                  </li>
                  <li>
                    แตะเมนูจุด 3 จุดมุมขวาบน แล้วเลือก{' '}
                    <span className="font-medium text-white">ติดตั้งแอป (Install app)</span>{' '}
                    หรือ <span className="font-medium text-white">เพิ่มลงในหน้าจอหลัก</span>
                  </li>
                </ol>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-5 w-full min-h-[44px] rounded-xl border border-slate-800 bg-slate-900 py-2.5 text-sm font-medium text-slate-200 hover:bg-slate-800 cursor-pointer"
            >
              เข้าใจแล้ว
            </button>
          </div>
        </div>
      )}
    </>
  );
}
