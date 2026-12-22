/** /ordenar existe solo con `npm run dev` y solo desde este Mac. Al publicar, además, quita las fotos ocultas. */
import type { AstroIntegration } from 'astro';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { rmSync } from 'node:fs';
import { PROJECTS } from '../config.ts';
import { guardarOrden, leerFotos, leerOrden, ordenadas } from '../datos/galeria.ts';

const esMac = (q: IncomingMessage) => ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(q.socket.remoteAddress ?? '') && /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(q.headers.host ?? '');
const fin = (r: ServerResponse, codigo: number, datos: unknown) => { r.writeHead(codigo, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); r.end(JSON.stringify(datos)); };

const atender = async (q: IncomingMessage, r: ServerResponse) => {
  if (q.method === 'GET') return fin(r, 200, PROJECTS.map((p) => ({ slug: p.slug, name: p.name, fotos: ordenadas(p.slug) })));
  if (q.method !== 'POST' || !/^application\/json/.test(q.headers['content-type'] ?? '')) return fin(r, 405, {});
  let cuerpo = ''; for await (const c of q) { cuerpo += c; if (cuerpo.length > 1e6) return fin(r, 413, {}); }
  let d: { slug?: string; orden?: unknown; ocultas?: unknown }; try { d = JSON.parse(cuerpo); } catch { return fin(r, 400, {}); }
  const slug = PROJECTS.find((p) => p.slug === d.slug)?.slug; if (!slug || !Array.isArray(d.orden) || !Array.isArray(d.ocultas)) return fin(r, 400, {});
  const hay = new Set((leerFotos()[slug] ?? []).map((x) => x.o)), limpia = (l: unknown[]) => [...new Set(l)].filter((x): x is string => typeof x === 'string' && hay.has(x));
  const todo = leerOrden(), orden = limpia(d.orden), ocultas = limpia(d.ocultas);
  if (orden.length !== hay.size) return fin(r, 409, { error: 'Las fotos han cambiado. Recarga la página.' });
  todo[slug] = { orden, ocultas }; guardarOrden(todo); fin(r, 200, { ok: true });
};

export const ordenar = (): AstroIntegration => ({
  name: 'ordenar',
  hooks: {
    'astro:config:setup': ({ command, injectRoute }) => { if (command === 'dev') injectRoute({ pattern: '/ordenar', entrypoint: './src/ordenar/pagina.astro', prerender: true }); },
    'astro:server:setup': ({ server }) => {
      server.middlewares.use((q, r, sigue) => {
        const ruta = (q.url ?? '').split('?')[0].replace(/\/$/, ''); if (ruta !== '/ordenar' && ruta !== '/__orden') return sigue();
        if (!esMac(q)) { r.writeHead(404); r.end('No encontrado'); return; }
        if (ruta === '/__orden') atender(q, r).catch((e) => fin(r, 500, { error: String(e) })); else sigue();
      });
    },
    'astro:build:done': ({ dir }) => { for (const { slug } of PROJECTS) for (const f of ordenadas(slug)) if (f.oculta) for (const x of [`${f.id}.webp`, `${f.id}-mini.webp`]) rmSync(new URL(`fotos/${slug}/${x}`, dir), { force: true }); },
  },
});
