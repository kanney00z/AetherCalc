import { useMemo } from 'react';
import QRCode from 'qrcode';

interface QrCodeSvgProps {
  value: string;
  className?: string;
  ariaLabel?: string;
  fgColor?: string;
  bgColor?: string;
}

/**
 * Generates a single-path vector SVG QR code synchronously for zero-flicker,
 * ultra-lightweight rendering without PNG base64 encoding overhead.
 */
export function QrCodeSvg({
  value,
  className = 'h-48 w-48',
  ariaLabel = 'QR Code',
  fgColor = '#090D16',
  bgColor = '#FFFFFF',
}: QrCodeSvgProps) {
  const qrData = useMemo(() => {
    if (!value) return null;
    try {
      const qr = QRCode.create(value, { errorCorrectionLevel: 'M' });
      const size = qr.modules.size;
      const data = qr.modules.data;
      const margin = 2;
      const total = size + margin * 2;

      // Consolidate all dark modules into a single SVG path string
      const parts: string[] = [];
      for (let y = 0; y < size; y++) {
        let runStart = -1;
        for (let x = 0; x <= size; x++) {
          const isDark = x < size && Boolean(data[y * size + x]);
          if (isDark && runStart === -1) {
            runStart = x;
          } else if (!isDark && runStart !== -1) {
            const len = x - runStart;
            parts.push(`M${runStart + margin},${y + margin}h${len}v1h-${len}z`);
            runStart = -1;
          }
        }
      }

      return { total, path: parts.join('') };
    } catch {
      return null;
    }
  }, [value]);

  if (!qrData) return null;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={`0 0 ${qrData.total} ${qrData.total}`}
      shapeRendering="crispEdges"
      role="img"
      aria-label={ariaLabel}
      className={className}
    >
      <rect width={qrData.total} height={qrData.total} fill={bgColor} />
      <path d={qrData.path} fill={fgColor} />
    </svg>
  );
}

/**
 * Draws crisp QR modules directly onto a 2D Canvas for instant PNG export.
 */
export function drawQrToCanvas(
  ctx: CanvasRenderingContext2D,
  value: string,
  x: number,
  y: number,
  drawSize: number,
  fgColor = '#090D16'
) {
  const qr = QRCode.create(value, { errorCorrectionLevel: 'M' });
  const size = qr.modules.size;
  const data = qr.modules.data;
  const margin = 2;
  const total = size + margin * 2;
  const cell = drawSize / total;

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(x, y, drawSize, drawSize);

  ctx.fillStyle = fgColor;
  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      if (data[row * size + col]) {
        ctx.fillRect(
          Math.floor(x + (col + margin) * cell),
          Math.floor(y + (row + margin) * cell),
          Math.ceil(cell),
          Math.ceil(cell)
        );
      }
    }
  }
}
