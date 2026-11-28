/** Small maths for Record Island: pure easing, spring, and interpolation helpers */
export const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
/** Cubic in-out */
export const ease = (p: number) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
/** Cubic out */
export const eout = (p: number) => 1 - Math.pow(1 - p, 3);
/** Cubic in */
export const ein = (p: number) => p * p * p;
export const linear = (p: number) => p;
/** 0 -> 1 between times a and b, eased */
export const seg = (t: number, a: number, b: number, e: (p: number) => number = ease) =>
  e(clamp((t - a) / (b - a)));
/** A damped spring from 0 to 1 over x = 0 ... 1.5 (overshoots a little) */
export const spring = (x: number) =>
  x <= 0 ? 0 : x >= 1.5 ? 1 : 1 - Math.exp(-6.5 * x) * Math.cos(8.5 * x);
