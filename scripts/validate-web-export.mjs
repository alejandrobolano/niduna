import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const html = await readFile(resolve('dist/index.html'), 'utf8');
const headers = await readFile(resolve('dist/_headers'), 'utf8');
const manifest = JSON.parse(
  await readFile(resolve('dist/manifest.webmanifest'), 'utf8'),
);
const release = JSON.parse(
  await readFile(resolve('dist/app-version.json'), 'utf8'),
);
const sectionRoutes = [
  'relevo', 'registro', 'registro/resumen', 'bebe', 'bebe/documentos',
  'bebe/contactos', 'bebe/gastos', 'bebe/medicamentos', 'familia', 'familia/actividad',
  'records/summary', 'settings',
];

if (!html.includes('/_expo/static/js/')) {
  throw new Error('Web export does not reference a JavaScript bundle');
}

if (!html.includes('/_expo/static/css/')) {
  throw new Error('Web export does not reference a CSS bundle');
}

await Promise.all(sectionRoutes.map(async (route) => {
  const page = await readFile(resolve('dist', `${route}.html`), 'utf8');
  if (!page.includes('/_expo/static/js/')) {
    throw new Error(`Web export does not include an app bundle for /${route}`);
  }
}));

if (typeof release.releaseId !== 'string' || !release.releaseId) {
  throw new Error('Web export does not include a valid release identifier');
}

if (!headers.includes('/app-version.json\n  Cache-Control: no-store')) {
  throw new Error('Web release manifest is not protected from intermediary caches');
}

if (
  manifest.theme_color !== '#0F1428' ||
  manifest.background_color !== '#FFFCF6' ||
  manifest.color_scheme_dark?.theme_color !== '#0F1428' ||
  manifest.color_scheme_dark?.background_color !== '#171E35'
) {
  throw new Error('PWA manifest colors are not aligned with the app shell');
}

console.log('Validated web export assets');
