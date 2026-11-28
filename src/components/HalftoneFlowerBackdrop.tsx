import { useEffect, useRef } from 'react';

interface HalftoneFlowerBackdropProps {
  inverted: boolean;
}

/**
 * Generates the large rotating dot-matrix 5-lobe flower/starburst halftone backdrop
 * displayed behind the 3D PSP showcase.
 */
function drawHalftoneFlower(canvas: HTMLCanvasElement, size: number, inverted: boolean) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = size * dpr;
  canvas.height = size * dpr;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, size, size);

  const cx = size / 2;
  const cy = size / 2;
  const maxR = size * 0.46;
  const fg = inverted ? '#09090b' : '#ffffff';

  const spacing = Math.max(9, size / 66);
  const dotBaseR = spacing * 0.34;

  // 5-petal star-flower envelope matching the dot-matrix silhouette behind the PSP
  for (let y = spacing / 2; y < size; y += spacing) {
    for (let x = spacing / 2; x < size; x += spacing) {
      const dx = x - cx;
      const dy = y - cy;
      const dist = Math.hypot(dx, dy);
      if (dist > maxR) continue;

      const angle = Math.atan2(dy, dx) + Math.PI / 2;
      const sector = ((angle % ((Math.PI * 2) / 5)) + (Math.PI * 2) / 5) % ((Math.PI * 2) / 5);
      const halfSector = Math.PI / 5;
      const t = Math.abs(sector - halfSector) / halfSector; // 1 at petal tip, 0 at valley
      const lobeR = maxR * (0.48 + 0.52 * Math.pow(t, 0.85));

      const normDist = dist / lobeR;
      if (normDist <= 1.0) {
        // Subtle radial dot taper near outer contour edge
        const edgeFade = normDist > 0.78 ? 1 - (normDist - 0.78) / 0.24 : 1;
        const r = dotBaseR * Math.max(0.28, Math.pow(Math.max(0, edgeFade), 0.55));
        if (r > 0.6) {
          ctx.fillStyle = fg;
          ctx.globalAlpha = normDist > 0.84 ? Math.max(0.35, edgeFade) : 0.92;
          ctx.fillRect(x - r, y - r, r * 2, r * 2);
        }
      }
    }
  }
  ctx.globalAlpha = 1;
}

export default function HalftoneFlowerBackdrop({ inverted }: HalftoneFlowerBackdropProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (canvasRef.current) {
      drawHalftoneFlower(canvasRef.current, 680, inverted);
    }
  }, [inverted]);

  return (
    <div
      className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden"
      aria-hidden="true"
    >
      <div className="h-[min(86vw,700px)] w-[min(86vw,700px)]">
        <canvas
          ref={canvasRef}
          className="star-spin-cw block h-full w-full opacity-85"
          style={{ willChange: 'transform' }}
        />
      </div>
    </div>
  );
}
