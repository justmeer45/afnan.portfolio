import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { KEYS, TEXT, TRACKS, type TrackKey } from '../../lib/recordIsland/content';
import { fontsIn } from '../../lib/recordIsland/fonts';
import {
  ARM_LIFT,
  ARM_PIVOT,
  LIFTED,
  MIN_H,
  OPEN_R,
  P,
  PH,
  PILL_H,
  PILL_R,
  PILL_REC,
  PILL_W,
  PW,
  RD,
  RING_PULSE,
  RING_R,
  SLOT_L,
  SLOT_R,
  STAGE,
  THUMB,
  rowY,
  thumbC,
} from '../../lib/recordIsland/layout';
import { clamp, ein, eout, lerp, seg, spring } from '../../lib/recordIsland/math';
import { ROW_LIFT_TINT, ROW_TINT, SHADOW } from '../../lib/recordIsland/palette';
import { drawDisc, type DiscStyle } from '../../lib/recordIsland/patterns';
import { musicPlayer } from '../../utils/musicPlayer';
import { Disc } from './Disc';
import { Eq } from './Eq';
import { QueueRow } from './QueueRow';
import { Tonearm } from './Tonearm';
import s from './RecordIsland.module.css';

const HALF = RD / 2;
const W_SPIN = 190;
const MAX_K = 3;

type El = HTMLElement;

function eqH(t: number, n: number, active: boolean) {
  if (!active) return 0.26;
  return 0.3 + 0.7 * Math.abs(Math.sin(t * (5.1 + n * 1.7) + n * 1.3) * Math.cos(t * (2.3 + n * 0.9) + n));
}

function placeDisc(el: El, x: number, y: number, size: number, ang: number, op = 1) {
  el.style.left = x - HALF + 'px';
  el.style.top = y - HALF + 'px';
  el.style.transform = `scale(${size / RD})`;
  el.style.opacity = String(op);
  (el.firstElementChild as El).style.transform = `rotate(${ang}deg)`;
  el.style.display = op <= 0.001 ? 'none' : 'block';
}

interface SwapAnim {
  kind: 'drop' | 'swipe';
  fromKey: TrackKey;
  toKey: TrackKey;
  startMs: number;
  durationMs: number;
  startX: number;
  startY: number;
  startSize: number;
  dir: number; // -1 swipe left, +1 swipe right
}

interface DragRowState {
  key: TrackKey;
  slotIndex: number;
  pointerId: number;
  startClientX: number;
  startClientY: number;
  panelX: number;
  panelY: number;
  active: boolean;
}

interface SwipePlatterState {
  pointerId: number;
  startClientX: number;
  startClientY: number;
  dx: number;
  active: boolean;
}

