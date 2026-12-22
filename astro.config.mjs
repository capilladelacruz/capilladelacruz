// @ts-check
import { defineConfig } from 'astro/config';
import { SITE } from './src/config.ts';
import { ordenar } from './src/ordenar/integracion.ts';

// En las ramas de prueba de Cloudflare la imagen para compartir apunta a esa misma versión.
const { CF_PAGES_BRANCH, CF_PAGES_URL } = process.env;
const prueba = CF_PAGES_BRANCH && CF_PAGES_BRANCH !== 'main' ? CF_PAGES_URL : undefined;

// https://astro.build/config
export default defineConfig({ site: prueba ?? SITE.url, devToolbar: { enabled: false }, integrations: [ordenar()] });
