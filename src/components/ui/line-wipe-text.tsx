import { useEffect, useLayoutEffect, useRef, useState } from 'react';

interface LineWipeTextProps {
  text: string;
  as?: 'h1' | 'h2' | 'h3' | 'div' | 'span';
  className?: string;
  triggerKey?: number;
  color?: string;
}

/**
 * Exponential in-out easing (`expo.inOut`) matching Uberdesigner Text Motion Studio:
 * Duration: 1.1s per line, Delay: 0.1s, Stagger: 0.18s from start.
 */
function expoInOut(t: number): number {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  return t < 0.5
    ? Math.pow(2, 20 * t - 10) / 2
    : (2 - Math.pow(2, -20 * t + 10)) / 2;
}

export default function LineWipeText({
  text,
  as: Tag = 'h1',
  className = '',
  triggerKey = 0,
  color,
}: LineWipeTextProps) {
  const hostRef = useRef<HTMLElement | null>(null);
  const splitRef = useRef<HTMLSpanElement | null>(null);
  const [inViewCount, setInViewCount] = useState(0);

  // Trigger animation when element enters viewport
  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;
    let wasIntersecting = false;
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && !wasIntersecting) {
            wasIntersecting = true;
            setInViewCount((c) => c + 1);
          } else if (!entry.isIntersecting) {
            wasIntersecting = false;
          }
        }
      },
      { threshold: 0.15 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useLayoutEffect(() => {
    const host = hostRef.current;
    const splitRoot = splitRef.current;
    if (!host || !splitRoot) return;

    let rafId = 0;
    let disposed = false;
    let lineInners: HTMLSpanElement[] = [];
    let lineBars: HTMLSpanElement[] = [];
    let animStartMs = performance.now();

    const DURATION = 1.1; // seconds per line
    const HALF_DUR = DURATION * 0.5;
    const DELAY = 0.1; // seconds before first unit
    const STAGGER = 0.18; // seconds between lines

    const isReducedMotion = () =>
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const splitIntoLines = () => {
      if (disposed || !splitRoot) return;
      splitRoot.innerHTML = '';
      lineInners = [];
      lineBars = [];

      // 1. Insert word spans per explicit line break so browser wraps words naturally
      const paragraphs = text.split('\n');
      const allWordGroups: HTMLSpanElement[][] = [];

      paragraphs.forEach((para, pIdx) => {
        const pWrap = document.createElement('span');
        pWrap.style.display = 'block';
        const words = para.trim().split(/\s+/).filter(Boolean);
        const wordSpans: HTMLSpanElement[] = [];

        words.forEach((word, wIdx) => {
          const wSpan = document.createElement('span');
          wSpan.style.display = 'inline-block';
          wSpan.style.whiteSpace = 'nowrap';
          wSpan.textContent = word;
          pWrap.appendChild(wSpan);
          wordSpans.push(wSpan);
          if (wIdx < words.length - 1) {
            pWrap.appendChild(document.createTextNode(' '));
          }
        });

        splitRoot.appendChild(pWrap);
        if (wordSpans.length > 0) {
          allWordGroups.push(wordSpans);
        } else if (pIdx < paragraphs.length - 1) {
          allWordGroups.push([]);
        }
      });

      // 2. Measure offsetTop of each word span to group into visual lines
      const visualLines: string[] = [];
      allWordGroups.forEach((group) => {
        if (group.length === 0) return;
        let currentTop = group[0].offsetTop;
        let currentWords: string[] = [];
        group.forEach((wSpan) => {
          const top = wSpan.offsetTop;
          if (Math.abs(top - currentTop) > 4 && currentWords.length > 0) {
            visualLines.push(currentWords.join(' '));
            currentWords = [wSpan.textContent || ''];
            currentTop = top;
          } else {
            currentWords.push(wSpan.textContent || '');
          }
        });
        if (currentWords.length > 0) {
          visualLines.push(currentWords.join(' '));
        }
      });

      // 3. Rebuild DOM with .line > (.line-inner + .line-bar)
      splitRoot.innerHTML = '';
      const reduced = isReducedMotion();

      visualLines.forEach((lineStr) => {
        const lineEl = document.createElement('span');
        lineEl.className = 'line';
        lineEl.style.display = 'block';
        lineEl.style.position = 'relative';
        lineEl.style.width = 'fit-content';
        lineEl.style.maxWidth = '100%';
        lineEl.style.overflow = 'hidden';

        const innerEl = document.createElement('span');
        innerEl.className = 'line-inner';
        innerEl.style.display = 'block';
        innerEl.style.opacity = '0';
        innerEl.textContent = lineStr;

        const barEl = document.createElement('span');
        barEl.className = 'line-bar';
        barEl.style.position = 'absolute';
        barEl.style.left = '0';
        barEl.style.top = '0.04em';
        barEl.style.bottom = '0.04em';
        barEl.style.width = '100%';
        barEl.style.background = 'currentColor';
        barEl.style.transformOrigin = '0% 50%';
        barEl.style.transform = 'scaleX(0)';
        barEl.style.pointerEvents = 'none';
        barEl.style.willChange = 'transform';
        if (reduced) {
          barEl.style.display = 'none';
        }

        lineEl.appendChild(innerEl);
        lineEl.appendChild(barEl);
        splitRoot.appendChild(lineEl);

        lineInners.push(innerEl);
        lineBars.push(barEl);
      });
    };

    const renderAt = (elapsedSec: number) => {
      if (disposed) return;
      const reduced = isReducedMotion();
      if (reduced) {
        const op = Math.min(1, Math.max(0, (elapsedSec - DELAY) / 0.2));
        lineInners.forEach((inner) => {
          inner.style.opacity = op.toFixed(3);
        });
        lineBars.forEach((bar) => {
          bar.style.transform = 'scaleX(0)';
        });
        return;
      }

      lineInners.forEach((inner, i) => {
        const bar = lineBars[i];
        if (!bar) return;
        const start = DELAY + i * STAGGER;
        const local = elapsedSec - start;

        if (local <= 0) {
          inner.style.opacity = '0';
          bar.style.transformOrigin = '0% 50%';
          bar.style.transform = 'scaleX(0)';
        } else if (local < HALF_DUR) {
          const p = expoInOut(local / HALF_DUR);
          inner.style.opacity = '0';
          bar.style.transformOrigin = '0% 50%';
          bar.style.transform = `scaleX(${p.toFixed(4)})`;
        } else if (local < DURATION) {
          const p = expoInOut((local - HALF_DUR) / HALF_DUR);
          inner.style.opacity = '1';
          bar.style.transformOrigin = '100% 50%';
          bar.style.transform = `scaleX(${(1 - p).toFixed(4)})`;
        } else {
          inner.style.opacity = '1';
          bar.style.transformOrigin = '100% 50%';
          bar.style.transform = 'scaleX(0)';
        }
      });
    };

    const tick = (now: number) => {
      if (disposed) return;
      const elapsedSec = (now - animStartMs) / 1000;
      renderAt(elapsedSec);
      const totalDuration = DELAY + Math.max(0, lineInners.length - 1) * STAGGER + DURATION + 0.15;
      if (elapsedSec < totalDuration) {
        rafId = requestAnimationFrame(tick);
      } else {
        renderAt(totalDuration);
      }
    };

    const startAnimation = () => {
      if (disposed) return;
      cancelAnimationFrame(rafId);
      splitIntoLines();
      animStartMs = performance.now();
      renderAt(0);
      rafId = requestAnimationFrame(tick);
    };

    startAnimation();

    let lastWidth = host.clientWidth;
    const ro = new ResizeObserver(() => {
      if (disposed) return;
      const w = host.clientWidth;
      if (Math.abs(w - lastWidth) > 2) {
        lastWidth = w;
        const currentElapsed = (performance.now() - animStartMs) / 1000;
        splitIntoLines();
        renderAt(currentElapsed);
      }
    });
    ro.observe(host);

    if (document.fonts && document.fonts.ready) {
      void document.fonts.ready.then(() => {
        if (disposed) return;
        const currentElapsed = (performance.now() - animStartMs) / 1000;
        splitIntoLines();
        renderAt(currentElapsed);
      });
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [text, triggerKey, inViewCount]);

  return (
    <Tag
      ref={hostRef as React.RefObject<HTMLHeadingElement>}
      className={className}
      style={{
        fontFamily: "'Instrument Sans', system-ui, sans-serif",
        fontWeight: 500,
        letterSpacing: '-0.03em',
        lineHeight: 1.04,
        fontVariationSettings: '"wdth" 100',
        WebkitFontSmoothing: 'antialiased',
        width: 'fit-content',
        maxWidth: '100%',
        color: color || 'inherit',
      }}
    >
      <span className="sr-only">{text}</span>
      <span ref={splitRef} aria-hidden="true" className="block" />
    </Tag>
  );
}
