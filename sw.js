/* Nodos Cargadores · service worker. Guarda la app para abrirla sin conexión.
   VERSION la cambia construir_app.py en cada armado: al cambiar, se descarga todo de nuevo. */
var VERSION = "20261202-0242";
var CACHE = "nodos-cargadores-" + VERSION, FUENTES = "nodos-cargadores-fuentes";
var ARCHIVOS = ["./", "app.js", "data/mapa.json", "data/tarifas.json", "icons/apple-touch-icon.png", "icons/favicon.png", "icons/icon-192.png", "icons/icon-512-maskable.png", "icons/icon-512.png", "img/lazo.png", "img/nod.png", "index.html", "informe.js", "manifest.webmanifest", "motor.js", "pwa.js", "vendor/jspdf.umd.min.js"];

self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(ARCHIVOS); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k.indexOf("nodos-cargadores-") === 0 && k !== CACHE && k !== FUENTES; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener("fetch", function (e) {
  var r = e.request; if (r.method !== "GET") return;
  var u = new URL(r.url);
  if (u.origin === self.location.origin) {
    // los cuadros tarifarios: primero la red (para tener el último), si no hay conexión el guardado
    if (/\/data\/tarifas\.json$/.test(u.pathname)) {
      e.respondWith(fetch(r).then(function (res) { if (res.ok) { var copia = res.clone(); caches.open(CACHE).then(function (c) { c.put(u.pathname, copia); }); } return res; })
        .catch(function () { return caches.match(u.pathname, { ignoreSearch: true }); }));
      return;
    }
    // el resto de la app: lo guardado, y si no está, la red
    e.respondWith(caches.match(r, { ignoreSearch: true }).then(function (hit) {
      return hit || fetch(r).catch(function () { return r.mode === "navigate" ? caches.match("index.html") : Response.error(); });
    }));
    return;
  }
  // tipografías de Google: lo guardado mientras se actualiza de fondo
  if (u.hostname === "fonts.googleapis.com" || u.hostname === "fonts.gstatic.com") {
    e.respondWith(caches.open(FUENTES).then(function (c) {
      return c.match(r).then(function (hit) {
        var red = fetch(r).then(function (res) { if (res && (res.ok || res.type === "opaque")) c.put(r, res.clone()); return res; }).catch(function () { return hit; });
        return hit || red;
      });
    }));
  }
});
