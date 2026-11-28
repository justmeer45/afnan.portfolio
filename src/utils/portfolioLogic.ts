export type RGBA = [number, number, number, number];

export const GREETINGS = [
  'H E L L O',
  'B O N J O U R',
  'H O L A',
  '안녕하세요',
  'C I A O',
  'H A L L O',
  'こんにちは',
] as const;

export const clamp = (x: number, a: number, b: number): number =>
  x < a ? a : x > b ? b : x;

export const fract = (x: number): number => x - Math.floor(x);

/**
 * Parses hex, rgb/rgba, hsl/hsla, and CSS var(--token, fallback) color strings
 * into normalized [0..1] RGBA tuples for WebGL uniforms.
 */
export function parseColor(input: string | undefined, fallback: RGBA): RGBA {
  if (!input) return fallback;
  let s = String(input).trim();
  if (s.slice(0, 4).toLowerCase() === 'var(') {
    const comma = s.indexOf(',');
    const close = s.lastIndexOf(')');
    if (comma < 0 || close < comma) return fallback;
    s = s.slice(comma + 1, close).trim();
  }
  if (s[0] === '#') {
    let h = s.slice(1);
    if (h.length === 3 || h.length === 4) {
      let x = '';
      for (const c of h) x += c + c;
      h = x;
    }
    if (h.length === 6) h += 'ff';
    if (h.length !== 8 || /[^0-9a-f]/i.test(h)) return fallback;
    return [
      parseInt(h.slice(0, 2), 16) / 255,
      parseInt(h.slice(2, 4), 16) / 255,
      parseInt(h.slice(4, 6), 16) / 255,
      parseInt(h.slice(6, 8), 16) / 255,
    ];
  }
  const m = s.match(/^(rgba?|hsla?)\(([^)]*)\)$/i);
  if (!m) return fallback;
  const parts = m[2].split(/[\s,/]+/).filter((p) => p.length > 0);
  if (parts.length < 3) return fallback;
  const num = (t: string, scale: number) => {
    const v = parseFloat(t);
    if (!Number.isFinite(v)) return 0;
    return t.indexOf('%') >= 0 ? (v / 100) * scale : v;
  };
  const alpha = parts.length > 3 ? clamp(num(parts[3], 1), 0, 1) : 1;
  if (m[1].toLowerCase().slice(0, 3) === 'rgb') {
    return [
      clamp(num(parts[0], 255) / 255, 0, 1),
      clamp(num(parts[1], 255) / 255, 0, 1),
      clamp(num(parts[2], 255) / 255, 0, 1),
      alpha,
    ];
  }
  const hh = fract(parseFloat(parts[0]) / 360);
  const sat = clamp(num(parts[1], 1), 0, 1);
  const li = clamp(num(parts[2], 1), 0, 1);
  const q = li < 0.5 ? li * (1 + sat) : li + sat - li * sat;
  const p = 2 * li - q;
  const chan = (t: number) => {
    const u = fract(t);
    if (u < 1 / 6) return p + (q - p) * 6 * u;
    if (u < 1 / 2) return q;
    if (u < 2 / 3) return p + (q - p) * (2 / 3 - u) * 6;
    return p;
  };
  return [chan(hh + 1 / 3), chan(hh), chan(hh - 1 / 3), alpha];
}

export interface LatticeCell {
  x: number;
  y: number;
}

/**
 * Selects the 3 nearest lattice cell centres around (x, y) excluding rank 0
 * (the cell containing the cursor) so the triangle rig frames the pointer.
 */
export function snapLatticeCells(
  x: number,
  y: number,
  cw: number,
  ch: number,
  handles = 3,
): LatticeCell[] {
  const cx = Math.floor(x / cw);
  const cy = Math.floor(y / ch);
  const found: { x: number; y: number; d: number }[] = [];
  for (let i = -1; i <= 1; i += 1) {
    for (let j = -1; j <= 1; j += 1) {
      const px = (cx + i + 0.5) * cw;
      const py = (cy + j + 0.5) * ch;
      found.push({ x: px, y: py, d: Math.hypot(px - x, py - y) });
    }
  }
  found.sort((a, b) => a.d - b.d);
  return found.slice(1, 1 + handles).map(({ x: fx, y: fy }) => ({ x: fx, y: fy }));
}

export interface PreloaderSchedule {
  greetingEvents: { word: string; showAtMs: number; hideAtMs: number }[];
  liftCurtainAtMs: number;
  completeAtMs: number;
}

/**
 * Computes deterministic timestamps for the 5-column pink preloader and
 * multilingual greeting crossfade sequence.
 */
