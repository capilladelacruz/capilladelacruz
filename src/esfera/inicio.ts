/** Arranque: prepara la bola, carga las miniaturas durante la intro y une las piezas. */
import { LOAD_WAIT, MOVE } from '../config';
import { iniciarCuadricula, mostrarCuadricula } from './cuadricula';
import { crear, cuidarNitidez, draw, encajar, goal, morph, mouse, o, pegar, pick, prepararTextura, st, step, subirTextura, T, target, total } from './escena';
import { cargarMiniaturas } from './fotos';
import { fromHash, goTo, iniciarNavegacion } from './navegacion';
import { entrarDirecto, enVideo, iniciarRecorrido } from './recorrido';
import { $, calm } from './util';
import { bioRetirandose, iniciarBio, prepararBio } from '../bio/bio';
import { iniciarVisor, recolocar } from './visor';

const directo = fromHash() !== -1;

if (crear()) {
  /* La textura se sube en un momento quieto (nunca durante el vídeo, para no dar tirones) */
  let completas = false, subida = false;
  const subir = () => { if (!subida) { subida = completas; subirTextura(); } };
  encajar(); prepararTextura();
  const miniaturas = cargarMiniaturas(directo ? 'high' : 'low', pegar).then(() => { completas = true; if (!enVideo()) subir(); });

  let last = 0;
  const enter = async () => {
    await Promise.race([miniaturas, new Promise((ok) => setTimeout(ok, LOAD_WAIT))]); subir();
    st.page = -1; o.rx = 0.12; o.zoom = 0;
    for (const t of T) { target(t); const k = 0.16; t.pos = [goal[0] * k, goal[1] * k, goal[2] - 14]; t.a = 0; t.w = goal[3] * 0.3; t.h = goal[4] * 0.3; t.yaw = 0; t.br = goal[7]; t.key = -42; t.gone = true; }
    st.run = true; last = performance.now(); const h = directo ? fromHash() : -1;
    if (h !== -1) goTo(h, false); else { morph(MOVE.birth); for (const t of T) t.delay = calm ? 0 : 0.35 + t.r * 0.45; }
  };
  const loop = (now: number) => {
    requestAnimationFrame(loop); if (!st.run) return;
    // nunca dos escenas a la vez: la bola espera a que la luz de la bio se retire, y en la bio se para al acabar su vuelo
    if (bioRetirandose() || (st.page === 'bio' && st.tt >= total())) { last = now; return; }
    if (st.page === -1 && st.tt > total() + 1) prepararBio();
    cuidarNitidez(); const dt = Math.min(0.04, Math.max(0, (now - last) / 1000)); last = now; if (st.frozen) return;
    step(dt); st.hover = st.down || st.tt < total() || mouse.x < 0 || st.page === 'bio' ? null : pick(mouse.x, mouse.y); $('gl').classList.toggle('hit', !!st.hover); draw();
  };

  iniciarBio(() => st.tt >= total()); iniciarNavegacion(); iniciarVisor(); iniciarRecorrido(enter, () => { if (completas) subir(); }, !directo);
  addEventListener('resize', () => { encajar(); recolocar(); if (st.run && st.frozen) { step(0); draw(); } });
  requestAnimationFrame(loop);
} else {
  iniciarBio(() => true); iniciarCuadricula(); iniciarRecorrido(mostrarCuadricula, () => {}, !directo);
}
if (directo) entrarDirecto();
