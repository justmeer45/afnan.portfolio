import { useEffect, useRef } from 'react';

interface HalftoneStarsBackdropProps {
  inverted: boolean;
  variant?: 'hero' | 'section' | 'showcase';
}

/**
 * Generates a high-resolution nested 5-point halftone star canvas matching the
 * editorial pop-art dot-matrix stars and vector anchor paths from the reference.
 */
export function drawHalftoneStar(
  canvas: HTMLCanvasElement,
  size: number,
  inverted: boolean,
) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = size * dpr;
  canvas.height = size * dpr;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, size, size);

  const cx = size / 2;
  const cy = size / 2;
  const maxR = size * 0.47;
  const fg = inverted ? '#09090b' : '#ffffff';
  const bg = inverted ? '#f4f4f6' : '#000000';

  const buildStarPath = (
    targetCtx: CanvasRenderingContext2D,
    outerR: number,
    innerRatio = 0.37,
    rotOffset = -Math.PI / 2,
  ) => {
    targetCtx.beginPath();
    const pts = 5;
    for (let i = 0; i < pts * 2; i++) {
      const isOuter = i % 2 === 0;
      const asym = isOuter ? 1 + (i === 2 ? 0.08 : i === 6 ? -0.05 : 0) : 1;
      const r = (isOuter ? outerR : outerR * innerRatio) * asym;
      const angle = rotOffset + (i * Math.PI) / pts;
      const x = cx + Math.cos(angle) * r;
      const y = cy + Math.sin(angle) * r;
      if (i === 0) targetCtx.moveTo(x, y);
      else targetCtx.lineTo(x, y);
    }
    targetCtx.closePath();
  };

  const getStarNormalizedDist = (x: number, y: number): number => {
    const dx = x - cx;
    const dy = y - cy;
    const dist = Math.hypot(dx, dy);
    const angle = Math.atan2(dy, dx);
    const a = angle + Math.PI / 2;
    const sector = ((a % ((Math.PI * 2) / 5)) + (Math.PI * 2) / 5) % ((Math.PI * 2) / 5);
    const halfSector = Math.PI / 5;
    const t = Math.abs(sector - halfSector) / halfSector;
    const contourFactor = 0.37 + 0.63 * Math.pow(t, 1.45);
    return dist / (maxR * contourFactor);
  };

  // 1. Outer halftone dot-matrix field
  const spacing = Math.max(6, size / 74);
  ctx.fillStyle = fg;
  for (let y = spacing / 2; y < size; y += spacing) {
    for (let x = spacing / 2; x < size; x += spacing) {
      const nDist = getStarNormalizedDist(x, y);
      if (nDist <= 1.03 && nDist >= 0.44) {
        const strength = Math.max(0, 1 - (nDist - 0.44) / 0.6);
        const dotR = spacing * 0.48 * Math.pow(strength, 0.78);
        if (dotR > 0.45) {
          ctx.beginPath();
          ctx.arc(x, y, dotR, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  // 2. Solid middle star body
  ctx.save();
  buildStarPath(ctx, maxR * 0.56, 0.38);
  ctx.fillStyle = fg;
  ctx.fill();
  ctx.restore();

  // 3. Inner negative halftone ring
  ctx.save();
  buildStarPath(ctx, maxR * 0.54, 0.38);
  ctx.clip();
  ctx.fillStyle = bg;
  for (let y = spacing / 2; y < size; y += spacing) {
    for (let x = spacing / 2; x < size; x += spacing) {
      const nDist = getStarNormalizedDist(x, y);
      if (nDist <= 0.48 && nDist >= 0.2) {
        const strength = Math.max(0, 1 - Math.abs(nDist - 0.33) / 0.16);
        const dotR = spacing * 0.45 * strength;
        if (dotR > 0.45) {
          ctx.beginPath();
          ctx.arc(x, y, dotR, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }
  ctx.restore();

  // 4. Crisp solid inner core star
  ctx.save();
  buildStarPath(ctx, maxR * 0.25, 0.4);
  ctx.fillStyle = fg;
  ctx.fill();
  ctx.restore();

  // 5. Dashed vector path & anchor square points
  ctx.save();
  buildStarPath(ctx, maxR * 0.99, 0.37);
  ctx.setLineDash([4, 5]);
  ctx.lineWidth = 0.85;
  ctx.strokeStyle = inverted ? 'rgba(9,9,11,0.32)' : 'rgba(255,255,255,0.34)';
  ctx.stroke();

  ctx.setLineDash([]);
  const pts = 5;
  for (let i = 0; i < pts * 2; i++) {
    const isOuter = i % 2 === 0;
    const asym = isOuter ? 1 + (i === 2 ? 0.08 : i === 6 ? -0.05 : 0) : 1;
    const r = (isOuter ? maxR * 0.99 : maxR * 0.99 * 0.37) * asym;
    const angle = -Math.PI / 2 + (i * Math.PI) / pts;
    const vx = cx + Math.cos(angle) * r;
    const vy = cy + Math.sin(angle) * r;
    ctx.fillStyle = bg;
    ctx.strokeStyle = inverted ? 'rgba(9,9,11,0.55)' : 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 0.9;
    ctx.fillRect(vx - 2.2, vy - 2.2, 4.4, 4.4);
    ctx.strokeRect(vx - 2.2, vy - 2.2, 4.4, 4.4);
  }
  ctx.restore();
}

export default function HalftoneStarsBackdrop({
  inverted,
  variant = 'hero',
}: HalftoneStarsBackdropProps) {
  const rightStarRef = useRef<HTMLCanvasElement>(null);
  const leftStarRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (rightStarRef.current) {
      drawHalftoneStar(rightStarRef.current, 620, inverted);
    }
    if (leftStarRef.current) {
      drawHalftoneStar(leftStarRef.current, 620, inverted);
    }
  }, [inverted, variant]);

  const strokeColor = inverted ? 'rgba(9,9,11,0.28)' : 'rgba(255,255,255,0.28)';
  const faintStroke = inverted ? 'rgba(9,9,11,0.16)' : 'rgba(255,255,255,0.16)';

  return (
    <div
      className="pointer-events-none absolute inset-0 z-0 overflow-hidden"
      aria-hidden="true"
    >
      {/* Right-side rotating halftone star (hero top-right is handled by StickyStarLogo) */}
      {variant !== 'hero' && (
        <div
          className={`absolute -right-[14vw] ${
            variant === 'showcase'
              ? '-top-[14vw] h-[34vw] w-[34vw] min-h-[220px] min-w-[220px] max-h-[480px] max-w-[480px] opacity-75'
              : '-top-[16vw] h-[40vw] w-[40vw] min-h-[260px] min-w-[260px] max-h-[560px] max-w-[560px] opacity-85'
          }`}
          style={{ transform: 'rotate(18deg)' }}
        >
          <canvas
            ref={rightStarRef}
            className="star-spin-cw block h-full w-full"
            style={{ willChange: 'transform' }}
          />
        </div>
      )}

      {/* Left-side rotating halftone star */}
      <div
        className={`absolute -left-[12vw] ${
          variant === 'hero'
            ? '-bottom-[19vw] h-[46vw] w-[46vw] min-h-[320px] min-w-[320px] max-h-[660px] max-w-[660px]'
            : variant === 'showcase'
              ? '-bottom-[15vw] h-[36vw] w-[36vw] min-h-[220px] min-w-[220px] max-h-[500px] max-w-[500px] opacity-75'
              : '-bottom-[17vw] h-[40vw] w-[40vw] min-h-[260px] min-w-[260px] max-h-[560px] max-w-[560px] opacity-85'
        }`}
        style={{ transform: 'rotate(-24deg)' }}
      >
        <canvas
          ref={leftStarRef}
          className="star-spin-ccw block h-full w-full"
          style={{ willChange: 'transform' }}
        />
      </div>

      {/* Technical Vector Reticles & Crosshair Lines (Hero + subtle marks in lower sections) */}
      {variant === 'hero' && (
        <svg
          className="absolute inset-0 h-full w-full"
          viewBox="0 0 1440 900"
          preserveAspectRatio="xMidYMid slice"
          fill="none"
        >
          <line x1="150" y1="262" x2="242" y2="188" stroke={faintStroke} strokeWidth="0.8" />
          <g transform="translate(150, 262)">
            <rect x="-3" y="-3" width="6" height="6" stroke={strokeColor} strokeWidth="0.9" />
            <line x1="-6" y1="0" x2="6" y2="0" stroke={strokeColor} strokeWidth="0.7" />
            <line x1="0" y1="-6" x2="0" y2="6" stroke={strokeColor} strokeWidth="0.7" />
          </g>
          <g transform="translate(242, 188)">
            <rect x="-3" y="-3" width="6" height="6" stroke={strokeColor} strokeWidth="0.9" />
            <line x1="-6" y1="0" x2="6" y2="0" stroke={strokeColor} strokeWidth="0.7" />
            <line x1="0" y1="-6" x2="0" y2="6" stroke={strokeColor} strokeWidth="0.7" />
          </g>

          <line x1="1324" y1="510" x2="1338" y2="758" stroke={faintStroke} strokeWidth="0.8" />
          <g transform="translate(1324, 510)">
            <rect x="-3" y="-3" width="6" height="6" stroke={strokeColor} strokeWidth="0.9" />
            <line x1="-6" y1="0" x2="6" y2="0" stroke={strokeColor} strokeWidth="0.7" />
            <line x1="0" y1="-6" x2="0" y2="6" stroke={strokeColor} strokeWidth="0.7" />
          </g>
          <g transform="translate(1338, 758)">
            <rect x="-3" y="-3" width="6" height="6" stroke={strokeColor} strokeWidth="0.9" />
            <line x1="-6" y1="0" x2="6" y2="0" stroke={strokeColor} strokeWidth="0.7" />
            <line x1="0" y1="-6" x2="0" y2="6" stroke={strokeColor} strokeWidth="0.7" />
          </g>

          <polyline points="378,318 392,312 398,326" stroke={strokeColor} strokeWidth="0.9" />
          <polyline points="1202,630 1214,640 1226,630" stroke={faintStroke} strokeWidth="0.9" />
          <polyline points="614,820 628,832 638,816" stroke={strokeColor} strokeWidth="0.9" />
          <line x1="718" y1="818" x2="718" y2="870" stroke={faintStroke} strokeWidth="0.9" />

          <g transform="translate(1006, 94)">
            <line x1="-12" y1="0" x2="12" y2="0" stroke={faintStroke} strokeWidth="0.9" />
            <line x1="0" y1="-12" x2="0" y2="12" stroke={faintStroke} strokeWidth="0.9" />
          </g>

          <g stroke={faintStroke} strokeWidth="0.9">
            <polyline points="898,810 908,820 898,830" />
            <polyline points="908,810 918,820 908,830" />
            <polyline points="918,810 928,820 918,830" />
          </g>
        </svg>
      )}
    </div>
  );
}
