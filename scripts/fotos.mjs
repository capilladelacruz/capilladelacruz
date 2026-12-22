/**
 * npm run fotos
 *
 * Lee los originales de ~/Developer/capilla-fotos/<proyecto>/ (nunca los modifica) y genera
 * en public/fotos/<proyecto>/ dos WebP por foto, en sRGB y sin EXIF ni GPS:
 *   001-mini.webp  900 px de lado largo   (bola, muro y retratos)
 *   001.webp       2560 px como máximo    (foto abierta)
 * y la lista en src/datos/fotos.json. Se puede repetir siempre que se añadan o quiten fotos.
 * Otra carpeta de origen:  npm run fotos -- /ruta/a/las/fotos
 */
import { existsSync } from 'node:fs';
import { mkdir, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { extname, join, parse } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { BIO, PROJECTS } from '../src/config.ts';

const repo = fileURLToPath(new URL('..', import.meta.url));
const origen = process.argv[2] ?? join(homedir(), 'Developer', 'capilla-fotos');
const destino = join(repo, 'public', 'fotos');
const lista = join(repo, 'src', 'datos', 'fotos.json');
const VALE = /^\.(jpe?g|png|webp|tiff?)$/i;

if (!existsSync(origen)) {
  console.error(`No existe la carpeta de fotos: ${origen}. No he cambiado nada.`);
  process.exit(1);
}

const orden = new Intl.Collator('es', { numeric: true, sensitivity: 'base' });
const leer = async (carpeta) => {
  const todo = (await readdir(join(origen, carpeta))).filter((f) => !f.startsWith('.')).sort(orden.compare);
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

const antes = existsSync(lista) ? JSON.parse(await readFile(lista, 'utf8')) : {};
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
    datos[slug].push({ id: nombre, w: r.w, h: r.h });
  }
  await rm(join(destino, slug), { recursive: true, force: true });
  await rename(temporal, join(destino, slug));
  console.log(`${slug}: ${fotos.length} fotos, ${(peso / 1e6).toFixed(1)} MB`);
}

await writeFile(lista, JSON.stringify(datos, null, 1) + '\n');
