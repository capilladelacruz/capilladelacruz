/** La escena: una sola malla instanciada; cada ficha es una foto. */
import * as THREE from 'three';
import { MOVE } from '../config';
import { images, pide, type Foto } from './fotos';
import { repartir } from './reparto';
import { $, calm, clamp, medirMenu, settle, smooth } from './util';

export interface Ficha {
  i: number; s: number[]; p: number; m: number; first: boolean; d: number; r: number;
  pos: number[]; off: number[]; out: number[];
  w: number; h: number; yaw: number; a: number; br: number; key: number; zn: number; front: number; e: number;
  w0: number; h0: number; y0: number; a0: number; b0: number; k0: number; delay: number; gone: boolean; hide: boolean;
}
interface Muro { D: number; R: number; at: Map<Ficha, { x: number; y: number; w: number; h: number }>; mine: Ficha[]; max: number }
export type Pagina = number | 'bio';

export const N = 480, TAN = Math.tan((25 * Math.PI) / 180), RAD = 11.5;

/** Estado compartido. page: -1 bola · 0,1,2 proyecto · 'bio' */
export const st = {
  page: -1 as Pagina, asp: 1, tt: 99, dur: 1, run: false, frozen: false,
  hover: null as Ficha | null, wall: null as unknown as Muro, down: null as { t: number; m: number; x: number; y: number } | null,
};
export const o = { rx: 0, ry: 0, sc: 0, zoom: 0 }, v = { x: 0, y: 0, z: 0 }, mouse = { x: -1, y: -1 };
/** ¿Está la página en un proyecto? */
export const enProyecto = () => typeof st.page === 'number' && st.page >= 0;

/* ---------- Malla ---------- */
let R3: THREE.WebGLRenderer;
/** Falso si el navegador no tiene WebGL. */
export const crear = () => {
  try { R3 = new THREE.WebGLRenderer({ canvas: $<HTMLCanvasElement>('gl'), antialias: true, powerPreference: 'high-performance' }); return true; } catch { return false; }
};
const cam = new THREE.PerspectiveCamera(50, 1, 0.1, 400), scene = new THREE.Scene();
const quad = new THREE.PlaneGeometry(1, 1), geo = new THREE.InstancedBufferGeometry();
geo.index = quad.index; geo.setAttribute('position', quad.attributes.position); geo.setAttribute('uv', quad.attributes.uv);
const attr = (name: string) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(N * 8), 4); a.setUsage(THREE.DynamicDrawUsage); geo.setAttribute(name, a); return a; };
const aP = attr('iP'), aS = attr('iS'), aU = attr('iU');
const mat = new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { map: { value: null }, muro: { value: null } },
  vertexShader: `attribute vec4 iP,iS,iU;varying vec2 vU,vA;
  void main(){vU=iU.xy+uv*iU.zw;vA=iS.zw;float c=cos(iP.w),s=sin(iP.w);
  gl_Position=projectionMatrix*vec4(iP.xyz+vec3(position.x*iS.x*c,position.y*iS.y,-position.x*iS.x*s),1.);}`,
  // las coordenadas +10 apuntan a la textura nítida del proyecto abierto
  fragmentShader: 'uniform sampler2D map,muro;varying vec2 vU,vA;void main(){vec3 a=texture2D(map,vU).rgb,b=texture2D(muro,vU-vec2(10.,0.)).rgb;gl_FragColor=vec4(mix(a,b,step(5.,vU.x))*vA.y,vA.x);}' });
const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; scene.add(mesh);

/* ---------- Fichas ---------- */
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const SLOT = Array.from({ length: N }, (_, i) => { const u = 1 - (2 * (i + 0.5)) / N, w = Math.sqrt(1 - u * u), f = i * 2.399963; return [w * Math.cos(f), u, w * Math.sin(f)]; });
export const T: Ficha[] = SLOT.map((s, i) => ({ i, s, p: 0, m: 0, first: false, d: rnd(), r: rnd(), pos: [0, 0, -36], off: [0, 0, 0], out: [0, 0, -20],
  w: 0, h: 0, yaw: 0, a: 0, br: 1, key: -60, zn: 1, front: 1, e: 0, w0: 0, h0: 0, y0: 0, a0: 0, b0: 1, k0: -60, delay: 0, gone: true, hide: false }));
