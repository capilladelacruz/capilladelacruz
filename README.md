# Capilladelacruz

Web en Astro y Three.js: START → vídeo del logo → texto → bola de fotos → proyectos y bio.

| Orden | Qué hace |
| :-- | :-- |
| `npm install` | Instala lo necesario |
| `npm run dev` | La web en local, en `localhost:4321` |
| `npm run fotos` | Regenera las fotos de la web |
| `npm run build` | Genera la web en `dist/` |

## Cambiar textos, proyectos y tiempos

Todo está en `src/config.ts`.

## Añadir o quitar fotos

1. Cambia las fotos en `~/Developer/capilla-fotos/<proyecto>/` (JPG, PNG, WebP o TIFF; se ordenan por nombre).
2. `npm run fotos`
3. Haz commit de `public/fotos/` y `src/datos/fotos.json`.

## Ordenar y ocultar fotos

Con `npm run dev` encendido, abre `http://localhost:4321/ordenar` en este Mac. Arrastra, oculta o recupera fotos: se
guarda solo en `src/datos/orden.json` (haz commit de ese archivo). El orden va ligado al nombre del original, así que
`npm run fotos` lo respeta y pone las fotos nuevas al final. La página no existe en la web publicada, y las fotos
ocultas tampoco se publican.

## Añadir un proyecto

1. Crea su carpeta en `~/Developer/capilla-fotos/` y mete las fotos.
2. Añade una línea a `PROJECTS` en `src/config.ts`: `{ name: 'NOMBRE', slug: 'nombre-de-la-carpeta' },`
3. `npm run fotos`

Los originales no se tocan ni van al repo. Los retratos van en la carpeta `bio`, con `steven` y `robert` en el
nombre; mientras falten se ven las siluetas de `public/siluetas/`. Si un proyecto no tiene fotos, se dibujan
imágenes de relleno.

## Dónde está cada cosa

- `src/componentes/`: el HTML y los estilos de cada capa.
- `src/esfera/`: el movimiento. `inicio` (arranque), `recorrido` (intro), `escena` (bola y muros), `reparto` (tamaño y filas de cada proyecto), `navegacion`
  (menú, enlaces y gestos), `visor` (foto en grande), `cuadricula` (navegadores sin WebGL), `relleno`.
- `src/bio/`: la bio. `bio` (tiempos, frase, entrar y salir) y `foto` (el sombreador que quema la foto). La frase, los
  tiempos y el encuadre de cada retrato se cambian en `BIO`, en `src/config.ts`.
- `src/letra/`: IBM Plex Sans KR (Light y ExtraLight) en woff2, con su licencia. No trae tildes ni ñ.
- `scripts/fotos.mjs`: el conversor de fotos.
