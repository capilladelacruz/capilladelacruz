/** Recorrido: start → logo → texto → bola. */
import { FILM, QUESTION, READ, TEXT, VIDEO } from '../config';
import { $, calm, clamp } from './util';

/** Fases: 0 start · 1 vídeo · 1.5 saltando el vídeo · 2 texto · 3 dentro */
let timer = 0, phase = 0, seen = 0, stamp = 0;
let entrar: () => Promise<void> | void, enBlanco: () => void;
const film = $<HTMLVideoElement>('film');

/** Dos vídeos: vertical y horizontal. Se baja entero solo el que toca mientras se ve START y se reproduce desde memoria.
 *  Si giran la pantalla antes de pulsar, cambia al otro; después ya no. Si la descarga falla, se usa el archivo directo. */
const vertical = matchMedia('(orientation:portrait)');
const guardados = new Map<string, string>();
let enMemoria = false, bajada: Promise<void> = Promise.resolve(), corte = new AbortController();
const bajarVideo = () => {
  const cual = vertical.matches ? VIDEO.vertical : VIDEO.horizontal; corte.abort(); const { signal } = (corte = new AbortController());
  enMemoria = false; film.classList.toggle('ancho', !vertical.matches);
  const poner = (src: string) => { if (signal.aborted) return; film.src = src; enMemoria = true; };
  if (guardados.has(cual)) { poner(guardados.get(cual)!); return; }
  bajada = fetch(cual, { signal }).then((r) => { if (!r.ok) throw r.status; return r.blob(); }).then((b) => { const src = URL.createObjectURL(b); guardados.set(cual, src); return src; }, () => cual).then(poner);
};

export const enVideo = () => phase === 1 || phase === 1.5;
export const quitarStart = () => { $('start').classList.add('off'); $('start').inert = true; };

const enter = async () => {
  if (phase === 3) return; phase = 3; clearTimeout(timer); await entrar();
  $('write').classList.remove('on'); $('write').inert = true; $('logo').classList.remove('on'); $('logo').inert = true; $('ui').classList.add('on'); $('ui').inert = false;
};

/* El vídeo manda: el blanco sigue a su reloj, así que nunca se desincroniza */
const watch = () => {
  if (phase !== 1) return; const now = performance.now(), D = film.duration || 14, t = film.currentTime;
  if (t !== seen) { seen = t; stamp = now; if (t > 0) film.classList.add('in'); } $('wh').style.opacity = String(Math.pow(clamp((t - (D - FILM.white)) / (FILM.white - 0.12), 0, 1), 1.6));
  if (film.ended || t >= D - 0.06 || now - stamp > FILM.wait) write(); else requestAnimationFrame(watch);
};
const rodar = () => { stamp = performance.now(); film.play().then(() => requestAnimationFrame(watch), () => write()); };
const play = () => {
  phase = 1; seen = 0; film.volume = 1; quitarStart(); $('logo').classList.add('on'); $('logo').inert = false;
  if (enMemoria) rodar();
  else { film.load(); bajada.then(() => { if (phase === 1) rodar(); }); } // load() dentro del toque: Safari deja sonar el vídeo cuando llegue
};
const hush = () => { const v0 = film.volume, t0 = performance.now(), f = () => { const x = clamp((performance.now() - t0) / 500, 0, 1); film.volume = v0 * (1 - x); if (x < 1) requestAnimationFrame(f); else film.pause(); }; f(); };

const palabras = (t: string, clase = '') => t.trim().split(' ').map((w) => `<span${clase}>${w}</span>`).join(' ');
const parrafo = (p: string, i: number) => {
  const final = i === TEXT.length - 1 && p.endsWith(QUESTION);
  return '<p>' + (final ? palabras(p.slice(0, -QUESTION.length)) + '<br>' + palabras(QUESTION, ' class="q"') : palabras(p)) + '</p>';
};
const write = () => {
  if (phase >= 2) return; phase = 2; clearTimeout(timer); hush(); const bx = $('txt'); bx.className = ''; bx.innerHTML = TEXT.map(parrafo).join('');
  $('write').classList.add('on'); $('write').inert = false; $('write').scrollTop = 0; $('logo').classList.remove('on'); $('logo').inert = true; const w = [...bx.querySelectorAll('span')]; let i = 0;
  const next = () => {
    if (calm) { w.forEach((e) => e.classList.add('in')); i = w.length; } else w[i++].classList.add('in');
    if (i >= w.length) { timer = window.setTimeout(() => { bx.className = 'end'; timer = window.setTimeout(enter, READ.question); }, calm ? 20000 : READ.hold); return; }
    const e = w[i - 1]; timer = window.setTimeout(next, READ.word + (!e.nextElementSibling ? READ.para : /[.:?]$/.test(e.textContent!) ? READ.stop : 0));
  };
  timer = window.setTimeout(next, 600); enBlanco();
};

/** `alEntrar` muestra la bola; `alBlanco` avisa de que la pantalla está en blanco y quieta; `conVideo` es falso si se entra directo. */
export const iniciarRecorrido = (alEntrar: typeof entrar, alBlanco: () => void, conVideo: boolean) => {
  entrar = alEntrar; enBlanco = alBlanco;
  if (conVideo) { bajarVideo(); vertical.addEventListener('change', () => { if (phase === 0) bajarVideo(); }); }
  $('go').onclick = play; $('sk2').onclick = enter;
  $('snd').onclick = () => { film.muted = !film.muted; $('snd').textContent = film.muted ? 'sound off' : 'sound on'; $('snd').setAttribute('aria-pressed', String(!film.muted)); };
  $('sk1').onclick = () => { if (phase !== 1) return; phase = 1.5; $('wh').animate([{ opacity: +$('wh').style.opacity }, { opacity: 1 }], { duration: calm ? 1 : 450, easing: 'ease-in', fill: 'forwards' }).finished.then((a) => { write(); a.cancel(); }); };
};
/** Entrada directa con un enlace (#la-bandera): sin intro. */
export const entrarDirecto = () => { quitarStart(); return enter(); };