export const imgOf = (t: Ficha) => images[t.p][t.m];

/** Reparte las fotos por la bola: mismas veces cada una y las copias lo más lejos posible. */
const deal = () => {
  const all = images.flat(), pool = all.map((im, j) => { const n = Math.floor(N / all.length) + (j < N % all.length ? 1 : 0); return { im, left: n, n, at: [] as number[][] }; });
  T.forEach((t) => {
    let best = pool[0], bs = -1e9;
    for (const g of pool) {
      if (!g.left) continue; let d = 4; for (const a of g.at) d = Math.min(d, (a[0] - t.s[0]) ** 2 + (a[1] - t.s[1]) ** 2 + (a[2] - t.s[2]) ** 2);
      const sc = Math.min(d, 7 / g.n) * g.n + (g.left / g.n) * 2 + rnd() * 0.5; if (sc > bs) { bs = sc; best = g; }
    }
    best.left--; best.at.push(t.s); t.p = best.im.p; t.m = best.im.i; t.first = best.at.length === 1;
  });
};

/* ---------- Todas las miniaturas en una sola textura ---------- */
let cv: HTMLCanvasElement, celda = 0, sitio: Map<Foto, number[]>;
export const prepararTextura = () => {
  deal(); const all = images.flat(), k = Math.ceil(Math.sqrt(all.length)), cell = Math.min(640, Math.floor(4000 / k)); celda = cell - 8;
  cv = document.createElement('canvas'); cv.width = cv.height = k * cell; sitio = new Map();
  all.forEach((im, j) => {
    const x = (j % k) * cell, y = Math.floor(j / k) * cell, m = cell - 8, w = Math.round(im.asp > 1 ? m : m * im.asp), h = Math.round(im.asp > 1 ? m / im.asp : m);
    sitio.set(im, [x + 4, y + 4, w, h]); im.uv = [(x + 5) / cv.width, 1 - (y + 3 + h) / cv.height, (w - 2) / cv.width, (h - 2) / cv.height];
  });
};
export const pegar = (im: Foto) => { const [x, y, w, h] = sitio.get(im)!; cv.getContext('2d')!.drawImage(im.thumb!, x, y, w, h); };
export const subirTextura = () => {
  const t = new THREE.CanvasTexture(cv); t.anisotropy = R3.capabilities.getMaxAnisotropy(); t.minFilter = THREE.LinearMipmapLinearFilter;
  mat.uniforms.map.value?.dispose(); mat.uniforms.map.value = t; R3.initTexture(t);
};

