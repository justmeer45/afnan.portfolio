/**
 * The ten disc patterns, drawn on canvas (no images). Each pattern is drawn into a 512 x 512 texture
 * (times k for sharp records on high-DPI screens) and used as the spinning record's picture.
 */
import { lerp } from './math';

export const STYLES = [
  'guilloche',
  'radar',
  'barcode',
  'halftone',
  'moire',
  'contour',
  'sunburst',
  'waves',
  'dotgrid',
  'split',
] as const;
export type DiscStyle = (typeof STYLES)[number];

/** Chrome (light) records get the strong sheen; the rest get the faint dark one */
export const CHROME: Record<DiscStyle, boolean> = {
  guilloche: true,
  radar: false,
  barcode: true,
  halftone: false,
  moire: true,
  contour: false,
  sunburst: true,
  waves: false,
  dotgrid: false,
  split: true,
};

const SIZE = 512;
const C = 256;
const TAU = Math.PI * 2;
const MONO = '"DejaVu Sans Mono"';

type G = CanvasRenderingContext2D;

/** Seeded random number generator (Park-Miller), so every disc is identical on every load */
const random = (seed: number) => {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
};

function ring(g: G, r: number, w: number, c: string) {
  g.strokeStyle = c;
  g.lineWidth = w;
  g.beginPath();
  g.arc(C, C, r, 0, 7);
  g.stroke();
}

function disc(g: G, r: number, c: string | CanvasGradient) {
  g.fillStyle = c;
  g.beginPath();
  g.arc(C, C, r, 0, 7);
  g.fill();
}

/** Fine grooves: thin rings from r0 to r1 */
function grooves(g: G, rnd: () => number, r0: number, r1: number, light: number, dark: number, step = 1.1) {
  for (let r = r0; r < r1; r += step) {
    const a = rnd();
    g.strokeStyle = a < 0.5 ? `rgba(255,255,255,${light * rnd()})` : `rgba(0,0,0,${dark * rnd()})`;
    g.lineWidth = 0.8;
    g.beginPath();
    g.arc(C, C, r, 0, 7);
    g.stroke();
  }
}

/** A centred line of text at height y, with letter spacing ls (px) */
function textC(g: G, s: string, y: number, font: string, col: string, ls = 0) {
  g.font = font;
  g.fillStyle = col;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  if (ls) g.letterSpacing = ls + 'px';
  g.fillText(s, C, y);
  g.letterSpacing = '0px';
}

/** Text set along a circle of radius r, from angle start, clockwise */
function textArc(g: G, s: string, r: number, start: number, font: string, col: string) {
  g.save();
  g.font = font;
  g.fillStyle = col;
  g.textBaseline = 'middle';
  g.textAlign = 'center';
  let a = start;
  for (const ch of s) {
    const w = g.measureText(ch).width;
    a += w / 2 / r;
    g.save();
    g.translate(C + r * Math.cos(a), C + r * Math.sin(a));
    g.rotate(a + Math.PI / 2);
    g.fillText(ch, 0, 0);
    g.restore();
    a += w / 2 / r + 1.2 / r;
  }
  g.restore();
}

