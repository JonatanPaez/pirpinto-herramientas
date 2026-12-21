// Service worker de tarjeta (generado por armar.py). Guarda la app para usarla sin internet.
const CACHE = 'pirpinto-tarjeta-b8c887ec4d';
const ARCHIVOS = ["./", "app.css", "app.js", "comun/fonts/inter-Bold.woff2", "comun/fonts/inter-Regular.woff2", "comun/fonts/inter-SemiBold.woff2", "comun/fonts/jetbrainsmono-bold.woff2", "comun/mariposa-claro.svg", "comun/mariposa-oscuro.svg", "comun/pirpinto-logo-blanco.svg", "comun/pirpinto-logo-noche.svg", "comun/pirpinto-palabra-blanca.svg", "comun/pirpinto-palabra-noche.svg", "comun/pirpinto.css", "comun/pirpinto.js", "comun/vendor/qrcode.js", "icons/apple-touch-icon.png", "icons/favicon-64.png", "icons/favicon.svg", "icons/glifo-claro.svg", "icons/glifo.svg", "icons/icon-192.png", "icons/icon-512.png", "icons/icon.svg", "icons/maskable-512.png", "index.html", "manifest.webmanifest"];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ARCHIVOS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('pirpinto-tarjeta-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request).catch(() => caches.match('./'))));
});
