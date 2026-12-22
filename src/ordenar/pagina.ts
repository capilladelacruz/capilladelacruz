/** Arrastrar, ocultar, deshacer y guardar. */
interface Foto { id: string; o: string; oculta: boolean }
interface Proyecto { slug: string; name: string; fotos: Foto[] }
const $ = (id: string) => document.getElementById(id)!;
const lista = $('lista'), aviso = $('aviso'), deshacer = $('deshacer') as HTMLButtonElement;
let proyectos: Proyecto[] = []; const historia: { slug: string; fotos: Foto[] }[] = [];

/* ---------- Guardar: de uno en uno y siempre lo último ---------- */
const pendientes = new Set<string>(); let guardando = false, reloj = 0;
const decir = (t: string, mal = false) => { aviso.textContent = t; aviso.classList.toggle('mal', mal); clearTimeout(reloj); if (!mal && t === 'Guardado') reloj = window.setTimeout(() => { aviso.textContent = ''; }, 2500); };
const guardar = async (slug: string) => {
  pendientes.add(slug); if (guardando) return; guardando = true; decir('Guardando…');
  while (pendientes.size) {
    const s = [...pendientes][0], { fotos } = proyectos.find((p) => p.slug === s)!; pendientes.delete(s);
    try {
      const r = await fetch('/__orden', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ slug: s, orden: fotos.map((f) => f.o), ocultas: fotos.filter((f) => f.oculta).map((f) => f.o) }) });
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error);
    } catch (e) { guardando = false; pendientes.clear(); decir((e instanceof Error && e.message.startsWith('Las fotos') && e.message) || 'No se ha guardado. ¿Está encendido npm run dev?', true); return; }
  }
  guardando = false; decir('Guardado');
};
const cambiar = (p: Proyecto, fotos: Foto[]) => { historia.push({ slug: p.slug, fotos: p.fotos }); p.fotos = fotos; deshacer.disabled = false; pintar(p); guardar(p.slug); };
const atras = () => { const h = historia.pop(); if (!h) return; const p = proyectos.find((x) => x.slug === h.slug)!; p.fotos = h.fotos; deshacer.disabled = !historia.length; pintar(p); guardar(p.slug); };
deshacer.onclick = atras;
addEventListener('keydown', (e) => { if ((e.metaKey || e.ctrlKey) && !e.shiftKey && e.key.toLowerCase() === 'z') { e.preventDefault(); atras(); } });

/* ---------- Pintar ---------- */
const pintar = (p: Proyecto) => {
  const s = $(p.slug), ol = s.querySelector('ol')!, ocultas = p.fotos.filter((f) => f.oculta).length; let n = 0;
  s.querySelector('small')!.textContent = `${p.fotos.length - ocultas} fotos` + (ocultas ? `, ${ocultas} ${ocultas > 1 ? 'ocultas' : 'oculta'}` : '');
  const viejas = new Map([...ol.querySelectorAll<HTMLLIElement>('li')].map((li) => [li.dataset.o!, li]));
  ol.replaceChildren(...p.fotos.map((f) => {
    const li = viejas.get(f.o) ?? ficha(p, f); li.classList.toggle('oculta', f.oculta); li.querySelector('b')!.textContent = f.oculta ? '' : String(++n);
    const b = li.querySelector('button')!; b.textContent = f.oculta ? 'Mostrar' : 'Ocultar'; b.setAttribute('aria-label', `${b.textContent} ${f.o}`); li.setAttribute('aria-label', `${f.o}${f.oculta ? ', oculta' : `, posición ${n}`}. Flechas para mover.`); return li;
  }));
};
const mover = (p: Proyecto, o: string, a: number) => { const l = [...p.fotos], i = l.findIndex((f) => f.o === o); if (a < 0 || a >= l.length || a === i) return; l.splice(a, 0, ...l.splice(i, 1)); cambiar(p, l); };
const ficha = (p: Proyecto, f: Foto) => {
  const li = document.createElement('li'), img = new Image(), b = document.createElement('b'), t = document.createElement('button');
  li.dataset.o = f.o; li.tabIndex = 0; li.title = f.o; img.src = `/fotos/${p.slug}/${f.id}-mini.webp`; img.alt = ''; img.draggable = false; li.append(img, b, t);
  t.onclick = () => {
    const actual = p.fotos.find((x) => x.o === f.o)!; if (!actual.oculta && p.fotos.filter((x) => !x.oculta).length < 2) { decir('Tiene que quedar al menos una foto visible', true); return; }
    cambiar(p, p.fotos.map((x) => (x.o === f.o ? { ...x, oculta: !x.oculta } : x)));
  };
  li.onkeydown = (e) => { const d = ({ ArrowLeft: -1, ArrowRight: 1 } as Record<string, number>)[e.key]; if (!d || e.target !== li) return; e.preventDefault(); mover(p, f.o, p.fotos.findIndex((x) => x.o === f.o) + d); li.focus(); };
  li.onpointerdown = (e) => { if (e.button === 0 && !(e.target as Element).closest('button')) arrastrar(p, li, e); };
  return li;
};

