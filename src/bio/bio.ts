/** La bio: "La foto se quema". Juntarse, arder, leer la frase y volver exactamente al revés, en bucle. */
import { BIO } from '../config';
import { $, calm, clamp } from '../esfera/util';
import { revelar } from './foto';

/* Partitura: 0 = recién juntos, 1 = página en blanco. La vuelta es exactamente al revés.
   quema: la foto se sobreexpone, primero lo más claro · halo: el rectángulo brilla · luz: inunda la página
   crece: el rectángulo blanco se agranda hasta los bordes, sin degradado
   une: CAPILLA DE LA CRUZ se cierra en CAPILLADELACRUZ */
const NADA = [[0, 0], [1, 0]];
const SCORE = BIO.opening === 'luz'
  ? { quema: [[0, 0], [0.5, 1]], halo: [[0.12, 0], [0.52, 1]], luz: [[0.4, 0], [0.92, 1]], crece: NADA, une: [[0.46, 0], [0.88, 1]] }
  : { quema: [[0, 0], [0.42, 1]], halo: NADA, luz: NADA, crece: [[0.4, 0], [1, 1]], une: [[0.5, 0], [0.92, 1]] };
const RATIO = 4 / 5, { off, go, light, read } = BIO.time, SAY = BIO.say;
const soft = (x: number) => { x = clamp(x, 0, 1); return x * x * x * (x * (x * 6 - 15) + 10); };
/** Más pareja que `soft`: sin acelerón a mitad de camino. */
const suave = (x: number) => (1 - Math.cos(Math.PI * x)) / 2;
const nota = (u: keyof typeof SCORE, g: number, recta = false) => { const [[a, x], [b, y]] = SCORE[u]; return g <= 0 ? 0 : x + (y - x) * (recta ? clamp((g - a) / (b - a), 0, 1) : soft((g - a) / (b - a))); };

const bio = $('bio'), ui = $('ui'), lienzo = $<HTMLCanvasElement>('bgl'), frase = $('say');
const nombre = [...bio.querySelectorAll<HTMLElement>('.tx')], palabras = [...frase.querySelectorAll('span')], fotos = [...bio.querySelectorAll<HTMLImageElement>('[data-retrato]')];

/* ---------- Medidas ---------- */
let W = 0, H = 0, D = 1, w = 0, h = 0, gap = 0, top0 = 0, TW: number[] = [], SH = 0;
const medir = () => {
  W = bio.clientWidth; H = bio.clientHeight; const movil = Math.min(W, H) < 600; D = Math.min(movil ? 3 : 2, devicePixelRatio); // en el móvil, toda su resolución: borde nítido
  lienzo.width = Math.round(W * D); lienzo.height = Math.round(H * D);
  const s = W < 720, m = s ? 16 : 48, menu = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--fin-menu')) || (s ? 92 : 58);
  gap = s ? 14 : Math.min(56, W * 0.04); h = Math.min(movil && !s ? H - menu - 75 : H - (s ? 250 : 200), (W - m * 2 - gap) / 2 / RATIO); w = Math.round(h * RATIO * D) / D; h = Math.round(h * D) / D;
  top0 = Math.round(Math.max(menu + 4, (H - (s ? 0 : 64) - h - 46) / 2) * D) / D; TW = nombre.map((e) => e.getBoundingClientRect().width); SH = frase.offsetHeight;
};
/** Siempre 4:5, con zoom y posición; nunca se sale de la foto. */
const encuadre = (i: number) => { const { zoom, x, y } = BIO.people[i], a = fotos[i].naturalWidth / fotos[i].naturalHeight; let cw = 1, ch = 1; if (a > RATIO) cw = RATIO / a; else ch = a / RATIO; cw /= zoom; ch /= zoom; return [((1 - cw) / 2) * (1 + x), ((1 - ch) / 2) * (1 + y), cw, ch]; };

/* ---------- Pintar. k: 0 separados, 1 juntos · g: avance de la partitura ---------- */
let pincel: ReturnType<typeof revelar> = null, k = 0, g = 0, pintado = '', reloj = 0;
export const pintar = (nk: number, ng: number, T = reloj) => {
  k = nk; g = ng; ui.classList.toggle('tinta', g > 0); const clave = `${k} ${g} ${g > 0 && g < 1 ? T : ''}`; if (clave === pintado) return; pintado = clave; // quieto no gasta
  const s = ((w + gap) / 2) * (1 - k), xa = W / 2 - w / 2 - s, xb = W / 2 - w / 2 + s, y = top0 + h + 18;
  /* palabras: separadas → CAPILLA DE LA CRUZ → CAPILLADELACRUZ */
  const [t0, ...r] = TW, sp = 7 * (1 - nota('une', g)), l = (w + gap) / 2, one = r.reduce((a, b) => a + b, 0) + sp * (r.length - 1), all = t0 + sp * 1.15 + one;
  let x0 = -l - t0 / 2, x1 = l - one / 2; x0 += (-all / 2 - x0) * k; x1 += (all / 2 - one - x1) * k;
  nombre.forEach((e, i) => { e.style.transform = `translate3d(${i ? x1 : x0}px,${y}px,0)`; if (i) x1 += TW[i] + sp; });
  frase.style.transform = `translate3d(0,${y - SH}px,0)`;
  pincel?.({ S: [W * D, H * D], ra: [xa * D, top0 * D, w * D, h * D], rb: [xb * D, top0 * D, w * D, h * D], ca: encuadre(0), cb: encuadre(1), quema: [nota('quema', g)], halo: [nota('halo', g)], luz: [nota('luz', g)], crece: [suave(nota('crece', g, true))], T: [T] });
};

