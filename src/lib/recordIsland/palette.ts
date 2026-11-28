import type { DiscStyle } from './patterns';

/** The light sheen over a chrome record and the faint one over a dark record (they don't turn with the disc) */
export const SHEEN_CHROME =
  'conic-gradient(from 0deg, rgba(255,255,255,0) 0deg, rgba(255,255,255,.45) 38deg, rgba(255,255,255,0) 80deg, rgba(0,0,0,.28) 125deg, rgba(0,0,0,0) 170deg, rgba(255,255,255,.45) 218deg, rgba(255,255,255,0) 260deg, rgba(0,0,0,.28) 305deg, rgba(0,0,0,0) 350deg)';
export const SHEEN_DARK =
  'conic-gradient(from 0deg, rgba(255,255,255,0) 0deg, rgba(255,255,255,0) 120deg, rgba(255,255,255,.22) 148deg, rgba(255,255,255,0) 176deg, rgba(255,255,255,0) 300deg, rgba(255,255,255,.22) 328deg, rgba(255,255,255,0) 356deg)';

/** Each pattern's tint, screened over its grooves under the sheen. Keep the layer even when "none"
    so browser compositing matches the Record Island spec. */
export const TINT: Record<DiscStyle, string> = {
  guilloche: 'none',
  radar: 'none',
  barcode: 'none',
  halftone: 'none',
  moire: 'none',
  contour: 'none',
  sunburst: 'none',
  waves: 'none',
  dotgrid: 'none',
  split: 'none',
};

/** The island's drop shadow, closed -> open: y offset, blur, alpha */
export const SHADOW = { y: [4, 24], blur: [10, 60], alpha: [0.18, 0.34] } as const;
/** The playing row's tint and a lifted row's extra tint (white at these alphas) */
export const ROW_TINT = 0.085;
export const ROW_LIFT_TINT = 0.08;
/** The tonearm's chrome gradient */
export const ARM_CHROME = ['#6e6e73', '#f2f2f7', '#8e8e93'] as const;
export const ARM_HUB = '#1c1c1e';
export const ARM_CAP = '#d1d1d6';
