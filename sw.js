/**
 * Service worker: hace que la app funcione sin conexión.
 *
 * Estrategia «primero la red»: con internet siempre se sirve la versión más nueva
 * (y se guarda una copia); sin internet se tira de esa copia.
 * Al cambiar la lista de archivos, sube VERSION para que se borre la caché antigua.
 */
const VERSION = 'mis-gastos-v1';
const ARCHIVOS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/styles.css',
  './js/app.js',
  './js/calculos.js',
  './js/categorias.js',
  './js/charts.js',
  './js/estadisticas.js',
  './js/fechas.js',
  './js/objetivos.js',
  './js/storage.js',
  './js/utilidades.js',
  './iconos/icono-192.png',
  './iconos/icono-512.png',
  './iconos/favicon-32.png',
];

// Al instalarse, guarda todo lo necesario para arrancar sin conexión
self.addEventListener('install', (evento) => {
  evento.waitUntil(caches.open(VERSION).then((cache) => cache.addAll(ARCHIVOS)));
  self.skipWaiting();
});

// Al activarse, borra las cachés de versiones anteriores
self.addEventListener('activate', (evento) => {
  evento.waitUntil(
    caches.keys()
      .then((claves) => Promise.all(claves.filter((c) => c !== VERSION).map((c) => caches.delete(c))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (evento) => {
  const { request } = evento;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;

  evento.respondWith(
    fetch(request)
      .then((respuesta) => {
        if (respuesta.ok) {
          const copia = respuesta.clone();
          caches.open(VERSION).then((cache) => cache.put(request, copia));
        }
        return respuesta;
      })
      .catch(async () => {
        const guardada = await caches.match(request, { ignoreSearch: true });
        // Sin conexión y sin copia de esa página: se abre la app igualmente
        return guardada ?? (request.mode === 'navigate' ? caches.match('./index.html') : Response.error());
      }),
  );
});