export function RecordIsland({ inverted }: { inverted: boolean }) {
  const stageRef = useRef<HTMLDivElement>(null);
  const [isOpen, setIsOpen] = useState(false);

  const isOpenRef = useRef(false);
  const openValRef = useRef(0);
  const openTargetRef = useRef(0);
  const openAnimStartRef = useRef<number | null>(null);
  const openStartValRef = useRef(0);

  const stageScaleRef = useRef(1);
  const dragRowRef = useRef<DragRowState | null>(null);
  const swipeRef = useRef<SwipePlatterState | null>(null);
  const swapAnimRef = useRef<SwapAnim | null>(null);

  const setOpenState = useCallback((nextOpen: boolean) => {
    if (isOpenRef.current === nextOpen) return;
    isOpenRef.current = nextOpen;
    setIsOpen(nextOpen);
    openTargetRef.current = nextOpen ? 1 : 0;
    openStartValRef.current = openValRef.current;
    openAnimStartRef.current = performance.now();
  }, []);

  // Close when clicking outside the island or pressing Escape
  useEffect(() => {
    const onDocPointerDown = (e: PointerEvent) => {
      if (!isOpenRef.current || !stageRef.current) return;
      const islandEl = stageRef.current.querySelector('[data-part="island"]');
      if (islandEl && !islandEl.contains(e.target as Node)) {
        setOpenState(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpenRef.current) {
        setOpenState(false);
      }
    };
    window.addEventListener('pointerdown', onDocPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onDocPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [setOpenState]);

  const toPanelCoords = useCallback((clientX: number, clientY: number): [number, number] => {
    const stageEl = stageRef.current;
    if (!stageEl) return [P[0], P[1]];
    const innerEl = stageEl.querySelector('[data-part="inner"]') as HTMLElement | null;
    if (!innerEl) return [P[0], P[1]];
    const rect = innerEl.getBoundingClientRect();
    const scale = stageScaleRef.current || 1;
    return [(clientX - rect.left) / scale, (clientY - rect.top) / scale];
  }, []);

  const triggerRowSwap = useCallback(
    (targetKey: TrackKey, startX: number, startY: number, startSize: number) => {
      const snap = musicPlayer.getSnapshot();
      const fromKey = snap.currentKey;
      if (fromKey === targetKey) {
        musicPlayer.toggle();
        return;
      }
      if (!TRACKS[targetKey].src) return;

      swapAnimRef.current = {
        kind: 'drop',
        fromKey,
        toKey: targetKey,
        startMs: performance.now(),
        durationMs: 680,
        startX,
        startY,
        startSize,
        dir: -1,
      };
      musicPlayer.selectTrack(targetKey, true);
    },
    [],
  );

  const triggerSwipeSwap = useCallback((dir: number, startDx: number) => {
    const snap = musicPlayer.getSnapshot();
    const fromKey = snap.currentKey;
    const toKey = dir < 0 ? musicPlayer.nextTrack(true) : musicPlayer.prevTrack(true);
    if (toKey === fromKey) return;
    swapAnimRef.current = {
      kind: 'swipe',
      fromKey,
      toKey,
      startMs: performance.now(),
      durationMs: 650,
      startX: P[0] + startDx,
      startY: P[1],
      startSize: RD,
      dir,
    };
  }, []);

  const handleRowPointerDown = useCallback(
    (key: TrackKey, e: ReactPointerEvent<HTMLDivElement>) => {
      if (!isOpenRef.current) return;
      e.stopPropagation();
      const snap = musicPlayer.getSnapshot();
      const slotIndex = snap.queue.indexOf(key);
      const [px, py] = toPanelCoords(e.clientX, e.clientY);
      dragRowRef.current = {
        key,
        slotIndex: slotIndex >= 0 ? slotIndex : 0,
        pointerId: e.pointerId,
        startClientX: e.clientX,
        startClientY: e.clientY,
        panelX: px,
        panelY: py,
        active: false,
      };
    },
    [toPanelCoords],
  );

  const handlePlatterPointerDown = useCallback((e: ReactPointerEvent<HTMLDivElement>) => {
    if (!isOpenRef.current) return;
    e.stopPropagation();
    swipeRef.current = {
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      dx: 0,
      active: false,
    };
  }, []);

  // Global pointer move/up for dragging queue rows & swiping platter
  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      const dr = dragRowRef.current;
      if (dr && e.pointerId === dr.pointerId) {
        const dist = Math.hypot(e.clientX - dr.startClientX, e.clientY - dr.startClientY);
        const snap = musicPlayer.getSnapshot();
        if (!dr.active && dist > 6 && dr.key !== snap.currentKey) {
          dr.active = true;
        }
        const [px, py] = toPanelCoords(e.clientX, e.clientY);
        dr.panelX = px;
        dr.panelY = py;
      }

      const sw = swipeRef.current;
      if (sw && e.pointerId === sw.pointerId) {
        const dx = (e.clientX - sw.startClientX) / (stageScaleRef.current || 1);
        const dy = (e.clientY - sw.startClientY) / (stageScaleRef.current || 1);
        if (!sw.active && Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy) * 0.9) {
          sw.active = true;
        }
        if (sw.active) {
          sw.dx = clamp(dx, -170, 170);
        }
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      const dr = dragRowRef.current;
      if (dr && e.pointerId === dr.pointerId) {
        dragRowRef.current = null;
        const snap = musicPlayer.getSnapshot();
        if (dr.active) {
          if (dr.panelX < 285) {
            triggerRowSwap(dr.key, dr.panelX, dr.panelY, LIFTED);
          }
        } else if (dr.key === snap.currentKey) {
          musicPlayer.toggle();
        } else {
          const [tx, ty] = thumbC(dr.slotIndex);
          triggerRowSwap(dr.key, tx, ty, THUMB);
        }
      }

      const sw = swipeRef.current;
      if (sw && e.pointerId === sw.pointerId) {
        swipeRef.current = null;
        if (sw.active) {
          if (Math.abs(sw.dx) >= 52) {
            triggerSwipeSwap(sw.dx < 0 ? -1 : 1, sw.dx);
          }
        } else {
          musicPlayer.toggle();
        }
      }
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
    };
  }, [toPanelCoords, triggerRowSwap, triggerSwipeSwap]);

  // Main requestAnimationFrame scene loop
  useEffect(() => {
    const root = stageRef.current;
    if (!root) return;

    const q = (sel: string) => root.querySelector(sel) as El;
    const part = (name: string, inEl: El = root) => inEl.querySelector(`[data-part="${name}"]`) as El;

    const isl = part('island');
    const inner = part('inner');
    const pill = part('pill');
    const peq = part('pill-eq');
    const peqBars = [...peq.children] as El[];
    const ring = part('ring');
    const arm = part('arm');

    const pillRecs = Object.fromEntries(
      KEYS.map((k) => [k, part(`pill-${k}`)]),
    ) as Record<TrackKey, El>;

    const rows = Object.fromEntries(
      KEYS.map((k) => {
        const r = q(`[data-row="${k}"]`);
        return [
          k,
          {
            r,
            bg: part('bg', r),
            title: part('title', r),
            artist: part('artist', r),
            duration: part('duration', r),
            eq: part('eq', r),
            eqBars: [...part('eq', r).children] as El[],
            progress: part('progress', r),
            fill: part('fill', r),
            thumbWrap: part('thumb-wrap', r),
            thumbSpin: part('thumb-disc', r).firstElementChild as El,
            big: part(`big-${k}`),
          },
        ];
      }),
    ) as Record<
      TrackKey,
      {
        r: El;
        bg: El;
        title: El;
        artist: El;
        duration: El;
        eq: El;
        eqBars: El[];
        progress: El;
        fill: El;
        thumbWrap: El;
        thumbSpin: El;
        big: El;
      }
    >;

    const rowSlotSmoothed: Record<TrackKey, number> = { A: 0, B: 1, C: 2, D: 3, E: 4 };
    const discAngles: Record<TrackKey, number> = { A: 0, B: 0, C: 0, D: 0, E: 0 };
    const discSpeeds: Record<TrackKey, number> = { A: 0, B: 0, C: 0, D: 0, E: 0 };
    let armLiftSmoothed = 1; // starts lifted when paused

    let k = 0;
    let fontsReady = false;
    let disposed = false;

    const paint = (texScale: number) => {
      const urls = new Map<DiscStyle, string>();
      for (const key of KEYS) {
        const st = TRACKS[key].disc;
        if (!urls.has(st)) urls.set(st, drawDisc(st, texScale));
      }
      root.querySelectorAll<El>('[data-disc]').forEach((el) => {
        const url = urls.get(el.dataset.disc as DiscStyle);
        if (url) el.style.backgroundImage = `url(${url})`;
      });
    };

    const fit = () => {
      const sScale = Math.min(1, Math.max(0.55, (window.innerWidth - 16) / STAGE));
      stageScaleRef.current = sScale;
      root.style.transform = sScale === 1 ? 'translateX(-50%)' : `translateX(-50%) scale(${sScale})`;
      const need = Math.min(MAX_K, Math.max(1, Math.ceil((sScale * (window.devicePixelRatio || 1)) / 2)));
      if (fontsReady && need !== k) {
        k = need;
        paint(k);
      }
    };

    window.addEventListener('resize', fit);
    fit();

    void fontsIn().then(() => {
      if (disposed) return;
      fontsReady = true;
      k = Math.min(MAX_K, Math.max(1, Math.ceil((stageScaleRef.current * (window.devicePixelRatio || 1)) / 2)));
      paint(k);
    });

    let lastNow = performance.now();
    let raf = 0;

    const tick = (now: number) => {
      if (disposed) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
      lastNow = now;
      const tSec = now / 1000;

      const snap = musicPlayer.getSnapshot();
      const currentKey = snap.currentKey;
      const isPlaying = snap.isPlaying;

      // Update island spring open/close progress
      if (openAnimStartRef.current !== null) {
        const elapsed = (now - openAnimStartRef.current) / 800;
        const sp = spring(elapsed);
        openValRef.current = lerp(openStartValRef.current, openTargetRef.current, sp);
        if (elapsed >= 1.5) {
          openValRef.current = openTargetRef.current;
          openAnimStartRef.current = null;
        }
      }
      const op = openValRef.current;

      const W = lerp(PILL_W, PW, op);
      const H = Math.max(MIN_H, lerp(PILL_H, PH, op));
      const R = lerp(PILL_R, OPEN_R, clamp(op));

      isl.style.width = W + 'px';
      isl.style.height = H + 'px';
      isl.style.left = (STAGE - W) / 2 + 'px';
      isl.style.borderRadius = `0 0 ${R}px ${R}px`;
      isl.style.boxShadow = `0 ${lerp(SHADOW.y[0], SHADOW.y[1], clamp(op))}px ${lerp(SHADOW.blur[0], SHADOW.blur[1], clamp(op))}px rgba(0,0,0,${lerp(SHADOW.alpha[0], SHADOW.alpha[1], clamp(op))})`;

      inner.style.left = (W - PW) / 2 + 'px';
      const co = clamp((op - 0.5) / 0.4);
      inner.style.opacity = String(co);
      inner.style.filter = co < 1 ? `blur(${(1 - co) * 6}px)` : 'none';
      inner.style.transform = `scale(${lerp(0.94, 1, co)})`;
      inner.style.clipPath = `inset(0 ${(PW - W) / 2}px ${Math.max(0, PH - H)}px ${(PW - W) / 2}px round 0 0 ${R}px ${R}px)`;
      inner.style.pointerEvents = op > 0.7 ? 'auto' : 'none';

      // Spin physics per disc (190 deg/s when playing, smooth spin-up / spin-down)
      for (const key of KEYS) {
        const targetSpeed = isPlaying && key === currentKey ? W_SPIN : 0;
        const rate = targetSpeed > discSpeeds[key] ? 3.8 : 2.2;
        discSpeeds[key] = lerp(discSpeeds[key], targetSpeed, clamp(dt * rate));
        discAngles[key] = (discAngles[key] + discSpeeds[key] * dt) % 360;
      }

      // Pill rendering
      pill.style.opacity = String(clamp(1 - op * 3));
      pill.style.pointerEvents = op < 0.25 ? 'auto' : 'none';
      for (const key of KEYS) {
        const el = pillRecs[key];
        placeDisc(el, 22, 18, PILL_REC, discAngles[key], key === currentKey ? 1 : 0);
        el.style.left = 16 + 12 - HALF + 'px';
      }
      peq.style.left = W - 16 - 16 + 'px';
      peqBars.forEach((b, n) => {
        b.style.height = 13 * eqH(tSec, n, isPlaying) + 'px';
      });

      // Clear finished swap animation
      const swap = swapAnimRef.current;
      const swapProgress = swap ? clamp((now - swap.startMs) / swap.durationMs) : 1;
      if (swap && swapProgress >= 1) {
        swapAnimRef.current = null;
      }

      const dr = dragRowRef.current;
      const sw = swipeRef.current;

      // Queue rows
      for (const key of KEYS) {
        const targetSlot = snap.queue.indexOf(key);
        rowSlotSmoothed[key] = lerp(rowSlotSmoothed[key], targetSlot, clamp(dt * 12));
        const p = rows[key];
        p.r.style.top = rowY(rowSlotSmoothed[key]) + 'px';

        const isCur = key === currentKey ? 1 : 0;
        const isDraggedRow = dr?.active && dr.key === key;
        const lf = isDraggedRow ? 1 : 0;

        p.bg.style.opacity = String((isCur ? ROW_TINT : 0) + lf * ROW_LIFT_TINT);
        p.r.style.transform = `scale(${1 + lf * 0.02})`;

        // Hide thumbnail while its record is lifted/carried
        const hideThumb = isDraggedRow || (swap?.kind === 'drop' && swap.toKey === key && swapProgress < 0.85);
        p.thumbWrap.style.opacity = hideThumb ? '0' : '1';
        p.thumbSpin.style.transform = `rotate(${
          isCur ? discAngles[key] * 0.5 : 20
        }deg)`;

        p.duration.style.opacity = String(1 - isCur);
        p.eq.style.opacity = String(isCur);
        p.eqBars.forEach((b, n) => {
          b.style.height = 11 * eqH(tSec, n, isPlaying && isCur === 1) + 'px';
        });
        p.progress.style.opacity = String(isCur);
        if (isCur) {
          const frac = snap.duration > 0 ? clamp(snap.currentTime / snap.duration) : 0;
          p.fill.style.width = 100 * frac + '%';
        }
      }

      // Big platter / carried / swapping records
      const hoveringPlatter = Boolean(dr?.active && dr.panelX < 285);
      for (const key of KEYS) {
        const el = rows[key].big;
        el.style.filter = 'none';
        el.style.clipPath = 'none';

        if (dr?.active && dr.key === key) {
          // Carried record under pointer
          placeDisc(el, dr.panelX, dr.panelY, LIFTED, Math.sin(tSec * 3) * 6, 1);
          el.style.zIndex = '9';
          continue;
        }

        if (swap && swapProgress < 1) {
          if (swap.kind === 'drop') {
            if (key === swap.fromKey) {
              if (swapProgress < 0.92) {
                const p = seg(swapProgress, 0.08, 0.92);
                const [tx, ty] = thumbC(4);
                placeDisc(
                  el,
                  lerp(P[0], tx, p),
                  lerp(P[1], ty, p) - Math.sin(p * Math.PI) * 40,
                  lerp(RD * 0.94, THUMB, p),
                  discAngles[key],
                  1,
                );
                el.style.zIndex = '9';
                continue;
              }
            } else if (key === swap.toKey) {
              const p = spring((swapProgress * swap.durationMs) / 480);
              placeDisc(
                el,
                lerp(swap.startX, P[0], p),
                lerp(swap.startY, P[1], p),
                lerp(swap.startSize, RD, p),
                discAngles[key],
                1,
              );
              el.style.zIndex = swapProgress < 0.45 ? '9' : '4';
              continue;
            }
          } else if (swap.kind === 'swipe') {
            if (key === swap.fromKey) {
              const p = ein(clamp(swapProgress / 0.6));
              if (p < 1) {
                const x = lerp(swap.startX, P[0] + swap.dir * 320, p);
                placeDisc(el, x, P[1], RD, discAngles[key], 1);
                el.style.zIndex = '4';
                const L = x - HALF;
                const Rr = x + HALF;
                el.style.clipPath = `inset(-200px ${Math.max(0, Rr - SLOT_R)}px -200px ${Math.max(0, SLOT_L - L)}px)`;
                continue;
              }
            } else if (key === swap.toKey) {
              const p = eout(clamp((swapProgress - 0.15) / 0.85));
              const x = P[0] + lerp(-swap.dir * 300, 0, p);
              placeDisc(el, x, P[1], RD, discAngles[key], 1);
              el.style.zIndex = '4';
              const L = x - HALF;
              const Rr = x + HALF;
              el.style.clipPath = `inset(-200px ${Math.max(0, Rr - SLOT_R)}px -200px ${Math.max(0, SLOT_L - L)}px)`;
              continue;
            }
          }
        }

        if (key === currentKey) {
          let x = P[0];
          let size = RD;
          let opacity = 1;
          let clip = false;
          if (sw?.active) {
            x = P[0] + sw.dx;
            clip = true;
          } else if (hoveringPlatter) {
            size = RD * 0.94;
            opacity = 0.65;
          }
          placeDisc(el, x, P[1], size, discAngles[key], opacity);
          el.style.zIndex = '4';
          if (clip) {
            const L = x - HALF;
            const Rr = x + HALF;
            el.style.clipPath = `inset(-200px ${Math.max(0, Rr - SLOT_R)}px -200px ${Math.max(0, SLOT_L - L)}px)`;
          }
          continue;
        }

        el.style.display = 'none';
      }

      // Drop-target ring
      const dh = hoveringPlatter ? 1 : 0;
      const rr = RING_R + RING_PULSE * Math.sin(tSec * 8) * dh;
      ring.style.left = P[0] - rr + 'px';
      ring.style.top = P[1] - rr + 'px';
      ring.style.width = ring.style.height = 2 * rr + 'px';
      ring.style.opacity = String(dh);

      // Tonearm swings off when paused, dragging, swiping, or mid-swap
      const armLifted =
        !isPlaying ||
        Boolean(dr?.active) ||
        Boolean(sw?.active) ||
        Boolean(swap && swapProgress < 0.72);
      armLiftSmoothed = lerp(armLiftSmoothed, armLifted ? 1 : 0, clamp(dt * 10));
      arm.setAttribute('transform', `rotate(${armLiftSmoothed * ARM_LIFT} ${ARM_PIVOT[0]} ${ARM_PIVOT[1]})`);

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', fit);
    };
  }, []);

  return (
    <div className={s.stage} ref={stageRef}>
      <div
        className={`${s.island} ${inverted ? s.islandInverted : ''}`}
        data-part="island"
        role="region"
        aria-label="Music player"
      >
        <div className={s.inner} data-part="inner">
          <div className={s.hdr} style={{ left: '18px' }}>
            <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
              <circle cx="7" cy="7" r="6.2" fill="none" stroke="#fff" strokeWidth="1.4" />
              <circle cx="7" cy="7" r="2" fill="#fff" />
            </svg>
            {TEXT.nowSpinning}
          </div>
          <div className={s.hdr} style={{ left: '300px' }}>
            {TEXT.queue} <span className={s.sub}>{TEXT.count}</span>
          </div>
          <button
            type="button"
            className={s.closeBtn}
            onClick={() => setOpenState(false)}
            aria-label="Collapse music player"
            title="Collapse player"
          >
            <svg width="16" height="16" viewBox="0 0 18 18" aria-hidden="true">
              <path d="M9 1.5l6.5 3.75v7.5L9 16.5 2.5 12.75v-7.5z" fill="#8e8e93" />
              <circle cx="9" cy="9" r="2.6" fill="#000" />
            </svg>
          </button>

          <div>
            {KEYS.map((k) => (
              <QueueRow key={k} k={k} track={TRACKS[k]} onPointerDown={handleRowPointerDown} />
            ))}
          </div>

          <div className={s.ring} data-part="ring" />

          <div
            className={s.platterHit}
            onPointerDown={handlePlatterPointerDown}
            role="button"
            tabIndex={isOpen ? 0 : -1}
            aria-label="Toggle playback or swipe left/right to change track"
            title="Click to play/pause · Swipe to skip"
          />

          <div>
            {KEYS.map((k) => (
              <Disc key={k} disc={TRACKS[k].disc} part={`big-${k}`} className={s.big} />
            ))}
          </div>

          <Tonearm />
        </div>

        <div
          className={s.pill}
          data-part="pill"
          onClick={() => setOpenState(true)}
          role="button"
          tabIndex={isOpen ? -1 : 0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setOpenState(true);
            }
          }}
          aria-label="Open Record Island music player"
          title="Open music player"
        >
          {KEYS.map((k) => (
            <Disc key={k} disc={TRACKS[k].disc} part={`pill-${k}`} className={s.pillDisc} />
          ))}
          <Eq className={s.pillEq} gap={4.2} part="pill-eq" />
        </div>

        <div className={`${s.ear} ${s.earL}`} />
        <div className={`${s.ear} ${s.earR}`} />
      </div>
    </div>
  );
}
