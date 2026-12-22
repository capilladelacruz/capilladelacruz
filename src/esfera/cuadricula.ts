/** Sin WebGL: las mismas fotos en una cuadrícula sencilla, con el mismo menú. */
import { PROJECTS } from '../config';
import type { Pagina } from './escena';
import { images } from './fotos';
import { alPulsarMenu, apuntar, fromHash, marcar } from './navegacion';
import { $ } from './util';

let page: Pagina = -1, dentro = false;
const ir = (p: Pagina, hash = true) => {
  page = p; marcar(p); const grid = $('grid'); grid.classList.toggle('off', p === 'bio');
  if (p !== 'bio') { grid.querySelectorAll('section').forEach((s, i) => { s.hidden = p !== -1 && p !== i; }); grid.scrollTop = 0; }
  if (hash) apuntar(p);
};
export const iniciarCuadricula = () => {
  $('gl').hidden = true;
  $('grid').innerHTML = PROJECTS.map((pr, p) => `<section><h2>${pr.name}</h2><div>${images[p].filter((im) => im.url).map((im) => `<a href="${im.url}" target="_blank" rel="noopener"><img src="${im.mini}" alt="${pr.name} ${im.i + 1}" loading="lazy"></a>`).join('')}</div></section>`).join('');
  alPulsarMenu((p) => ir(p), () => page);
  addEventListener('hashchange', () => { if (dentro) ir(fromHash(), false); });
  addEventListener('keydown', (e) => { if (dentro && e.key === 'Escape') ir(-1); });
};
export const mostrarCuadricula = () => { dentro = true; $('grid').hidden = false; ir(fromHash(), false); };
