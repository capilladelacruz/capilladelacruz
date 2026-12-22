/** Cambiar de página (bola, proyectos, bio), enlaces # y gestos. */
import { MOVE, PROJECTS } from '../config';
import { buildWall, choose, dist, enProyecto, morph, mouse, o, pick, RAD, st, TAN, total, v, type Pagina } from './escena';
import { $ } from './util';
import { abierto, go, open, shut } from './visor';

const gl = $('gl');
const nameOf = (p: Pagina) => (p === 'bio' ? 'bio' : p >= 0 ? PROJECTS[p].slug : '');
export const fromHash = (): Pagina => { const h = location.hash.slice(1); return h === 'bio' ? 'bio' : PROJECTS.findIndex((p) => p.slug === h); };

/** Menú y bio: lo que cambia fuera del lienzo. */
export const marcar = (p: Pagina) => {
  $('ui').classList.toggle('has', p !== -1); document.querySelectorAll<HTMLElement>('[data-go]').forEach((b) => b.setAttribute('aria-current', String(b.dataset.go === String(p))));
  $('bio').classList.toggle('on', p === 'bio'); $('bio').inert = p !== 'bio'; if (p === 'bio') $('bio').scrollTop = 0;
};
export const apuntar = (p: Pagina) => { location.hash = nameOf(p); };
export const alPulsarMenu = (ir: (p: Pagina) => void, actual: () => Pagina) => {
  document.querySelectorAll<HTMLElement>('[data-go]').forEach((b) => { b.onclick = () => { const p = b.dataset.go === 'bio' ? 'bio' : +b.dataset.go!; ir(p === actual() ? -1 : p); }; });
  $('home').onclick = () => ir(-1);
};

export const goTo = (p: Pagina, hash = true) => {
  if (p === st.page) return; const from = st.page; st.page = p; st.hover = null; v.x = v.y = v.z = 0; o.sc = 0;
  if (p !== 'bio' && p >= 0) { o.sc = -1e6; choose(p); buildWall(); } morph(p === -1 ? MOVE.back : from === -1 ? MOVE.open : MOVE.open * 0.95);
  marcar(p); gl.classList.toggle('still', p === 'bio');
  if (hash) apuntar(p);
};

export const iniciarNavegacion = () => {
  alPulsarMenu((p) => goTo(p), () => st.page);
  addEventListener('hashchange', () => { if (st.run) { if (abierto()) shut(); goTo(fromHash(), false); } });

  /* Gestos: arrastrar con inercia, rueda, pellizco, teclado */
  const pts = new Map<number, number[]>(); let pinch = 0;
  const turn = (dx: number, dy: number) => { if (st.page === -1) { o.ry -= dx * 0.075; o.rx -= dy * 0.075; } else if (enProyecto()) o.sc -= dx; };
  gl.addEventListener('pointerdown', (e) => { gl.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); st.down = { t: performance.now(), m: 0, x: e.clientX, y: e.clientY }; v.x = v.y = 0; pinch = 0; gl.classList.add('drag'); });
  gl.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse') { mouse.x = e.clientX; mouse.y = e.clientY; mouse.nx = (e.clientX / innerWidth) * 2 - 1; mouse.ny = 1 - (e.clientY / innerHeight) * 2; } else mouse.x = -1;
    const { down } = st; if (!down || !pts.has(e.pointerId)) return; pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) v.z += (d - pinch) * 0.18; pinch = d; down.m = 99; return; }
    const u = (2 * TAN * (st.page === -1 ? dist() - RAD : 17)) / innerHeight, dx = (e.clientX - down.x) * u, dy = -(e.clientY - down.y) * u, now = performance.now(), dt = Math.max(8, now - down.t) / 1000;
    down.m += Math.abs(e.clientX - down.x) + Math.abs(e.clientY - down.y); down.x = e.clientX; down.y = e.clientY; down.t = now; turn(dx, dy); v.x = v.x * 0.6 + (dx / dt) * 0.4; v.y = v.y * 0.6 + (dy / dt) * 0.4;
  });
  const lift = (e: PointerEvent) => {
    if (!pts.delete(e.pointerId)) return; if (pts.size) { pinch = 0; return; } const c = st.down!; st.down = null; gl.classList.remove('drag');
    if (c.m < 7) { v.x = v.y = 0; if (e.type === 'pointerup' && st.tt > total() * 0.7) { const t = pick(e.clientX, e.clientY); if (t) open(t); else if (enProyecto()) goTo(-1); } } else if (performance.now() - c.t > 90) v.x = v.y = 0;
  };
  gl.addEventListener('pointerup', lift); gl.addEventListener('pointercancel', lift); gl.addEventListener('pointerleave', () => { mouse.x = -1; mouse.nx = mouse.ny = 0; });
  gl.addEventListener('wheel', (e) => { e.preventDefault(); const m = e.deltaMode ? 18 : 1; if (st.page === -1) v.z -= e.deltaY * m * 0.045; else if (enProyecto()) v.x -= (e.deltaY + e.deltaX) * m * 0.05; }, { passive: false });
  addEventListener('keydown', (e) => {
    if (!st.run) return; const back = e.key === 'Escape', dx = ({ ArrowLeft: -1, ArrowRight: 1 } as Record<string, number>)[e.key];
    if (abierto()) { if (back) shut(); else if (dx) go(dx); return; }
    if (back) goTo(-1); else if (dx) v.x -= dx * 14;
  });
};
