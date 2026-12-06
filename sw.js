/* Nodos · service worker de la app del teléfono. Guarda la app para abrirla sin conexión.
   Al cambiar cualquier archivo de la app hay que cambiar VERSION: así los teléfonos descargan todo de nuevo. */
var VERSION = "20261206-1";
var CACHE = "nodos-cargadores-" + VERSION;
var ARCHIVOS = ["./", "index.html", "app.js", "motor.js", "hogar.js", "hogar_vista.js", "manifest.webmanifest", "data/tarifas.json",
                "fonts/space-grotesk-400.woff2", "fonts/space-grotesk-500.woff2", "fonts/space-grotesk-700.woff2", "icons/icon-192.png", "icons/apple-touch-icon.png", "icons/favicon.png"];

self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return c.addAll(ARCHIVOS.map(function (u) { return new Request(u, { cache: "reload" }); }));
  }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener("activate", function (e) {
  /* borra lo guardado por versiones anteriores, incluida la app vieja de cargadores */
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k.indexOf("nodos-cargadores-") === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
function conLimite(pedido, ms) {
  return new Promise(function (ok, mal) {
    var t = setTimeout(function () { mal(new Error("tiempo")); }, ms);
    fetch(pedido).then(function (r) { clearTimeout(t); ok(r); }, function (e) { clearTimeout(t); mal(e); });
  });
}
self.addEventListener("fetch", function (e) {
  var r = e.request; if (r.method !== "GET") return;
  var u = new URL(r.url); if (u.origin !== self.location.origin) return;
  /* tarifas: primero la red, para tener el último control; sin conexión o con red lenta, lo guardado */
  if (/\/data\/tarifas\.json$/.test(u.pathname)) {
    e.respondWith(conLimite(r, 5000).then(function (res) {
      if (res.ok) { var copia = res.clone(); caches.open(CACHE).then(function (c) { c.put("data/tarifas.json", copia); }); }
      return res;
    }).catch(function () { return caches.match("data/tarifas.json"); }));
    return;
  }
  /* el resto de la app: lo guardado y, si no está, la red */
  e.respondWith(caches.match(r, { ignoreSearch: true }).then(function (hit) {
    return hit || fetch(r).catch(function () { return r.mode === "navigate" ? caches.match("index.html") : Response.error(); });
  }));
});
