/* Nodos Cargadores · sólo para la versión instalable (fuera de Claude): funcionamiento sin conexión,
   aviso para instalar y guardado o envío del informe PDF. */
(function () {
"use strict";

/* ---------- funcionamiento sin conexión ---------- */
if ("serviceWorker" in navigator) {
  window.addEventListener("load", function () { navigator.serviceWorker.register("sw.js").catch(function () { /* la app sigue funcionando con conexión */ }); });
}

/* ---------- guardar o compartir el PDF ---------- */
window.NodosGuardar = function (blob, nombre) {
  function bajar() {
    var url = URL.createObjectURL(blob), a = document.createElement("a");
    a.href = url; a.download = nombre; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 5000);
    return Promise.resolve("descargado");
  }
  try {
    var tactil = window.matchMedia("(pointer: coarse)").matches, archivo = new File([blob], nombre, { type: "application/pdf" });
    if (tactil && navigator.canShare && navigator.canShare({ files: [archivo] })) {
      return navigator.share({ files: [archivo], title: nombre }).then(function () { return "compartido"; })
        .catch(function (e) { if (e && e.name === "AbortError") throw { code: "declined" }; return bajar(); });
    }
  } catch (e) { /* sin compartir: se descarga */ }
  return bajar();
};

/* ---------- aviso para instalar ---------- */
var CLAVE = "nodos-cargadores-instalar", evento = null;
function instalada() { return window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true; }
function visto() { try { return localStorage.getItem(CLAVE) === "1"; } catch (e) { return false; } }
function marcar() { try { localStorage.setItem(CLAVE, "1"); } catch (e) { /* sin almacenamiento */ } }
function aviso() {
  if (instalada() || visto() || document.getElementById("pwa-aviso")) return;
  var ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  if (!evento && !ios) return;
  var d = document.createElement("div"); d.id = "pwa-aviso"; d.className = "candado"; d.setAttribute("role", "region"); d.setAttribute("aria-label", "Instalar la app");
  var t = document.createElement("div"), h = document.createElement("h3"), p = document.createElement("p");
  h.textContent = "Instalá Nodos Cargadores"; p.className = "sub";
  p.textContent = ios ? "En iPhone o iPad: tocá Compartir y después “Agregar a inicio”. Queda como una app más, y funciona sin conexión."
                      : "Queda como una app más en tu teléfono o computadora, y funciona sin conexión.";
  t.appendChild(h); t.appendChild(p); d.appendChild(t);
  var f = document.createElement("div"); f.className = "fila";
  if (evento) {
    var b = document.createElement("button"); b.type = "button"; b.className = "btn mini"; b.textContent = "Instalar";
    b.addEventListener("click", function () { var ev = evento; evento = null; ev.prompt(); (ev.userChoice || Promise.resolve()).then(function () { d.remove(); marcar(); }); });
    f.appendChild(b);
  }
  var c = document.createElement("button"); c.type = "button"; c.className = "btn gris mini"; c.textContent = ios ? "Entendido" : "Ahora no";
  c.addEventListener("click", function () { d.remove(); marcar(); }); f.appendChild(c); d.appendChild(f);
  var main = document.querySelector("main"); if (main) main.insertBefore(d, main.firstChild);
}
window.addEventListener("beforeinstallprompt", function (e) { e.preventDefault(); evento = e; aviso(); });
window.addEventListener("appinstalled", function () { var d = document.getElementById("pwa-aviso"); if (d) d.remove(); marcar(); });
window.addEventListener("load", function () { setTimeout(aviso, 1200); });
})();