/** Draws one pattern; returns it as a PNG data URL. k = texture pixels per pattern unit (1 -> 512 x 512). */
export function drawDisc(style: DiscStyle, k = 1): string {
  const c = document.createElement('canvas');
  c.width = c.height = SIZE * k;
  const g = c.getContext('2d')!;
  if (k !== 1) g.scale(k, k);
  g.save();
  g.beginPath();
  g.arc(C, C, 250, 0, 7);
  g.clip();
  const rnd = random(11);
  const rr = random(97);

  const curve = (fn: (th: number) => number, col: string, w: number, steps = 900) => {
    g.strokeStyle = col;
    g.lineWidth = w;
    g.beginPath();
    for (let i = 0; i <= steps; i++) {
      const th = (i / steps) * TAU;
      const r = fn(th);
      const x = C + r * Math.cos(th);
      const y = C + r * Math.sin(th);
      if (i) g.lineTo(x, y);
      else g.moveTo(x, y);
    }
    g.closePath();
    g.stroke();
  };

  const radial = (rg: [number, number], stops: [number, string][]) => {
    const gr = g.createRadialGradient(C, C, rg[0], C, C, rg[1]);
    stops.forEach(([o, col]) => gr.addColorStop(o, col));
    return gr;
  };

  const seg = (r: number, a0: number, a1: number, w: number, col: string) => {
    g.strokeStyle = col;
    g.lineWidth = w;
    g.beginPath();
    g.arc(C, C, r, a0, a1);
    g.stroke();
  };

  const ticks = (r: number, n: number, len: number, col: string, w = 1, every = 0, longLen = 0) => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU;
      const l = every && i % every === 0 ? longLen : len;
      g.strokeStyle = col;
      g.lineWidth = w;
      g.beginPath();
      g.moveTo(C + r * Math.cos(a), C + r * Math.sin(a));
      g.lineTo(C + (r + l) * Math.cos(a), C + (r + l) * Math.sin(a));
      g.stroke();
    }
  };

  if (style === 'guilloche') {
    // engraved banknote-style rosettes on chrome — Reflections (The Neighbourhood)
    disc(g, 250, radial([40, 250], [[0, '#c9c9cf'], [1, '#9b9ba3']]));
    for (let i = 0; i < 24; i++) curve((th) => 176 + 26 * Math.sin(7 * th + (i * TAU) / 24), 'rgba(20,20,30,.6)', 1.1);
    for (let i = 0; i < 44; i++) curve((th) => 224 + 10 * Math.sin(13 * th + (i * TAU) / 44), 'rgba(20,20,30,.38)', 0.7);
    for (let i = 0; i < 16; i++) curve((th) => 118 + 16 * Math.sin(5 * th + (i * TAU) / 16), 'rgba(20,20,30,.55)', 1);
    ring(g, 249, 2, 'rgba(255,255,255,.9)');
    ring(g, 200, 1, 'rgba(0,0,0,.3)');
    ring(g, 150, 1, 'rgba(0,0,0,.3)');
    disc(g, 72, '#0c0c0e');
    ring(g, 72, 1.5, 'rgba(255,255,255,.5)');
    textC(g, 'NBHD—01', 232, `600 11px ${MONO}`, '#e5e5ea', 3);
    textC(g, 'REFLECTIONS', 282, '500 6.5px Inter', '#8e8e93', 2);
    disc(g, 6, '#d1d1d6');
  } else if (style === 'radar') {
    // HUD / instrument dial on graphite — The Walls (Chase Atlantic)
    disc(g, 250, radial([40, 250], [[0, '#1d1e23'], [1, '#2a2b31']]));
    grooves(g, rnd, 70, 246, 0.05, 0.25, 1.4);
    [100, 140, 180, 220].forEach((r) => ring(g, r, 0.8, 'rgba(255,255,255,.28)'));
    ticks(226, 180, 5, 'rgba(255,255,255,.5)', 1, 15, 14);
    ticks(92, 72, 4, 'rgba(255,255,255,.35)', 1);
    for (let i = 0; i < 4; i++) {
      const a = (i * TAU) / 4;
      g.strokeStyle = 'rgba(255,255,255,.18)';
      g.lineWidth = 0.8;
      g.beginPath();
      g.moveTo(C + 70 * Math.cos(a), C + 70 * Math.sin(a));
      g.lineTo(C + 244 * Math.cos(a), C + 244 * Math.sin(a));
      g.stroke();
    }
    seg(200, -0.45, 0.55, 4, '#ff5a36');
    seg(160, 2.2, 2.75, 4, '#4dff9a');
    seg(160, 2.85, 2.95, 4, '#4dff9a');
    for (let i = 0; i < 12; i++) seg(240, (i * TAU) / 12, (i * TAU) / 12 + 0.12, 3, 'rgba(255,255,255,.75)');
    textArc(g, 'THE WALLS — CHASE ATLANTIC — SIDE A —', 122, -2.2, `600 9px ${MONO}`, 'rgba(255,255,255,.7)');
    disc(g, 64, radial([4, 64], [[0, '#f2f2f7'], [1, '#a1a1aa']]));
    ring(g, 64, 1, 'rgba(0,0,0,.4)');
    textC(g, 'CA—02', 236, `700 10px ${MONO}`, '#1c1c1e', 4);
    disc(g, 6, '#000');
  } else if (style === 'barcode') {
    // encoded data rings on frosted ice — Swim (Chase Atlantic)
    disc(g, 250, radial([40, 250], [[0, '#e7eaf0'], [1, '#c2c8d3']]));
    const bars = (r0: number, r1: number, n: number, col: string, p: number) => {
      for (let i = 0; i < n; i++) {
        if (rr() > p) continue;
        const a = (i / n) * TAU;
        const w = (TAU / n) * (0.35 + rr() * 0.6);
        g.fillStyle = col;
        g.beginPath();
        g.arc(C, C, r1, a, a + w);
        g.arc(C, C, r0, a + w, a, true);
        g.fill();
      }
    };
    bars(196, 238, 300, '#111216', 0.55);
    bars(150, 186, 220, '#2f6bff', 0.45);
    bars(108, 140, 160, '#111216', 0.5);
    ring(g, 244, 1, 'rgba(0,0,0,.4)');
    ring(g, 192, 1, 'rgba(0,0,0,.25)');
    ring(g, 146, 1, 'rgba(0,0,0,.25)');
    ring(g, 249, 2, 'rgba(255,255,255,.95)');
    disc(g, 74, '#fbfbfd');
    ring(g, 74, 1, 'rgba(0,0,0,.25)');
    textC(g, 'SWIM', 234, `700 13px ${MONO}`, '#111', 5);
    textC(g, 'CA / 3:40', 280, `500 7px ${MONO}`, '#555', 2);
    disc(g, 6, '#111');
  } else if (style === 'halftone') {
    // golden-angle dot spiral on black — Knee Socks (Arctic Monkeys)
    disc(g, 250, '#0b0b0e');
    const n = 2600;
    const ga = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < n; i++) {
      const r = 250 * Math.sqrt(i / n);
      if (r < 76 || r > 244) continue;
      const a = i * ga;
      const s = 0.5 + 2.1 * Math.pow((r - 76) / 170, 1.3) * (0.55 + 0.45 * Math.sin(a * 3 + r * 0.03));
      g.fillStyle = `rgba(255,255,255,${0.35 + 0.6 * (r / 250)})`;
      g.beginPath();
      g.arc(C + r * Math.cos(a), C + r * Math.sin(a), Math.max(0.4, s), 0, TAU);
      g.fill();
    }
    ring(g, 249, 1.6, 'rgba(255,255,255,.8)');
    disc(g, 66, '#2c2c30');
    ring(g, 66, 1, 'rgba(255,255,255,.35)');
    textC(g, 'ARCTIC', 236, `600 10px ${MONO}`, '#f2f2f7', 4);
    textC(g, 'KNEE SOCKS', 278, '500 6.5px Inter', '#8e8e93', 2);
    disc(g, 6, '#000');
  } else if (style === 'moire') {
    // two offset ring sets — 505 (Arctic Monkeys)
    disc(g, 250, radial([40, 250], [[0, '#e4e4ea'], [1, '#babac2']]));
    for (let r = 70; r < 250; r += 3.6) ring(g, r, 1.3, 'rgba(20,20,28,.5)');
    g.save();
    g.translate(10, 0);
    for (let r = 70; r < 262; r += 3.6) {
      g.strokeStyle = 'rgba(20,20,28,.5)';
      g.lineWidth = 1.3;
      g.beginPath();
      g.arc(C, C, r, 0, TAU);
      g.stroke();
    }
    g.restore();
    ring(g, 249, 2, 'rgba(255,255,255,.95)');
    disc(g, 60, '#09090b');
    ring(g, 60, 1.5, 'rgba(255,255,255,.4)');
    textC(g, 'AM—05', 236, `700 11px ${MONO}`, '#f2f2f7', 4);
    textC(g, '505', 278, '500 6.5px Inter', '#8e8e93', 2);
    disc(g, 5, '#d1d1d6');
  } else if (style === 'contour') {
    disc(g, 250, '#0c1424');
    const N = SIZE * k;
    const img = g.getImageData(0, 0, N, N);
    const D = img.data;
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        const u = (x / k - C) / 250;
        const v = (y / k - C) / 250;
        const r = Math.hypot(u, v);
        if (r > 1 || r < 0.3) continue;
        const f = Math.sin(u * 3.1 + Math.sin(v * 4.2) * 1.3) + Math.cos(v * 2.7 - Math.sin(u * 3.7) * 1.1) + r * 1.5;
        const band = Math.abs((((f * 9) % 1) + 1) % 1 - 0.5);
        if (band < 0.06) {
          const i = (y * N + x) * 4;
          const a = 1 - band / 0.06;
          D[i] = lerp(D[i], 90, a);
          D[i + 1] = lerp(D[i + 1], 230, a);
          D[i + 2] = lerp(D[i + 2], 255, a);
        }
      }
    }
    g.putImageData(img, 0, 0);
    ring(g, 249, 1.6, 'rgba(120,230,255,.8)');
    disc(g, 70, '#e8f7ff');
    ring(g, 70, 1, 'rgba(0,0,0,.3)');
    textC(g, 'TOPO', 236, `700 11px ${MONO}`, '#0c1424', 5);
    disc(g, 6, '#0c1424');
  } else if (style === 'sunburst') {
    disc(g, 250, radial([40, 250], [[0, '#b8b8c0'], [1, '#d6d6dc']]));
    for (let i = 0; i < 360; i++) {
      const a = (i / 360) * TAU;
      g.strokeStyle = i % 2 ? 'rgba(255,255,255,.55)' : 'rgba(30,30,40,.22)';
      g.lineWidth = 1.3;
      g.beginPath();
      g.moveTo(C + 80 * Math.cos(a), C + 80 * Math.sin(a));
      g.lineTo(C + 250 * Math.cos(a), C + 250 * Math.sin(a));
      g.stroke();
    }
    ring(g, 170, 6, '#111');
    ring(g, 249, 2, 'rgba(255,255,255,.9)');
    disc(g, 70, '#111114');
    ring(g, 70, 1, 'rgba(255,255,255,.4)');
    textC(g, 'RAY', 236, `700 11px ${MONO}`, '#f2f2f7', 6);
    disc(g, 5, '#d1d1d6');
  } else if (style === 'waves') {
    disc(g, 250, '#08080b');
    for (let i = 0; i < 26; i++) {
      const base = 86 + i * 6.2;
      const h = 200 + i * 6;
      curve((th) => base + 5 * Math.sin(9 * th + i * 0.35), `hsla(${h},90%,65%,.85)`, 1.1);
    }
    ring(g, 249, 1.6, 'rgba(255,255,255,.75)');
    disc(g, 64, '#f2f2f7');
    textC(g, 'WAVE', 236, `700 11px ${MONO}`, '#111', 5);
    disc(g, 6, '#000');
  } else if (style === 'dotgrid') {
    disc(g, 250, '#16161a');
    for (let y = 8; y < SIZE; y += 11) {
      for (let x = 8; x < SIZE; x += 11) {
        const r = Math.hypot(x - C, y - C);
        if (r < 78 || r > 244) continue;
        const q = x > C && y < C;
        g.fillStyle = q ? '#ff5a36' : `rgba(255,255,255,${0.25 + 0.55 * (r / 250)})`;
        g.beginPath();
        g.arc(x, y, q ? 2.2 : 1.6, 0, TAU);
        g.fill();
      }
    }
    ring(g, 249, 1.6, 'rgba(255,255,255,.7)');
    disc(g, 66, '#ff5a36');
    textC(g, 'GRID', 236, `700 11px ${MONO}`, '#111', 5);
    disc(g, 6, '#111');
  } else if (style === 'split') {
    disc(g, 250, '#0e0e11');
    g.save();
    g.beginPath();
    g.moveTo(C, C);
    g.arc(C, C, 250, -Math.PI / 2, Math.PI / 2);
    g.closePath();
    g.clip();
    disc(g, 250, radial([40, 250], [[0, '#e2e2e8'], [1, '#a9a9b1']]));
    g.restore();
    for (let r = 84; r < 248; r += 8) ring(g, r, 0.7, 'rgba(128,128,140,.45)');
    seg(214, 0.2, 1.1, 4, '#2f6bff');
    ring(g, 249, 1.6, 'rgba(255,255,255,.85)');
    disc(g, 62, '#2f6bff');
    textC(g, 'HALF', 236, `700 11px ${MONO}`, '#fff', 5);
    disc(g, 6, '#fff');
  }

  g.restore();
  return c.toDataURL();
}
