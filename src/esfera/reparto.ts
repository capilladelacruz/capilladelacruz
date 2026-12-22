/** Cómo se colocan las fotos de un proyecto: filas del mismo ancho, en orden y con la misma separación. Solo cuentas. */
export interface Hueco {
  /** Ancho útil, y alto útil según lo ancho que sea el conjunto (la curva agranda los extremos). */
  ancho: number; alto: (L: number) => number;
  gap: number;
  /** Tamaño medio por debajo del cual se prefiere deslizar, y alto máximo de fila al deslizar. */
  minimo: number; maximo: number;
}
export interface Fila { h: number; l: number[] }
export interface Reparto { filas: Fila[]; L: number }

const alto = (f: Fila[], gap: number) => f.reduce((s, x) => s + x.h, gap * (f.length - 1));
const area = (f: Fila[], A: number[]) => f.reduce((s, x) => s + x.h * x.h * x.l.reduce((q, i) => q + A[i], 0), 0);
/** Alto de cada fila para que todas midan L de ancho. */
const estirar = (l: number[][], A: number[], L: number, gap: number): Fila[] => l.map((x) => ({ l: x, h: (L - gap * (x.length - 1)) / x.reduce((q, i) => q + A[i], 0) }));
/** El mayor L (hasta `tope`) con el que las filas caben de alto. */
const ajustar = (l: number[][], A: number[], hu: Hueco, tope: number): Reparto => {
  let a = 0, b = tope; const cabe = (L: number) => alto(estirar(l, A, L, hu.gap), hu.gap) <= hu.alto(L);
  if (!cabe(b)) { for (let q = 0; q < 26; q++) { const m = (a + b) / 2; if (cabe(m)) a = m; else b = m; } } else a = b;
  return { L: a, filas: estirar(l, A, a, hu.gap) };
};

/** Todas a la vista: prueba muchas alturas de fila y se queda con la que más superficie ocupa. */
const entero = (A: number[], hu: Hueco): Reparto => {
  const n = A.length, vistos = new Set<string>(), sum = [0]; A.forEach((a) => sum.push(sum[sum.length - 1] + a)); let mejor: Reparto | null = null, nota = -1;
  for (const parte of [1, 0.85, 0.7, 0.55, 0.42, 0.3]) for (let filas = 1; filas <= Math.min(n, 9); filas += 0.25) {
    const W = hu.ancho * parte, h = (hu.alto(W) - hu.gap * (filas - 1)) / filas; if (h <= 0) continue;
    const coste = [0], corte = [0]; // la partición en filas más parejas para esa altura
    for (let j = 1; j <= n; j++) { coste[j] = Infinity; for (let i = 0; i < j; i++) { const d = (W - hu.gap * (j - i - 1)) / (sum[j] - sum[i]) / h, c = coste[i] + (d <= 0 ? 1e9 : Math.log(d) ** 2); if (c < coste[j]) { coste[j] = c; corte[j] = i; } } }
    const l: number[][] = []; for (let j = n; j > 0; j = corte[j]) l.unshift(Array.from({ length: j - corte[j] }, (_, k) => corte[j] + k));
    const clave = l.map((x) => x.length).join(); if (vistos.has(clave)) continue; vistos.add(clave);
    const r = ajustar(l, A, hu, hu.ancho), hs = r.filas.map((x) => x.h); if (Math.min(...hs) <= 0) continue;
    const s = area(r.filas, A) * Math.min(1, 1.7 / (Math.max(...hs) / Math.min(...hs))); if (s > nota) { nota = s; mejor = r; }
  }
  return mejor!;
};

/** Cambia de fila fotos cercanas en el orden hasta que las filas midan casi lo mismo. */
const igualar = (l: number[][], w: number[], A: number[]) => {
  const mal = () => { const m = w.reduce((a, b) => a + b, 0) / w.length; return w.reduce((s, x) => s + (x - m) ** 2, 0); };
  for (let vuelta = 0; vuelta < 40; vuelta++) {
    let mejor = mal() - 1e-3, plan: (() => void) | null = null;
    l.forEach((x, r) => l.forEach((y, q) => { if (r === q) return; x.forEach((i, a) => {
      const probar = (dr: number, dq: number, f: () => void) => { w[r] += dr; w[q] += dq; const m = mal(); w[r] -= dr; w[q] -= dq; if (m < mejor) { mejor = m; plan = () => { w[r] += dr; w[q] += dq; f(); }; } };
      if (i >= A.length - 3 && x.length > 1) probar(-A[i], A[i], () => { x.splice(a, 1); y.push(i); });
      y.forEach((j, b) => { if (i < j && j - i <= 4) probar(A[j] - A[i], A[i] - A[j], () => { x[a] = j; y[b] = i; }); });
    }); }));
    if (!plan) break; (plan as () => void)(); l.forEach((x) => x.sort((a, b) => a - b));
  }
};

/** Demasiadas para verlas grandes de una vez: filas más largas que la pantalla, que se deslizan. */
const deslizante = (A: number[], hu: Hueco): Reparto | null => {
  let mejor: Reparto | null = null, nota = -1;
  for (let n = 1; n <= Math.min(5, A.length); n++) {
    const l: number[][] = Array.from({ length: n }, () => []), w = l.map(() => 0);
    A.forEach((a, i) => { let r = 0; for (let q = 1; q < n; q++) if (w[q] < w[r] - 0.01) r = q; l[r].push(i); w[r] += a; }); // cada foto, a la fila más corta: se leen en orden al deslizar
    igualar(l, w, A);
    let r = ajustar(l, A, hu, 1e4); const gorda = Math.max(...r.filas.map((x) => x.h * Math.max(...x.l.map((i) => A[i])))), hs = r.filas.map((x) => x.h);
    if (hs.reduce((a, b) => a + b, 0) / n > hu.maximo) continue;
    if (gorda > hu.ancho) r = ajustar(l, A, hu, (r.L * hu.ancho) / gorda); // ninguna foto más ancha que la pantalla
    const s = Math.min(r.L, hu.ancho) * alto(r.filas, hu.gap) * Math.sqrt(area(r.filas, A) / A.length) ** 0.3; if (s > nota) { nota = s; mejor = r; }
  }
  return mejor;
};

export const repartir = (A: number[], hu: Hueco): Reparto => {
  const r = entero(A, hu); if (Math.sqrt(area(r.filas, A) / A.length) >= hu.minimo) return r;
  const d = deslizante(A, hu); return d && area(d.filas, A) > area(r.filas, A) * 1.15 ? d : r;
};
