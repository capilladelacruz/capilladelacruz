export const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
export const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
export const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
export const smooth = (a: number, b: number, x: number) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
/** Arranca suave y se posa despacio. */
export const settle = (x: number) => { x = 1 - Math.pow(1 - clamp(x, 0, 1), 2.1); return x * x * x * (x * (x * 6 - 15) + 10); };
