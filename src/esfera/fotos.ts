/** Las fotos de cada proyecto, sus miniaturas y sus versiones grandes. */
import { PROJECTS } from '../config';

export interface Foto {
  p: number; i: number; asp: number;
  /** Miniatura y foto grande (vacías si es una imagen de relleno). */
  mini?: string; url?: string;
  thumb?: CanvasImageSource;
  /** Solo relleno. */
  kind: number; seed: number;
  /** Su hueco en la textura común. */
  uv: number[];
  /** Y en la textura nítida del proyecto abierto. */
  uvM?: number[];
}

const ASP = [0.667, 1.5, 0.8, 1.5, 0.667, 1, 1.33, 0.75];
/** La lista ordenada viene escrita en la propia página (ver src/datos/galeria.ts). */
const lista = JSON.parse(document.getElementById('datos')!.textContent!) as Record<string, { id: string; w: number; h: number }[]>;

export const images: Foto[][] = PROJECTS.map((pr, p) => {
  const fotos = lista[pr.slug] ?? [], kind = pr.kind ?? p % 4;
  if (fotos.length) return fotos.map((f, i) => ({ p, i, kind, seed: 0, uv: [], asp: f.w / f.h, mini: `/fotos/${pr.slug}/${f.id}-mini.webp`, url: `/fotos/${pr.slug}/${f.id}.webp` }));
  return Array.from({ length: pr.n ?? 8 }, (_, i) => ({ p, i, kind, seed: kind * 40 + i * 1.37 + 3, uv: [], asp: ASP[(i * 5 + p * 3) % 8] }));
});

export const pide = async (src: string, prisa: 'low' | 'high') => {
  const g = new Image(); g.fetchPriority = prisa; g.src = src;
  await g.decode(); return g;
};

/** Trae todas las miniaturas (y dibuja las de relleno, si faltan fotos). `lista` avisa de cada una. */
export const cargarMiniaturas = async (prisa: 'low' | 'high', lista: (im: Foto) => void) => {
  const all = images.flat();
  const relleno = all.some((im) => !im.mini) ? await import('./relleno') : null;
  await Promise.all(all.map(async (im) => {
    if (im.mini) im.thumb = await pide(im.mini, prisa).catch(() => pide(im.mini!, prisa)).catch(() => undefined);
    else im.thumb = relleno!.dibujar(im, 900);
    if (im.thumb) lista(im);
  }));
};

/** Foto grande: se pide al abrirla (o al abrir su vecina) y se recuerdan las últimas. */
const cache = new Map<Foto, { img: HTMLImageElement | null; listo: Promise<unknown> }>();
export const grande = (im: Foto) => {
  let c = cache.get(im);
  if (!c) {
    const n = (c = { img: null, listo: Promise.resolve() } as { img: HTMLImageElement | null; listo: Promise<unknown> });
    if (im.url) n.listo = pide(im.url, 'high').then((g) => { n.img = g; }, () => { cache.delete(im); });
    cache.set(im, n);
    if (cache.size > 8) cache.delete(cache.keys().next().value!);
  }
  return c;
};