/* ---------- Arrastrar ---------- */
const arrastrar = (p: Proyecto, li: HTMLLIElement, e0: PointerEvent) => {
  const ol = li.parentElement!, r = li.getBoundingClientRect(), dx = e0.clientX - r.left, dy = e0.clientY - r.top; let copia: HTMLElement | null = null, x = e0.clientX, y = e0.clientY, vivo = true;
  const colocar = () => {
    if (!copia) return; copia.style.left = x - dx + 'px'; copia.style.top = y - dy + 'px';
    const L = [...ol.children] as HTMLElement[]; let mejor: HTMLElement | null = null, d = Infinity;
    for (const c of L) { const q = c.getBoundingClientRect(), k = Math.hypot(x - q.left - q.width / 2, y - q.top - q.height / 2); if (k < d) { d = k; mejor = c; } }
    if (!mejor || mejor === li || d > r.width * 1.2) return; if (L.indexOf(mejor) > L.indexOf(li)) mejor.after(li); else mejor.before(li);
  };
  const rodar = () => { if (!vivo) return; if (copia) { const v = y < 130 ? (y - 130) / 6 : y > innerHeight - 90 ? (y - innerHeight + 90) / 6 : 0; if (v) { scrollBy(0, v); colocar(); } } requestAnimationFrame(rodar); };
  const mueve = (e: PointerEvent) => {
    x = e.clientX; y = e.clientY;
    if (!copia) { if (Math.hypot(x - e0.clientX, y - e0.clientY) < 5) return; copia = li.cloneNode(true) as HTMLElement; copia.className = 'vuela'; copia.style.width = r.width + 'px'; copia.style.height = r.height + 'px'; copia.style.listStyle = 'none'; document.body.append(copia); li.classList.add('hueco'); document.body.classList.add('arrastrando'); }
    colocar();
  };
  const acaba = (vale: boolean) => {
    vivo = false; removeEventListener('pointermove', mueve); removeEventListener('pointerup', suelta); removeEventListener('pointercancel', anula); removeEventListener('keydown', esc, true); if (!copia) return;
    copia.remove(); li.classList.remove('hueco'); document.body.classList.remove('arrastrando');
    const l = [...ol.children].map((c) => p.fotos.find((f) => f.o === (c as HTMLElement).dataset.o)!); if (vale && l.some((f, i) => f !== p.fotos[i])) cambiar(p, l); else pintar(p);
  };
  const suelta = () => acaba(true), anula = () => acaba(false), esc = (e: KeyboardEvent) => { if (e.key === 'Escape') acaba(false); };
  addEventListener('pointermove', mueve); addEventListener('pointerup', suelta); addEventListener('pointercancel', anula); addEventListener('keydown', esc, true); requestAnimationFrame(rodar);
};

/* ---------- Arranque ---------- */
fetch('/__orden').then((r) => r.json()).then((d: Proyecto[]) => {
  proyectos = d;
  for (const p of d) {
    const s = document.createElement('section'), h = document.createElement('h2'), m = document.createElement('small'), ol = document.createElement('ol'); s.id = p.slug; h.append(p.name, m); s.append(h, ol); lista.append(s);
    if (p.fotos.length) pintar(p); else { m.textContent = ''; const v = document.createElement('p'); v.className = 'vacio'; v.textContent = `Aún no tiene fotos. Ponlas en ~/Developer/capilla-fotos/${p.slug} y ejecuta npm run fotos.`; ol.replaceWith(v); }
  }
}).catch(() => decir('No puedo leer las fotos. ¿Está encendido npm run dev?', true));