/* ---------- Nitidez: el proyecto abierto usa su propia textura, a la resolución exacta de la pantalla ---------- */
let afinado = '';
const soltar = () => { mat.uniforms.muro.value?.dispose(); mat.uniforms.muro.value = null; images.flat().forEach((im) => { im.uvM = undefined; }); };
const afinar = async (clave: string) => {
  const { wall } = st, k = (innerHeight / 2 / TAN / (wall.D * 0.88)) * R3.getPixelRatio(), vale = () => afinado === clave;
  const piezas = wall.mine.map((t) => { const im = imgOf(t), e = wall.at.get(t)!; return { im, x: 0, y: 0, w: Math.round(e.w * k), h: Math.round(e.h * k) }; });
  if (!piezas.some((q) => Math.max(q.w, q.h) > celda)) { soltar(); return; }
  const fuentes = piezas.map((q) => (Math.max(q.w, q.h) > 950 && q.im.url ? pide(q.im.url, 'low').catch(() => q.im.thumb) : Promise.resolve(q.im.thumb)));
  const ancho = Math.min(4096, R3.capabilities.maxTextureSize); let x = 0, y = 0, alta = 0;
  for (const q of piezas) { const m = Math.min(1, (ancho - 8) / q.w); q.w = Math.round(q.w * m); q.h = Math.round(q.h * m); if (x + q.w + 8 > ancho) { x = 0; y += alta; alta = 0; } q.x = x + 4; q.y = y + 4; x += q.w + 8; alta = Math.max(alta, q.h + 8); }
  const alto = y + alta, e = Math.min(1, ancho / alto), c = document.createElement('canvas'), g = c.getContext('2d')!; c.width = Math.round(ancho * e); c.height = Math.round(alto * e); g.imageSmoothingQuality = 'high';
  for (const [i, q] of piezas.entries()) { const s = await fuentes[i]; await new Promise(requestAnimationFrame); if (!vale()) return; if (s) g.drawImage(s, q.x * e, q.y * e, q.w * e, q.h * e); } // una por fotograma: sin tirones
  const t = new THREE.CanvasTexture(c); t.anisotropy = R3.capabilities.getMaxAnisotropy(); t.minFilter = THREE.LinearMipmapLinearFilter; R3.initTexture(t);
  soltar(); mat.uniforms.muro.value = t; piezas.forEach((q) => { q.im.uvM = [10 + (q.x * e + 1) / c.width, 1 - ((q.y + q.h) * e - 1) / c.height, (q.w * e - 2) / c.width, (q.h * e - 2) / c.height]; });
};
/** Se llama en cada fotograma: con el muro ya quieto prepara su textura nítida, y de vuelta en la bola la suelta. */
export const cuidarNitidez = () => {
  if (st.tt < total()) return; const clave = enProyecto() ? `${st.page} ${innerWidth} ${innerHeight}` : '';
  if (clave === afinado || st.page === 'bio') return; afinado = clave; if (clave) afinar(clave); else soltar();
};

/* ---------- Colocación ---------- */
const size = (t: Ficha, h: number) => { const q = Math.sqrt(imgOf(t).asp); return [h * q, h / q]; };
const inWall = (t: Ficha) => enProyecto() && st.wall.at.has(t);

/** Muro del proyecto: cada foto una vez, en orden, en filas y en curva suave, llenando el hueco entre el menú y el borde de abajo. */
export const buildWall = () => {
  const D = 17, R = 45, f = innerHeight / 2 / TAN, chico = innerWidth < 700, borde = chico ? 12 : 20, gap = ((chico ? 8 : 12) * D) / f, mine = T.filter((t) => t.p === st.page && t.first).sort((a, b) => a.m - b.m);
  let am = 0; while (am < 1.1 && ((R * Math.sin(am)) / (D - R * (1 - Math.cos(am)))) * f < innerWidth / 2 - borde) am += 0.002;
  const W = 2 * R * am, hondo = (L: number) => D - R * (1 - Math.cos(Math.min(L / 2 / R, am))), arriba = innerHeight / 2 - menu - (chico ? 6 : 10), abajo = innerHeight / 2 - borde;
  const { filas, L } = repartir(mine.map((t) => imgOf(t).asp), { ancho: W, alto: (l) => ((arriba + abajo) * hondo(l)) / f, gap, minimo: (155 * D) / f, maximo: (330 * D) / f });
  const at: Muro['at'] = new Map(), H = filas.reduce((s, x) => s + x.h, gap * (filas.length - 1)); let y = (((arriba - abajo) / 2) * hondo(L)) / f + H / 2;
  filas.forEach(({ h, l }) => { let x = -L / 2; l.forEach((i) => { const w = imgOf(mine[i]).asp * h; at.set(mine[i], { x: x + w / 2, y: y - h / 2, w, h }); x += w + gap; }); y -= h + gap; });
  st.wall = { D, R, at, mine, max: Math.max(0, (L - W) / 2) }; o.sc = clamp(o.sc, -st.wall.max, st.wall.max);
};
/** De cada foto viaja la copia que se está viendo de frente. */
export const choose = (p: number) => { const best = new Map<number, Ficha>(); for (const t of T) { if (t.p !== p) continue; t.first = false; const b = best.get(t.m); if (!b || t.zn > b.zn) best.set(t.m, t); } best.forEach((t) => { t.first = true; }); };
export const dist = () => Math.max(36, RAD / (TAN * st.asp * 0.86));

