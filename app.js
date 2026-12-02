/* Nodos Cargadores · interfaz. El cálculo vive en motor.js (window.NodosMotor). */
(function () {
"use strict";
var M = window.NodosMotor, DB = null, MAPA = null;
var CLAVE = "nodos-cargadores-v1", TARIFAS_URL = "https://claude.ai/artifact/67DrwA71jdSy9AvW3BTJU1";
var S = { plan: 2, sel: null, ests: [], orden: "rCon", flujo: "pico", esq: null,
          inf: { alcance: "una", est: null, para: "", inc: { esquema: true, bateria: true, costos: true, finanzas: true, glosario: true, hojas: false } } };
var $ = function (id) { return document.getElementById(id); };

/* ------------------------------------------------------------------ textos */
var CL = {
  VIABLE_SIN_BESS: { c: "ok", corto: "Lista para avanzar", exp: "La potencia que ya tenés contratada alcanza para los cargadores. No hace falta ningún trámite de potencia ni batería." },
  VIABLE_CON_AMPLIACION_SIN_OBRA_PROBABLE: { c: "amp", corto: "Pedir más potencia, sin obra", exp: "Falta potencia, pero la distribuidora confirmó que puede darla sin obras. Es un trámite." },
  VIABLE_CON_BESS: { c: "bat", corto: "Viable con batería", exp: "Falta potencia de red, pero una batería de respaldo la cubre. Evita pedir más potencia y posibles obras. Es un cálculo preliminar." },
  AMPLIACION_A_CONFIRMAR: { c: "cons", corto: "Consultar a la distribuidora", exp: "Falta potencia y todavía no se sabe si ampliarla exige una obra de red. La respuesta de la distribuidora define el camino." },
  AMPLIACION_CON_OBRA_PROBABLE: { c: "obra", corto: "Requiere obra de red", exp: "Falta potencia y ampliarla requiere, o muy probablemente requiera, una obra de red: más plazo y más costo." },
  NO_DEMOSTRADA_FALTA_INFO: { c: "falta", corto: "Faltan datos", exp: "Con lo cargado no se puede afirmar ni descartar nada. Completá los datos que se indican abajo." },
  NO_DEMOSTRADA_INVIABLE: { c: "no", corto: "Sin solución técnica", exp: "Con los datos actuales ni la red ni una batería resuelven el faltante. Hace falta un estudio de ingeniería." }
};
var PLANES = ["Gratis", "Profesional", "Empresa"];
var POT = [50, 60, 100, 120, 150, 180];


/* Marcas de baterías para comercios e industrias con evidencia pública de disponibilidad en Argentina (control: 29/11/2026). */
var MARCAS_FECHA = "29/11/2026";
var MARCAS = [
  { m: "Huawei", mono: "H", prod: "LUNA2000-215", kwh: 215, kw: 108, url: "https://solar.huawei.com/latam/", urlTxt: "",
    ar: "Lanzada en Argentina en diciembre de 2025 con Green Fusion como socio. La publican distribuidores locales.", arUrl: "https://jfsolar.com.ar/product/sistema-bess-huawei-luna2000-215-2s10/", arTxt: "Ver en JF Solar",
    precio: "$ 185.972.990 de contado por gabinete en JF Solar, sin stock al consultar", pdf: "Lanzada en Argentina en 2025. JF Solar la publica a $ 185.972.990 de contado (sin stock al consultar)." },
  { m: "Sungrow", mono: "S", prod: "PowerStack 200CS", kwh: 229, kw: 110, url: "https://www.sungrowpower.com/latam/en/products/c-i-energy-storage-system/b-st225kwh-110kw-2h", urlTxt: "",
    ar: "Iris Energía anunció en 2026 una alianza para ofrecer la línea PowerStack en Argentina.", arUrl: "https://irisenergia.com.ar/iris-energia-liderando-la-revolucion-bess-en-argentina-con-tecnologia-sungrow/", arTxt: "Ver Iris Energía", precio: "", pdf: "Alianza con Iris Energía anunciada en 2026. Sin precio publicado." },
  { m: "Deye", mono: "D", prod: "MS-GS215", kwh: 215, kw: 100, url: "https://deye.com/product/ms-gs215-2h3/", urlTxt: "",
    ar: "La publica ARSolar, de Córdoba, con precio de lista.", arUrl: "https://arsolar.com.ar/categoria-producto/baterias-solares/bess-industrial/", arTxt: "Ver en ARSolar",
    precio: "USD 135.974 por gabinete, precio de lista en ARSolar", pdf: "La publica ARSolar (Córdoba) a USD 135.974 de lista por gabinete." },
  { m: "Livoltek", mono: "L", prod: "BES-P125X261E", kwh: 261, kw: 125, url: "https://www.ess-news.com/2025/07/31/livoltek-launches-125kw-261kwh-liquid-cooled-bess-for-ci-market", urlTxt: "El enlace lleva a la nota de lanzamiento del producto.",
    ar: "La publica ARSolar, de Córdoba, con precio de lista.", arUrl: "https://arsolar.com.ar/categoria-producto/baterias-solares/bess-industrial/", arTxt: "Ver en ARSolar",
    precio: "USD 120.017 por gabinete, precio de lista en ARSolar", pdf: "La publica ARSolar (Córdoba) a USD 120.017 de lista por gabinete." },
  { m: "WEG", mono: "W", prod: "BESS comercial e industrial, a medida", kwh: null, kw: null, url: "https://weg.net/catalog/weg/LC/es/Almacenamiento-de-Energ%C3%ADa-de-Bater%C3%ADas/Comercial-y-Industrial-(C&I)/c/GLOBAL_WDC_SYSTEM_BESS_COM_IND", urlTxt: "",
    ar: "Fabricante brasileño con unos 30 años de operación en Argentina. Arma el sistema a medida; consultas a bess@weg.net.", arUrl: "https://futurenergysummit.com/weg-refuerza-su-presencia-en-argentina-con-tecnologia-bess/", arTxt: "Ver nota", precio: "", pdf: "Unos 30 años de operación en Argentina. Consultas: bess@weg.net." }
];

/* ---------------------------------------------------------------- utilidades */
function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
function n0(v) { return Math.round(v).toLocaleString("es-AR"); }
function n1(v) { return v.toLocaleString("es-AR", { minimumFractionDigits: 1, maximumFractionDigits: 1 }); }
function n2(v) { return v.toLocaleString("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
function pesos(v) { return "$ " + n0(v); }
function usd(v) { return "USD " + n0(v); }
function fecha(s) { if (!s) return "sin dato"; var p = s.split("-"); return p.length === 3 ? p[2] + "/" + p[1] + "/" + p[0] : s; }
function numOr(v) { v = String(v == null ? "" : v).replace(",", ".").trim(); return v === "" || isNaN(+v) ? null : +v; }
function prov(id) { return DB ? DB.provincias.filter(function (p) { return p.id === id; })[0] : null; }
function dist(id) { return DB && id ? DB.distribuidoras.filter(function (d) { return d.id === id; })[0] || null : null; }
function actual() { return S.ests.filter(function (e) { return e.id === S.sel; })[0] || S.ests[0] || null; }
function guardar() { try { localStorage.setItem(CLAVE, JSON.stringify({ plan: S.plan, sel: S.sel, ests: S.ests, orden: S.orden })); } catch (e) { /* sin almacenamiento: sigue funcionando */ } }
function cargar() { try { var g = JSON.parse(localStorage.getItem(CLAVE) || "null"); if (g && Array.isArray(g.ests) && g.ests.length) { S.plan = g.plan == null ? 2 : g.plan; S.sel = g.sel; S.ests = g.ests; S.orden = g.orden || "rCon"; return true; } } catch (e) { /* idem */ } return false; }
function nuevoId() { return "e" + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36); }
function puede(nivel) { return S.plan >= nivel; }

/* ------------------------------------------------------------------ ejemplos */
function ejemplos() {
  var cx = { capexCarg: 90000, adecUsd: 12000, regulUsd: 3000, bessUsdKwh: 450, pcsUsdKw: null, precioUsdKwh: 0.35, tc: 1450, obraUsd: null };
  function e(id, nombre, provId, distId, o) {
    var b = { id: id, nombre: nombre, ejemplo: true, provId: provId, distId: distId, distNombre: "", tension: "BT", pContratada: 150, picoKw: 90, kwhMes: 25750, mesesFacturas: 12,
              nCarg: 2, pCarg: 60, obra: "DESCONOCIDO", vehDia: null, tipo: "RUTA", dur: 0.5, cons: 2, entre: 2, quimica: "LFP", pcsKw: null, eNomKwh: null, prioridad: 60, costos: Object.assign({}, cx) };
    Object.keys(o).forEach(function (k) { if (k === "costos") Object.assign(b.costos, o.costos); else b[k] = o[k]; });
    return b;
  }
  return [
    e("ej-a", "Ejemplo A · La potencia alcanza", "AR.BA", "edenor", { pContratada: 300, picoKw: 120, kwhMes: 24700, vehDia: 30, prioridad: 70 }),
    e("ej-b", "Ejemplo B · Falta potencia, la cubre una batería", "AR.BA", "edenor", { kwhMes: 24700, vehDia: 24, tipo: "URBANA", prioridad: 65 }),
    e("ej-c", "Ejemplo C · Batería cotizada con poco inversor", "AR.ER", "enersa", { pcsKw: 40, eNomKwh: 200, prioridad: 60 }),
    e("ej-d", "Ejemplo D · Batería cotizada con poca energía", "AR.BA", "edesur", { cons: 4, quimica: "NMC", pcsKw: 80, eNomKwh: 60, prioridad: 58 }),
    e("ej-e", "Ejemplo E · La batería no llega a recargarse", "AR.SF", "epesf", { pContratada: 140, picoKw: 130, nCarg: 1, pCarg: 50, entre: 1, prioridad: 75, costos: { obraUsd: 25000 } }),
    e("ej-f", "Ejemplo F · Faltan datos", "AR.ER", "otra", { distNombre: "Cooperativa Eléctrica de Concordia", pContratada: null, picoKw: null, kwhMes: null, mesesFacturas: 12, dur: null, cons: null, entre: null, quimica: "", prioridad: 85 }),
    e("ej-g", "Ejemplo G · Aumento sin obra confirmado", "AR.BA", "edenor", { picoKw: null, kwhMes: 30000, obra: "NO", prioridad: 66 }),
    e("ej-h", "Ejemplo H · Hay obra de red, la batería la evita", "AR.BA", "edenor", { obra: "SI", vehDia: 36, prioridad: 72, costos: { obraUsd: 60000 } })
  ];
}
function estacionNueva() {
  return { id: nuevoId(), nombre: "Mi estación", ejemplo: false, provId: "", distId: "", distNombre: "", tension: "BT", pContratada: null, picoKw: null, kwhMes: null, mesesFacturas: 12,
           nCarg: 2, pCarg: 60, obra: "DESCONOCIDO", vehDia: null, tipo: "RUTA", dur: null, cons: null, entre: null, quimica: "LFP", pcsKw: null, eNomKwh: null, prioridad: 50,
           costos: { capexCarg: null, adecUsd: null, regulUsd: null, bessUsdKwh: null, pcsUsdKw: null, precioUsdKwh: null, tc: null, obraUsd: null } };
}
function aMotor(s) {
  var sinFacturas = s.picoKw == null && s.kwhMes == null;
  return Object.assign({}, s, { kwhMax: s.kwhMes, kwhProm: s.kwhMes, mesesFacturas: sinFacturas ? 0 : (s.mesesFacturas || 12) });
}
function evaluarTodo() { return M.evaluarLote(S.ests.map(aMotor), function (m) { return dist(m.distId); }); }
function evDe(id, evs) { return evs.filter(function (x) { return x.id === id; })[0]; }
function nombreDist(s) { var d = dist(s.distId); return d ? d.nombre : (s.distNombre || (s.distId === "otra" ? "Otra distribuidora" : "")); }
function lugar(s) { var p = prov(s.provId); return [p ? p.nombre : "", nombreDist(s)].filter(Boolean).join(" · ") || "Sin ubicación"; }

/* ---------------------------------------------------------------------- mapa */
function mapaSVG(sel, cuentas) {
  if (!MAPA) return "";
  var s = '<svg class="mapa" viewBox="0 0 ' + (MAPA.w + 30) + " " + MAPA.h + '" role="group" aria-label="Mapa de Argentina">', caba = null, pts = "";
  MAPA.prov.forEach(function (g) {
    var p = prov(g.id); if (!p) return;
    if (g.id === "AR.DF") { caba = g; return; }
    s += '<path d="' + g.d + '" data-prov="' + g.id + '" class="' + (g.id === sel ? "sel" : "") + '" tabindex="0" role="button" aria-label="' + esc(p.nombre) + '"><title>' + esc(p.nombre) + "</title></path>";
    if (cuentas && cuentas[g.id]) pts += '<circle class="pt" cx="' + g.c[0] + '" cy="' + g.c[1] + '" r="13" fill="var(--pizarra)"></circle><text x="' + g.c[0] + '" y="' + (g.c[1] + 4.5) + '">' + cuentas[g.id] + "</text>";
  });
  if (caba) {
    var x = caba.c[0], y = caba.c[1];
    s += '<line x1="' + x + '" y1="' + y + '" x2="' + (x + 30) + '" y2="' + (y - 16) + '"></line><circle cx="' + (x + 30) + '" cy="' + (y - 16) + '" r="9" data-prov="AR.DF" class="caba ' + (sel === "AR.DF" ? "sel" : "") + '" tabindex="0" role="button" aria-label="Ciudad Autónoma de Buenos Aires"><title>Ciudad Autónoma de Buenos Aires</title></circle>';
    if (cuentas && cuentas["AR.DF"]) pts += '<circle class="pt" cx="' + (x + 30) + '" cy="' + (y - 16) + '" r="13" fill="var(--pizarra)"></circle><text x="' + (x + 30) + '" y="' + (y - 11.5) + '">' + cuentas["AR.DF"] + "</text>";
  }
  return s + pts + "</svg>";
}

/* ----------------------------------------------------------- selector superior */
function pintarSel(evs) {
  var h = S.ests.filter(function (s) { return puede(1) || s.id === S.sel; }).map(function (s) {
    var ev = evDe(s.id, evs), c = CL[ev.clase];
    return '<button type="button" data-ir="' + esc(s.id) + '" aria-pressed="' + (s.id === S.sel) + '"><b>' + esc(s.nombre) + '</b><span style="color:var(--' + c.c + ')"><i></i>' + esc(c.corto) + "</span></button>";
  }).join("");
  $("estsel").innerHTML = h + '<button type="button" class="nueva" data-nueva="1">+ Nueva estación' + (puede(1) ? "" : " (plan Profesional)") + "</button>";
}

/* ------------------------------------------------------------------ formulario */
function campoNum(id, k, label, unidad, ayuda, val, extra) {
  return '<div class="campo"><label for="' + id + '">' + label + '</label><div class="unidad"><input type="number" inputmode="decimal" step="any" min="0" id="' + id + '" data-k="' + k + '" value="' + (val == null ? "" : val) + '" placeholder="' + (extra || "") + '"><span>' + unidad + "</span></div>" + (ayuda ? '<span class="ayuda">' + ayuda + "</span>" : "") + "</div>";
}
function chipsDist(s) {
  var p = prov(s.provId); if (!p) return '<span class="ayuda">Primero elegí la provincia.</span>';
  return p.dists.map(function (id) { var d = dist(id); return '<button type="button" data-set="distId" data-val="' + id + '" aria-pressed="' + (s.distId === id) + '">' + esc(d.nombre) + (d.tarifas.length ? "" : "<small>sin cuadro cargado</small>") + "</button>"; }).join("") +
    '<button type="button" data-set="distId" data-val="otra" aria-pressed="' + (s.distId === "otra") + '">Otra o cooperativa</button>';
}
function pintarForm() {
  var s = actual(); if (!s) return;
  var provs = DB.provincias.slice().sort(function (a, b) { return a.nombre.localeCompare(b.nombre, "es"); });
  var p1 = '<div class="card paso"><div class="paso-cab"><span class="paso-n">1</span><div><h2>¿Dónde está la estación?</h2><p class="sub">La provincia define qué distribuidora y qué reglas aplican.</p></div></div>' +
    '<div class="campos"><div class="campo ancho2"><label for="f-nombre">Nombre de la estación</label><input type="text" id="f-nombre" data-k="nombre" data-txt="1" maxlength="60" value="' + esc(s.nombre) + '"></div></div>' +
    '<div class="mapa-fila"><div id="f-mapa">' + mapaSVG(s.provId) + '</div><div class="col">' +
    '<div class="campo"><label for="f-prov">Provincia</label><select id="f-prov" data-k="provId" data-txt="1"><option value="">Elegí en la lista o tocá el mapa</option>' + provs.map(function (p) { return '<option value="' + p.id + '"' + (p.id === s.provId ? " selected" : "") + ">" + esc(p.nombre) + "</option>"; }).join("") + "</select></div>" +
    '<div class="campo"><span class="lbl">Distribuidora de electricidad</span><div class="chips" id="f-dists">' + chipsDist(s) + '</div><span class="ayuda" id="f-ente"></span></div>' +
    '<div class="campo" id="f-otra"' + (s.distId === "otra" ? "" : " hidden") + '><label for="f-distn">Nombre de la distribuidora o cooperativa</label><input type="text" id="f-distn" data-k="distNombre" data-txt="1" maxlength="60" value="' + esc(s.distNombre) + '"></div>' +
    "</div></div></div>";

  var p2 = '<div class="card paso"><div class="paso-cab"><span class="paso-n">2</span><div><h2>¿Qué potencia tenés hoy?</h2><p class="sub">Son tres números de tu factura de luz. Mirá la factura de ejemplo para ubicarlos.</p></div></div>' +
    '<div class="campos">' +
    campoNum("f-pc", "pContratada", "Potencia contratada", "kW", "El máximo que la distribuidora te garantiza. Si no lo sabés, dejalo vacío.", s.pContratada, "ej.: 150") +
    campoNum("f-pico", "picoKw", "Mayor potencia registrada", "kW", "El valor más alto de tus últimas 12 facturas. Si tu factura no lo trae, dejalo vacío.", s.picoKw, "ej.: 90") +
    campoNum("f-kwh", "kwhMes", "Consumo de un mes", "kWh", "El del mes más alto. Sirve para estimar el consumo propio y los costos.", s.kwhMes, "ej.: 25.000") +
    "</div>" +
    '<div class="factura" aria-label="Factura de ejemplo"><div class="cab"><span>FACTURA DE EJEMPLO · Grandes demandas</span><span>Período 10/2026</span></div>' +
    '<div class="ren"><span>Tarifa</span><b>T3 · Baja tensión</b></div>' +
    '<div class="ren m"><span data-n="potencia contratada">Capacidad de suministro contratada</span><b>150 kW</b></div>' +
    '<div class="ren m"><span data-n="mayor potencia registrada">Potencia máxima registrada</span><b>88,5 kW</b></div>' +
    '<div class="ren m"><span data-n="consumo del mes">Energía activa total</span><b>24.500 kWh</b></div></div>' +
    '<div class="campos"><div class="campo"><span class="lbl">¿Cuántas facturas miraste?</span><div class="chips">' +
    '<button type="button" data-set="mesesFacturas" data-val="12" data-num="1" aria-pressed="' + (s.mesesFacturas >= 12) + '">12 o más</button><button type="button" data-set="mesesFacturas" data-val="6" data-num="1" aria-pressed="' + (s.mesesFacturas < 12) + '">Menos de 12</button></div><span class="ayuda">Con un año completo se capta el mes de mayor consumo.</span></div>' +
    '<div class="campo"><span class="lbl">¿En qué tensión recibís la luz?</span><div class="chips"><button type="button" data-set="tension" data-val="BT" aria-pressed="' + (s.tension !== "MT") + '">Baja tensión</button><button type="button" data-set="tension" data-val="MT" aria-pressed="' + (s.tension === "MT") + '">Media tensión<small>transformador propio</small></button></div></div></div></div>';

  var p3 = '<div class="card paso"><div class="paso-cab"><span class="paso-n">3</span><div><h2>¿Qué querés instalar?</h2><p class="sub">Cargadores rápidos de corriente continua, de 50 kW o más.</p></div></div>' +
    '<div class="campos"><div class="campo"><span class="lbl">Cantidad de cargadores</span><div class="stepper"><button type="button" data-step="nCarg" data-d="-1" aria-label="Un cargador menos">−</button><output id="o-nCarg">' + s.nCarg + '</output><button type="button" data-step="nCarg" data-d="1" aria-label="Un cargador más">+</button></div></div>' +
    '<div class="campo"><span class="lbl">Potencia de cada uno</span><div class="chips" id="f-pot">' + POT.map(function (v) { return '<button type="button" data-set="pCarg" data-val="' + v + '" data-num="1" aria-pressed="' + (s.pCarg === v) + '">' + v + " kW</button>"; }).join("") + "</div></div>" +
    '<div class="campo ancho2"><span class="lbl">¿Ya consultaste a la distribuidora por más potencia?</span><div class="chips">' +
    '<button type="button" data-set="obra" data-val="DESCONOCIDO" aria-pressed="' + (s.obra === "DESCONOCIDO") + '">Todavía no</button>' +
    '<button type="button" data-set="obra" data-val="NO" aria-pressed="' + (s.obra === "NO") + '">Sí, no requiere obra</button>' +
    '<button type="button" data-set="obra" data-val="SI" aria-pressed="' + (s.obra === "SI") + '">Sí, requiere obra</button></div></div></div>' +
    '<details class="mas" id="d-uso" open><summary>Uso esperado de los cargadores</summary><div class="col">' +
    '<p class="sub">Define el tamaño de la batería. Si no los tocás, se usan valores típicos y la confianza del resultado es media.</p>' +
    '<div class="campos">' + campoNum("f-veh", "vehDia", "Vehículos que cargarían por día", "por día", "Estimación comercial. Vacío si no la tenés.", s.vehDia, "ej.: 25") +
    '<div class="campo"><span class="lbl">Tipo de ubicación</span><div class="chips"><button type="button" data-set="tipo" data-val="RUTA" aria-pressed="' + (s.tipo !== "URBANA") + '">Ruta</button><button type="button" data-set="tipo" data-val="URBANA" aria-pressed="' + (s.tipo === "URBANA") + '">Ciudad</button></div></div></div>' +
    '<div class="campo"><label for="f-dur">Duración de cada carga<span class="tipico" id="t-dur" hidden>típico</span></label><div class="rango"><input type="range" id="f-dur" data-r="dur" min="10" max="90" step="1"><output id="o-dur"></output></div></div>' +
    '<div class="campo"><span class="lbl">Autos que cargan uno tras otro en la hora pico<span class="tipico" id="t-cons" hidden>típico</span></span><div class="stepper"><button type="button" data-step="cons" data-d="-1" aria-label="Uno menos">−</button><output id="o-cons"></output><button type="button" data-step="cons" data-d="1" aria-label="Uno más">+</button></div></div>' +
    '<div class="campo"><label for="f-entre">Horas de calma entre un pico y el siguiente<span class="tipico" id="t-entre" hidden>típico</span></label><div class="rango"><input type="range" id="f-entre" data-r="entre" min="0.5" max="8" step="0.5"><output id="o-entre"></output></div><span class="ayuda">Es el tiempo que tiene la batería para recargarse.</span></div>' +
    '<div><button type="button" class="btn gris mini" data-tipicos="1">Volver a los valores típicos</button></div></div></details>' +
    (puede(1) ? '<details class="mas" id="d-eq"' + (s.pcsKw != null || s.eNomKwh != null ? " open" : "") + '><summary>Ya tengo una batería cotizada</summary><div class="col"><p class="sub">Cargá el equipo que te ofrecieron y verificamos si alcanza.</p><div class="campos">' +
      campoNum("f-enom", "eNomKwh", "Capacidad", "kWh", "", s.eNomKwh, "ej.: 215") + campoNum("f-pcs", "pcsKw", "Potencia del inversor", "kW", "", s.pcsKw, "ej.: 108") +
      '<div class="campo"><label for="f-quim">Tipo de batería</label><select id="f-quim" data-k="quimica" data-txt="1">' + [["LFP", "LFP (litio hierro fosfato, la más común)"], ["NMC", "NMC"], ["LTO", "LTO"]].map(function (q) { return '<option value="' + q[0] + '"' + (s.quimica === q[0] ? " selected" : "") + ">" + q[1] + "</option>"; }).join("") + "</select></div></div></div></details>" : "") +
    "</div>";

  var c = s.costos || {};
  var p4 = puede(2) ? '<div class="card paso"><div class="paso-cab"><span class="paso-n">+</span><div><h2>Opcional: rentabilidad</h2><p class="sub">Con tus precios calculamos cuánto se gana y en cuánto tiempo se recupera la inversión.' + (s.ejemplo ? " <b>Los valores cargados son de ejemplo, no son precios reales.</b>" : "") + "</p></div></div>" +
    '<div class="campos">' + campoNum("c-capex", "c.capexCarg", "Inversión en cargadores instalados", "USD", "", c.capexCarg, "") + campoNum("c-precio", "c.precioUsdKwh", "Precio de venta de la energía", "USD/kWh", "", c.precioUsdKwh, "") +
    campoNum("c-tc", "c.tc", "Tipo de cambio", "$/USD", "Para pasar a dólares el costo de la luz.", c.tc, "") + campoNum("c-bess", "c.bessUsdKwh", "Precio de la batería", "USD/kWh", "", c.bessUsdKwh, "") +
    campoNum("c-obra", "c.obraUsd", "Costo de la obra de red", "USD", "Si la distribuidora ya la presupuestó.", c.obraUsd, "") + campoNum("c-adec", "c.adecUsd", "Adecuación eléctrica interna", "USD", "", c.adecUsd, "") + "</div></div>" : "";

  var acciones = '<div class="fila"><button type="button" class="btn gris mini" data-dup="1">Duplicar esta estación</button><span id="borrar-zona"><button type="button" class="btn gris mini" data-borrar="1">Borrar</button></span></div>';
  $("form").innerHTML = p1 + p2 + p3 + p4 + acciones;
  var pe = prov(s.provId); $("f-ente").textContent = pe ? "Regulador: " + pe.ente + "." : "";
}
function ubicacion(s) {
  $("f-mapa").innerHTML = mapaSVG(s.provId); $("f-dists").innerHTML = chipsDist(s); $("f-prov").value = s.provId || ""; $("f-otra").hidden = s.distId !== "otra";
  var pe = prov(s.provId); $("f-ente").textContent = pe ? "Regulador: " + pe.ente + "." : "";
}
function sincronizar(ev) {
  var s = actual(); if (!s || !$("f-dur")) return;
  var durMin = Math.round((s.dur != null ? s.dur : ev.escenario.dur) * 60), cons = s.cons != null ? s.cons : ev.escenario.cons, entre = s.entre != null ? s.entre : ev.escenario.entre;
  if (document.activeElement !== $("f-dur")) $("f-dur").value = Math.min(90, Math.max(10, durMin));
  if (document.activeElement !== $("f-entre")) $("f-entre").value = entre;
  $("o-dur").textContent = durMin + " min"; $("o-cons").textContent = Math.round(cons); $("o-entre").textContent = n1(entre).replace(",0", "") + " h";
  $("t-dur").hidden = s.dur != null; $("t-cons").hidden = s.cons != null; $("t-entre").hidden = s.entre != null;
  $("o-nCarg").textContent = s.nCarg;
}

/* ------------------------------------------------------------------- resultado */
function fraseCuenta(ev, s) {
  var R = ev.red, carg = s.nCarg + " cargador" + (s.nCarg > 1 ? "es" : "") + " de " + s.pCarg + " kW";
  if (R.pContr.ok && R.pico.ok && R.pCarg.ok) {
    var base = "Tenés contratados <b>" + n0(R.pContr.v) + " kW</b>. Tu estación ya usa hasta <b>" + n0(R.pico.v) + " kW</b>" + (R.pico.o === "estimado" ? " (estimado desde los kWh)" : "") + ", así que quedan <b>" + n0(Math.max(0, R.pRed.v)) + " kW libres</b>. ";
    return base + (R.deficit.v <= 0 ? "Los " + carg + " piden " + n0(R.pCarg.v) + " kW de la red: <b>alcanza</b>, y sobran " + n0(-R.deficit.v) + " kW."
                                    : "Los " + carg + " piden " + n0(R.pCarg.v) + " kW de la red: <b>faltan " + n0(R.deficit.v) + " kW</b>.");
  }
  if (R.pCarg.ok) return "Los " + carg + " piden " + n0(R.pCarg.v) + " kW de la red (un poco más que su potencia nominal, por las pérdidas del equipo). Para saber si alcanza falta " + R.faltantes.join(" y ") + ".";
  return "Falta " + R.faltantes.join(" y ") + ".";
}
function cuentaHTML(ev) {
  var R = ev.red;
  if (!(R.pContr.ok && R.pico.ok && R.pCarg.ok)) return "";
  var pc = R.pContr.v, pico = R.pico.v, libre = Math.max(0, pc - pico), cub = Math.min(R.pCarg.v, libre), fal = Math.max(0, R.deficit.v), esc_ = Math.max(pc, pico + R.pCarg.v) || 1;
  function seg(cls, v, t) { var w = 100 * v / esc_; return v > 0 ? '<span class="s ' + cls + '" style="width:' + w.toFixed(2) + '%" title="' + t + " " + n0(v) + ' kW">' + (w >= 13 ? n0(v) + " kW" : "") + "</span>" : ""; }
  var tp = 100 * pc / esc_, tope = '<span class="tope' + (tp > 80 ? " der" : "") + '" style="left:' + tp.toFixed(2) + '%" data-t="Contratada ' + n0(pc) + ' kW"></span>';
  return '<div class="cuenta"><div class="barra-p"><div class="rot"><span>Hoy</span><b>' + n0(Math.min(pico, pc)) + " de " + n0(pc) + ' kW en uso</b></div><div class="pista">' + seg("usa", Math.min(pico, pc), "Usa hoy") + seg("lib", libre, "Libre") + "</div></div>" +
    '<div class="barra-p" style="margin-top:14px"><div class="rot"><span>Con los cargadores</span><b>' + n0(pico + R.pCarg.v) + ' kW en el momento de mayor uso</b></div><div class="pista con-tope">' + seg("usa", pico, "Usa hoy") + seg("cub", cub, "Cargadores cubiertos") + seg("fal", fal, "Faltante") + tope + "</div></div>" +
    '<div class="ley"><span><i style="background:var(--usa)"></i>Lo que ya usa la estación</span><span><i style="background:var(--libre)"></i>Libre</span><span><i style="background:var(--ok)"></i>Cargadores que la red cubre</span>' + (fal > 0 ? '<span><i style="background:var(--obra)"></i>Lo que falta</span>' : "") + "</div></div>";
}
function costoDe(ev, clave) { if (!(ev.costos && ev.costos.ok)) return null; return ev.costos.esc.filter(function (x) { return x.clave === clave; })[0] || null; }
function lineaCosto(ev, clave) {
  if (!puede(1)) return '<div class="costo chica">Costo mensual: plan Profesional</div>';
  var c = costoDe(ev, clave); if (!c) return "";
  return '<div class="costo">Luz adicional: <b>' + pesos(c.inc) + "</b> por mes" + (c.incKwh != null ? '<br><span class="chica">' + pesos(c.incKwh) + " por kWh vendido</span>" : "") + "</div>";
}
function opcionesHTML(ev, s) {
  var R = ev.red, B = ev.bess, cl = ev.clases;
  if (!R.deficit.ok) return "";
  if (R.deficit.v <= 0) return '<div class="opciones"><div class="opcion rec"><h4>Avanzar con lo que tenés <span class="tag">recomendado</span></h4><div class="num">' + n0(-R.deficit.v) + " kW <small>de margen</small></div><ul><li class=\"si\">No hace falta pedir más potencia</li><li class=\"si\">No hace falta batería</li></ul>" + lineaCosto(ev, "MANTENER") + "</div></div>";
  var recA = cl.con === "VIABLE_CON_AMPLIACION_SIN_OBRA_PROBABLE" || cl.con === "AMPLIACION_A_CONFIRMAR" || cl.con === "AMPLIACION_CON_OBRA_PROBABLE", recB = cl.con === "VIABLE_CON_BESS";
  var obraLi = { NO: ['si', "La distribuidora confirmó que no requiere obra"], SI: ['nop', "Requiere una obra de red: más plazo y costo"], PROBABLE: ['nd', "Probable obra: la potencia total supera los 300 kW"], DESCONOCIDO: ['nd', "Falta preguntar si requiere obra"] }[R.obra];
  var a = '<div class="opcion' + (recA ? " rec" : "") + '"><h4>Pedir más potencia' + (recA ? ' <span class="tag">' + (cl.con === "VIABLE_CON_AMPLIACION_SIN_OBRA_PROBABLE" ? "recomendado" : "primer paso") + "</span>" : "") + '</h4><div class="num">' + (R.pTotal.ok ? n0(R.pTotal.v) + " kW <small>a contratar</small>" : "<small>falta el consumo propio para saber cuánta</small>") + "</div><ul><li class=\"" + obraLi[0] + '">' + obraLi[1] + "</li><li class=\"si\">Solución permanente, sin equipos extra</li></ul>" + lineaCosto(ev, "AMPLIAR") + "</div>";
  var b;
  if (B.eNom.ok) {
    var k = B.chk, li = function (v, t) { return '<li class="' + (v === true ? "si" : v === false ? "nop" : "nd") + '">' + t + "</li>"; }, viable = cl.via === "VIABLE_CON_BESS";
    b = '<div class="opcion' + (recB ? " rec" : "") + (viable ? "" : " no") + '"><h4>Instalar una batería' + (recB ? ' <span class="tag">recomendado</span>' : "") + (B.dimPor === "equipo declarado" ? ' <span class="tag gris">tu equipo</span>' : "") + '</h4><div class="num">' + n0(B.pBess.v) + " kW · " + n0(B.eNom.v) + " kWh</div>" +
      (puede(1) ? "<ul>" + li(k.potencia, "Entrega los " + n0(B.pBess.v) + " kW que faltan") + li(k.energia, "Tiene energía para " + Math.round(B.nCargas) + " carga" + (B.nCargas > 1 ? "s" : "") + " seguida" + (B.nCargas > 1 ? "s" : "") + " de " + Math.round(B.tCarga * 60) + " min") + li(k.tasaC, "No se descarga más rápido de lo que admite") + li(k.recarga, "Se recarga en las " + n1(ev.escenario.entre).replace(",0", "") + " h de calma") + (k.balance != null ? li(k.balance, "La red alcanza para la energía de todo el día") : "") + "</ul>"
                : '<ul><li class="' + (viable ? "si" : "nop") + '">' + (viable ? "Cubre el faltante sin tocar el contrato" : "No resuelve el faltante en este caso") + "</li></ul>") +
      (viable ? lineaCosto(ev, "BESS") : "") + "</div>";
  } else b = '<div class="opcion no"><h4>Instalar una batería</h4><p class="sub">Todavía no se puede calcular: falta ' + esc(B.faltantes.join(" y ") || "información") + ".</p></div>";
  var c = '<div class="opcion"><h4>No cambiar nada y pagar el exceso</h4><div class="num">' + (R.aumento.ok ? n0(R.aumento.v) + " kW <small>por encima</small>" : "<small>al menos " + n0(R.deficit.v) + " kW por encima</small>") + "</div><ul><li class=\"nop\">Se paga un recargo todos los meses</li><li class=\"nd\">La distribuidora puede exigir regularizar o cortar</li></ul>" + lineaCosto(ev, "EXCESO") + "</div>";
  return '<div class="opciones">' + a + b + c + "</div>";
}
function pasoLlano(ev) {
  var R = ev.red, B = ev.bess, c = ev.clase, kw = R.pTotal.ok ? n0(R.pTotal.v) + " kW" : "la potencia necesaria";
  if (c === "VIABLE_SIN_BESS") return "Avanzar con el proyecto eléctrico de la estación. No hace falta pedir más potencia.";
  if (c === "VIABLE_CON_AMPLIACION_SIN_OBRA_PROBABLE") return "Pedir a la distribuidora el aumento de potencia a " + kw + ". Ya confirmó que no requiere obra.";
  if (c === "VIABLE_CON_BESS") return "Pedir cotización de una batería de unos " + n0(B.pBess.v) + " kW y " + n0(B.eNom.v) + " kWh y, en paralelo, preguntar a la distribuidora qué costaría ampliar a " + kw + ", para comparar.";
  if (c === "AMPLIACION_A_CONFIRMAR") return "Preguntar a la distribuidora si ampliar a " + kw + " requiere obra. Con la respuesta, marcala en el paso 3 y el resultado se actualiza." + (ev.clases.via === "NO_DEMOSTRADA_INVIABLE" ? " La batería no resuelve el faltante en este caso." : "");
  if (c === "AMPLIACION_CON_OBRA_PROBABLE") return "Pedir a la distribuidora presupuesto y plazo de la obra de red para llegar a " + kw + ".";
  if (c === "NO_DEMOSTRADA_FALTA_INFO") return "Conseguir " + (R.faltantes.join(" y ") || "los datos faltantes") + ". Están en la factura de luz.";
  return "Encargar un estudio de ingeniería: con los datos actuales ni la red ni la batería resuelven el faltante.";
}
function flujoHTML(ev) {
  var R = ev.red, B = ev.bess, pico = S.flujo !== "calma";
  var red = n0(pico ? R.pContr.v : Math.min(R.pContr.v, R.pico.v + B.pRecReq.v)), est = n0(R.pico.v), car = pico ? n0(R.pCarg.v) : "0", bat = pico ? n0(B.pBess.v) : n0(B.pRecReq.v);
  var svg = '<svg class="flujo" viewBox="0 0 560 236" role="img" aria-label="' + (pico ? "En el pico la red y la batería alimentan juntas a los cargadores" : "En la calma la red recarga la batería") + '">' +
    '<path class="l red" d="M118 104 H190"></path><path class="l red" d="M190 104 C250 104 250 52 384 52"></path>' +
    '<path class="l ' + (pico ? "red" : "off") + '" d="M190 104 C250 104 250 166 384 166"></path>' +
    (pico ? '<path class="l bat" d="M322 208 C356 208 350 186 384 186"></path>' : '<path class="l red" d="M190 104 C150 150 150 208 182 208"></path>') +
    '<rect class="caja" x="14" y="72" width="104" height="64" rx="10"></rect><text class="t" x="66" y="97" text-anchor="middle">Red eléctrica</text><text class="k" x="66" y="120" text-anchor="middle">' + red + " kW</text>" +
    '<rect class="caja" x="384" y="20" width="162" height="64" rx="10"></rect><text class="t" x="465" y="45" text-anchor="middle">Tu estación</text><text class="k" x="465" y="68" text-anchor="middle">' + est + " kW</text>" +
    '<rect class="caja" x="384" y="140" width="162" height="64" rx="10"></rect><text class="t" x="465" y="165" text-anchor="middle">Cargadores</text><text class="k" x="465" y="188" text-anchor="middle">' + car + " kW</text>" +
    '<rect class="caja b" x="182" y="182" width="140" height="50" rx="10"></rect><text class="t" x="252" y="203" text-anchor="middle">Batería</text><text x="252" y="221" text-anchor="middle">' + (pico ? "entrega " : "se recarga con ") + bat + " kW</text></svg>";
  return '<div class="card col"><div class="fila" style="justify-content:space-between"><h3>Cómo trabaja la batería</h3><span class="seg" role="group" aria-label="Momento del día"><button type="button" data-flujo="pico" aria-pressed="' + pico + '">En el pico</button><button type="button" data-flujo="calma" aria-pressed="' + !pico + '">En la calma</button></span></div><div class="flujo-caja">' + svg + "</div>" +
    '<p class="sub">' + (pico ? "Cuando cargan varios autos a la vez, la red aporta los " + n0(Math.max(0, R.pRed.v)) + " kW que tiene libres y la batería suma los " + n0(B.pBess.v) + " kW que faltan. El medidor nunca supera lo contratado."
                               : "Cuando no hay autos cargando, la red usa parte de su potencia libre (" + n0(B.pRecReq.v) + " de " + n0(B.pRecDisp.v) + " kW) para recargar la batería en " + n1(ev.escenario.entre).replace(",0", "") + " h.") + "</p></div>";
}

/* ------------------------------------------------- esquema de la instalación */
function esquemaHTML(ev, s, fijo, salida) {
  var R = ev.red, B = ev.bess, cl = ev.clases, hayDef = R.deficit.ok && R.deficit.v > 0, batOk = cl.via === "VIABLE_CON_BESS" && B.eNom.ok;
  var pref = fijo ? null : S.esq, alt = !hayDef ? "act" : (pref === "bat" && batOk) ? "bat" : pref === "amp" ? "amp" : (cl.con === "VIABLE_CON_BESS" ? "bat" : "amp");
  var conBat = alt === "bat", o = "";
  function L(x, y, t, c) { return '<text x="' + x + '" y="' + y + '"' + (c ? ' class="' + c + '"' : "") + ">" + t + "</text>"; }
  // --- transformador: existente, obra confirmada, probable o a definir
  var tr = null;
  if ((s.tension || "BT") === "MT") tr = { c: "", t: "Transformador propio", s: "ya lo tenés", n: "" };
  else if (alt === "amp") {
    if (R.obra === "SI") tr = { c: " nv", t: "Obra de red", s: "transformador o refuerzo", n: "NUEVO" };
    else if (R.obra === "PROBABLE") tr = { c: " nv pd", t: "Transformador propio", s: "probable: supera 300 kW", n: "PROBABLE" };
    else if (R.obra === "DESCONOCIDO") tr = { c: " pd", t: "¿Hace falta obra?", s: "lo define la distribuidora", n: "" };
  }
  // --- fila superior: red, (transformador), medidor, tablero
  var y1 = 78, xRed = 62, xTr = 206, xMed = 350, xTab = 500;
  o += (tr ? '<path class="ln' + (/pd/.test(tr.c) ? " p" : "") + '" d="M' + (xRed + 22) + " " + y1 + " H" + (xTr - 31) + " M" + (xTr + 31) + " " + y1 + " H" + (xMed - 26) + '"></path>' : '<path class="ln" d="M' + (xRed + 22) + " " + y1 + " H" + (xMed - 26) + '"></path>') +
       '<path class="ln" d="M' + (xMed + 26) + " " + y1 + " H" + (xTab - 30) + '"></path>';
  o += '<path class="det" d="M' + xRed + " " + (y1 - 44) + " V" + (y1 + 34) + " M" + (xRed - 22) + " " + (y1 - 30) + " H" + (xRed + 22) + " M" + (xRed - 15) + " " + (y1 - 14) + " H" + (xRed + 15) + '" style="stroke-width:3"></path>' +
       '<circle class="rel" cx="' + (xRed - 22) + '" cy="' + (y1 - 30) + '" r="3.5"></circle><circle class="rel" cx="' + (xRed + 22) + '" cy="' + (y1 - 30) + '" r="3.5"></circle>' +
       '<path class="det" d="M' + (xRed + 22) + " " + (y1 - 30) + " Q" + (xRed + 30) + " " + (y1 - 6) + " " + (xRed + 22) + " " + y1 + '"></path>' + L(xRed, y1 + 54, "Red de la", "t") + L(xRed, y1 + 70, "distribuidora", "t");
  if (tr) o += '<circle class="pic' + tr.c + '" cx="' + (xTr - 11) + '" cy="' + y1 + '" r="19" style="fill:none"></circle><circle class="pic' + tr.c + '" cx="' + (xTr + 11) + '" cy="' + y1 + '" r="19" style="fill:none"></circle>' +
       (tr.n ? L(xTr, y1 - 30, tr.n, "n") : "") + L(xTr, y1 + 54, tr.t, "t") + L(xTr, y1 + 70, tr.s, "s");
  var cambia = alt === "amp", med = R.pContr.ok ? (cambia && R.pTotal.ok ? "Contratar " + n0(R.pTotal.v) + " kW" : "Contratada " + n0(R.pContr.v) + " kW") : "Contratada: falta el dato";
  o += '<circle class="pic' + (cambia ? " nv" : "") + '" cx="' + xMed + '" cy="' + y1 + '" r="25"></circle><path class="det' + (cambia ? " nv" : "") + '" d="M' + (xMed - 14) + " " + (y1 + 6) + " A15 15 0 0 1 " + (xMed + 14) + " " + (y1 + 6) + " M" + xMed + " " + (y1 + 6) + " L" + (xMed + 8) + " " + (y1 - 7) + '"></path>' +
       (cambia ? L(xMed, y1 - 34, "CAMBIA", "n") : "") + L(xMed, y1 + 54, "Medidor", "t") + L(xMed, y1 + 70, med, "s") + L(xMed, y1 + 86, cambia && R.pContr.ok ? "hoy " + n0(R.pContr.v) + " kW" : (hayDef ? "sin cambios" : ""), "s");
  o += '<rect class="pic" x="' + (xTab - 30) + '" y="' + (y1 - 34) + '" width="60" height="68" rx="6"></rect>' + [-16, -3, 10].map(function (d) { return '<rect class="rel" x="' + (xTab + d) + '" y="' + (y1 - 20) + '" width="7" height="18" rx="2"></rect>'; }).join("") +
       '<path class="det" d="M' + (xTab - 18) + " " + (y1 + 14) + " H" + (xTab + 18) + '"></path>' + L(xTab + 76, y1 - 4, "Tablero", "t") + L(xTab + 76, y1 + 12, "general", "t");
  // --- fila inferior: estación, cargadores, (batería)
  var yB = 196, y2 = 262, xs = conBat ? [110, 318, 524] : [170, 400], xE = xs[0], xC = xs[1], xB = xs[2];
  o += '<path class="ln" d="M' + xTab + " " + (y1 + 34) + " V" + yB + " H" + xE + " V" + (y2 - 36) + '"></path><path class="ln" d="M' + xC + " " + yB + " V" + (y2 - 36) + '"></path>';
  if (conBat) o += '<path class="ln b" d="M' + (xB - 37) + " " + (y2 - 20) + " V" + yB + " H" + (xTab + 1) + '"></path>';
  // estación de servicio
  o += '<path class="pic" d="M' + (xE - 46) + " " + (y2 - 30) + " H" + (xE + 46) + " V" + (y2 - 18) + " H" + (xE - 46) + ' Z"></path><path class="det" d="M' + (xE - 36) + " " + (y2 - 18) + " V" + (y2 + 30) + " M" + (xE + 36) + " " + (y2 - 18) + " V" + (y2 + 30) + " M" + (xE - 50) + " " + (y2 + 30) + " H" + (xE + 50) + '"></path>' +
       '<rect class="pic" x="' + (xE - 14) + '" y="' + (y2 - 2) + '" width="28" height="32" rx="3"></rect><rect class="rel" x="' + (xE - 8) + '" y="' + (y2 + 4) + '" width="16" height="8" rx="1.5"></rect>' +
       L(xE, y2 + 54, "Tu estación", "t") + L(xE, y2 + 70, R.pico.ok ? "usa hasta " + n0(R.pico.v) + " kW" : "consumo propio: falta el dato", "s") + (R.pico.ok ? L(xE + 8, yB + 24, n0(R.pico.v) + " kW", "k") : "");
  // cargadores (hasta 4 dibujados)
  var nC = s.nCarg || 1, dib = Math.min(4, nC), x0 = xC - (dib - 1) * 15, i;
  for (i = 0; i < dib; i++) { var cx = x0 + i * 30;
    o += '<rect class="pic nv" x="' + (cx - 10) + '" y="' + (y2 - 32) + '" width="20" height="62" rx="5"></rect><rect class="rel nv" x="' + (cx - 6) + '" y="' + (y2 - 26) + '" width="12" height="10" rx="2"></rect><path class="det nv" d="M' + (cx + 10) + " " + (y2 - 4) + " q9 2 7 14 t-7 12" + '"></path>'; }
  o += L(xC - 30, yB + 24, "NUEVO", "n") + L(xC, y2 + 54, nC + " cargador" + (nC > 1 ? "es" : "") + " de " + (s.pCarg || "?") + " kW", "t") + L(xC, y2 + 70, R.pCarg.ok ? "piden " + n0(R.pCarg.v) + " kW de la red" : "", "s") + (R.pCarg.ok ? L(xC + 8, yB + 24, n0(R.pCarg.v) + " kW", "k") : "");
  // batería con su inversor
  if (conBat) o += '<rect class="pic bt" x="' + (xB - 52) + '" y="' + (y2 - 20) + '" width="30" height="40" rx="5"></rect><path class="det bt" d="M' + (xB - 45) + " " + (y2 - 6) + " q4 -6 8 0 t8 0 M" + (xB - 45) + " " + (y2 + 8) + " h16" + '"></path>' +
       '<path class="ln b" d="M' + (xB - 22) + " " + y2 + " H" + (xB - 8) + '"></path>' +
       '<rect class="pic bt" x="' + (xB - 8) + '" y="' + (y2 - 30) + '" width="58" height="60" rx="6"></rect><rect class="rel bt" x="' + (xB + 12) + '" y="' + (y2 - 36) + '" width="18" height="6" rx="2"></rect>' +
       [0, 1, 2].map(function (k) { return '<rect class="rel bt" x="' + (xB + 2) + '" y="' + (y2 - 20 + k * 15) + '" width="38" height="9" rx="2"></rect>'; }).join("") +
       L(xB + 46, yB + 24, "NUEVO", "n nb") + L(xB, y2 + 54, "Batería de " + n0(B.pBess.v) + " kW · " + n0(B.eNom.v) + " kWh", "t") + L(xB, y2 + 70, "con inversor de " + n0(B.pcs.v) + " kW", "s") + L(xB - 29, yB + 24, n0(B.pBess.v) + " kW", "k");
  var kwRed = conBat ? (R.pContr.ok ? R.pContr.v : null) : (R.pTotal.ok ? R.pTotal.v : null);
  if (kwRed !== null) o += L((xMed + xTab) / 2 - 2, y1 - 10, n0(kwRed) + " kW", "t");
  var frase;
  var carg = "Se agrega" + (nC > 1 ? "n " + nC + " cargadores" : " un cargador") + " de " + s.pCarg + " kW conectado" + (nC > 1 ? "s" : "") + " al tablero general.";
  if (!R.deficit.ok) frase = "Esquema general: faltan datos para saber si hay que cambiar el contrato o sumar una batería. " + carg;
  else if (alt === "act") frase = carg + " El medidor y el contrato quedan como están: en el momento de mayor uso pasan " + n0(R.pTotal.v) + " kW, por debajo de los " + n0(R.pContr.v) + " kW contratados.";
  else if (alt === "bat") frase = carg + " Al mismo tablero se conecta una batería de " + n0(B.pBess.v) + " kW y " + n0(B.eNom.v) + " kWh con su inversor. El contrato sigue en " + n0(R.pContr.v) + " kW y la conexión a la red no se toca.";
  else frase = carg + (R.pTotal.ok ? " Se pide a la distribuidora pasar de " + n0(R.pContr.v) + " a " + n0(R.pTotal.v) + " kW. " : " Se pide más potencia a la distribuidora. ") + { NO: "Ya confirmó que no hace falta obra.", SI: "Confirmó que hace falta una obra de red antes del medidor.", PROBABLE: "Como la potencia total supera los 300 kW, es probable que exija un transformador propio.", DESCONOCIDO: "Falta saber si exige una obra de red antes del medidor." }[R.obra];
  if (salida) salida.m = { tr: tr ? { t: tr.t, s: tr.s, n: tr.n, dash: /pd/.test(tr.c), nuevo: /nv/.test(tr.c) } : null, cambia: cambia, med: med, med2: cambia && R.pContr.ok ? "hoy " + n0(R.pContr.v) + " kW" : (hayDef ? "sin cambios" : ""),
    kwRed: kwRed !== null ? n0(kwRed) : null, estacion: R.pico.ok ? "usa hasta " + n0(R.pico.v) + " kW" : "consumo propio: falta el dato", kwEst: R.pico.ok ? n0(R.pico.v) : null,
    nCarg: nC, carg: nC + " cargador" + (nC > 1 ? "es" : "") + " de " + (s.pCarg || "?") + " kW", carg2: R.pCarg.ok ? "piden " + n0(R.pCarg.v) + " kW de la red" : "", kwCarg: R.pCarg.ok ? n0(R.pCarg.v) : null,
    bat: conBat ? "Batería de " + n0(B.pBess.v) + " kW · " + n0(B.eNom.v) + " kWh" : null, bat2: conBat ? "con inversor de " + n0(B.pcs.v) + " kW" : "", kwBat: conBat ? n0(B.pBess.v) : null, frase: frase };
  var seg = !fijo && hayDef && batOk ? '<span class="seg" role="group" aria-label="Alternativa del esquema"><button type="button" data-esq="amp" aria-pressed="' + (alt === "amp") + '">Con más potencia</button><button type="button" data-esq="bat" aria-pressed="' + (alt === "bat") + '">Con batería</button></span>' : "";
  return '<div class="card col"><div class="fila" style="justify-content:space-between"><h3>Cómo quedaría la instalación</h3>' + seg + '</div><div class="esq-caja"><svg class="esq" viewBox="0 0 640 350" role="img" aria-label="' + esc(frase) + '">' + o + "</svg></div>" +
    '<p class="sub">' + esc(frase) + '</p><div class="esq-ley"><span><i style="border-color:var(--cobre)"></i>Lo que se agrega o cambia</span>' + (conBat ? '<span><i style="border-color:var(--bat)"></i>Batería</span>' : "") + (tr && /pd/.test(tr.c) ? '<span><i style="border-top-style:dashed"></i>Depende de la distribuidora</span>' : "") + '<span>Los kW son los del momento de mayor uso. Esquema orientativo, no es un plano eléctrico.</span></div></div>';
}

/* ---------------------------------------------------------- marcas de baterías */
function marcasHTML(ev) {
  var B = ev.bess, eReq = Math.max(B.eNomReq.v || 0, B.eNomPot.v || 0), pReq = B.pBess.v;
  var filas = MARCAS.map(function (m) {
    if (!m.kwh) return { m: m, n: null, tot: Infinity };
    var n = Math.max(Math.ceil(eReq / m.kwh), Math.ceil(pReq / m.kw), 1); return { m: m, n: n, tot: n * m.kwh };
  }).sort(function (a, b) { return a.tot - b.tot; });
  var h = filas.map(function (f) {
    var m = f.m, caso = f.n === null ? "Se dimensiona a medida: pedí una propuesta para <b>" + n0(pReq) + " kW y " + n0(eReq) + " kWh</b>."
      : "Para tu caso: <b>" + f.n + " gabinete" + (f.n > 1 ? "s" : "") + "</b>, que suma" + (f.n > 1 ? "n" : "") + " <b>" + n0(f.n * m.kw) + " kW y " + n0(f.n * m.kwh) + " kWh</b>.";
    return '<div class="bm"><div class="cab"><span class="mono" aria-hidden="true">' + m.mono + '</span><div style="min-width:0"><a class="nom" href="' + esc(m.url) + '" target="_blank" rel="noopener">' + esc(m.m) + '</a><div class="prod">' + esc(m.prod) + (m.kwh ? " · " + n0(m.kw) + " kW y " + n0(m.kwh) + " kWh por gabinete" : "") + "</div></div></div>" +
      '<div class="caso">' + caso + "</div><p>" + esc(m.ar) + ' <a href="' + esc(m.arUrl) + '" target="_blank" rel="noopener">' + esc(m.arTxt) + "</a></p>" +
      (m.precio || m.urlTxt ? '<div class="pie">' + (m.precio ? "Referencia publicada: " + esc(m.precio) + ". " : "") + esc(m.urlTxt) + "</div>" : "") + "</div>";
  }).join("");
  return '<div class="card col"><h3>Marcas de baterías que se consiguen en Argentina</h3><p class="sub">Tu caso necesita al menos <b>' + n0(pReq) + " kW y " + n0(eReq) + ' kWh</b>. Tocá el nombre de cada marca para ir a su página.</p><div class="bms">' + h + "</div>" +
    '<p class="chica">Cómo se eligieron: fabrican un gabinete para comercios e industrias con el inversor incluido, publican su ficha técnica y hay evidencia pública de que se venden en Argentina (lanzamiento local, filial o distribuidor que las publica). No es un ranking de calidad ni una recomendación de compra, y hay más marcas en el mercado. Los precios son de lista de terceros: confirmá impuestos, stock y garantía con el vendedor. Control del ' + MARCAS_FECHA + ". No se usan los logos de las marcas.</p></div>";
}
function candado(titulo, texto, nivel) {
  return '<div class="candado"><div><h3>' + titulo + ' <span class="tag">' + PLANES[nivel] + '</span></h3><p class="sub">' + texto + '</p></div><a class="btn sec mini" href="#planes">Ver planes</a></div>';
}
function costosHTML(ev, s) {
  var C = ev.costos, d = dist(s.distId);
  if (!C.ok) return '<div class="card col"><h3>Costo mensual de la luz</h3><p class="sub">' + esc(C.motivo) + "</p></div>";
  var filas = C.esc.filter(function (x) { return x.clave !== "BESS" || ev.clases.via === "VIABLE_CON_BESS"; }), max = Math.max.apply(null, filas.map(function (x) { return x.inc; }).concat([1]));
  var t = filas.map(function (x) {
    return "<tr><td><b>" + esc(x.nombre) + "</b>" + (x.nota ? '<br><span class="chica">' + esc(x.nota) + "</span>" : "") + (x.tarifa !== filas[0].tarifa ? '<br><span class="chica">pasa a ' + esc(x.tarifa) + "</span>" : "") + (x.dudoso ? '<br><span class="chica">estimación a revisar</span>' : "") + '</td><td class="num">' + (x.clave === "HOY" ? "—" : "<b>" + pesos(x.inc) + '</b><span class="barrita"><i style="width:' + Math.max(2, 100 * x.inc / max).toFixed(1) + '%"></i></span>') + '</td><td class="num">' + (x.incKwh != null ? pesos(x.incKwh) : "—") + '</td><td class="num">' + pesos(x.total) + "</td></tr>";
  }).join("");
  var est = { actualizado: ["c-ok", "Cuadro actualizado"], sin_cambios: ["c-ok", "Cuadro sin cambios"], desactualizado: ["c-cons", "Hay un cuadro más nuevo sin cargar"], pendiente: ["c-falta", "Pendiente"] }[d.estado] || ["c-falta", d.estado];
  return '<div class="card col"><div class="fila" style="justify-content:space-between"><h3>Costo mensual de la luz</h3><span class="pill ' + est[0] + '">' + est[1] + "</span></div>" +
    '<div class="tabla-caja"><table class="costos"><thead><tr><th>Alternativa</th><th class="num">Adicional por mes</th><th class="num">Por kWh vendido</th><th class="num">Factura total</th></tr></thead><tbody>' + t + "</tbody></table></div>" +
    '<p class="chica">Tarifa aplicada: ' + esc(filas[0].tarifa) + ". Cuadro de " + esc(d.nombre) + (d.norma ? ", " + esc(d.norma) : "") + ", vigente desde " + fecha(d.vigencia) + ". Pesos sin impuestos. Es una estimación: el reparto de la energía entre pico, resto y valle es un supuesto típico. " + C.adv.map(esc).join(" ") + ' <a href="' + TARIFAS_URL + '" target="_blank" rel="noopener">Abrir la plataforma de tarifas</a></p></div>';
}
function reglasHTML(s) {
  var d = dist(s.distId), c = d && d.cond; if (!c) return "";
  function mv(v) { return '<span class="marca-v ' + (v ? "v" : "r") + '">' + (v ? "Verificado" : "Referencial") + "</span>"; }
  var h = "";
  if (c.exceso && c.exceso.regla) h += "<div><dt>Si te pasás de la potencia contratada " + mv(c.exceso.v) + "</dt><dd>" + esc(c.exceso.regla) + "</dd></div>";
  if (c.obras && c.obras.paga) h += "<div><dt>Quién paga una ampliación de red " + mv(c.obras.v) + "</dt><dd>" + esc(c.obras.paga) + (c.obras.forma ? " " + esc(c.obras.forma) : "") + "</dd></div>";
  if (c.factibilidad && c.factibilidad.pasos) h += "<div><dt>Cómo pedir la factibilidad " + mv(c.factibilidad.v) + "</dt><dd>" + esc(c.factibilidad.pasos) + (c.factibilidad.plazo ? " <b>Plazo:</b> " + esc(c.factibilidad.plazo) : "") + (c.factibilidad.contacto ? " <b>Contacto:</b> " + esc(c.factibilidad.contacto) : "") + (c.factibilidad.url && /^https:\/\//.test(c.factibilidad.url) ? ' <a href="' + esc(c.factibilidad.url) + '" target="_blank" rel="noopener">Sitio de la distribuidora</a>' : "") + "</dd></div>";
  if (!h) return "";
  return '<div class="card"><details class="mas" style="border:0;padding:0"><summary>Qué dicen las reglas de ' + esc(d.nombre) + '</summary><div><dl class="regla">' + h + "</dl></div></details></div>";
}
function demandaHTML(ev) {
  var D = ev.dem;
  if (!D.eDia.ok) return '<div class="card col"><h3>Energía que venderías</h3><p class="sub">Cargá en el paso 3 cuántos vehículos por día esperás y vas a ver la energía vendida, el uso de los cargadores y cómo se reparte en el día.</p></div>';
  var max = Math.max.apply(null, D.curva.concat([1]));
  return '<div class="card col"><h3>Energía que venderías</h3><div class="kpis"><div class="kpi"><b>' + n0(D.sesDia.v) + '</b><span>cargas por día</span></div><div class="kpi"><b>' + n0(D.eDia.v) + ' kWh</b><span>vendidos por día</span></div><div class="kpi"><b>' + n0(D.eSes.v) + ' kWh</b><span>por carga (típico)</span></div><div class="kpi"><b>' + Math.round(D.util.v * 100) + ' %</b><span>del tiempo en uso</span></div></div>' +
    '<div><div class="curva" role="img" aria-label="Demanda de los cargadores hora por hora">' + D.curva.map(function (v, h) { return '<i style="height:' + (100 * v / max).toFixed(1) + '%" title="' + h + " h: " + n0(v) + ' kW"></i>'; }).join("") + '</div><div class="curva-h">' + D.curva.map(function (v, h) { return "<span>" + (h % 3 === 0 ? h : "") + "</span>"; }).join("") + "</div></div>" +
    '<p class="chica">Potencia media de los cargadores hora por hora, para una ubicación de ' + (D.tipo === "URBANA" ? "ciudad" : "ruta") + ". La forma de la curva es un supuesto típico." + D.adv.map(function (a) { return " " + esc(a); }).join("") + "</p></div>";
}
function finanzasHTML(ev, s) {
  var F = ev.fin, nom = { MANTENER: "Con la potencia actual", AMPLIAR: "Pidiendo más potencia", BESS: "Con batería", EXCESO: "Pagando el exceso" };
  if (!F.ok) return '<div class="card col"><h3>Rentabilidad</h3><p class="sub">Para calcularla falta ' + esc(F.faltantes.join(", ")) + ". Cargalos en el paso opcional de la izquierda.</p></div>";
  var t = F.casos.map(function (c) {
    var b = c.esc.BASE;
    return '<tr class="' + (c.alt === F.mejor ? "mejor" : "") + '"><td><b>' + nom[c.alt] + "</b>" + (c.alt === F.mejor ? ' <span class="tag">mejor</span>' : "") + '<br><span class="chica">margen ' + n2(c.margen) + ' USD/kWh</span></td><td class="num">' + usd(c.capex) + '</td><td class="num"><b>' + usd(b.van) + '</b><br><span class="chica">' + usd(c.esc.BAJO.van) + " a " + usd(c.esc.ALTO.van) + '</span></td><td class="num">' + (b.tir != null ? Math.round(b.tir * 100) + " %" : "—") + '</td><td class="num">' + (b.pb != null ? n1(b.pb) + " años" : "no se recupera") + "</td></tr>";
  }).join("");
  return '<div class="card col"><h3>Rentabilidad</h3>' + (s.ejemplo ? '<p class="chica"><b>Precios de ejemplo, no reales.</b></p>' : "") + '<div class="tabla-caja"><table><thead><tr><th>Alternativa</th><th class="num">Inversión</th><th class="num">Ganancia a 10 años</th><th class="num">TIR</th><th class="num">Recupero</th></tr></thead><tbody>' + t + "</tbody></table></div>" +
    '<p class="chica">Supuestos provisionales: tasa de descuento ' + Math.round(F.sup.tasa * 100) + " %, " + F.sup.n + " años, la demanda crece " + Math.round(F.sup.g * 100) + " % por año (el rango muestra la mitad y una vez y media de ese crecimiento), mantenimiento del 3 % anual. " + F.adv.map(esc).join(" ") + "</p></div>";
}
function pintarMini(ev) {
  var c = CL[ev.clase], R = ev.red, B = ev.bess, d = [];
  if (R.deficit.ok) d.push(R.deficit.v > 0 ? "Faltan <b>" + n0(R.deficit.v) + " kW</b>" : "Sobran <b>" + n0(-R.deficit.v) + " kW</b>");
  if (ev.clases.via === "VIABLE_CON_BESS" && B.eNom.ok) d.push("Batería <b>" + n0(B.pBess.v) + " kW · " + n0(B.eNom.v) + " kWh</b>");
  d.push("Confianza " + ev.conf.nivel.toLowerCase());
  $("mini").innerHTML = '<span class="pill c-' + c.c + '">' + c.corto + "</span>" + d.map(function (x) { return '<span class="dato">' + x + "</span>"; }).join("") + '<a href="#evaluar" data-ver-res="1">Ver el resultado</a>';
}
function pintarRes(ev) {
  var s = actual(); if (!s) return;
  var c = CL[ev.clase], R = ev.red, B = ev.bess, h = "";
  pintarMini(ev);
  h += '<div class="veredicto c-' + c.c + '"><div class="arr"><span class="eti">Resultado preliminar</span><span class="conf ' + ev.conf.nivel + '" title="Qué tan firmes son los datos usados"><i><b></b><b></b><b></b></i>Confianza ' + ev.conf.nivel.toLowerCase() + "</span></div><h2>" + c.corto + "</h2><p>" + c.exp + "</p></div>";
  h += '<div class="card col"><h3>La cuenta de potencia</h3>' + cuentaHTML(ev) + '<p class="frase">' + fraseCuenta(ev, s) + "</p></div>";
  var op = opcionesHTML(ev, s); if (op) h += '<div class="card col"><h3>' + (R.deficit.v <= 0 ? "Tu camino" : "Tus opciones") + "</h3>" + op + "</div>";
  if (R.pCarg.ok) h += esquemaHTML(ev, s);
  var extra = [];
  if (ev.conf.faltantes.length) extra.push("Cargar " + ev.conf.faltantes.join("; ") + ".");
  ev.conf.estimados.forEach(function (x) { extra.push("Hoy es una estimación: " + x + "."); });
  ev.conf.motivos.forEach(function (x) { if (x.indexOf("falta la consulta") === 0) extra.push("Consultar a la distribuidora si el aumento requiere obra."); else if (x.indexOf("meses de facturas") > 0) extra.push("Revisar las 12 facturas del último año."); });
  var avisos = R.adv.concat(B.adv, B.req && ev.clases.via === "NO_DEMOSTRADA_INVIABLE" ? B.motivos : []);
  h += '<div class="card pasos-ya"><h3>Qué hacer ahora</h3><p class="hacer">' + esc(pasoLlano(ev)) + "</p>" + (avisos.length ? '<ul class="lista">' + avisos.map(function (a) { return "<li>" + esc(a) + "</li>"; }).join("") + "</ul>" : "") +
    (extra.length ? '<p class="sub" style="margin-top:4px"><b>Para un resultado más firme</b></p><ul class="lista">' + extra.filter(function (x, i, a) { return a.indexOf(x) === i; }).map(function (a) { return "<li>" + esc(a) + "</li>"; }).join("") + "</ul>" : "") +
    '<div><a class="btn sec mini" href="#informe" data-inf-ir="1">Descargar este resultado en PDF</a></div></div>';
  if (B.req && ev.clases.via === "VIABLE_CON_BESS" && B.pRecReq.ok) h += puede(1) ? flujoHTML(ev) + marcasHTML(ev) : candado("Cómo trabaja la batería y qué marcas se consiguen", "Diagrama del pico y de la recarga, y marcas disponibles en Argentina con la cantidad de gabinetes para tu caso.", 1);
  if (puede(1)) { h += costosHTML(ev, s) + reglasHTML(s) + demandaHTML(ev); }
  else h += candado("Costos con tu cuadro tarifario", "Cuánto suma por mes cada alternativa, con la tarifa vigente de tu distribuidora, sus reglas de exceso y obras, y la energía que venderías.", 1);
  h += puede(2) ? finanzasHTML(ev, s) : candado("Rentabilidad", "Ganancia a 10 años, TIR y tiempo de recupero de cada alternativa con tus precios.", 2);
  $("res").innerHTML = h;
}


/* -------------------------------------------------------------- informe en PDF */
var GLOSARIO = [
  ["kW (potencia)", "Cuánta electricidad pasa en un instante. Es el caudal de la canilla."],
  ["kWh (energía)", "Cuánta electricidad se usó en un tiempo. Son los litros del balde."],
  ["Potencia contratada", "El máximo de kW que la distribuidora se compromete a entregar. Figura en la factura."],
  ["Potencia libre", "La contratada menos lo que ya usa la estación. Es lo que queda para los cargadores."],
  ["Batería (BESS)", "Un tanque de electricidad: se llena despacio cuando sobra potencia y aporta en los momentos de más uso."],
  ["Factibilidad", "La respuesta formal de la distribuidora sobre si puede dar más potencia y si hace falta una obra."]
];
function hoy() { var d = new Date(), p = function (n) { return (n < 10 ? "0" : "") + n; }; return p(d.getDate()) + "/" + p(d.getMonth() + 1) + "/" + d.getFullYear(); }
function pasoInforme(ev) { return pasoLlano(ev).replace(" Con la respuesta, marcala en el paso 3 y el resultado se actualiza.", " Su respuesta define el camino."); }
function notasDe(ev) {
  var R = ev.red, B = ev.bess, extra = [];
  if (ev.conf.faltantes.length) extra.push("Conseguir " + ev.conf.faltantes.join("; ") + ".");
  ev.conf.estimados.forEach(function (x) { extra.push("Hoy es una estimación: " + x + "."); });
  ev.conf.motivos.forEach(function (x) { if (x.indexOf("falta la consulta") === 0) extra.push("Consultar a la distribuidora si el aumento requiere obra."); else if (x.indexOf("meses de facturas") > 0) extra.push("Revisar las 12 facturas del último año."); });
  return { avisos: R.adv.concat(B.adv, B.req && ev.clases.via === "NO_DEMOSTRADA_INVIABLE" ? B.motivos : []), mejoras: extra.filter(function (x, i, a) { return a.indexOf(x) === i; }) };
}
function opcionesModelo(ev, conCostos) {
  var R = ev.red, B = ev.bess, cl = ev.clases, out = [];
  if (!R.deficit.ok) return out;
  function costo(k) { var x = conCostos ? costoDe(ev, k) : null; return x ? "Luz adicional: " + pesos(x.inc) + " por mes" : ""; }
  if (R.deficit.v <= 0) return [{ titulo: "Avanzar con lo que tenés", etiqueta: "Recomendado", numero: n0(-R.deficit.v) + " kW", sub: "de margen", puntos: [{ e: "si", t: "No hace falta pedir más potencia" }, { e: "si", t: "No hace falta batería" }], costo: costo("MANTENER") }];
  var recA = cl.con === "VIABLE_CON_AMPLIACION_SIN_OBRA_PROBABLE" || cl.con === "AMPLIACION_A_CONFIRMAR" || cl.con === "AMPLIACION_CON_OBRA_PROBABLE", recB = cl.con === "VIABLE_CON_BESS";
  var obra = { NO: ["si", "La distribuidora confirmó que no requiere obra"], SI: ["no", "Requiere una obra de red: más plazo y costo"], PROBABLE: ["nd", "Probable obra: la potencia total supera los 300 kW"], DESCONOCIDO: ["nd", "Falta preguntar si requiere obra"] }[R.obra];
  out.push({ titulo: "Pedir más potencia", etiqueta: recA ? (cl.con === "VIABLE_CON_AMPLIACION_SIN_OBRA_PROBABLE" ? "Recomendado" : "Primer paso") : "", numero: R.pTotal.ok ? n0(R.pTotal.v) + " kW" : "Más potencia", sub: R.pTotal.ok ? "a contratar" : "falta el consumo propio para saber cuánta",
             puntos: [{ e: obra[0], t: obra[1] }, { e: "si", t: "Solución permanente, sin equipos extra" }], costo: costo("AMPLIAR") });
  if (B.eNom.ok) {
    var k = B.chk, viable = cl.via === "VIABLE_CON_BESS", e3 = function (v) { return v === true ? "si" : v === false ? "no" : "nd"; };
    out.push({ titulo: "Instalar una batería", etiqueta: recB ? "Recomendado" : "", numero: n0(B.pBess.v) + " kW · " + n0(B.eNom.v) + " kWh", sub: B.dimPor === "equipo declarado" ? "el equipo cotizado" : "", apagada: !viable,
               puntos: viable ? [{ e: "si", t: "Cubre lo que falta sin tocar el contrato" }, { e: e3(k.recarga), t: "Se recarga sola en las horas de calma" }] : [{ e: "no", t: "No resuelve el faltante en este caso" }], costo: viable ? costo("BESS") : "" });
  } else out.push({ titulo: "Instalar una batería", etiqueta: "", numero: "Sin calcular", sub: "", apagada: true, puntos: [{ e: "nd", t: "Falta " + (B.faltantes.join(" y ") || "información") }], costo: "" });
  out.push({ titulo: "No cambiar nada y pagar el exceso", etiqueta: "", numero: R.aumento.ok ? n0(R.aumento.v) + " kW" : "Al menos " + n0(R.deficit.v) + " kW", sub: "por encima de lo contratado",
             puntos: [{ e: "no", t: "Se paga un recargo todos los meses" }, { e: "nd", t: "La distribuidora puede exigir regularizar" }], costo: costo("EXCESO") });
  return out;
}
function modeloInforme(ev, s, inc) {
  var c = CL[ev.clase], R = ev.red, B = ev.bess, cl = ev.clases, r = Math.round, nt = notasDe(ev), sal = {};
  var m = { nombre: s.nombre || "Estación", lugar: lugar(s), plan: s.nCarg + " cargador" + (s.nCarg > 1 ? "es rápidos" : " rápido") + " de " + s.pCarg + " kW", ejemplo: !!s.ejemplo,
            color: c.c, corto: c.corto, exp: c.exp, confianza: ev.conf.nivel, usaEstimado: R.pico.o === "estimado",
            nums: { contratada: R.pContr.ok ? r(R.pContr.v) : null, usa: R.pico.ok ? r(R.pico.v) : null, cargadores: R.pCarg.ok ? r(R.pCarg.v) : null, falta: R.deficit.ok ? r(R.deficit.v) : null },
            frase: fraseCuenta(ev, s).replace(/<[^>]+>/g, ""), opciones: opcionesModelo(ev, inc.costos && puede(1)), paso: pasoInforme(ev), avisos: nt.avisos, mejoras: nt.mejoras,
            esquema: null, bateria: null, costos: null, finanzas: null };
  if (R.pCarg.ok) { esquemaHTML(ev, s, true, sal); m.esquema = sal.m; }
  if (B.req && cl.via === "VIABLE_CON_BESS" && B.pRecReq.ok) {
    var k = B.chk, e3 = function (v) { return v === true ? "si" : v === false ? "no" : "nd"; }, eReq = Math.max(B.eNomReq.v || 0, B.eNomPot.v || 0), pReq = B.pBess.v;
    m.bateria = { texto: "La batería sugerida entrega " + n0(B.pBess.v) + " kW y guarda " + n0(B.eNom.v) + " kWh, con un inversor de " + n0(B.pcs.v) + " kW. Aporta lo que le falta a la red cuando cargan varios autos a la vez y se recarga sola en las horas de calma. Es un tamaño preliminar para pedir cotización.",
      checks: [{ e: e3(k.potencia), t: "Entrega los " + n0(B.pBess.v) + " kW que faltan" }, { e: e3(k.energia), t: "Tiene energía para " + r(B.nCargas) + " carga" + (B.nCargas > 1 ? "s seguidas" : "") + " de " + r(B.tCarga * 60) + " minutos" },
               { e: e3(k.tasaC), t: "No se descarga más rápido de lo que admite" }, { e: e3(k.recarga), t: "Se recarga en las " + n1(ev.escenario.entre).replace(",0", "") + " horas de calma, con " + n0(B.pRecReq.v) + " de los " + n0(B.pRecDisp.v) + " kW libres" }]
               .concat(k.balance != null ? [{ e: e3(k.balance), t: "La red alcanza para la energía de todo el día" }] : []),
      marcas: MARCAS.map(function (x) { var n = x.kwh ? Math.max(Math.ceil(eReq / x.kwh), Math.ceil(pReq / x.kw), 1) : null; return { x: x, n: n, tot: n ? n * x.kwh : Infinity }; }).sort(function (a, b) { return a.tot - b.tot; }).map(function (f) {
        var x = f.x; return { m: x.m, prod: x.prod + (x.kwh ? " · " + n0(x.kw) + " kW y " + n0(x.kwh) + " kWh por gabinete" : ""), donde: x.pdf,
                 caso: f.n ? f.n + " gabinete" + (f.n > 1 ? "s, que suman " : ", que suma ") + n0(f.n * x.kw) + " kW y " + n0(f.n * x.kwh) + " kWh" : "Se arma a medida: pedir propuesta para " + n0(pReq) + " kW y " + n0(eReq) + " kWh" }; }),
      nota: "Se listan marcas con gabinete para comercios e industrias, ficha técnica publicada y evidencia pública de venta en Argentina. No es un ranking de calidad ni una recomendación de compra. Los precios son de lista de terceros: confirmar impuestos, stock y garantía. Control del " + MARCAS_FECHA + "." };
  }
  if (puede(1) && ev.costos.ok) {
    var d = dist(s.distId), filas = ev.costos.esc.filter(function (x) { return x.clave !== "BESS" || cl.via === "VIABLE_CON_BESS"; });
    m.costos = { filas: filas.map(function (x) { return { nombre: x.nombre, nota: x.nota, inc: x.clave === "HOY" ? "-" : pesos(x.inc), incKwh: x.incKwh != null ? pesos(x.incKwh) : "-" }; }),
      pie: "Tarifa aplicada: " + filas[0].tarifa + ". Cuadro de " + d.nombre + (d.norma ? ", " + d.norma : "") + ", vigente desde " + fecha(d.vigencia) + ". Pesos sin impuestos. Es una estimación: el reparto de la energía entre horarios es un supuesto típico." };
  }
  if (puede(2) && ev.fin.ok) {
    var nom = { MANTENER: "Con la potencia actual", AMPLIAR: "Pidiendo más potencia", BESS: "Con batería", EXCESO: "Pagando el exceso" }, F = ev.fin;
    m.finanzas = { filas: F.casos.map(function (x) { var b = x.esc.BASE; return { nombre: nom[x.alt], capex: usd(x.capex), van: usd(b.van), rango: "entre " + usd(x.esc.BAJO.van) + " y " + usd(x.esc.ALTO.van), tir: b.tir != null ? r(b.tir * 100) + " %" : "-", pb: b.pb != null ? n1(b.pb) + " años" : "no se recupera", mejor: x.alt === F.mejor }; }),
      pie: (s.ejemplo ? "Precios de ejemplo, no reales. " : "") + "La ganancia a 10 años es lo que queda después de recuperar la inversión, a valor de hoy. Supuestos provisionales: tasa de descuento " + r(F.sup.tasa * 100) + " %, la demanda crece " + r(F.sup.g * 100) + " % por año (el rango muestra la mitad y una vez y media de ese crecimiento) y mantenimiento del 3 % anual." };
  }
  return m;
}
function modeloResumen(evs) {
  var cuenta = {}, orden = evs.slice().sort(function (a, b) { return a.rCon - b.rCon; }); evs.forEach(function (e) { cuenta[e.clase] = (cuenta[e.clase] || 0) + 1; });
  return { titulo: "Resumen de " + evs.length + " estaciones", sub: "Dónde conviene instalar cargadores rápidos primero, y qué hacer en cada estación.",
    cuentas: M.ORDEN.filter(function (k) { return cuenta[k]; }).map(function (k) { return { n: cuenta[k], corto: CL[k].corto, color: CL[k].c }; }),
    intro: "El orden combina la prioridad comercial que definiste con la situación eléctrica de cada estación y qué tan firmes son sus datos, sumando la opción de instalar una batería.",
    filas: orden.map(function (ev) { var s = S.ests.filter(function (x) { return x.id === ev.id; })[0], B = ev.bess;
      return { puesto: ev.rCon, nombre: s.nombre, lugar: lugar(s), corto: CL[ev.clase].corto, color: CL[ev.clase].c, confianza: ev.conf.nivel, bateria: ev.clases.via === "VIABLE_CON_BESS" && B.eNom.ok && B.req ? "batería de " + n0(B.pBess.v) + " kW y " + n0(B.eNom.v) + " kWh" : "", paso: pasoInforme(ev) }; }),
    pie: "La prioridad comercial va de 0 a 100. Los factores que la combinan con la situación eléctrica son una propuesta inicial a calibrar." };
}
function informeDatos(evs) {
  var I = S.inf, inc = I.inc, sel = S.ests.filter(function (x) { return x.id === I.est; })[0] || actual(), lista = I.alcance === "todas" ? (inc.hojas ? evs.slice().sort(function (a, b) { return a.rCon - b.rCon; }).map(function (ev) { return S.ests.filter(function (x) { return x.id === ev.id; })[0]; }) : []) : [sel];
  return { fecha: hoy(), para: (I.para || "").trim(), inc: inc, glosario: GLOSARIO, resumen: I.alcance === "todas" ? modeloResumen(evs) : null,
           modelos: lista.map(function (s) { return modeloInforme(evDe(s.id, evs), s, inc); }),
           nombre: I.alcance === "todas" ? "Resumen de estaciones" : sel.nombre };
}
function hojaEstacionHTML(ev, s, inc, para) {
  var c = CL[ev.clase], nt = notasDe(ev), R = ev.red, B = ev.bess, op = opcionesHTML(ev, s), h = "";
  h += '<div class="cab"><span class="logo" aria-hidden="true"><span class="nod"></span><img src="img/lazo.png" alt=""></span><div><b>Informe de factibilidad</b>Cargadores para vehículos eléctricos · ' + hoy() + "</div></div>";
  h += '<div><h2 class="nom">' + esc(s.nombre) + '</h2><p class="sub">' + esc(lugar(s)) + " · " + s.nCarg + " cargador" + (s.nCarg > 1 ? "es rápidos" : " rápido") + " de " + s.pCarg + ' kW<span id="inf-para-prev">' + (para ? " · Preparado para: " + esc(para) : "") + "</span></p></div>";
  h += '<div class="veredicto c-' + c.c + '"><div class="arr"><span class="eti">Resultado preliminar</span><span class="conf ' + ev.conf.nivel + '"><i><b></b><b></b><b></b></i>Confianza ' + ev.conf.nivel.toLowerCase() + "</span></div><h2>" + c.corto + "</h2><p>" + c.exp + "</p></div>";
  h += '<div class="sec pasos-ya"><h3>Qué hacer ahora</h3><p class="hacer">' + esc(pasoInforme(ev)) + "</p>" + (nt.avisos.length ? '<ul class="lista">' + nt.avisos.map(function (a) { return "<li>" + esc(a) + "</li>"; }).join("") + "</ul>" : "") + "</div>";
  h += '<div class="sec"><h3>La cuenta de potencia</h3>' + cuentaHTML(ev) + '<p class="frase">' + fraseCuenta(ev, s) + "</p></div>";
  if (op) h += '<div class="sec"><h3>' + (R.deficit.v <= 0 ? "El camino" : "Las opciones") + "</h3>" + op + "</div>";
  if (inc.esquema && R.pCarg.ok) h += esquemaHTML(ev, s, true);
  if (inc.bateria && B.req && ev.clases.via === "VIABLE_CON_BESS" && B.pRecReq.ok) h += marcasHTML(ev);
  if (inc.costos && ev.costos.ok) h += costosHTML(ev, s);
  if (inc.finanzas && puede(2) && ev.fin.ok) h += finanzasHTML(ev, s);
  if (nt.mejoras.length) h += '<div class="sec"><p class="sub"><b>Para tener un resultado más firme</b></p><ul class="lista">' + nt.mejoras.map(function (a) { return "<li>" + esc(a) + "</li>"; }).join("") + "</ul></div>";
  if (inc.glosario) h += '<div class="sec"><h3>Palabras clave</h3><dl class="glos">' + GLOSARIO.map(function (g) { return "<dt>" + esc(g[0]) + "</dt><dd>" + esc(g[1]) + "</dd>"; }).join("") + "</dl></div>";
  return h;
}
function pintarInforme(evs) {
  var v = $("v-informe"), I = S.inf;
  var cab = '<div class="titulo"><h1>Informe en PDF</h1><p>Un resumen en lenguaje llano para imprimir o enviar a quien tiene que decidir. La primera página alcanza para entender el resultado; las siguientes llevan el detalle.</p></div>';
  if (!puede(1)) { v.innerHTML = cab + candado("Descargar el informe en PDF", "El resultado de cada estación en un PDF listo para compartir, con el esquema de la instalación, las opciones y los próximos pasos.", 1); return; }
  if (!S.ests.filter(function (x) { return x.id === I.est; }).length) I.est = S.sel;
  var una = I.alcance !== "todas", inc = I.inc, ev = evDe(I.est, evs), s = S.ests.filter(function (x) { return x.id === I.est; })[0];
  function tilde(k, t, ok) { return ok === false ? "" : '<label><input type="checkbox" id="inf-' + k + '" data-inc="' + k + '"' + (inc[k] ? " checked" : "") + ">" + t + "</label>"; }
  var ctl = '<div class="card col"><h2>Armá el informe</h2><div class="campos">' +
    '<div class="campo"><span class="lbl">Qué querés exportar</span><div class="chips"><button type="button" data-alc="una" aria-pressed="' + una + '">Una estación</button><button type="button" data-alc="todas" aria-pressed="' + !una + '">Todas mis estaciones</button></div></div>' +
    (una ? '<div class="campo"><label for="inf-est">Estación</label><select id="inf-est">' + S.ests.map(function (x) { return '<option value="' + esc(x.id) + '"' + (x.id === I.est ? " selected" : "") + ">" + esc(x.nombre) + "</option>"; }).join("") + "</select></div>" : "") +
    '<div class="campo"><label for="inf-para">Preparado para (opcional)</label><input type="text" id="inf-para" maxlength="60" placeholder="Nombre de la persona o la empresa" value="' + esc(I.para || "") + '"></div></div>' +
    '<div class="campo"><span class="lbl">Qué incluye</span><div class="tildes">' + (una ? "" : tilde("hojas", "Una hoja por cada estación")) + tilde("esquema", "Esquema de la instalación") + tilde("bateria", "Batería y marcas") + tilde("costos", "Costo mensual de la luz") + tilde("finanzas", "Rentabilidad", puede(2)) + tilde("glosario", "Palabras clave") + "</div>" +
    '<span class="ayuda">Siempre lleva el resultado, la cuenta de potencia, las opciones y qué hacer ahora. Cada sección aparece sólo si la estación tiene esos datos.</span></div>' +
    '<div class="fila"><button type="button" class="btn" id="inf-bajar">Descargar PDF</button><span class="estado" id="inf-msg" role="status"></span></div></div>';
  var prev;
  if (una) prev = '<div class="hoja">' + hojaEstacionHTML(ev, s, inc, (I.para || "").trim()) + "</div>";
  else {
    var r = modeloResumen(evs);
    prev = '<div class="hoja"><div class="cab"><span class="logo" aria-hidden="true"><span class="nod"></span><img src="img/lazo.png" alt=""></span><div><b>Informe de factibilidad</b>Cargadores para vehículos eléctricos · ' + hoy() + "</div></div>" +
      '<div><h2 class="nom">' + esc(r.titulo) + '</h2><p class="sub">' + esc(r.sub) + "</p></div>" +
      '<div class="tiles">' + r.cuentas.map(function (c) { return '<div class="tile c-' + c.color + '"><b>' + c.n + "</b><span>" + esc(c.corto) + "</span></div>"; }).join("") + "</div>" +
      '<div class="sec"><h3>Orden de prioridad</h3><p class="sub">' + esc(r.intro) + '</p><div class="tabla-caja"><table><thead><tr><th class="num">Puesto</th><th>Estación</th><th>Situación</th><th>Qué hacer ahora</th></tr></thead><tbody>' +
      r.filas.map(function (f) { return '<tr><td class="num"><b>' + f.puesto + "</b></td><td><b>" + esc(f.nombre) + '</b><br><span class="chica">' + esc(f.lugar) + '</span></td><td><span class="pill c-' + f.color + '">' + esc(f.corto) + '</span><br><span class="chica">Confianza ' + f.confianza.toLowerCase() + (f.bateria ? " · " + esc(f.bateria) : "") + "</span></td><td>" + esc(f.paso) + "</td></tr>"; }).join("") + "</tbody></table></div></div>" +
      (inc.hojas ? '<p class="sub">A continuación, el PDF lleva una hoja con el detalle de cada una de las ' + evs.length + " estaciones.</p>" : "") + "</div>";
  }
  v.innerHTML = cab + ctl + '<div class="hoja-marco"><span class="chica">Vista previa. El PDF lleva este mismo contenido acomodado en hojas A4, con el pie y la numeración.</span>' + prev + "</div>";
}
function logoPDF(src, tinta) {
  return new Promise(function (ok) {
    var im = new Image();
    im.onload = function () { try { var c = document.createElement("canvas"); c.width = im.naturalWidth; c.height = im.naturalHeight; var x = c.getContext("2d"); x.drawImage(im, 0, 0); if (tinta) { x.globalCompositeOperation = "source-in"; x.fillStyle = "#2a3442"; x.fillRect(0, 0, c.width, c.height); } ok(c.toDataURL("image/png")); } catch (e) { ok(null); } };
    im.onerror = function () { ok(null); }; im.src = src;
  });
}
var descargasP = null;
function descargas() { if (!descargasP) descargasP = (window.claude && typeof window.claude.use === "function") ? window.claude.use("downloads").catch(function () { return null; }) : Promise.resolve(null); return descargasP; }
function bajarInforme() {
  var msg = $("inf-msg"), btn = $("inf-bajar");
  if (!(window.jspdf && window.jspdf.jsPDF && window.NodosInforme)) { msg.textContent = "No se pudo cargar el generador de PDF. Recargá la página y probá de nuevo."; return; }
  btn.disabled = true; msg.textContent = "Armando el PDF…";
  var datos = informeDatos(evaluarTodo());
  Promise.all([logoPDF("img/nod.png", true), logoPDF("img/lazo.png", false), descargas()]).then(function (r) {
    datos.logos = { nod: r[0], lazo: r[1] };
    var doc = window.NodosInforme.crear(window.jspdf.jsPDF, datos), blob = doc.output("blob"), pags = doc.getNumberOfPages();
    var nombre = ("Nodos - Informe - " + String(datos.nombre || "estación").replace(/[^A-Za-z0-9áéíóúüñÁÉÍÓÚÜÑ ._-]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 80) + ".pdf");
    if (r[2]) return r[2].save({ filename: nombre, data: blob }).then(function () { msg.textContent = "Listo: " + nombre + " (" + pags + (pags > 1 ? " páginas)." : " página)."); });
    if (window.claude) throw { code: "unavailable" };
    if (typeof window.NodosGuardar === "function") return window.NodosGuardar(blob, nombre).then(function (modo) { msg.textContent = (modo === "compartido" ? "Enviado: " : "Listo: ") + nombre + " (" + pags + (pags > 1 ? " páginas)." : " página)."); });
    var url = URL.createObjectURL(blob), a = document.createElement("a"); a.href = url; a.download = nombre; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(url); }, 5000);
    msg.textContent = "Listo: " + nombre + " (" + pags + (pags > 1 ? " páginas)." : " página).");
  }).catch(function (e) {
    var c = e && e.code;
    msg.textContent = c === "declined" ? "Descarga cancelada." : c === "rate_limited" ? "Ya hay una descarga en curso. Esperá unos segundos y probá otra vez." : c === "host_unavailable" ? "Esta aplicación no puede guardar archivos. Abrí la página en un navegador o en una computadora." :
      c ? "La descarga no está disponible en esta vista. Abrí la página desde claude.ai para bajar el PDF." : "No se pudo armar el PDF (" + (e && e.message ? e.message : "error") + ").";
  }).then(function () { btn.disabled = false; });
}

/* -------------------------------------------------------------- mis estaciones */
function pintarEstaciones(evs) {
  var v = $("v-estaciones");
  var cab = '<div class="titulo"><h1>Mis estaciones</h1><p>Todas las estaciones cargadas, ordenadas de la más a la menos conveniente. Tocá una fila para abrirla.</p></div>' +
    '<div class="fila"><button type="button" class="btn" data-nueva="1">+ Nueva estación</button><button type="button" class="btn gris" data-ejemplos="1">Volver a cargar los ejemplos</button><span id="vaciar-zona"><button type="button" class="btn gris" data-vaciar="1">Borrar todas</button></span></div>';
  if (!puede(1)) { v.innerHTML = cab + candado("Comparar y ordenar varias estaciones", "El plan Gratis evalúa una estación. Con Profesional cargás varias y ves cuál conviene primero, con y sin batería.", 1); return; }
  var cuenta = {}; evs.forEach(function (e) { cuenta[e.clase] = (cuenta[e.clase] || 0) + 1; });
  var tiles = M.ORDEN.filter(function (k) { return cuenta[k]; }).map(function (k) { return '<div class="tile c-' + CL[k].c + '"><b>' + cuenta[k] + "</b><span>" + CL[k].corto + "</span></div>"; }).join("");
  var orden = evs.slice().sort(function (a, b) { return a[S.orden] - b[S.orden]; }), mejoran = evs.filter(function (e) { return e.clases.con !== e.clases.sin; }).length;
  var filas = orden.map(function (ev) {
    var s = ev.est, c = CL[ev.clase], R = ev.red, B = ev.bess, d = ev.rSin - ev.rCon;
    var mov = d > 0 ? '<span style="color:var(--ok)">▲ ' + d + " con batería</span>" : d < 0 ? '<span style="color:var(--obra)">▼ ' + (-d) + " con batería</span>" : "";
    return '<tr class="clic" data-ir="' + esc(ev.id) + '"><td class="num"><b>' + ev[S.orden] + '</b></td><td><b>' + esc(s.nombre) + '</b><br><span class="chica">' + esc(lugar(S.ests.filter(function (x) { return x.id === ev.id; })[0])) + '</span></td><td><span class="pill c-' + c.c + '">' + c.corto + "</span>" + (mov ? '<br><span class="chica">' + mov + "</span>" : "") + '</td><td><span class="conf ' + ev.conf.nivel + '" style="background:var(--panel2)"><i><b></b><b></b><b></b></i>' + ev.conf.nivel.toLowerCase() + '</span></td><td class="num">' + (R.pContr.ok ? n0(R.pContr.v) : "—") + " / " + (R.pRed.ok && R.pRed.o !== "cota" ? n0(Math.max(0, R.pRed.v)) : "—") + " / " + (R.pCarg.ok ? n0(R.pCarg.v) : "—") + "</td><td>" + (B.req === false ? "no hace falta" : ev.clases.via === "VIABLE_CON_BESS" ? n0(B.pBess.v) + " kW · " + n0(B.eNom.v) + " kWh" : B.req ? "no alcanza" : "sin datos") + '</td><td><input class="prio" type="number" min="0" max="100" step="1" inputmode="numeric" id="prio-' + esc(ev.id) + '" data-prio="' + esc(ev.id) + '" value="' + (s.prioridad == null ? "" : s.prioridad) + '" aria-label="Prioridad comercial de ' + esc(s.nombre) + '"></td></tr>';
  }).join("");
  var sc = orden.map(function (ev) {
    function b(cls, v) { return '<div><i class="' + cls + '" style="width:' + Math.max(0.5, v * 0.86).toFixed(1) + '%"></i>' + n0(v) + "</div>"; }
    return '<div class="score-f"><span class="n" title="' + esc(ev.est.nombre) + '">' + esc(ev.est.nombre.replace(/^Ejemplo /, "")) + '</span><div class="score-b">' + b("i-base", ev.sBase) + b("i-sin", ev.sSin) + b("i-con", ev.sCon) + "</div></div>";
  }).join("");
  var porProv = {}; S.ests.forEach(function (s) { if (s.provId) porProv[s.provId] = (porProv[s.provId] || 0) + 1; });
  var seg = [["rBase", "Sólo prioridad comercial"], ["rSin", "Mirando la red"], ["rCon", "Sumando la batería"]].map(function (o) { return '<button type="button" data-orden="' + o[0] + '" aria-pressed="' + (S.orden === o[0]) + '">' + o[1] + "</button>"; }).join("");
  v.innerHTML = cab + '<div class="tiles">' + tiles + "</div>" +
    '<div class="card col"><div class="fila" style="justify-content:space-between"><h2>Orden de prioridad</h2><span class="seg gr" role="group" aria-label="Criterio de orden">' + seg + "</span></div>" +
    '<p class="sub">' + { rBase: "Así quedarían si sólo importara tu prioridad comercial, sin mirar la electricidad.", rSin: "Al mirar la red, una estación con mucha prioridad pero sin potencia baja de puesto.", rCon: "Al sumar la opción de batería, suben las estaciones que la batería rescata. " + mejoran + " de " + evs.length + " mejoran su situación." }[S.orden] + "</p>" +
    '<div class="tabla-caja"><table><thead><tr><th class="num">Puesto</th><th>Estación</th><th>Situación</th><th>Confianza</th><th class="num">Contratada / libre / cargadores (kW)</th><th>Batería</th><th>Prioridad comercial</th></tr></thead><tbody>' + filas + "</tbody></table></div>" +
    '<p class="chica">La prioridad comercial va de 0 a 100 y la definís vos (tránsito, población, estrategia). El puntaje final la multiplica por un factor según la situación eléctrica y la confianza de los datos; esos factores son una propuesta inicial a calibrar.</p></div>' +
    '<div class="dos"><div class="card col"><h2>Puntaje por estación</h2><div class="ley"><span><i class="i-base"></i>Prioridad comercial</span><span><i class="i-sin"></i>Mirando la red</span><span><i class="i-con"></i>Sumando la batería</span></div><div class="scores">' + sc + "</div></div>" +
    '<div class="card col"><h2>Dónde están</h2><div style="max-width:300px;margin:0 auto;width:100%">' + mapaSVG("", porProv) + '</div><p class="chica">Cantidad de estaciones cargadas por provincia.</p></div></div>';
}

/* ---------------------------------------------------------------------- planes */
function pintarPlanes() {
  var P = [
    ["Gratis", "Acceso público", "Para saber en dos minutos si tu estación puede sumar cargadores.", [["Una estación", 0], ["Resultado con semáforo y confianza", 0], ["La cuenta de potencia, explicada", 0], ["Esquema dibujado de cómo quedaría la instalación", 0], ["Las opciones posibles y qué hacer ahora", 0], ["Guía y glosario", 0]]],
    ["Profesional", "Precio a definir", "Para decidir con costos reales y comparar varias estaciones.", [["Todo lo del plan Gratis", 0], ["Varias estaciones, ordenadas por prioridad", 0], ["Dimensionamiento y diagrama de la batería", 0], ["Marcas de baterías disponibles en Argentina, con enlaces", 0], ["Verificación de una batería ya cotizada", 0], ["Costo mensual con el cuadro tarifario vigente de tu distribuidora", 0], ["Reglas de exceso, obras y factibilidad de tu distribuidora", 0], ["Energía vendida y curva horaria", 0], ["Informe en PDF para imprimir o compartir", 0]]],
    ["Empresa", "Precio a definir", "Para evaluar inversiones y redes de carga.", [["Todo lo del plan Profesional", 0], ["Rentabilidad: ganancia a 10 años, TIR y recupero", 0], ["Lectura automática de facturas en PDF", 1], ["Paneles solares combinados con batería", 1], ["Exportación a Excel", 1], ["Varios usuarios por cuenta", 1]]]
  ];
  $("v-planes").innerHTML = '<div class="titulo"><h1>Planes</h1><p>Una versión gratuita de acceso público y dos planes pagos con más información y herramientas. Elegí uno para ver la plataforma como la vería ese tipo de cuenta.</p></div><span class="demo">Vista de demostración para el equipo: todavía no hay cuentas ni cobros. Los precios y el corte exacto de cada plan están por definir.</span>' +
    '<div class="planes">' + P.map(function (p, i) {
      return '<div class="card plan' + (S.plan === i ? " act" : "") + '"><div><h2>' + p[0] + '</h2><div class="precio">' + p[1] + '</div></div><p class="sub">' + p[2] + "</p><ul>" + p[3].map(function (f) { return '<li class="' + (f[1] ? "prox" : "") + '">' + f[0] + (f[1] ? " (próximamente)" : "") + "</li>"; }).join("") + '</ul><button type="button" class="btn' + (S.plan === i ? "" : " sec") + '" data-plan="' + i + '">' + (S.plan === i ? "Estás viendo este plan" : "Ver la plataforma con este plan") + "</button></div>";
    }).join("") + "</div>";
}

/* ----------------------------------------------------------------------- ayuda */
function pintarAyuda() {
  var sit = M.ORDEN.map(function (k) { return '<div><span class="pill c-' + CL[k].c + '">' + CL[k].corto + '</span></div><div class="sub" style="color:var(--tinta)">' + CL[k].exp + "</div>"; }).join("");
  $("v-ayuda").innerHTML = '<div class="titulo"><h1>Cómo funciona</h1><p>La plataforma responde una pregunta: si la electricidad que hoy tiene tu estación alcanza para los cargadores rápidos y, si no alcanza, cuál es la mejor salida.</p></div>' +
    '<div class="tres"><div class="card"><span class="paso-n">1</span><h3>Cuánta potencia tenés</h3><p class="sub">De tu factura salen la potencia contratada y lo máximo que usó la estación. La diferencia es la potencia libre.</p></div>' +
    '<div class="card"><span class="paso-n">2</span><h3>Cuánta piden los cargadores</h3><p class="sub">Cantidad por potencia de cada uno, más un 5 % por las pérdidas del equipo. Dos cargadores de 60 kW piden 126 kW.</p></div>' +
    '<div class="card"><span class="paso-n">3</span><h3>Si falta, cómo cubrirla</h3><p class="sub">Pedir más potencia a la distribuidora, con o sin obra, o instalar una batería que aporte lo que falta en los picos.</p></div></div>' +
    '<div class="card col"><h2>kW y kWh no son lo mismo</h2><div class="analog"><div><b>kW es potencia: el caudal de la canilla.</b><p class="sub">Cuánta electricidad pasa en un instante. La potencia contratada es el caño: por más que abras todas las canillas, no pasa más que eso.</p></div><div><b>kWh es energía: los litros del balde.</b><p class="sub">Cuánta electricidad se usó en un tiempo. Un cargador de 60 kW funcionando media hora entrega 30 kWh.</p></div><div><b>La batería es un tanque.</b><p class="sub">Se llena despacio cuando sobra caudal y se vacía rápido cuando hace falta más del que da el caño. Traslada energía de un momento a otro, no la crea.</p></div></div></div>' +
    '<div class="card col"><h2>Las siete situaciones posibles</h2><div class="sit">' + sit + "</div></div>" +
    '<div class="card col"><h2>Qué se verifica en una batería</h2><div class="prosa"><ul><li><b>Potencia:</b> que el inversor pueda entregar los kW que faltan.</li><li><b>Energía:</b> que alcance para las cargas seguidas del momento de mayor uso, con margen por desgaste.</li><li><b>Velocidad de descarga:</b> que no se le exija más de lo que admite su tipo de celda.</li><li><b>Recarga:</b> que en las horas de calma la red libre alcance para volver a llenarla.</li><li><b>Balance del día:</b> que la red pueda dar toda la energía que los cargadores venden en 24 horas.</li></ul></div></div>' +
    '<div class="card col"><h2>Qué no hace</h2><div class="prosa"><p>Es una evaluación preliminar. No reemplaza la factibilidad que emite la distribuidora ni el proyecto eléctrico de detalle. No inventa datos: cuando falta algo lo marca y baja la confianza en lugar de suponer un valor. Los valores típicos (duración de la carga, autos seguidos, horas de calma, forma de la demanda, factores del puntaje) son provisionales y se ajustan con datos reales.</p></div></div>' +
    '<div class="card col"><h2>Glosario</h2><dl class="glos"><dt>Potencia contratada</dt><dd>El máximo de kW que la distribuidora se compromete a entregarte. Figura en la factura como capacidad de suministro o potencia convenida.</dd><dt>Potencia registrada</dt><dd>El mayor valor de kW que midió tu medidor en el mes.</dd><dt>Potencia libre</dt><dd>Contratada menos lo que ya usa la estación. Es lo que queda para los cargadores sin tocar el contrato.</dd><dt>Batería o BESS</dt><dd>Sistema de almacenamiento con baterías. Se describe con dos números: kW (cuánta potencia entrega) y kWh (cuánta energía guarda).</dd><dt>Inversor o PCS</dt><dd>El equipo que conecta la batería con la instalación y limita cuántos kW puede entregar.</dd><dt>Factibilidad</dt><dd>La respuesta formal de la distribuidora sobre si puede darte más potencia y si hace falta una obra.</dd><dt>Media tensión</dt><dd>Suministro con transformador propio. Suele exigirse por encima de unos 300 kW; el umbral depende de cada red.</dd><dt>VAN, TIR y recupero</dt><dd>Tres formas de medir una inversión: cuánto se gana en total a valor de hoy, qué rendimiento anual da y en cuántos años se recupera.</dd></dl></div>';
}
function pintarPie() {
  $("pie").innerHTML = "Evaluación preliminar: no reemplaza la factibilidad de la distribuidora ni el proyecto eléctrico. Cuadros tarifarios tomados de la plataforma de tarifas de Nodos (período " + esc(DB.meta.periodo) + ", último control " + fecha(DB.meta.actualizado) + "). Lo que cargás se guarda sólo en este navegador.";
}

/* ------------------------------------------------------------------- navegación */
var VISTAS = ["evaluar", "estaciones", "informe", "planes", "ayuda"];
function vistaActual() { var h = (location.hash || "#evaluar").slice(1); return VISTAS.indexOf(h) < 0 ? "evaluar" : h; }
function refrescar(rehacerForm) {
  if (!DB) return;
  if (!S.ests.length) { S.ests = [estacionNueva()]; S.sel = S.ests[0].id; rehacerForm = true; }
  if (!actual() || !S.sel) S.sel = S.ests[0].id;
  var evs = evaluarTodo(), h = vistaActual();
  VISTAS.forEach(function (v) { $("v-" + v).hidden = v !== h; });
  document.querySelectorAll("nav.vistas a").forEach(function (a) { if (a.dataset.v === h) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
  document.querySelectorAll("#plan-seg button").forEach(function (b) { b.setAttribute("aria-pressed", String(+b.dataset.plan === S.plan)); });
  pintarSel(evs);
  if (rehacerForm) pintarForm();
  var ev = evDe(S.sel, evs);
  sincronizar(ev); pintarRes(ev);
  if (h === "estaciones") pintarEstaciones(evs); else if (h === "informe") pintarInforme(evs); else if (h === "planes") pintarPlanes(); else if (h === "ayuda") pintarAyuda();
  guardar();
}
function irA(id) { S.sel = id; S.esq = null; S.inf.est = id; if (vistaActual() !== "evaluar") location.hash = "#evaluar"; refrescar(true); window.scrollTo({ top: 0, behavior: "auto" }); }

/* ---------------------------------------------------------------------- eventos */
function poner(s, k, v) { if (k.indexOf("c.") === 0) { s.costos = s.costos || {}; s.costos[k.slice(2)] = v; } else s[k] = v; }
function enlazar() {
  var form = $("form");
  form.addEventListener("input", function (e) {
    var t = e.target, s = actual(); if (!s) return;
    if (t.dataset.k) { poner(s, t.dataset.k, t.dataset.txt ? t.value : numOr(t.value)); if (t.dataset.k === "nombre" && s.ejemplo && !/^Ejemplo/.test(t.value)) s.ejemplo = false; }
    else if (t.dataset.r === "dur") s.dur = +t.value / 60;
    else if (t.dataset.r === "entre") s.entre = +t.value;
    else return;
    if (t.dataset.k === "provId") { s.distId = ""; ubicacion(s); }
    refrescar(false);
  });
  form.addEventListener("click", function (e) {
    var s = actual(); if (!s) return;
    var mp = e.target.closest("[data-prov]"); if (mp) { s.provId = mp.dataset.prov; s.distId = ""; ubicacion(s); refrescar(false); return; }
    var b = e.target.closest("button"); if (!b) return;
    if (b.dataset.set) {
      s[b.dataset.set] = b.dataset.num ? +b.dataset.val : b.dataset.val;
      b.parentNode.querySelectorAll("button[data-set]").forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); });
      if (b.dataset.set === "distId") $("f-otra").hidden = s.distId !== "otra";
      refrescar(false); return;
    }
    if (b.dataset.step) {
      var k = b.dataset.step, evs = evaluarTodo(), ev = evDe(s.id, evs), base = k === "cons" ? (s.cons != null ? s.cons : ev.escenario.cons) : s.nCarg;
      s[k] = Math.min(k === "cons" ? 8 : 12, Math.max(1, Math.round(base) + +b.dataset.d)); refrescar(false); return;
    }
    if (b.dataset.tipicos) { s.dur = null; s.cons = null; s.entre = null; refrescar(true); return; }
    if (b.dataset.dup) { if (!puede(1)) { location.hash = "#planes"; return; } var c = JSON.parse(JSON.stringify(s)); c.id = nuevoId(); c.nombre = s.nombre.replace(/^Ejemplo \w · /, "") + " (copia)"; c.ejemplo = false; S.ests.push(c); irA(c.id); return; }
    if (b.dataset.borrar) { $("borrar-zona").innerHTML = '<span class="confirmar">¿Borrar esta estación? <button type="button" class="btn mini" data-borrar-si="1">Sí, borrar</button><button type="button" class="btn gris mini" data-borrar-no="1">No</button></span>'; return; }
    if (b.dataset.borrarNo) { refrescar(true); return; }
    if (b.dataset.borrarSi) { S.ests = S.ests.filter(function (x) { return x.id !== s.id; }); S.sel = S.ests.length ? S.ests[0].id : null; refrescar(true); return; }
  });
  form.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { var mp = e.target.closest("[data-prov]"); if (mp) { e.preventDefault(); mp.dispatchEvent(new MouseEvent("click", { bubbles: true })); } } });
  $("res").addEventListener("click", function (e) { var b = e.target.closest("[data-flujo]"); if (b) { S.flujo = b.dataset.flujo; refrescar(false); return; } var q = e.target.closest("[data-esq]"); if (q) { S.esq = q.dataset.esq; refrescar(false); } });
  $("mini").addEventListener("click", function (e) { if (e.target.closest("[data-ver-res]")) { e.preventDefault(); $("res").scrollIntoView({ behavior: "smooth", block: "start" }); } });
  function altoBarra() { var b = document.querySelector("header.barra"); document.documentElement.style.setProperty("--hh", (getComputedStyle(b).position === "sticky" ? b.offsetHeight : 0) + "px"); }
  altoBarra(); window.addEventListener("resize", altoBarra);
  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-plan]"); if (b) { S.plan = +b.dataset.plan; refrescar(true); return; }
    var n = e.target.closest("[data-nueva]"); if (n) { if (!puede(1)) { location.hash = "#planes"; return; } var s = estacionNueva(); S.ests.push(s); irA(s.id); return; }
    var ir = e.target.closest("[data-ir]"); if (ir && !e.target.closest("input")) { irA(ir.dataset.ir); return; }
    var o = e.target.closest("[data-orden]"); if (o) { S.orden = o.dataset.orden; refrescar(false); return; }
    if (e.target.closest("[data-ejemplos]")) { var propias = S.ests.filter(function (x) { return !x.ejemplo; }); S.ests = ejemplos().concat(propias); S.sel = "ej-b"; refrescar(true); return; }
    if (e.target.closest("[data-vaciar]")) { $("vaciar-zona").innerHTML = '<span class="confirmar">¿Borrar todas las estaciones? <button type="button" class="btn mini" data-vaciar-si="1">Sí, borrar</button><button type="button" class="btn gris mini" data-vaciar-no="1">No</button></span>'; return; }
    if (e.target.closest("[data-vaciar-no]")) { refrescar(false); return; }
    if (e.target.closest("[data-vaciar-si]")) { S.ests = []; S.sel = null; refrescar(true); return; }
  });
  var vi = $("v-informe");
  vi.addEventListener("click", function (e) {
    var a = e.target.closest("[data-alc]"); if (a) { S.inf.alcance = a.dataset.alc; refrescar(false); return; }
    if (e.target.closest("#inf-bajar")) bajarInforme();
  });
  vi.addEventListener("change", function (e) {
    var t = e.target; if (t.dataset.inc) { S.inf.inc[t.dataset.inc] = t.checked; refrescar(false); } else if (t.id === "inf-est") { S.inf.est = t.value; refrescar(false); }
  });
  vi.addEventListener("input", function (e) { if (e.target.id === "inf-para") { S.inf.para = e.target.value; var pv = $("inf-para-prev"), tx = e.target.value.trim(); if (pv) pv.textContent = tx ? " · Preparado para: " + tx : ""; } });
  $("res").addEventListener("click", function (e) { if (e.target.closest("[data-inf-ir]")) { S.inf.est = S.sel; S.inf.alcance = "una"; } });
  $("v-estaciones").addEventListener("change", function (e) { var t = e.target; if (t.dataset.prio) { var s = S.ests.filter(function (x) { return x.id === t.dataset.prio; })[0]; if (s) { s.prioridad = numOr(t.value); refrescar(false); } } });
  window.addEventListener("hashchange", function () { refrescar(false); window.scrollTo(0, 0); });
}

/* ---------------------------------------------------------------------- inicio */
function json(u) { return fetch(u, { cache: "no-store" }).then(function (r) { if (!r.ok) throw new Error(u + " " + r.status); return r.json(); }); }
if (!cargar()) { S.ests = ejemplos(); S.sel = "ej-b"; }
enlazar();
json("data/tarifas.json").then(function (d) { DB = d; return json("data/mapa.json").then(function (m) { MAPA = m; }).catch(function () { MAPA = null; }); })
  .then(function () { pintarPie(); refrescar(true); })
  .catch(function (e) { $("res").innerHTML = '<div class="card">No se pudieron cargar los datos (' + esc(e.message) + "). Recargá la página.</div>"; });
})();
