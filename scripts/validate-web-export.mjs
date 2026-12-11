import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { runInNewContext } from 'node:vm';

const html = await readFile(resolve('dist/index.html'), 'utf8');
const headers = await readFile(resolve('dist/_headers'), 'utf8');
const manifest = JSON.parse(
  await readFile(resolve('dist/manifest.webmanifest'), 'utf8'),
);
const release = JSON.parse(
  await readFile(resolve('dist/app-version.json'), 'utf8'),
);
const worker = await readFile(resolve('dist/firebase-messaging-sw.js'), 'utf8');
const handlers = new Map();
const offlineShell = new Response(html);
const origin = 'https://niduna.test';
runInNewContext(worker, {
  URL,
  self: { location: { origin }, addEventListener: (name, handler) => handlers.set(name, handler) },
  importScripts() {},
  firebase: { initializeApp() {}, messaging() {} },
  caches: { open: async () => ({ match: async () => offlineShell }) },
  fetch: async () => { throw new Error('offline'); },
});

function workerResponse(path, mode = 'navigate', method = 'GET') {
  let response;
  handlers.get('fetch')({
    request: { url: new URL(path, origin).href, mode, method },
    respondWith: (promise) => { response = promise; },
  });
  return response;
}

assert.equal(await workerResponse('/?section=handoff'), offlineShell);
assert.equal(workerResponse('/app-version.json', 'cors'), undefined);
assert.equal(workerResponse('https://supabase.test/rest/v1/notes', 'cors'), undefined);
assert.equal(workerResponse('/', 'navigate', 'POST'), undefined);

if (!html.includes('/_expo/static/js/')) {
  throw new Error('Web export does not reference a JavaScript bundle');
}

if (!html.includes('/_expo/static/css/')) {
  throw new Error('Web export does not reference a CSS bundle');
}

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
