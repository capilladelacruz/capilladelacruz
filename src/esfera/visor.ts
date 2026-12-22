/** Foto en grande: sale de su sitio y vuelve a él. */
import { MOVE } from '../config';
import { draw, enProyecto, imgOf, o, rect, st, step, T, type Ficha } from './escena';
import { grande, images, type Foto } from './fotos';
import { $, calm, clamp } from './util';

interface Caja { x: number; y: number; w: number; h: number }
let cur: Foto | null = null, src: Ficha | null = null, busy = false, viaje: Promise<unknown> = Promise.resolve();
const view = $('view'), pic = $<HTMLCanvasElement>('pic'), pic2 = $<HTMLCanvasElement>('pic2');
const EASE = 'cubic-bezier(.3,.75,.15,1)';

export const abierto = () => view.classList.contains('on');
const box = (im: Foto): Caja => { const pad = innerWidth < 700 ? 14 : 60, H = innerHeight - (innerWidth < 700 ? 150 : 124), w = Math.min(innerWidth - pad * 2, H * im.asp), h = w / im.asp; return { x: (innerWidth - w) / 2, y: (innerHeight - 56 - h) / 2 + 4, w, h }; };

/** Pinta lo que haya (la miniatura) y, cuando llega la foto grande, la cambia en el sitio. */
const puesta = new Map<HTMLCanvasElement, Foto>();
const paint = (c: HTMLCanvasElement, im: Foto, b: Caja) => {
  const d = Math.min(2, devicePixelRatio), g = grande(im), s = g.img || im.thumb;
  puesta.set(c, im); c.width = Math.round(b.w * d); c.height = Math.round(b.h * d);
  const x = c.getContext('2d')!; x.imageSmoothingQuality = 'high'; if (s) x.drawImage(s, 0, 0, c.width, c.height);
  Object.assign(c.style, { left: b.x + 'px', top: b.y + 'px', width: b.w + 'px', height: b.h + 'px' });
  if (!g.img && im.url) g.listo.then(() => viaje).then(() => { if (g.img && puesta.get(c) === im && cur === im) c.getContext('2d')!.drawImage(g.img, 0, 0, c.width, c.height); });
};
const via = (r: Caja, b: Caja) => `translate(${r.x - b.x}px,${r.y - b.y}px) scale(${r.w / b.w},${r.h / b.h})`;
/** Contador, y precarga de la foto siguiente y la anterior. */
const count = () => { $('cap').textContent = `${cur!.i + 1} / ${images[cur!.p].length}`; const L = images[cur!.p]; grande(L[(cur!.i + 1) % L.length]); grande(L[(cur!.i - 1 + L.length) % L.length]); };
const ms = calm ? 1 : MOVE.photo;

export const open = async (t: Ficha) => {
  if (busy || cur) return; busy = true; st.hover = null; cur = imgOf(t); src = t; const b = box(cur); paint(pic, cur, b);
  st.frozen = true; const r = rect(t); pic2.style.opacity = '0'; pic.style.opacity = '1'; view.classList.add('on'); view.inert = false; $('ui').inert = true;
  const an = pic.animate([{ transform: via(r, b) }, { transform: 'none' }], { duration: ms, easing: EASE, fill: 'both' }); viaje = an.finished;
  t.hide = true; draw(); requestAnimationFrame(() => view.classList.add('lit')); count(); await an.finished; an.cancel(); busy = false;
};
export const shut = async () => {
  if (busy || !cur) return; busy = true; const im = cur; if (src) src.hide = false; let t: Ficha | null | undefined = src && imgOf(src) === im ? src : null;
  if (!t) {
    if (enProyecto()) { t = T.find((x) => x.first && imgOf(x) === im)!; o.sc = clamp(st.wall.at.get(t)!.x, -st.wall.max, st.wall.max); if (!st.wall.max) o.sc = 0; }
    else t = T.filter((x) => imgOf(x) === im && x.zn > 0.35).sort((a, b) => b.zn - a.zn)[0]; step(0);
  }
  if (t) t.hide = true; draw(); view.classList.remove('lit'); const b = box(im);
  const an = pic.animate(t ? [{ transform: 'none' }, { transform: via(rect(t), b) }] : [{ opacity: 1 }, { opacity: 0 }], { duration: ms * 0.85, easing: EASE, fill: 'both' }); await an.finished;
  if (t) t.hide = false; draw(); view.classList.remove('on'); an.cancel(); view.inert = true; $('ui').inert = false; cur = src = null; st.frozen = false; busy = false;
};
export const go = async (d: number) => {
  if (busy || !cur) return; busy = true; const L = images[cur.p], im = L[(cur.i + d + L.length) % L.length], b = box(im); paint(pic2, im, b); cur = im; count();
  const t = calm ? 1 : 460, a = pic2.animate([{ opacity: 0, transform: `translateX(${d * 22}px)` }, { opacity: 1, transform: 'none' }], { duration: t, easing: EASE, fill: 'both' }), z = pic.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: `translateX(${-d * 22}px)` }], { duration: t * 0.7, easing: 'ease-out', fill: 'both' });
  viaje = Promise.all([a.finished, z.finished]); await viaje; paint(pic, im, b); a.cancel(); z.cancel(); pic2.style.opacity = '0'; busy = false;
};
/** Al cambiar el tamaño de la ventana. */
export const recolocar = () => { if (cur && !busy) paint(pic, cur, box(cur)); };

export const iniciarVisor = () => {
  let sx: number | null = null; view.addEventListener('pointerdown', (e) => { sx = e.clientX; });
  view.addEventListener('pointerup', (e) => { const dx = sx === null ? 0 : e.clientX - sx; sx = null; if ((e.target as Element).closest('#bar')) return; if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1); else shut(); });
  $('prev').onclick = () => go(-1); $('next').onclick = () => go(1);
};