export function getPreloaderSchedule(
  greetings: readonly string[] = GREETINGS,
  stepIntervalMs = 240,
): PreloaderSchedule {
  const greetingEvents = greetings.map((word, idx) => {
    const showAtMs = idx * stepIntervalMs;
    const isLast = idx === greetings.length - 1;
    const hideAtMs = isLast
      ? greetings.length * stepIntervalMs + 170
      : showAtMs + stepIntervalMs - 75;
    return { word, showAtMs, hideAtMs };
  });
  const liftCurtainAtMs = greetings.length * stepIntervalMs + 260;
  const completeAtMs = liftCurtainAtMs + 1250;
  return { greetingEvents, liftCurtainAtMs, completeAtMs };
}

export interface DiePipSpec {
  faceValue: number;
  normal: [number, number, number];
  tangent: [number, number, number];
  bitangent: [number, number, number];
  coords: [number, number][];
}

/**
 * Standard Western casino die layout where opposite faces sum to 7:
 * 6 (+Z) opposite 1 (-Z), 5 (+Y) opposite 2 (-Y), 3 (+X) opposite 4 (-X).
 */
export function getDieFaceSpecs(): DiePipSpec[] {
  const s = 0.44;
  return [
    {
      faceValue: 6,
      normal: [0, 0, 1],
      tangent: [1, 0, 0],
      bitangent: [0, 1, 0],
      coords: [
        [-s, s],
        [s, s],
        [-s, 0],
        [s, 0],
        [-s, -s],
        [s, -s],
      ],
    },
    {
      faceValue: 1,
      normal: [0, 0, -1],
      tangent: [-1, 0, 0],
      bitangent: [0, 1, 0],
      coords: [[0, 0]],
    },
    {
      faceValue: 5,
      normal: [0, 1, 0],
      tangent: [1, 0, 0],
      bitangent: [0, 0, -1],
      coords: [
        [-s, s],
        [s, s],
        [0, 0],
        [-s, -s],
        [s, -s],
      ],
    },
    {
      faceValue: 2,
      normal: [0, -1, 0],
      tangent: [1, 0, 0],
      bitangent: [0, 0, 1],
      coords: [
        [-s, s],
        [s, -s],
      ],
    },
    {
      faceValue: 3,
      normal: [1, 0, 0],
      tangent: [0, 0, -1],
      bitangent: [0, 1, 0],
      coords: [
        [-s, s],
        [0, 0],
        [s, -s],
      ],
    },
    {
      faceValue: 4,
      normal: [-1, 0, 0],
      tangent: [0, 0, 1],
      bitangent: [0, 1, 0],
      coords: [
        [-s, s],
        [s, s],
        [-s, -s],
        [s, -s],
      ],
    },
  ];
}

/**
 * Formats the live TRK_03 optical tracker confidence readout (0.980 - 0.999).
 */
export function computeTrackerConfidence(rotX: number, rotY: number): string {
  const signal =
    0.993 + Math.sin(rotX * 1.7 + rotY * 2.3) * 0.004 + Math.cos(rotY * 3.1) * 0.002;
  return clamp(signal, 0.98, 0.999).toFixed(3);
}

export interface DieScrollTransform {
  progress: number;
  offsetX: number;
  offsetY: number;
  rollRotZ: number;
  rollRotY: number;
  hudOpacity: number;
}

/**
 * Computes the 3D world-space roll-out-to-left transform for the chrome die
 * as the page scrolls downward from 0 to ~72% of viewport height.
 */
export function computeDieScrollTransform(
  scrollY: number,
  viewportHeight: number,
  exitDistanceX = 5.4,
): DieScrollTransform {
  const span = Math.max(220, viewportHeight * 0.56);
  const progress = clamp(scrollY / span, 0, 1);
  // Ease-in-out cubic curve for weighty physical acceleration off-screen
  const eased =
    progress < 0.5
      ? 2 * progress * progress
      : 1 - Math.pow(-2 * progress + 2, 2) / 2;

  const offsetX = eased === 0 ? 0 : -eased * exitDistanceX;
  // Subtle rolling-corner hop while spinning counter-clockwise (+Z) to the left
  const hop = Math.abs(Math.sin(eased * Math.PI * 3.5)) * 0.14 * (1 - eased * 0.4);
  const offsetY = hop - eased * 0.25;
  const rollRotZ = eased * Math.PI * 2.35;
  const rollRotY = eased === 0 ? 0 : -eased * Math.PI * 0.85;
  const hudOpacity = clamp(1 - progress * 4.5, 0, 1);

  return {
    progress,
    offsetX,
    offsetY,
    rollRotZ,
    rollRotY,
    hudOpacity,
  };
}

export interface SketchWork {
  id: string;
  src: string;
  title: string;
  medium: string;
}