/** Dónde debería estar cada ficha ahora mismo: [x,y,z,ancho,alto,giro,opacidad,brillo] */
export const goal = new Float32Array(8);
export const target = (t: Ficha) => {
  let x, y, z, w, h, yaw = 0, a = 1, b = 1;
  if (inWall(t)) {
    const { wall } = st, e = wall.at.get(t)!, an = clamp((e.x - o.sc) / wall.R, -1.6, 1.6);
    x = wall.R * Math.sin(an); z = -wall.D + wall.R * (1 - Math.cos(an)); y = e.y; w = e.w; h = e.h; yaw = -an; a = 1 - smooth(0.95, 1.25, Math.abs(an));
  } else if (st.page === -1) {
    const [sx, sy, sz] = t.s, cy = Math.cos(o.ry), si = Math.sin(o.ry), X = sx * cy - sz * si, Z0 = sx * si + sz * cy, c = Math.cos(o.rx), s = Math.sin(o.rx), Z = sy * s + Z0 * c;
    x = RAD * X; y = RAD * (sy * c - Z0 * s); z = RAD * Z - dist() + o.zoom; t.zn = Z; [w, h] = size(t, 1.5 + t.d * 0.5); b = 0.14 + 0.86 * smooth(-1, 0.7, Z);
  } else { [x, y, z] = t.out; [w, h] = size(t, 1.8); a = 0; }
  goal.set([x, y, z, w, h, yaw, a, b]);
};

/** Cambio de página: se guarda dónde está cada foto y viaja hasta su sitio nuevo. */
export const morph = (time: number) => {
  st.tt = 0; st.dur = calm ? 0.01 : time;
  for (const t of T) {
    const stay = st.page === -1 || inWall(t), was = t.gone, l = Math.hypot(t.pos[0], t.pos[1]);
    if (!stay && !was) { const f = 1.9 + t.r * 0.9, k = Math.max(l, 2.5) / (l || 1); t.out = [t.pos[0] * k * f, t.pos[1] * k * f, Math.min(-8, t.pos[2] + 7 + t.r * 8)]; }
    t.gone = !stay; target(t);
    for (let q = 0; q < 3; q++) t.off[q] = t.pos[q] - goal[q];
    t.w0 = t.w; t.h0 = t.h; t.y0 = t.yaw; t.a0 = t.a; t.b0 = t.br; t.k0 = t.key;
    const ring = clamp(l / RAD, 0, 1);
    t.delay = calm ? 0 : inWall(t) ? 0.14 + (st.wall.mine.indexOf(t) / st.wall.mine.length) * 0.38 : !stay ? ring * 0.16 + t.r * 0.1 : was ? 0.1 + t.r * 0.34 : 0.08 + t.r * 0.2;
  }
};
export const total = () => st.dur + 0.6;

