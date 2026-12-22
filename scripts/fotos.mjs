/**
 * npm run fotos
 *
 * Lee los originales de ~/Developer/capilla-fotos/<proyecto>/ (nunca los modifica) y genera
 * en public/fotos/<proyecto>/ dos WebP por foto, en sRGB y sin EXIF ni GPS:
 *   001-mini.webp  900 px de lado largo   (bola, muro y retratos)
 *   001.webp       2560 px como máximo    (foto abierta)
 * y las listas src/datos/fotos.json y orden.json. Se puede repetir siempre que se añadan o quiten fotos.
 * Otra carpeta de origen:  npm run fotos -- /ruta/a/las/fotos
 */
import { existsSync } from 'node:fs';
import { mkdir, readdir, rename, rm } from 'node:fs/promises';
import { homedir } from 'node:os';
import { extname, join, parse } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { BIO, PROJECTS } from '../src/config.ts';
import { guardarFotos, guardarOrden, leerFotos, leerOrden } from '../src/datos/galeria.ts';

const repo = fileURLToPath(new URL('..', import.meta.url));
process.chdir(repo);
const origen = process.argv[2] ?? join(homedir(), 'Developer', 'capilla-fotos');
const destino = join(repo, 'public', 'fotos');
const VALE = /^\.(jpe?g|png|webp|tiff?)$/i;

if (!existsSync(origen)) {
  console.error(`No existe la carpeta de fotos: ${origen}. No he cambiado nada.`);
  process.exit(1);
}

const alfabeto = new Intl.Collator('es', { numeric: true, sensitivity: 'base' });
const leer = async (carpeta) => {
  const todo = (await readdir(join(origen, carpeta))).filter((f) => !f.startsWith('.')).sort(alfabeto.compare);
  const fuera = todo.filter((f) => !VALE.test(extname(f)));
  if (fuera.length) console.warn(`  ! ${carpeta}: no son fotos compatibles y las salto: ${fuera.join(', ')}`);
  return todo.filter((f) => VALE.test(extname(f)));
};

const convertir = async (entrada, carpeta, nombre) => {
  const webp = (lado, calidad, archivo) =>
    sharp(entrada)
      .rotate() // aplica la orientación de la cámara
      .resize(lado, lado, { fit: 'inside', withoutEnlargement: true })
      .toColorspace('srgb')
      .webp({ quality: calidad, effort: 5 })
      .toFile(join(carpeta, archivo));
  const mini = await webp(900, 80, `${nombre}-mini.webp`);
  const grande = await webp(2560, 84, `${nombre}.webp`);
  return { w: grande.width, h: grande.height, peso: mini.size + grande.size };
};

const antes = leerFotos();
const orden = leerOrden();
const datos = {};

for (const slug of [...PROJECTS.map((p) => p.slug), 'bio']) {
  if (!existsSync(join(origen, slug))) {
    datos[slug] = antes[slug] ?? [];
    console.log(`${slug}: no hay carpeta, dejo lo que había (${datos[slug].length})`);
    continue;
  }
  let fotos = (await leer(slug)).map((f) => ({ f, id: '' }));
  if (slug === 'bio') {
    fotos = BIO.people.flatMap(({ id }) => {
      const f = fotos.find((x) => parse(x.f).name.toLowerCase().includes(id))?.f;
      if (!f) console.warn(`  ! bio: falta la foto de ${id}, se verá su silueta`);
      return f ? [{ f, id }] : [];
    });
  }
  // Se prepara aparte y se cambia de golpe: si algo falla, lo anterior sigue intacto.
  const temporal = join(destino, `.${slug}`);
  await rm(temporal, { recursive: true, force: true });
  await mkdir(temporal, { recursive: true });
  datos[slug] = [];
  let peso = 0;
  for (const [i, { f, id }] of fotos.entries()) {
    const nombre = id || String(i + 1).padStart(3, '0');
    const r = await convertir(join(origen, slug, f), temporal, nombre);
    peso += r.peso;
    datos[slug].push({ id: nombre, o: f, w: r.w, h: r.h });
  }
  await rm(join(destino, slug), { recursive: true, force: true });
  await rename(temporal, join(destino, slug));
  // El orden de /ordenar va ligado al nombre del original: se respeta, y las fotos nuevas van al final.
  if (slug !== 'bio') {
    const o = (orden[slug] ??= { orden: [], ocultas: [] });
    const nuevas = datos[slug].map((d) => d.o).filter((x) => !o.orden.includes(x));
    if (nuevas.length && o.orden.length) console.log(`  + ${slug}: ${nuevas.length} nuevas, al final`);
    o.orden.push(...nuevas);
  }
  console.log(`${slug}: ${fotos.length} fotos, ${(peso / 1e6).toFixed(1)} MB`);
}

guardarFotos(datos);
guardarOrden(orden);
