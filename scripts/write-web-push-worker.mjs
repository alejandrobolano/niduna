import { existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { loadEnvFile } from 'node:process';

for (const path of ['.env.local', '.env']) {
  if (existsSync(path)) {
    loadEnvFile(path);
  }
}

const firebaseVersion = '12.16.0';
const outputDirectory = resolve('dist');
const outputPath = resolve(outputDirectory, 'firebase-messaging-sw.js');
const config = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
};
const isConfigured = Object.values(config).every(Boolean);

async function listAssets(directory) {
  const entries = await readdir(resolve(outputDirectory, directory), { withFileTypes: true });
  return (await Promise.all(entries.map((entry) => {
    const path = `${directory}/${entry.name}`;
    return entry.isDirectory() ? listAssets(path) : [`/${path}`];
  }))).flat();
}

const shellPaths = (await listAssets('_expo/static')).filter((path) => /\.(?:js|css)$/.test(path)).sort();
const html = await readFile(resolve(outputDirectory, 'index.html'), 'utf8');
const cacheVersion = createHash('sha256').update(html).update(JSON.stringify(shellPaths)).digest('hex').slice(0, 20);

const baseWorker = `
const cachePrefix = 'niduna-relevo-shell-';
const shellCache = cachePrefix + '${cacheVersion}';
const shellPaths = new Set(${JSON.stringify(shellPaths)});
self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(shellCache);
    await cache.addAll(['/', ...shellPaths].map((path) => new Request(path, { cache: 'reload' })));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((key) => key.startsWith(cachePrefix) && key !== shellCache)
      .map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (request.mode === 'navigate' && url.pathname === '/') {
    event.respondWith(fetch(request).catch(async (error) => {
      const cached = await (await caches.open(shellCache)).match('/');
      if (cached) return cached;
      throw error;
    }));
  } else if (shellPaths.has(url.pathname)) {
    event.respondWith((async () => {
      const cached = await (await caches.open(shellCache)).match(url.pathname);
      return cached ?? fetch(request);
    })());
  }
});
self.addEventListener('notificationclick', (event) => {
  const nidunaUrl = event.notification.data?.nidunaUrl;

  if (!nidunaUrl) {
    return;
  }

  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      const existingClient = clients.find((client) => client.url.startsWith(nidunaUrl));
      return existingClient ? existingClient.focus() : self.clients.openWindow(nidunaUrl);
    }),
  );
});
`;
const firebaseWorker = isConfigured
  ? `
importScripts('https://www.gstatic.com/firebasejs/${firebaseVersion}/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/${firebaseVersion}/firebase-messaging-compat.js');
firebase.initializeApp(${JSON.stringify(config)});
firebase.messaging();
`
  : '';

await mkdir(outputDirectory, { recursive: true });
await writeFile(outputPath, `${baseWorker}${firebaseWorker}`.trimStart(), 'utf8');
