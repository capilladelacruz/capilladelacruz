/**
 * CONTENIDO Y RITMO: todo lo que se cambia a menudo está aquí.
 * Las fotos no van aquí: se generan con `npm run fotos` (ver README).
 */

export const SITE = {
  title: 'Capilladelacruz',
  description: 'Capilladelacruz is both the maker and the product of its own making.',
  url: 'https://capilladelacruz.com',
  instagram: 'https://www.instagram.com/capilladelacruz/',
};

/** Proyecto nuevo: crea su carpeta en ~/Developer/capilla-fotos, añade aquí { name, slug } y ejecuta `npm run fotos`.
 *  `slug` = nombre de la carpeta y enlace (#la-bandera). Opcionales, solo si aún no tiene fotos: `n` y `kind`,
 *  cuántas imágenes de relleno y de qué tipo (0 luz · 1 tela · 2 baile · 3 mar). */
export const PROJECTS: { name: string; slug: string; n?: number; kind?: number }[] = [
  { name: 'ES LOVE ESTALLADO', slug: 'es-love-estallado', n: 15, kind: 0 },
  { name: 'LA BANDERA', slug: 'la-bandera', n: 14, kind: 1 },
  { name: 'LA BALA', slug: 'la-bala', n: 6, kind: 3 },
];

/** Texto de la intro, un párrafo por línea. */
export const TEXT = [
  'Capilladelacruz was created as an answer to the question: What matters to us?',
  'Around this statement, our practice moves in an attempt to define the undefinable. What we see, perceive and sense is just the surface level of what we truly care about. Only by transcending the limits of this world can we decipher the real fragments of it.',
  "Without ever deciding, we are the result of two forces colliding, coming together and drifting apart from time to time, finding answers to questions we didn't even know existed.",
  'The following images are the result of our silence. We leave you with fractions of our history that inevitably became our work. Capilladelacruz is both the maker and the product of its own making.',
  'Capilladelacruz always remains, somewhere in the distance, omnipresent. It becomes tangible only through images, giving shape to something we never thought could exist.',
  'And now, we ask you: Do we matter?',
];
/** Lo único que queda al final. Debe ser el final del último párrafo; va en su propia línea. */
export const QUESTION = 'Do we matter?';

/** La bio: los dos retratos se juntan, la foto se quema a blanco, aparece la frase y todo vuelve al revés, en bucle. */
export const BIO = {
  /** De izquierda a derecha. `id` = nombre de la foto en la carpeta bio (robert.jpg, steven.jpg); `name` solo describe la foto a
   *  lectores de pantalla. Encuadre dentro del 4:5: `zoom` desde 1; `x` e `y` de -1 a 1 (solo se notan con zoom). */
  people: [
    { id: 'robert', name: 'Robert Abad Capilla', zoom: 1, x: 0, y: 0 },
    { id: 'steven', name: 'Steven Bernhard', zoom: 1, x: 0, y: 0 },
  ],
  /** El nombre, por palabras: la primera va bajo la foto izquierda y las demás bajo la derecha. */
  words: ['CAPILLA', 'DE', 'LA', 'CRUZ'],
  /** La frase, por líneas ('' = línea vacía). Su última palabra es el nombre, que ya está en pantalla y no se mueve. */
  phrase: ['We have interesting stories of our own,', 'but this is not about us.', '', 'Capilladelacruz is about'],
  /** Segundos: pausa separados · viaje · luz (de juntos a página en blanco) · lectura con la frase completa. */
  time: { off: 1.2, go: 4.4, light: 4.8, read: 3.6 },
  /** Cómo se llena la página: 'rectangulo' (la foto quemada crece, borde limpio) o 'luz' (resplandor; va mejor con light: 5.2). */
  opening: 'rectangulo' as 'rectangulo' | 'luz',
  /** Segundos: espera inicial, por palabra, pausa entre líneas, salida por palabra y fundido. */
  say: { start: 0.4, word: 0.26, line: 0.45, out: 0.09, fade: 1 },
};

/** Texto de la intro, en ms: por palabra; pausa añadida tras . : ? y entre párrafos; espera al terminar; pregunta sola. */
export const READ = { word: 200, stop: 450, para: 900, hold: 3000, question: 2600 };
/** Vídeo de la intro según la forma de la pantalla (archivos en public/). */
export const VIDEO = { horizontal: '/logo.mp4', vertical: '/logo-vertical.mp4' };
/** white: segundos finales en que el vídeo funde a blanco · wait: ms máximos sin avanzar antes de saltarlo. */
export const FILM = { white: 1.9, wait: 7000 };
/** Giro en rad/s; tiempos en s (photo en ms). */
export const MOVE = { spin: 0.024, birth: 2.6, open: 1.7, back: 1.9, photo: 750 };
/** ms máximos que se espera a las miniaturas antes de mostrar la bola. */
export const LOAD_WAIT = 12000;
