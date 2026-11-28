import { useEffect, useRef } from 'react';
import { clamp, eIO, eO, lerp, mj, seg, sst } from '../../lib/transferCard/math';
import { createScene } from '../../lib/transferCard/scene';
import s from './TransferSkillCard.module.css';

export type SkillSubpage = 'creative-art' | 'my-cat' | 'books-read';

interface TransferSkillCardProps {
  variant: 'creative' | 'soft';
  onNavigate: (page: SkillSubpage) => void;
}

const LOOP = 10;
const TOP = 128;
const BOT = 312;
const TH = 168;
const K0 = 6;
const K1 = 616 - 68 - 6;

const ARROW = 'M6 13h14M14 7l6 6-6 6';
const CHECK = 'M7 13.5l4.5 4.5 8.5-10';

function half(h: number) {
  return {
    drag: [0.9 + h, 1.9 + h] as [number, number],
    flow: [1.95 + h, 3.15 + h] as [number, number],
    ok: [3.1 + h, 3.6 + h] as [number, number],
    reset: [3.65 + h, 4.05 + h] as [number, number],
    swap: [4.15 + h, 4.95 + h] as [number, number],
  };
}

const H0 = half(0);
const H1 = half(5);

function PenSparkIcon() {
  return (
    <svg width="28" height="28" viewBox="0 0 30 30" fill="none">
      <path
        d="M6 24l4.5-1 12-12a2.5 2.5 0 0 0-3.5-3.5l-12 12L6 24z"
        stroke="#ffffff"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M16.5 9.5l4 4" stroke="#d4d4d8" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function EyeFrameIcon() {
  return (
    <svg width="28" height="28" viewBox="0 0 30 30" fill="none">
      <rect x="4" y="5" width="22" height="20" rx="5" stroke="#ffffff" strokeWidth="2" />
      <circle cx="15" cy="15" r="4.5" stroke="#e4e4e7" strokeWidth="2" />
      <circle cx="15" cy="15" r="1.6" fill="#ffffff" />
    </svg>
  );
}

export function TransferSkillCard({ variant, onNavigate }: TransferSkillCardProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const scalerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const timeOffsetRef = useRef(variant === 'soft' ? 2.5 : 0);

  useEffect(() => {
    const host = hostRef.current;
    const scaler = scalerRef.current;
    const canvas = canvasRef.current;
    if (!host || !scaler || !canvas) return;

    const one = <T extends Element>(name: string) => scaler.querySelector<T>(`[data-part="${name}"]`);

    const tileA = one<HTMLElement>('tile-a');
    const tileB = one<HTMLElement>('tile-b');
    const labelA = one<HTMLElement>('label-a');
    const labelB = one<HTMLElement>('label-b');
    const swapIcon = one<SVGElement>('swap-icon');
    const swap = one<HTMLElement>('swap');
    const rim = one<HTMLElement>('rim');
    const knob = one<HTMLElement>('knob');
    const knobPath = one<SVGPathElement>('knob-path');
    const sliderText = one<HTMLElement>('slider-text');
    const chevrons = [...scaler.querySelectorAll<SVGElement>('[data-part="chevron"]')];

    if (!tileA || !tileB || !labelA || !labelB || !swapIcon || !swap || !rim) return;

    const scene = createScene(canvas);

    const fit = () => {
      const w = host.clientWidth || 684;
      const sScale = w / 684;
      scaler.style.transform = `scale(${sScale})`;
    };
    const ro = new ResizeObserver(fit);
    ro.observe(host);
    fit();

    const defaultLabel = variant === 'creative' ? 'creative and art' : 'soft skills';
    const activeLabel = variant === 'creative' ? 'OPENING...' : 'ACTIVE';
    const capTop = variant === 'creative' ? '01 · PRIMARY' : '01 · CONVERSATION';
    const capBot = variant === 'creative' ? '02 · ANALYSIS' : '02 · OBSESSIONS';

    const render = (t: number) => {
      const H = t < 5 ? H0 : H1;
      const h = t < 5 ? 0 : 1;

      const dr = eIO(seg(t, H.drag[0], H.drag[1]));
      const fl = mj(seg(t, H.flow[0], H.flow[1]));
      const okv = sst(H.ok[0], H.ok[1], t);
      const rs = eIO(seg(t, H.reset[0], H.reset[1]));
      const sw = eIO(seg(t, H.swap[0], H.swap[1]));

      const mainTop = h === 0;
      const yTop = lerp(TOP, BOT, sw);
      const yBot = lerp(BOT, TOP, sw);
      const yMain = mainTop ? yTop : yBot;
      const ySav = mainTop ? yBot : yTop;

      tileA.style.transform = `translate(0px,${yMain.toFixed(2)}px) scale(${1 - 0.03 * Math.sin(Math.PI * sw)})`;
      tileB.style.transform = `translate(0px,${ySav.toFixed(2)}px) scale(${1 - 0.03 * Math.sin(Math.PI * sw)})`;

      const k = Math.sin(Math.PI * sw);
      const back = mainTop ? tileA : tileB;
      const front = mainTop ? tileB : tileA;
      back.style.transform += ` scale(${1 - 0.05 * k})`;
      back.style.opacity = String(1 - 0.45 * k);
      back.style.filter = k > 0.02 ? `blur(${(5 * k).toFixed(2)}px)` : 'none';
      front.style.transform += ` scale(${1 + 0.03 * k})`;
      front.style.opacity = '1';
      front.style.filter = 'none';
      back.style.zIndex = '2';
      front.style.zIndex = '3';

      const aFrom = mainTop ? sw < 0.5 : sw >= 0.5;
      labelA.textContent = aFrom ? capTop : capBot;
      labelB.textContent = aFrom ? capBot : capTop;
      swapIcon.style.transform = `rotate(${180 * (h + sw)}deg)`;

      const sendY = TOP + TH / 2;
      const recvY = BOT + TH / 2;
      const wSend = 1 - fl * 0.85;
      const wRecv = fl;
      const aY = sendY;
      const bY = lerp(recvY, sendY, sw);
      const stream = Math.sin(Math.PI * clamp(fl * 1.05)) * (fl > 0 ? 1 : 0) + 0.25 * dr * (1 - fl);

      const lag = eIO(seg(t, H.drag[0] + 0.06, H.drag[1] + 0.06));
      const kxx = rs > 0 ? lerp(K1, K0, eO(rs)) : lerp(K0, K1, lag);
      const land = Math.sin(Math.PI * seg(t, H.drag[1], H.drag[1] + 0.28)) * (1 - rs);
      const sq = 1 + 0.06 * land;
      const grab = sst(H.drag[0] - 0.05, H.drag[0] + 0.1, t) * (1 - sst(H.drag[1], H.drag[1] + 0.15, t));

      if (knob && knobPath && sliderText) {
        knob.style.transform = `translate(${kxx.toFixed(2)}px,6px) scale(${(sq * (1 + 0.05 * grab)).toFixed(3)},${((1 - 0.05 * land) * (1 + 0.05 * grab)).toFixed(3)})`;
        knob.style.boxShadow = `0 6px 18px rgba(0,0,0,.5),0 0 ${(24 + 40 * grab + 30 * land).toFixed(0)}px rgba(255,255,255,${(0.38 + 0.35 * grab).toFixed(2)})`;
        const sent = okv * (1 - rs);
        sliderText.textContent = sent > 0.5 ? activeLabel : defaultLabel;
        sliderText.style.opacity = String(sent > 0.5 ? sent : Math.max(0.85 - clamp(dr * 0.4), rs));

        const ar = seg(t, H.drag[1] - 0.1, H.drag[1] + 0.15) * (1 - rs);
        const ck = eO(seg(t, H.ok[0], H.ok[0] + 0.35)) * (1 - sst(H.reset[0], H.reset[0] + 0.2, t));
        if (ck > 0) {
          knobPath.setAttribute('d', CHECK);
          knobPath.style.strokeDasharray = '22';
          knobPath.style.strokeDashoffset = (22 * (1 - ck)).toFixed(2);
          knobPath.style.transform = 'none';
          knobPath.style.opacity = '1';
        } else {
          knobPath.setAttribute('d', ARROW);
          knobPath.style.strokeDasharray = 'none';
          knobPath.style.strokeDashoffset = '0';
          knobPath.style.transform = `translate(${(10 * ar).toFixed(2)}px,0)`;
          knobPath.style.opacity = String(1 - ar);
        }

        const idle = 1 - clamp(dr * 3) * (1 - rs);
        chevrons.forEach((c, i) => {
          const w = 0.35 + 0.65 * Math.max(0, Math.sin(2 * Math.PI * (t * 1.2 - i * 0.18)));
          c.style.opacity = (w * idle * (1 - sent) * 0.7).toFixed(3);
        });
      }

      scene?.draw({
        uA: [aY + (sw > 0 ? lerp(0, BOT - TOP, sw) : 0), wSend * (1 - sw)],
        uB: [bY, lerp(wRecv, 1, sw) * (fl > 0 || sw > 0 ? 1 : 0)],
        uH: lerp(sendY + 60 * dr, recvY, fl),
        uS: stream,
        uT: t,
        uG: 1 + 0.25 * Math.sin(((2 * Math.PI * t) / LOOP) * 2) * 0.3 + 0.15 * dr,
        uK: 32 + kxx + 34,
        uKa: variant === 'creative' ? clamp(dr * 2) * (1 - eO(rs)) : 0,
      });

      rim.style.boxShadow = `0 0 ${(110 + 70 * stream).toFixed(0)}px rgba(255,255,255,${(0.12 + 0.16 * stream).toFixed(3)}),0 40px 100px rgba(0,0,0,.65)`;
      const tt = t - h * 5;
      swap.style.transform = `scale(${tt > 4.1 && tt < 4.22 ? 0.92 : 1})`;
    };

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let raf = 0;
    let disposed = false;
    const t0 = performance.now();

    if (reduced) {
      render(2.6);
    } else {
      const tick = (now: number) => {
        if (disposed) return;
        const t = ((((now - t0) / 1000 + timeOffsetRef.current) % LOOP) + LOOP) % LOOP;
        render(t);
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      scene?.dispose();
    };
  }, [variant]);

  const handleManualSwap = () => {
    // Jump timeline directly to the swap beat so clicking the swap button swaps the tiles immediately
    timeOffsetRef.current = (timeOffsetRef.current + 4.15) % LOOP;
  };

  const isCreative = variant === 'creative';

  return (
    <div className={s.host} ref={hostRef}>
      <div className={s.scaler} ref={scalerRef}>
        <div className={s.rim} data-part="rim">
          <div className={s.card}>
            <canvas className={s.canvas} ref={canvasRef} width={1360} height={1520} />

            {/* Top Header */}
            <div className={s.title}>{isCreative ? 'creative and art' : 'soft skills'}</div>
            <div className={`${s.cap} ${s.currency}`}>{isCreative ? '03 SKILLS' : 'OFF SCREEN'}</div>

            {/* Tile A */}
            <div className={s.tile} data-part="tile-a">
              <div className={`${s.cap} ${s.label}`} data-part="label-a">
                {isCreative ? '01 · PRIMARY' : '01 · CONVERSATION'}
              </div>
              <div className={s.name}>{isCreative ? 'Visual Craft · 01' : 'Late-Night Sessions · 01'}</div>
              <div className={s.balance} title={isCreative ? 'Sketching' : 'Yapping about music ,'}>
                {isCreative ? 'Sketching' : 'Yapping about music ,'}
              </div>
              <div className={s.icon}>
                <PenSparkIcon />
              </div>
            </div>

            {/* Tile B */}
            <div className={s.tile} data-part="tile-b">
              <div className={`${s.cap} ${s.label}`} data-part="label-b">
                {isCreative ? '02 · ANALYSIS' : '02 · OBSESSIONS'}
              </div>
              <div className={s.name}>{isCreative ? 'Critique & Form · 02' : 'Stray Cats & Theories · 02'}</div>
              <div className={s.balance} title={isCreative ? 'Art & Visual Analysis' : 'cats & philosophy'}>
                {isCreative ? 'Art & Visual Analysis' : 'cats & philosophy'}
              </div>
              <div className={s.icon}>
                <EyeFrameIcon />
              </div>
            </div>

            {/* Interactive Swap Button */}
            <button
              type="button"
              className={s.swap}
              data-part="swap"
              onClick={handleManualSwap}
              aria-label="Swap skill tiles"
              title="Click to swap tiles"
            >
              <svg
                data-part="swap-icon"
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                stroke="#ffffff"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M8 4v15M4 15l4 4 4-4M16 20V5M12 9l4-4 4 4" />
              </svg>
            </button>

            {/* 3rd Skill / Summary Display Row */}
            <div className={s.amount}>
              <div className={s.cap}>{isCreative ? '03 · CURATION & VIBE' : 'FULL CAPABILITY'}</div>
              <div className={s.amountValue}>
                {isCreative ? 'can yap on music and shi...' : 'Yapping about music , cats & philosophy'}
              </div>
            </div>
            <div className={`${s.cap} ${s.fee}`}>
              {isCreative ? '3+ HRS' : 'NON-STOP'}
              <br />
              <span className={s.feeNote}>{isCreative ? 'Instant' : 'Always on'}</span>
            </div>

            {/* Bottom Interactive Action Button(s) */}
            {isCreative ? (
              <button
                type="button"
                className={s.slider}
                onClick={() => onNavigate('creative-art')}
                aria-label="Open Creative and Art showcase page"
              >
                <div className={s.sliderText} data-part="slider-text">
                  creative and art
                </div>
                <div className={s.chevrons}>
                  {[0, 1, 2].map((i) => (
                    <svg key={i} data-part="chevron" width="14" height="24">
                      <path
                        d="M4 5l7 7-7 7"
                        fill="none"
                        stroke="#ffffff"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  ))}
                </div>
                <div className={s.knob} data-part="knob">
                  <svg
                    width="26"
                    height="26"
                    viewBox="0 0 26 26"
                    fill="none"
                    stroke="#09090b"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path data-part="knob-path" d="M6 13h14M14 7l6 6-6 6" />
                  </svg>
                </div>
              </button>
            ) : (
              <div className={s.dualBtns}>
                <button
                  type="button"
                  className={s.pillBtn}
                  onClick={() => onNavigate('my-cat')}
                  aria-label="Open My Cat page"
                >
                  <span className={s.miniKnob}>
                    <svg
                      width="22"
                      height="22"
                      viewBox="0 0 26 26"
                      fill="none"
                      stroke="#09090b"
                      strokeWidth="2.4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d={ARROW} />
                    </svg>
                  </span>
                  <span className={s.pillLabel}>my cat</span>
                </button>

                <button
                  type="button"
                  className={s.pillBtn}
                  onClick={() => onNavigate('books-read')}
                  aria-label="Open Books I Have Read page"
                >
                  <span className={s.miniKnob}>
                    <svg
                      width="22"
                      height="22"
                      viewBox="0 0 26 26"
                      fill="none"
                      stroke="#09090b"
                      strokeWidth="2.4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d={ARROW} />
                    </svg>
                  </span>
                  <span className={s.pillLabel}>books i have read</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
