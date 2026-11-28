export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a: number, b: number, u: number) => a + (b - a) * u;
export const seg = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
export const eIO = (u: number) => {
  u = clamp(u);
  return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
};
export const eO = (u: number) => 1 - Math.pow(1 - clamp(u), 4);
export const sst = (a: number, b: number, x: number) => {
  x = seg(x, a, b);
  return x * x * (3 - 2 * x);
};
export const mj = (u: number) => {
  u = clamp(u);
  return u * u * u * (10 - 15 * u + 6 * u * u);
};