export const SKETCH_WORKS: readonly SketchWork[] = [
  {
    id: 'sketch-01',
    src: '/assets/aistudio/image_30ac976f.png',
    title: 'Portrait Study I',
    medium: 'Graphite on paper',
  },
  {
    id: 'sketch-02',
    src: '/assets/aistudio/image_0ea6d07a.png',
    title: 'Margin Study',
    medium: 'Blue ballpoint on ruled notebook',
  },
  {
    id: 'sketch-03',
    src: '/assets/aistudio/image_13dc6f75.png',
    title: 'Mercedes F1 & Stipple',
    medium: 'Fineliner & marker',
  },
  {
    id: 'sketch-04',
    src: '/assets/aistudio/image_2ac0db03.png',
    title: 'Portrait Study II',
    medium: 'Charcoal & pencil hatching',
  },
  {
    id: 'sketch-05',
    src: '/assets/aistudio/image_9f4f7837.png',
    title: 'Midnight Lyrics',
    medium: 'Pencil & hand lettering',
  },
] as const;

export type PspDirection = 'up' | 'down' | 'left' | 'right';

/**
 * Cycles the active sketch index based on PSP D-pad direction input.
 * Left / Up step backward; Right / Down step forward with wrap-around.
 */
export function stepSketchIndex(
  currentIndex: number,
  direction: PspDirection,
  total: number = SKETCH_WORKS.length,
): number {
  if (total <= 0) return 0;
  const delta = direction === 'left' || direction === 'up' ? -1 : 1;
  return ((currentIndex + delta) % total + total) % total;
}

export interface PspChoreographyState {
  phase: 'pre' | 'enter' | 'center' | 'exit' | 'post';
  /** Normalized X factor: +1 = offscreen right, 0 = centered, -1 = offscreen left */
  pspNormX: number;
  /** Normalized X factor for About Me block: -1 = offscreen left, 0 = settled, +1 = offscreen right */
  aboutMeNormX: number;
  aboutMeOpacity: number;
  backdropOpacity: number;
  isInteractive: boolean;
  isActiveInViewport: boolean;
}

/**
 * Computes scroll-driven entrance (PSP from right, About Me from left), centered interactive
 * hold, and exit (PSP to left, About Me to right) for the sticky PSP showcase section.
 */
export function computePspScrollChoreography(
  sectionTopPx: number,
  sectionHeightPx: number,
  viewportHeightPx: number,
): PspChoreographyState {
  const vh = Math.max(1, viewportHeightPx);
  const stickyTravel = Math.max(vh * 0.6, sectionHeightPx - vh);

  const isActiveInViewport =
    sectionTopPx < vh * 1.15 && sectionTopPx + sectionHeightPx > -vh * 0.15;

  if (sectionTopPx >= vh * 0.92) {
    return {
      phase: 'pre',
      pspNormX: 1,
      aboutMeNormX: -1,
      aboutMeOpacity: 0,
      backdropOpacity: 0,
      isInteractive: false,
      isActiveInViewport,
    };
  }

  if (sectionTopPx > 0) {
    const t = clamp(1 - sectionTopPx / (vh * 0.92), 0, 1);
    const easedOut = 1 - Math.pow(1 - t, 3);
    const norm = 1 - easedOut;
    return {
      phase: 'enter',
      pspNormX: norm === 0 ? 0 : norm,
      aboutMeNormX: norm === 0 ? 0 : -norm,
      aboutMeOpacity: easedOut,
      backdropOpacity: easedOut,
      isInteractive: t >= 0.72,
      isActiveInViewport,
    };
  }

  const stickyProgress = clamp(-sectionTopPx / stickyTravel, 0, 1);

  // Dwell in the centered interactive state for the first 52% of sticky scroll
  if (stickyProgress <= 0.52) {
    return {
      phase: 'center',
      pspNormX: 0,
      aboutMeNormX: 0,
      aboutMeOpacity: 1,
      backdropOpacity: 1,
      isInteractive: true,
      isActiveInViewport,
    };
  }

  const exitT = clamp((stickyProgress - 0.52) / 0.48, 0, 1);
  const easedInOut =
    exitT < 0.5
      ? 2 * exitT * exitT
      : 1 - Math.pow(-2 * exitT + 2, 2) / 2;

  if (exitT >= 0.999) {
    return {
      phase: 'post',
      pspNormX: -1,
      aboutMeNormX: 1,
      aboutMeOpacity: 0,
      backdropOpacity: 0,
      isInteractive: false,
      isActiveInViewport,
    };
  }

  return {
    phase: 'exit',
    pspNormX: easedInOut === 0 ? 0 : -easedInOut,
    aboutMeNormX: easedInOut,
    aboutMeOpacity: clamp(1 - easedInOut * 1.15, 0, 1),
    backdropOpacity: clamp(1 - easedInOut * 1.05, 0, 1),
    isInteractive: exitT < 0.25,
    isActiveInViewport,
  };
}

