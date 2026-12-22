/** La escena: una sola malla instanciada; cada ficha es una foto. */
import * as THREE from 'three';
import { MOVE } from '../config';
import { images, type Foto } from './fotos';
import { $, calm, clamp, settle, smooth } from './util';

export interface Ficha {
  i: number; s: number[]; p: number; m: number; first: boolean; d: number; r: number;
  pos: number[]; off: number[]; out: number[];
  w: number; h: number; yaw: number; a: number; br: number; hv: number; key: number; zn: number; front: number; e: number;
  w0: number; h0: number; y0: number; a0: number; b0: number; k0: number; delay: number; gone: boolean; hide: boolean;
}
interface Muro { D: number; R: number; rh: number; at: Map<Ficha, { x: number; y: number; w: number }>; mine: Ficha[]; max: number }
export type Pagina = number | 'bio';

export const N = 480, TAN = Math.tan((25 * Math.PI) / 180), RAD = 11.5;

/** Estado compartido. page: -1 bola · 0,1,2 proyecto · 'bio' */
export const st = {
  page: -1 as Pagina, asp: 1, tt: 99, dur: 1, clock: 0, run: false, frozen: false,
  hover: null as Ficha | null, wall: null as unknown as Muro, down: null as { t: number; m: number; x: number; y: number } | null,
};
export const o = { rx: 0, ry: 0, sc: 0, zoom: 0 }, v = { x: 0, y: 0, z: 0 }, mouse = { x: -1, y: -1, nx: 0, ny: 0, sx: 0, sy: 0 };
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
const mat = new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { map: { value: null } },
  vertexShader: `attribute vec4 iP,iS,iU;varying vec2 vU,vA;
  void main(){vU=iU.xy+uv*iU.zw;vA=iS.zw;float c=cos(iP.w),s=sin(iP.w);
  gl_Position=projectionMatrix*vec4(iP.xyz+vec3(position.x*iS.x*c,position.y*iS.y,-position.x*iS.x*s),1.);}`,
  fragmentShader: 'uniform sampler2D map;varying vec2 vU,vA;void main(){gl_FragColor=vec4(texture2D(map,vU).rgb*vA.y,vA.x);}' });
const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; scene.add(mesh);

