import { useEffect, useRef } from 'react';
import { clamp } from '../utils/portfolioLogic';
import { drawHalftoneStar } from './HalftoneStarsBackdrop';

interface StickyStarLogoProps {
  inverted: boolean;
  forceDocked?: boolean;
  onLogoClick?: () => void;
}

/**
 * Hero top-right halftone star that smoothly rolls out and shrinks into a
 * persistent rotating top-left website logo when scrolling past the landing page.
 */
export default function StickyStarLogo({
  inverted,
  forceDocked = false,
  onLogoClick,
}: StickyStarLogoProps) {
  const wrapRef = useRef<HTMLButtonElement>(null);
  const rollRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const isDockedRef = useRef(false);
  const forceDockedRef = useRef(forceDocked);
  forceDockedRef.current = forceDocked;

  useEffect(() => {
    if (canvasRef.current) {
      drawHalftoneStar(canvasRef.current, 620, inverted);
    }
  }, [inverted]);

  useEffect(() => {
    let raf = 0;
    let curProgress = -1;
    let lastForce = forceDockedRef.current;

    const onResize = () => {
      curProgress = -1;
    };
    window.addEventListener('resize', onResize);

    const update = () => {
      const wrap = wrapRef.current;
      const roll = rollRef.current;
      if (!wrap || !roll) return;

      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const span = Math.max(220, vh * 0.56);
      const raw = forceDockedRef.current ? 1 : clamp(window.scrollY / span, 0, 1);
      // Smooth cubic in-out roll curve
      const p = raw < 0.5 ? 2 * raw * raw : 1 - Math.pow(-2 * raw + 2, 2) / 2;

      if (Math.abs(p - curProgress) > 0.0001 || curProgress < 0 || lastForce !== forceDockedRef.current) {
        curProgress = p;
        lastForce = forceDockedRef.current;

        // Hero top-right star size & center matching original (-right-[14vw] -top-[18vw], 44vw clamped 300..640)
        const heroSize = clamp(vw * 0.44, 300, 640);
        const heroCx = vw + vw * 0.14 - heroSize / 2;
        const heroCy = -vw * 0.18 + heroSize / 2;

        // Docked top-left logo size & center
        const logoSize = vw < 640 ? 44 : 52;
        const logoCx = (vw < 640 ? 18 : 28) + logoSize / 2;
        const logoCy = (vw < 640 ? 14 : 18) + logoSize / 2;

        // Slight parabolic arc as it rolls across to the top-left corner
        const cx = heroCx + (logoCx - heroCx) * p;
        const cy = heroCy + (logoCy - heroCy) * p + Math.sin(p * Math.PI) * 28;
        const size = heroSize + (logoSize - heroSize) * p;
        const scale = size / heroSize;

        wrap.style.width = `${heroSize}px`;
        wrap.style.height = `${heroSize}px`;
        wrap.style.transform = `translate3d(${(cx - heroSize / 2).toFixed(2)}px, ${(cy - heroSize / 2).toFixed(2)}px, 0) scale(${scale.toFixed(4)})`;

        // Counter-clockwise roll as it travels from right to left + resting tilt
        const rollAngle = 18 - p * 378;
        roll.style.transform = `rotate(${rollAngle.toFixed(2)}deg)`;

        const docked = p > 0.72;
        if (docked !== isDockedRef.current) {
          isDockedRef.current = docked;
          wrap.style.pointerEvents = docked ? 'auto' : 'none';
          wrap.style.cursor = docked ? 'pointer' : 'default';
          wrap.setAttribute('aria-hidden', docked ? 'false' : 'true');
          wrap.tabIndex = docked ? 0 : -1;
        }
      }

      raf = requestAnimationFrame(update);
    };

    raf = requestAnimationFrame(update);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
    };
  }, []);

  const handleClick = () => {
    if (!isDockedRef.current && !forceDockedRef.current) return;
    if (onLogoClick) {
      onLogoClick();
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  return (
    <button
      ref={wrapRef}
      type="button"
      onClick={handleClick}
      aria-label="Scroll back to top"
      title="Back to top"
      tabIndex={-1}
      className={`fixed left-0 top-0 z-30 border-0 bg-transparent p-0 focus-visible:outline-2 focus-visible:outline-offset-4 ${
        inverted ? 'focus-visible:outline-[#09090b]' : 'focus-visible:outline-white'
      }`}
      style={{
        transformOrigin: '50% 50%',
        willChange: 'transform',
        pointerEvents: 'none',
      }}
    >
      <div ref={rollRef} className="h-full w-full" style={{ willChange: 'transform' }}>
        <canvas
          ref={canvasRef}
          className="star-spin-cw block h-full w-full"
          style={{ willChange: 'transform' }}
        />
      </div>
    </button>
  );
}
