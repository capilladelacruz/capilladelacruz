/**
 * Qué fotos se ven y en qué orden (se usa al compilar y en /ordenar, nunca en el navegador).
 *   fotos.json: lo que ha generado `npm run fotos`; `o` es el archivo original de cada foto.
 *   orden.json: el orden y las ocultas, por archivo original. Lo escribe /ordenar.
 */
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export interface Dato { id: string; o: string; w: number; h: number }
export interface Orden { orden: string[]; ocultas: string[] }

const ruta = (f: string) => join(process.cwd(), 'src', 'datos', f);
const leer = <T>(f: string): Record<string, T> => (existsSync(ruta(f)) ? JSON.parse(readFileSync(ruta(f), 'utf8')) : {});
/** Escribe aparte y cambia de golpe: nunca queda un archivo a medias. */
const escribir = (f: string, datos: unknown) => { writeFileSync(ruta(f + '.tmp'), JSON.stringify(datos, null, 1) + '\n'); renameSync(ruta(f + '.tmp'), ruta(f)); };

export const leerFotos = () => leer<Dato[]>('fotos.json');
export const guardarFotos = (d: Record<string, Dato[]>) => escribir('fotos.json', d);
export const leerOrden = () => leer<Orden>('orden.json');
export const guardarOrden = (d: Record<string, Orden>) => escribir('orden.json', d);

/** Todas las fotos de un proyecto en su orden; las que aún no están en la lista van al final. */
export const ordenadas = (slug: string, fotos = leerFotos(), orden = leerOrden()) => {
  const { orden: lista = [], ocultas = [] } = orden[slug] ?? {}, sitio = (d: Dato) => { const i = lista.indexOf(d.o); return i < 0 ? Infinity : i; };
  return (fotos[slug] ?? []).map((d, i) => ({ ...d, i, oculta: ocultas.includes(d.o) })).sort((a, b) => { const x = sitio(a), y = sitio(b); return x === y ? a.i - b.i : x - y; });
};
/** Lo que sale en la web: sin las ocultas ni los nombres de archivo. */
export const visibles = (slug: string) => ordenadas(slug).filter((d) => !d.oculta).map(({ id, w, h }) => ({ id, w, h }));