/* ---------- Frase: la última palabra es el nombre que ya está en pantalla, y no se mueve ---------- */
const IN: number[] = []; { let c = SAY.start; for (const l of BIO.phrase) { if (l) for (const _ of l.split(' ')) { IN.push(c); c += SAY.word; } c += SAY.line; } }
const completa = IN[IN.length - 1] + SAY.fade, blanco = completa + read + palabras.length * SAY.out + SAY.fade; // cuánto dura la página en blanco
const decir = (z: number) => { const e = completa + read; palabras.forEach((s, i) => s.classList.toggle('in', z >= IN[i] && z < e + (palabras.length - 1 - i) * SAY.out)); };

/** Un instante del bucle, en segundos. */
const hold = light * 2 + blanco, vuelta = off + go * 2 + hold;
export const instante = (t: number) => {
  const a = t - off, b = a - go, c = b - hold; decir(b >= light && b < light + blanco ? b - light : -1);
  if (a < 0) pintar(0, 0); else if (b < 0) pintar(soft(a / go), 0); else if (c < 0) pintar(1, b < light ? b / light : b < light + blanco ? 1 : (hold - b) / light); else pintar(1 - soft(c / go), 0);
};

/* ---------- Entrar, girar en bucle y salir ---------- */
type Estado = 'fuera' | 'entra' | 'bucle' | 'sale';
let estado: Estado = 'fuera', t = 0, last = 0, cuadro = 0, g0 = 0, sale = 0, volver = false, llegada: () => boolean = () => true;
/** La luz se está retirando para salir: la bola espera. */
export const bioRetirandose = () => estado === 'sale';

let lista: Promise<void> | null = null;
const fija = () => { bio.classList.add('fija'); };
export const prepararBio = () => (lista ??= (async () => {
  if (bio.classList.contains('fija')) return;
  try { await Promise.all(fotos.map((f) => f.decode())); await document.fonts.ready; pincel = revelar(lienzo, fotos); } catch { pincel = null; }
  if (pincel) { medir(); pintado = ''; } else fija();
})());

const paso = (now: number) => {
  cuadro = requestAnimationFrame(paso); const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now; reloj += dt;
  if (estado === 'entra') { if (llegada()) { estado = 'bucle'; t = 0; } return; }
  if (estado === 'bucle') { t = (t + dt) % vuelta; instante(t); return; }
  sale += dt; const f = sale / (0.35 + 0.6 * g0); pintar(k, g0 * (1 - soft(f))); // la misma luz, de vuelta y deprisa
  if (f < 1) return; pintar(k, 0);
  if (volver) { volver = false; estado = 'bucle'; t = off + go + hold; } else apagar();
};
const arrancar = () => { cancelAnimationFrame(cuadro); last = performance.now(); cuadro = requestAnimationFrame(paso); };
const apagar = () => { cancelAnimationFrame(cuadro); estado = 'fuera'; bio.classList.remove('on'); };

export const entrarBio = async () => {
  bio.inert = false; bio.scrollTop = 0; if (estado === 'sale') { volver = true; return; } if (estado !== 'fuera') return;
  estado = 'entra'; await prepararBio(); if (estado !== 'entra' || bio.inert) return; bio.classList.add('on'); if (bio.classList.contains('fija')) return;
  medir(); decir(-1); pintado = ''; pintar(0, 0); arrancar();
};
export const salirBio = () => {
  bio.inert = true; volver = false; if (estado === 'fuera' || estado === 'sale') return;
  if (bio.classList.contains('fija') || g <= 0) { apagar(); return; }
  decir(-1); estado = 'sale'; g0 = g; sale = 0;
};
export const iniciarBio = (haLlegado: () => boolean) => {
  llegada = haLlegado; if (calm || !('WebGL2RenderingContext' in window)) fija();
  addEventListener('resize', () => { if (!pincel || estado === 'fuera') return; medir(); pintado = ''; pintar(k, g); });
};