/* ---------- Fichas ---------- */
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const SLOT = Array.from({ length: N }, (_, i) => { const u = 1 - (2 * (i + 0.5)) / N, w = Math.sqrt(1 - u * u), f = i * 2.399963; return [w * Math.cos(f), u, w * Math.sin(f)]; });
export const T: Ficha[] = SLOT.map((s, i) => ({ i, s, p: 0, m: 0, first: false, d: rnd(), r: rnd(), pos: [0, 0, -36], off: [0, 0, 0], out: [0, 0, -20],
  w: 0, h: 0, yaw: 0, a: 0, br: 1, hv: 1, key: -60, zn: 1, front: 1, e: 0, w0: 0, h0: 0, y0: 0, a0: 0, b0: 1, k0: -60, delay: 0, gone: true, hide: false }));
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
let cv: HTMLCanvasElement, sitio: Map<Foto, number[]>;
export const prepararTextura = () => {
  deal(); const all = images.flat(), k = Math.ceil(Math.sqrt(all.length)), cell = Math.min(640, Math.floor(4000 / k));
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

/* ---------- Colocación ---------- */
const size = (t: Ficha, h: number) => { const q = Math.sqrt(imgOf(t).asp); return [h * q, h / q]; };
const inWall = (t: Ficha) => enProyecto() && st.wall.at.has(t);

/** Muro del proyecto: cada foto una vez, en orden, en filas y en curva. */
export const buildWall = () => {
  const tall = st.asp < 0.8, D = 17, R = 27, H = 2 * TAN * D * (tall ? 0.66 : 0.74), gap = 0.34, mine = T.filter((t) => t.p === st.page && t.first).sort((a, b) => a.m - b.m);
  let am = 0; while (am < 1.1 && (R * Math.sin(am)) / (D - R * (1 - Math.cos(am))) < TAN * st.asp * 0.93) am += 0.01;
  const W = 2 * R * am, sum = mine.reduce((s, t) => s + imgOf(t).asp, 0); let rows: { w: number; l: Ficha[] }[] = [], rh = 0, fits = false, M = 0;
  const lay = (n: number, read: boolean) => {
    rh = Math.min(H * 0.6, (H - gap * (n - 1)) / n); rows = Array.from({ length: n }, () => ({ w: -gap, l: [] })); let acc = 0;
    mine.forEach((t) => { const a = imgOf(t).asp, r = read ? Math.min(n - 1, Math.floor(((acc + a / 2) / sum) * n)) : rows.reduce((b, x, i) => (x.w < rows[b].w - 0.01 ? i : b), 0); acc += a; rows[r].l.push(t); rows[r].w += a * rh + gap; });
    return Math.max(...rows.map((x) => x.w));
  };
  for (let n = 1; n <= (tall ? 6 : 4) && !fits; n++) { M = lay(n, true); fits = M <= W; } if (!fits) M = lay(tall ? 4 : 3, false);
  const at: Muro['at'] = new Map(), n = rows.length;
  rows.forEach((x, r) => { let q = fits ? -x.w / 2 : -M / 2; x.l.forEach((t) => { const w = imgOf(t).asp * rh; at.set(t, { x: q + w / 2, y: ((n - 1) / 2 - r) * (rh + gap) - 0.35, w }); q += w + gap; }); });
  st.wall = { D, R, rh, at, mine, max: fits ? 0 : (M - W) / 2 + 0.6 }; o.sc = clamp(o.sc, -st.wall.max, st.wall.max);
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
    x = wall.R * Math.sin(an); z = -wall.D + wall.R * (1 - Math.cos(an)); y = e.y; w = e.w; h = wall.rh; yaw = -an; a = 1 - smooth(0.95, 1.25, Math.abs(an));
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
  st.tt += dt; st.clock += dt; const ball = st.page === -1, k = Math.exp(-dt * 3), m = 1 - Math.exp(-dt * 5);
  mouse.sx += (mouse.nx - mouse.sx) * m; mouse.sy += (mouse.ny - mouse.sy) * m;
  if (!st.down) {
    if (ball) { if (!calm) o.ry -= dt * MOVE.spin; o.ry -= v.x * dt * 0.075; o.rx -= v.y * dt * 0.075; o.rx *= Math.exp(-dt * 0.12); }
    else if (enProyecto()) o.sc -= v.x * dt;
    v.x *= k; v.y *= k;
  }
  o.zoom += v.z * dt; v.z *= k; o.zoom = clamp(o.zoom, 0, 13); if (!ball) o.zoom *= k; o.rx = clamp(o.rx, -0.9, 0.9);
  if (enProyecto()) o.sc = clamp(o.sc, -st.wall.max, st.wall.max);
  const px = calm ? 0 : mouse.sx * 0.4, py = calm ? 0 : mouse.sy * 0.3, sway = calm || !ball ? 0 : Math.sin(st.clock * 0.5) * 0.14, kh = 1 - Math.exp(-dt * 9);
  for (const t of T) {
    target(t); const x = (st.tt - t.delay) / st.dur, f = settle(x), e = 1 - f, fa = t.gone ? settle(x * 1.7) : t.a0 < 0.05 ? settle(x * 1.25) : f;
    for (let q = 0; q < 3; q++) t.pos[q] = goal[q] + t.off[q] * e;
    const far = ball ? 1 : 1 + t.pos[2] / 60; t.pos[0] -= px * far; t.pos[1] += sway - py * far;
    t.hv += ((t === st.hover ? 1.045 : 1) - t.hv) * kh; let dy = goal[5] - t.y0; dy -= Math.round(dy / 6.283185) * 6.283185;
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
    const [, t, a] = list[j], u = imgOf(t).uv;
    P[q] = t.pos[0]; P[q + 1] = t.pos[1]; P[q + 2] = t.pos[2]; P[q + 3] = t.yaw; S[q] = t.w * t.hv; S[q + 1] = t.h * t.hv; S[q + 2] = a; S[q + 3] = t.br; U[q] = u[0]; U[q + 1] = u[1]; U[q + 2] = u[2]; U[q + 3] = u[3];
  }
  geo.instanceCount = list.length; aP.needsUpdate = aS.needsUpdate = aU.needsUpdate = true; R3.render(scene, cam);
};

/** Ajusta el lienzo a la ventana. */
export const encajar = () => {
  R3.setPixelRatio(Math.min(2, devicePixelRatio)); R3.setSize(innerWidth, innerHeight, false); st.asp = innerWidth / innerHeight; cam.aspect = st.asp; cam.updateProjectionMatrix(); if (enProyecto()) buildWall();
};

/* ---------- Foto bajo el cursor ---------- */
export const rect = (t: Ficha) => { const f = innerHeight / 2 / TAN / -t.pos[2], w = t.w * t.hv * Math.abs(Math.cos(t.yaw)) * f, h = t.h * t.hv * f; return { x: innerWidth / 2 + t.pos[0] * f - w / 2, y: innerHeight / 2 - t.pos[1] * f - h / 2, w, h }; };
export const pick = (x: number, y: number) => { let b: Ficha | null = null; for (const t of T) { if (t.a * t.front < 0.4 || t.pos[2] > -1) continue; const r = rect(t); if (x > r.x && x < r.x + r.w && y > r.y && y < r.y + r.h && (!b || t.key > b.key)) b = t; } return b; };