/** Un paso de animación. */
export const step = (dt: number) => {
  st.tt += dt; const ball = st.page === -1, k = Math.exp(-dt * 3);
  if (!st.down) {
    if (ball) { if (!calm) o.ry -= dt * MOVE.spin; o.ry -= v.x * dt * 0.075; o.rx -= v.y * dt * 0.075; o.rx *= Math.exp(-dt * 0.12); }
    else if (enProyecto()) o.sc -= v.x * dt;
    v.x *= k; v.y *= k;
  }
  o.zoom += v.z * dt; v.z *= k; o.zoom = clamp(o.zoom, 0, 13); if (!ball) o.zoom *= k; o.rx = clamp(o.rx, -0.9, 0.9);
  if (enProyecto()) o.sc = clamp(o.sc, -st.wall.max, st.wall.max);
  for (const t of T) {
    target(t); const x = (st.tt - t.delay) / st.dur, f = settle(x), e = 1 - f, fa = t.gone ? settle(x * 1.7) : t.a0 < 0.05 ? settle(x * 1.25) : f;
    for (let q = 0; q < 3; q++) t.pos[q] = goal[q] + t.off[q] * e;
    let dy = goal[5] - t.y0; dy -= Math.round(dy / 6.283185) * 6.283185;
    t.w = goal[3] * f + t.w0 * e; t.h = goal[4] * f + t.h0 * e; t.yaw = t.y0 + dy * f; t.a = goal[6] * fa + t.a0 * (1 - fa); t.br = goal[7] * f + t.b0 * e; t.e = e;
    t.front = ball ? smooth(-0.02, 0.24, t.zn) : 1; // en la bola cada foto tiene capa fija: girando nunca se cruzan
    t.key = (ball ? (t.zn > -0.02 ? -20 : -42) + t.i / N : inWall(t) ? -5 + t.i / N : -30 + t.i / N) * f + t.k0 * e;
  }
};

const list: [number, Ficha, number][] = [], put = (key: number, t: Ficha, a: number) => list.push([key, t, a]);
export const draw = () => {
  list.length = 0;
  for (const t of T) {
    if (t.a < 0.008 || t.hide || t.pos[2] > -0.6 || t.w < 0.01) continue;
    if (t.front < 1) { put(t.key < -31 ? t.key : t.key - 22 * (1 - t.e), t, t.a); if (t.front > 0) put(t.key, t, t.a * t.front); } else put(t.key, t, t.a);
  }
  list.sort((a, b) => a[0] - b[0]); const P = aP.array as Float32Array, S = aS.array as Float32Array, U = aU.array as Float32Array;
  for (let j = 0, q = 0; j < list.length; j++, q += 4) {
    const [, t, a] = list[j], im = imgOf(t), u = (t.first && im.uvM) || im.uv;
    P[q] = t.pos[0]; P[q + 1] = t.pos[1]; P[q + 2] = t.pos[2]; P[q + 3] = t.yaw; S[q] = t.w; S[q + 1] = t.h; S[q + 2] = a; S[q + 3] = t.br; U[q] = u[0]; U[q + 1] = u[1]; U[q + 2] = u[2]; U[q + 3] = u[3];
  }
  geo.instanceCount = list.length; aP.needsUpdate = aS.needsUpdate = aU.needsUpdate = true; R3.render(scene, cam);
};

/** Ajusta el lienzo a la ventana. `menu`: dónde acaba el menú, en px. */
let menu = 58;
export const encajar = () => {
  menu = medirMenu();
  R3.setPixelRatio(Math.min(2, devicePixelRatio)); R3.setSize(innerWidth, innerHeight, false); st.asp = innerWidth / innerHeight; cam.aspect = st.asp; cam.updateProjectionMatrix(); if (enProyecto()) buildWall();
};

/* ---------- Foto bajo el cursor ---------- */
export const rect = (t: Ficha) => { const f = innerHeight / 2 / TAN / -t.pos[2], w = t.w * Math.abs(Math.cos(t.yaw)) * f, h = t.h * f; return { x: innerWidth / 2 + t.pos[0] * f - w / 2, y: innerHeight / 2 - t.pos[1] * f - h / 2, w, h }; };
export const pick = (x: number, y: number) => { let b: Ficha | null = null; for (const t of T) { if (t.a * t.front < 0.4 || t.pos[2] > -1) continue; const r = rect(t); if (x > r.x && x < r.x + r.w && y > r.y && y < r.y + r.h && (!b || t.key > b.key)) b = t; } return b; };
