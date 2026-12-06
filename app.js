/* Nodos · app liviana para el teléfono. Dos funciones: costo mensual de luz y evaluación de una estación.
   El cálculo es el de la plataforma web: motor.js (window.NodosMotor), sin cambios. Acá sólo está la pantalla. */
(function () {
"use strict";
var M = window.NodosMotor, DB = null;
var CLAVE = "nodos-cargadores-v1", CLAVE_C = "nodos-movil-costo", CLAVE_I = "nodos-movil-instalar", CLAVE_M = "nodos-movil-modo";
var S = { sel: null, ests: [] };
var C = { prov: "", dist: "", kw: 150, kwh: 20000, ten: "BT", pico: 25, valle: 20, imp: false };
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
var EST = { actualizado: ["ok", "Cuadro actualizado"], sin_cambios: ["ok", "Cuadro sin cambios"], desactualizado: ["cons", "Hay un cuadro más nuevo sin cargar"], pendiente: ["falta", "Sin cuadro cargado"] };
var POT = [50, 60, 100, 120, 150, 180];
/* Comercio chico: cargadores de 7,4 a 30 kW, de corriente alterna (AC) o continua (DC). Los DC chicos sólo viven en este modo. */
var POT_C = [[7.4, "AC"], [11, "AC"], [22, "AC"], [20, "DC"], [30, "DC"]];
function esComercio(s) { return !!s && s.modo === "comercio"; }
function kwTxt(v) { return String(v).replace(".", ","); }
function ajustarModo(s) {
  if (esComercio(s)) { if (!(s.pCarg < 50)) { s.pCarg = 7.4; s.nCarg = 1; } s.conBateria = 0; }
  else if (s.pCarg < 50) { s.pCarg = 60; s.nCarg = 2; }
}

/* ---------------------------------------------------------------- utilidades */
function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
function n0(v) { return Math.round(v).toLocaleString("es-AR"); }
function n1(v) { return v.toLocaleString("es-AR", { minimumFractionDigits: 1, maximumFractionDigits: 1 }); }
function n2(v) { return v.toLocaleString("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
function pesos(v) { return "$ " + n0(v); }
function fecha(s) { if (!s) return "sin dato"; var p = s.split("-"); return p.length === 3 ? p[2] + "/" + p[1] + "/" + p[0] : s; }
function periodo(s) { var m = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"], p = String(s).split("-"); return p.length === 2 ? m[+p[1] - 1] + " de " + p[0] : s; }
function numOr(v) { v = String(v == null ? "" : v).replace(",", ".").trim(); return v === "" || isNaN(+v) ? null : +v; }
function entre(v, a, b) { return Math.min(b, Math.max(a, v)); }
function prov(id) { return DB ? DB.provincias.filter(function (p) { return p.id === id; })[0] || null : null; }
function dist(id) { return DB && id ? DB.distribuidoras.filter(function (d) { return d.id === id; })[0] || null : null; }
function provsDe(d) { return DB.provincias.filter(function (p) { return p.dists.indexOf(d.id) >= 0; }).map(function (p) { return p.nombre; }); }
function provincias() { return DB.provincias.slice().sort(function (a, b) { return a.nombre.localeCompare(b.nombre, "es"); }); }
function leer(k) { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch (e) { return null; } }
function escribir(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* sin almacenamiento: sigue funcionando */ } }
function pill(cls, t) { return '<span class="pill c-' + cls + '">' + esc(t) + "</span>"; }
function marcaV(v) { return '<span class="marca-v ' + (v ? "v" : "r") + '">' + (v ? "Verificado" : "Referencial") + "</span>"; }
function opciones(lista, sel, vacio) { return (vacio ? '<option value="">' + esc(vacio) + "</option>" : "") + lista.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (o[0] === sel ? " selected" : "") + ">" + esc(o[1]) + "</option>"; }).join(""); }

/* =================================================================== COSTO DE LUZ */
function distsDe(provId) { var p = prov(provId); return p ? p.dists.map(dist).filter(Boolean) : []; }
function calcular() {
  var pp = entre(C.pico, 0, 100), pv = entre(C.valle, 0, 100 - pp), nac = DB.impuestos_nacionales || [], filas = [], fuera = [];
  DB.distribuidoras.forEach(function (d) {
    if (!d.tarifas.length) { fuera.push({ d: d, m: "sin cuadro cargado" }); return; }
    var g = M.grupoTarifa(d, C.kw, C.kwh, C.ten); if (!g) { fuera.push({ d: d, m: "sin tarifa para esa potencia y tensión" }); return; }
    var r = M.costoTarifa(g.g, C.kw, C.kwh, pp / 100, pv / 100), pct = 0;
    nac.concat((d.cond && d.cond.impuestos) || []).forEach(function (k) { if (k.pct != null) pct += k.pct; });
    filas.push({ d: d, g: g, r: r, pct: pct, fin: C.imp ? r.total * (1 + pct / 100) : r.total });
  });
  filas.sort(function (a, b) { return a.fin - b.fin; });
  return { filas: filas, fuera: fuera, pp: pp, pv: pv };
}
function pintarCostoForm() {
  $("c-prov").innerHTML = opciones(provincias().map(function (p) { return [p.id, p.nombre]; }), C.prov, "Elegí tu provincia");
  var ds = distsDe(C.prov);
  if (ds.length === 1) C.dist = ds[0].id; else if (!ds.some(function (d) { return d.id === C.dist; })) C.dist = "";
  $("c-dist").innerHTML = opciones(ds.map(function (d) { return [d.id, d.nombre + (d.tarifas.length ? "" : " (sin cuadro)")]; }), C.dist, ds.length ? "Elegí la distribuidora" : "Primero elegí la provincia");
  $("c-dist").disabled = !ds.length;
  $("c-kw").value = C.kw; $("c-kwh").value = C.kwh; $("c-pico").value = C.pico; $("c-valle").value = C.valle; $("c-imp").checked = C.imp;
  document.querySelectorAll("#c-ten button").forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.val === C.ten)); });
}
function pintarCosto() {
  var R = calcular(), sel = R.filas.filter(function (f) { return f.d.id === C.dist; })[0], d = dist(C.dist), h = "";
  $("c-resto").textContent = n0(100 - R.pp - R.pv) + " %";
  if (sel) {
    var r = sel.r, tot = r.total || 1, e = EST[sel.d.estado] || EST.pendiente;
    h += '<div class="card total"><div class="fila sep"><span class="eti">' + esc(sel.d.nombre) + "</span>" + pill(e[0], e[1]) + "</div>" +
      '<div class="grande">' + pesos(sel.fin) + ' <small>por mes</small></div>' +
      '<p class="sub">' + (C.kwh ? "$ " + n2(sel.fin / C.kwh) + " por kWh · " : "") + (C.imp ? "con impuestos (" + n0(sel.pct) + " %)" : "sin impuestos") + "</p>" +
      '<div class="partes" role="img" aria-label="Composición del costo"><i class="p-fijo" style="width:' + (100 * r.fijo / tot).toFixed(1) + '%"></i><i class="p-pot" style="width:' + (100 * r.pot / tot).toFixed(1) + '%"></i><i class="p-en" style="width:' + (100 * r.en / tot).toFixed(1) + '%"></i></div>' +
      '<dl class="desglose"><div><dt><i class="p-fijo"></i>Cargo fijo</dt><dd>' + pesos(r.fijo) + '</dd></div><div><dt><i class="p-pot"></i>Potencia (' + n0(C.kw) + ' kW)</dt><dd>' + pesos(r.pot) + '</dd></div><div><dt><i class="p-en"></i>Energía (' + n0(C.kwh) + ' kWh)</dt><dd>' + pesos(r.en) + "</dd></div>" +
      (C.imp ? "<div><dt>Impuestos</dt><dd>" + pesos(sel.fin - r.total) + "</dd></div>" : "") + "</dl>" +
      '<p class="chica">Tarifa aplicada: ' + esc(sel.g.g.cat + ", " + sel.g.g.sub) + ". Cuadro vigente desde " + fecha(sel.d.vigencia) + (sel.d.norma ? " (" + esc(sel.d.norma) + ")" : "") + "." +
      (sel.g.varias || r.dudoso ? " <b>Estimación a revisar:</b> hay más de una tarifa o cargo posible." : "") + "</p></div>";
  } else if (d) {
    var f = R.fuera.filter(function (x) { return x.d.id === d.id; })[0];
    h += '<div class="card aviso"><b>' + esc(d.nombre) + ":</b> " + esc(f ? f.m : "sin datos") + ". " + (d.tarifas.length ? "Probá con otra potencia o tensión." : "Todavía no está cargado su cuadro tarifario.") + "</div>";
  } else h += '<div class="card aviso">Elegí la provincia y la distribuidora para ver tu costo. Abajo está la comparación entre todas.</div>';
  if (R.filas.length) {
    var max = R.filas[R.filas.length - 1].fin || 1, puesto = sel ? R.filas.indexOf(sel) + 1 : 0;
    h += '<details class="card comp"' + (sel ? "" : " open") + "><summary>Comparar con las demás distribuidoras" + (sel ? '<span class="chica">Puesto ' + puesto + " de " + R.filas.length + ", de menor a mayor costo</span>" : '<span class="chica">' + R.filas.length + " distribuidoras, de menor a mayor costo</span>") + "</summary><ol class=\"rank\">" +
      R.filas.map(function (x) {
        return '<li class="' + (x === sel ? "sel" : "") + '"><div class="fila sep"><span><b>' + esc(x.d.nombre) + '</b><br><span class="chica">' + esc(provsDe(x.d).join(" / ")) + '</span></span><span class="monto">' + pesos(x.fin) + '</span></div><span class="barrita"><i style="width:' + Math.max(2, 100 * x.fin / max).toFixed(1) + '%"></i></span></li>';
      }).join("") + "</ol>" +
      (R.fuera.length ? '<p class="chica">No entran en la comparación: ' + esc(R.fuera.map(function (x) { return x.d.nombre + " (" + x.m + ")"; }).join("; ")) + ".</p>" : "") + "</details>";
  } else h += '<div class="card aviso">Ninguna distribuidora tiene una tarifa cargada para esa potencia y tensión.</div>';
  h += '<p class="nota">Es una estimación para comparar, no una factura. Supone la misma potencia en todos los cargos por kW, no incluye penalidades ni energía reactiva, y compara cuadros de distinta fecha de vigencia. Valores en pesos.</p>';
  $("c-res").innerHTML = h;
  escribir(CLAVE_C, C);
}
function enlazarCosto() {
  var v = $("v-costo");
  v.addEventListener("input", function (e) {
    var t = e.target;
    if (t.id === "c-kw") C.kw = Math.max(0, numOr(t.value) || 0);
    else if (t.id === "c-kwh") C.kwh = Math.max(0, numOr(t.value) || 0);
    else if (t.id === "c-pico") C.pico = entre(numOr(t.value) || 0, 0, 100);
    else if (t.id === "c-valle") C.valle = entre(numOr(t.value) || 0, 0, 100);
    else if (t.id === "c-imp") C.imp = t.checked;
    else return;
    pintarCosto();
  });
  v.addEventListener("change", function (e) {
    var t = e.target;
    if (t.id === "c-prov") { C.prov = t.value; C.dist = ""; pintarCostoForm(); pintarCosto(); }
    else if (t.id === "c-dist") { C.dist = t.value; pintarCosto(); }
  });
  $("c-ten").addEventListener("click", function (e) {
    var b = e.target.closest("button"); if (!b) return;
    C.ten = b.dataset.val; pintarCostoForm(); pintarCosto();
  });
}

/* ==================================================================== CARGADORES */
function nuevoId() { return "e" + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36); }
function costosVacios() { return { capexCarg: null, adecUsd: null, regulUsd: null, bessUsdKwh: null, pcsUsdKw: null, precioUsdKwh: null, tc: null, obraUsd: null }; }
function estacionNueva() {
  return { id: nuevoId(), nombre: "Mi estación", ejemplo: false, provId: "", distId: "", distNombre: "", tension: "BT", pContratada: null, picoKw: null, kwhMes: null, mesesFacturas: 12,
           nCarg: 2, pCarg: 60, obra: "DESCONOCIDO", vehDia: null, tipo: "RUTA", dur: null, cons: null, entre: null, quimica: "LFP", pcsKw: null, eNomKwh: null, prioridad: 50, costos: costosVacios() };
}
function ejemplo() {
  var s = estacionNueva();
  s.id = "ej-b"; s.nombre = "Ejemplo B · Falta potencia, la cubre una batería"; s.ejemplo = true; s.provId = "AR.BA"; s.distId = "edenor";
  s.pContratada = 150; s.picoKw = 90; s.kwhMes = 24700; s.vehDia = 24; s.tipo = "URBANA"; s.dur = 0.5; s.cons = 2; s.entre = 2; s.prioridad = 65;
  return s;
}
function actual() { return S.ests.filter(function (e) { return e.id === S.sel; })[0] || null; }
function guardar() { var g = leer(CLAVE) || {}; g.sel = S.sel; g.ests = S.ests; if (g.plan == null) g.plan = 2; if (!g.orden) g.orden = "rCon"; escribir(CLAVE, g); }
function cargar() { var g = leer(CLAVE); if (g && Array.isArray(g.ests) && g.ests.length) { S.ests = g.ests; S.sel = g.sel; return true; } return false; }
function aMotor(s) {
  var sinFacturas = s.picoKw == null && s.kwhMes == null, o = {}, k;
  for (k in s) o[k] = s[k];
  o.kwhMax = s.kwhMes; o.kwhProm = s.kwhMes; o.mesesFacturas = sinFacturas ? 0 : (s.mesesFacturas || 12);
  return o;
}
/* El motor no se toca. En Comercio chico la interfaz baja el mínimo de 50 kW (parámetro del motor) sólo durante esa evaluación
   y, si no se pidió evaluar una batería, muestra el resultado sin batería (que el motor ya calcula como "sin"). */
function evaluar(s) {
  var com = esComercio(s), pmin = M.P.cargadores.pmin, ev;
  if (com) M.P.cargadores.pmin = 0;
  try { ev = M.evaluar(aMotor(s), dist(s.distId)); } finally { M.P.cargadores.pmin = pmin; }
  if (com && !s.conBateria) {
    ev.sinBateria = true;
    ev.clases = { sin: ev.clases.sin, via: "NO_DEMOSTRADA_FALTA_INFO", con: ev.clases.sin }; ev.clase = ev.clases.sin;
    ev.bess = Object.assign({}, ev.bess, { adv: [] });
    ev.conf = Object.assign({}, ev.conf, { estimados: ev.conf.estimados.filter(function (x) { return x.indexOf("uso esperado") < 0; }) });
  }
  return ev;
}

function campoNum(id, k, label, unidad, ayuda, val, ej) {
  return '<div class="campo"><label for="' + id + '">' + label + '</label><div class="unidad"><input type="number" inputmode="decimal" step="any" min="0" id="' + id + '" data-k="' + k + '" value="' + (val == null ? "" : val) + '" placeholder="' + (ej || "") + '"><span>' + unidad + "</span></div>" + (ayuda ? '<span class="ayuda">' + ayuda + "</span>" : "") + "</div>";
}
function chips(k, lista, val, num) {
  return '<div class="chips" role="group">' + lista.map(function (o) { return '<button type="button" data-set="' + k + '" data-val="' + o[0] + '"' + (num ? ' data-num="1"' : "") + ' aria-pressed="' + (o[0] === val) + '">' + o[1] + "</button>"; }).join("") + "</div>";
}
function pintarCab() {
  var s = actual();
  $("e-sel").innerHTML = opciones(S.ests.map(function (x) { return [x.id, x.nombre || "Sin nombre"]; }), S.sel);
  $("e-ejemplo").hidden = !(s && s.ejemplo);
}
function pintarForm() {
  var s = actual(); if (!s) return;
  var ds = distsDe(s.provId), optD = ds.map(function (d) { return [d.id, d.nombre + (d.tarifas.length ? "" : " (sin cuadro)")]; }).concat(s.provId ? [["otra", "Otra o cooperativa"]] : []);
  var pe = prov(s.provId);
  var p1 = '<div class="card paso"><h2><span class="paso-n">1</span>¿Dónde está?</h2>' +
    '<div class="campo"><label for="f-nombre">Nombre de la estación</label><input type="text" id="f-nombre" data-k="nombre" data-txt="1" maxlength="60" value="' + esc(s.nombre) + '"></div>' +
    '<div class="campo"><label for="f-prov">Provincia</label><select id="f-prov" data-k="provId">' + opciones(provincias().map(function (p) { return [p.id, p.nombre]; }), s.provId, "Elegí la provincia") + "</select></div>" +
    '<div class="campo"><label for="f-dist">Distribuidora de electricidad</label><select id="f-dist" data-k="distId"' + (s.provId ? "" : " disabled") + ">" + opciones(optD, s.distId, s.provId ? "Elegí la distribuidora" : "Primero elegí la provincia") + "</select>" + (pe ? '<span class="ayuda">Regulador: ' + esc(pe.ente) + ".</span>" : "") + "</div>" +
    (s.distId === "otra" ? '<div class="campo"><label for="f-distn">Nombre de la distribuidora o cooperativa</label><input type="text" id="f-distn" data-k="distNombre" data-txt="1" maxlength="60" value="' + esc(s.distNombre) + '"><span class="ayuda">Sin su cuadro tarifario no se calculan los costos, pero sí la potencia.</span></div>' : "") + "</div>";
  var p2 = '<div class="card paso"><h2><span class="paso-n">2</span>¿Qué potencia tenés hoy?</h2><p class="sub">Son tres números de tu factura de luz.</p>' +
    campoNum("f-pc", "pContratada", "Potencia contratada", "kW", "En la factura: capacidad de suministro o potencia convenida.", s.pContratada, "ej.: 150") +
    campoNum("f-pico", "picoKw", "Mayor potencia registrada", "kW", "El valor más alto de tus últimas 12 facturas. Si no figura, dejalo vacío.", s.picoKw, "ej.: 90") +
    campoNum("f-kwh", "kwhMes", "Consumo de un mes", "kWh", "El del mes más alto. Sirve para los costos.", s.kwhMes, "ej.: 25000") +
    '<div class="campo"><span class="lbl">¿Cuántas facturas miraste?</span>' + chips("mesesFacturas", [[12, "12 o más"], [6, "Menos de 12"]], s.mesesFacturas >= 12 ? 12 : 6, true) + "</div>" +
    '<div class="campo"><span class="lbl">¿En qué tensión recibís la luz?</span>' + chips("tension", [["BT", "Baja tensión"], ["MT", "Media tensión"]], s.tension === "MT" ? "MT" : "BT") + "</div></div>";
  var p3 = '<div class="card paso"><h2><span class="paso-n">3</span>¿Qué querés instalar?</h2><p class="sub">' + (esComercio(s) ? "Cargadores de 7,4 a 30 kW, de corriente alterna (AC) o continua (DC), para un comercio chico." : "Cargadores rápidos de corriente continua, de 50 kW o más.") + '</p>' +
    '<div class="campo"><span class="lbl">Tipo de instalación</span>' + chips("modo", [["estacion", "Estación / Industria<small>50 kW o más</small>"], ["comercio", "Comercio chico<small>7,4 a 30 kW</small>"]], esComercio(s) ? "comercio" : "estacion") + "</div>" +
    '<div class="campo"><span class="lbl">Cantidad de cargadores</span><div class="stepper"><button type="button" data-step="-1" aria-label="Un cargador menos">−</button><output id="o-nCarg">' + s.nCarg + '</output><button type="button" data-step="1" aria-label="Un cargador más">+</button></div></div>' +
    '<div class="campo"><span class="lbl">Potencia de cada uno</span>' + chips("pCarg", esComercio(s) ? POT_C.map(function (x) { return [x[0], kwTxt(x[0]) + " kW<small>" + x[1] + "</small>"]; }) : POT.map(function (v) { return [v, v + " kW"]; }), s.pCarg, true) + "</div>" +
    '<div class="campo"><span class="lbl">¿Ya consultaste a la distribuidora por más potencia?' + (esComercio(s) ? " (opcional)" : "") + '</span>' + chips("obra", [["DESCONOCIDO", "Todavía no"], ["NO", "Sí, no requiere obra"], ["SI", "Sí, requiere obra"]], s.obra) + "</div>" +
    (esComercio(s) ? '<div class="campo"><span class="lbl">¿Evaluar también una batería?</span>' + chips("conBateria", [[0, "No"], [1, "Sí"]], s.conBateria ? 1 : 0, true) + '<span class="chica">En un comercio chico no suele hacer falta: por defecto no se evalúa.</span></div>' : "") +
    campoNum("f-veh", "vehDia", "Vehículos que cargarían por día", "por día", "Opcional. Con este dato se estima la energía vendida y su costo.", s.vehDia, "ej.: 25") +
    '<div class="campo"><span class="lbl">Tipo de ubicación</span>' + chips("tipo", [["RUTA", "Ruta"], ["URBANA", "Ciudad"]], s.tipo === "URBANA" ? "URBANA" : "RUTA") + "</div>" +
    '<p class="chica">' + (s.dur != null || s.cons != null || s.entre != null || s.pcsKw != null || s.eNomKwh != null ? "Esta estación trae valores de uso o una batería cotizada cargados en la versión web: se respetan en el cálculo." : "La duración de las cargas y las horas de calma usan valores típicos. Se ajustan en la versión web.") + "</p></div>";
  $("e-form").innerHTML = p1 + p2 + p3 + '<div class="fila" id="e-borrar"><button type="button" class="btn gris" data-borrar="1">Borrar esta estación</button></div>';
}

function fraseCuenta(ev, s) {
  var R = ev.red, carg = s.nCarg + " cargador" + (s.nCarg > 1 ? "es" : "") + " de " + kwTxt(s.pCarg) + " kW";
  if (R.pContr.ok && R.pico.ok && R.pCarg.ok) {
    var base = "Tenés contratados <b>" + n0(R.pContr.v) + " kW</b>. Tu estación ya usa hasta <b>" + n0(R.pico.v) + " kW</b>" + (R.pico.o === "estimado" ? " (estimado desde los kWh)" : "") + ", así que quedan <b>" + n0(Math.max(0, R.pRed.v)) + " kW libres</b>. ";
    return base + (R.deficit.v <= 0 ? "Los " + carg + " piden " + n0(R.pCarg.v) + " kW de la red: <b>alcanza</b>, y sobran " + n0(-R.deficit.v) + " kW."
                                    : "Los " + carg + " piden " + n0(R.pCarg.v) + " kW de la red: <b>faltan " + n0(R.deficit.v) + " kW</b>.");
  }
  if (R.pCarg.ok) return "Los " + carg + " piden " + n0(R.pCarg.v) + " kW de la red (un poco más que su potencia nominal, por las pérdidas del equipo). Para saber si alcanza falta " + esc(R.faltantes.join(" y ")) + ".";
  return "Falta " + esc(R.faltantes.join(" y ")) + ".";
}
function cuentaHTML(ev) {
  var R = ev.red;
  if (!(R.pContr.ok && R.pico.ok && R.pCarg.ok)) return "";
  var pc = R.pContr.v, pico = R.pico.v, libre = Math.max(0, pc - pico), cub = Math.min(R.pCarg.v, libre), fal = Math.max(0, R.deficit.v), tope_ = Math.max(pc, pico + R.pCarg.v) || 1;
  function seg(cls, v, t) { var w = 100 * v / tope_; return v > 0 ? '<span class="s ' + cls + '" style="width:' + w.toFixed(2) + '%" title="' + t + " " + n0(v) + ' kW">' + (w >= 18 ? n0(v) : "") + "</span>" : ""; }
  var tp = 100 * pc / tope_, tope = '<span class="tope' + (tp > 70 ? " der" : "") + '" style="left:' + tp.toFixed(2) + '%" data-t="Contratada ' + n0(pc) + ' kW"></span>';
  return '<div class="cuenta"><div class="barra-p"><div class="rot"><span>Hoy</span><b>' + n0(Math.min(pico, pc)) + " de " + n0(pc) + ' kW en uso</b></div><div class="pista">' + seg("usa", Math.min(pico, pc), "Usa hoy") + seg("lib", libre, "Libre") + "</div></div>" +
    '<div class="barra-p"><div class="rot"><span>Con los cargadores</span><b>' + n0(pico + R.pCarg.v) + ' kW en el pico</b></div><div class="pista con-tope">' + seg("usa", pico, "Usa hoy") + seg("cub", cub, "Cargadores cubiertos") + seg("fal", fal, "Faltante") + tope + "</div></div>" +
    '<div class="ley"><span><i class="usa"></i>Ya usa la estación</span><span><i class="lib"></i>Libre</span><span><i class="cub"></i>Cargadores cubiertos</span>' + (fal > 0 ? '<span><i class="fal"></i>Lo que falta</span>' : "") + "</div></div>";
}
function costoDe(ev, clave) { if (!(ev.costos && ev.costos.ok)) return null; return ev.costos.esc.filter(function (x) { return x.clave === clave; })[0] || null; }
function lineaCosto(ev, clave) {
  var c = costoDe(ev, clave); if (!c) return "";
  return '<div class="costo">Luz adicional: <b>' + pesos(c.inc) + "</b> por mes" + (c.incKwh != null ? '<br><span class="chica">' + pesos(c.incKwh) + " por kWh vendido</span>" : "") + "</div>";
}
function opcionesHTML(ev) {
  var R = ev.red, B = ev.bess, cl = ev.clases;
  if (!R.deficit.ok) return "";
  if (R.deficit.v <= 0) return '<div class="opciones"><div class="opcion rec"><h4>Avanzar con lo que tenés <span class="tag">recomendado</span></h4><div class="num">' + n0(-R.deficit.v) + ' kW <small>de margen</small></div><ul><li class="si">No hace falta pedir más potencia</li><li class="si">No hace falta batería</li></ul>' + lineaCosto(ev, "MANTENER") + "</div></div>";
  var recA = cl.con === "VIABLE_CON_AMPLIACION_SIN_OBRA_PROBABLE" || cl.con === "AMPLIACION_A_CONFIRMAR" || cl.con === "AMPLIACION_CON_OBRA_PROBABLE", recB = cl.con === "VIABLE_CON_BESS";
  var obraLi = { NO: ["si", "La distribuidora confirmó que no requiere obra"], SI: ["nop", "Requiere una obra de red: más plazo y costo"], PROBABLE: ["nd", "Probable obra: la potencia total supera los 300 kW"], DESCONOCIDO: ["nd", "Falta preguntar si requiere obra"] }[R.obra];
  var a = '<div class="opcion' + (recA ? " rec" : "") + '"><h4>Pedir más potencia' + (recA ? ' <span class="tag">' + (cl.con === "VIABLE_CON_AMPLIACION_SIN_OBRA_PROBABLE" ? "recomendado" : "primer paso") + "</span>" : "") + '</h4><div class="num">' + (R.pTotal.ok ? n0(R.pTotal.v) + " kW <small>a contratar</small>" : "<small>falta el consumo propio para saber cuánta</small>") + '</div><ul><li class="' + obraLi[0] + '">' + obraLi[1] + '</li><li class="si">Solución permanente, sin equipos extra</li></ul>' + lineaCosto(ev, "AMPLIAR") + "</div>";
  var b;
  if (B.eNom.ok) {
    var k = B.chk, li = function (v, t) { return '<li class="' + (v === true ? "si" : v === false ? "nop" : "nd") + '">' + t + "</li>"; }, viable = cl.via === "VIABLE_CON_BESS";
    b = '<div class="opcion' + (recB ? " rec" : "") + (viable ? "" : " no") + '"><h4>Instalar una batería' + (recB ? ' <span class="tag">recomendado</span>' : "") + (B.dimPor === "equipo declarado" ? ' <span class="tag gris">tu equipo</span>' : "") + '</h4><div class="num">' + n0(B.pBess.v) + " kW · " + n0(B.eNom.v) + " kWh</div><ul>" +
      li(k.potencia, "Entrega los " + n0(B.pBess.v) + " kW que faltan") + li(k.energia, "Tiene energía para " + Math.round(B.nCargas) + " carga" + (B.nCargas > 1 ? "s" : "") + " seguida" + (B.nCargas > 1 ? "s" : "") + " de " + Math.round(B.tCarga * 60) + " min") +
      li(k.tasaC, "No se descarga más rápido de lo que admite") + li(k.recarga, "Se recarga en las " + n1(ev.escenario.entre).replace(",0", "") + " h de calma") + (k.balance != null ? li(k.balance, "La red alcanza para la energía de todo el día") : "") + "</ul>" +
      (viable ? lineaCosto(ev, "BESS") : "") + "</div>";
  } else b = '<div class="opcion no"><h4>Instalar una batería</h4><p class="sub">Todavía no se puede calcular: falta ' + esc(B.faltantes.join(" y ") || "información") + ".</p></div>";
  var c = '<div class="opcion"><h4>No cambiar nada y pagar el exceso</h4><div class="num">' + (R.aumento.ok ? n0(R.aumento.v) + " kW <small>por encima</small>" : "<small>al menos " + n0(R.deficit.v) + " kW por encima</small>") + '</div><ul><li class="nop">Se paga un recargo todos los meses</li><li class="nd">La distribuidora puede exigir regularizar o cortar</li></ul>' + lineaCosto(ev, "EXCESO") + "</div>";
  return '<div class="opciones">' + a + (ev.sinBateria ? "" : b) + c + "</div>" + (ev.sinBateria ? '<p class="chica">La batería no se evalúa por defecto en un comercio chico. Si querés compararla, marcá «Evaluar también una batería» en el paso 3.</p>' : "");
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
function costosHTML(ev, s) {
  var K = ev.costos, d = dist(s.distId);
  if (!K.ok) return '<div class="card"><h3>Costo mensual de la luz</h3><p class="sub">' + esc(K.motivo) + "</p></div>";
  var filas = K.esc.filter(function (x) { return x.clave !== "BESS" || ev.clases.via === "VIABLE_CON_BESS"; }), max = Math.max.apply(null, filas.map(function (x) { return x.inc; }).concat([1])), e = EST[d.estado] || EST.pendiente;
  var hoy = filas[0], resto = filas.slice(1);
  return '<div class="card"><div class="fila sep"><h3>Costo mensual de la luz</h3>' + pill(e[0], e[1]) + "</div>" +
    '<p class="sub">Hoy, sin cargadores: <b>' + pesos(hoy.total) + "</b> por mes.</p>" +
    '<ul class="alts">' + resto.map(function (x) {
      return "<li><b>" + esc(x.nombre) + "</b>" + (x.nota ? '<span class="chica">' + esc(x.nota) + "</span>" : "") + (x.tarifa !== hoy.tarifa ? '<span class="chica">pasa a ' + esc(x.tarifa) + "</span>" : "") + (x.dudoso ? '<span class="chica">estimación a revisar</span>' : "") +
        '<div class="fila sep"><span>Suma por mes</span><b class="monto">' + pesos(x.inc) + '</b></div><span class="barrita"><i style="width:' + Math.max(2, 100 * x.inc / max).toFixed(1) + '%"></i></span>' +
        '<div class="fila sep chica"><span>' + (x.incKwh != null ? pesos(x.incKwh) + " por kWh vendido" : "") + "</span><span>Factura total " + pesos(x.total) + "</span></div></li>";
    }).join("") + "</ul>" +
    '<p class="chica">Tarifa aplicada: ' + esc(hoy.tarifa) + ". Cuadro de " + esc(d.nombre) + (d.norma ? ", " + esc(d.norma) : "") + ", vigente desde " + fecha(d.vigencia) + ". Pesos sin impuestos. Es una estimación: el reparto de la energía entre pico, resto y valle es un supuesto típico. " + K.adv.map(esc).join(" ") + "</p></div>";
}
function reglasHTML(s) {
  var d = dist(s.distId), c = d && d.cond; if (!c) return "";
  var h = "";
  if (c.exceso && c.exceso.regla) h += "<div><dt>Si te pasás de la potencia contratada " + marcaV(c.exceso.v) + "</dt><dd>" + esc(c.exceso.regla) + "</dd></div>";
  if (c.obras && c.obras.paga) h += "<div><dt>Quién paga una ampliación de red " + marcaV(c.obras.v) + "</dt><dd>" + esc(c.obras.paga) + (c.obras.forma ? " " + esc(c.obras.forma) : "") + "</dd></div>";
  if (c.factibilidad && c.factibilidad.pasos) h += "<div><dt>Cómo pedir la factibilidad " + marcaV(c.factibilidad.v) + "</dt><dd>" + esc(c.factibilidad.pasos) + (c.factibilidad.plazo ? " <b>Plazo:</b> " + esc(c.factibilidad.plazo) : "") + (c.factibilidad.contacto ? " <b>Contacto:</b> " + esc(c.factibilidad.contacto) : "") +
    (c.factibilidad.url && /^https:\/\//.test(c.factibilidad.url) ? ' <a href="' + esc(c.factibilidad.url) + '" target="_blank" rel="noopener">Sitio de la distribuidora</a>' : "") + "</dd></div>";
  if (!h) return "";
  return '<details class="card"><summary>Qué dicen las reglas de ' + esc(d.nombre) + '</summary><dl class="regla">' + h + "</dl></details>";
}
function pintarMini(ev) {
  var c = CL[ev.clase], R = ev.red, t = "";
  if (R.deficit.ok) t = R.deficit.v > 0 ? "Faltan <b>" + n0(R.deficit.v) + " kW</b>" : "Sobran <b>" + n0(-R.deficit.v) + " kW</b>";
  $("e-mini").innerHTML = pill(c.c, c.corto) + '<span class="dato">' + t + '</span><a href="#cargadores" id="e-ver">Ver resultado</a>';
}
function pintarRes() {
  var s = actual(); if (!s) return;
  var ev = evaluar(s), c = CL[ev.clase], R = ev.red, B = ev.bess, h = "";
  pintarMini(ev);
  h += '<div class="veredicto c-' + c.c + '"><div class="fila sep"><span class="eti">Resultado preliminar</span><span class="conf ' + ev.conf.nivel + '"><i><b></b><b></b><b></b></i>Confianza ' + ev.conf.nivel.toLowerCase() + "</span></div><h2>" + c.corto + "</h2><p>" + c.exp + "</p></div>";
  h += '<div class="card"><h3>La cuenta de potencia</h3>' + cuentaHTML(ev) + '<p class="frase">' + fraseCuenta(ev, s) + "</p></div>";
  var op = opcionesHTML(ev); if (op) h += '<div class="card"><h3>' + (R.deficit.v <= 0 ? "Tu camino" : "Tus opciones") + "</h3>" + op + "</div>";
  var extra = [];
  if (ev.conf.faltantes.length) extra.push("Cargar " + ev.conf.faltantes.join("; ") + ".");
  ev.conf.estimados.forEach(function (x) { extra.push("Hoy es una estimación: " + x + "."); });
  ev.conf.motivos.forEach(function (x) { if (x.indexOf("falta la consulta") === 0) extra.push("Consultar a la distribuidora si el aumento requiere obra."); else if (x.indexOf("meses de facturas") > 0) extra.push("Revisar las 12 facturas del último año."); });
  var avisos = R.adv.concat(B.adv, B.req && ev.clases.via === "NO_DEMOSTRADA_INVIABLE" ? B.motivos : []);
  h += '<div class="card pasos-ya"><h3>Qué hacer ahora</h3><p class="hacer">' + esc(pasoLlano(ev)) + "</p>" + (avisos.length ? '<ul class="lista">' + avisos.map(function (a) { return "<li>" + esc(a) + "</li>"; }).join("") + "</ul>" : "") +
    (extra.length ? '<p class="sub"><b>Para un resultado más firme</b></p><ul class="lista">' + extra.filter(function (x, i, a) { return a.indexOf(x) === i; }).map(function (a) { return "<li>" + esc(a) + "</li>"; }).join("") + "</ul>" : "") + "</div>";
  h += costosHTML(ev, s) + reglasHTML(s);
  h += '<p class="nota">Evaluación preliminar: no reemplaza la factibilidad de la distribuidora ni el proyecto eléctrico. El diagrama de la batería, la rentabilidad, la comparación entre estaciones y el informe en PDF están en la versión web.</p>';
  $("e-res").innerHTML = h;
  guardar();
}
function irEstacion(id) { S.sel = id; pintarCab(); pintarForm(); pintarRes(); }
function enlazarCargadores() {
  var form = $("e-form");
  function campo(t) {
    var s = actual(); if (!s || !t.dataset.k) return;
    var k = t.dataset.k;
    s[k] = t.dataset.txt || t.tagName === "SELECT" ? t.value : numOr(t.value);
    if (k === "nombre") { if (s.ejemplo && !/^Ejemplo/.test(t.value)) s.ejemplo = false; pintarCab(); }
    if (k === "provId") { var ds = distsDe(s.provId); s.distId = ds.length === 1 ? ds[0].id : ""; pintarForm(); }
    if (k === "distId") pintarForm();
    pintarRes();
  }
  form.addEventListener("input", function (e) { if (e.target.tagName !== "SELECT") campo(e.target); });
  form.addEventListener("change", function (e) { if (e.target.tagName === "SELECT") campo(e.target); });
  form.addEventListener("click", function (e) {
    var s = actual(), b = e.target.closest("button"); if (!s || !b) return;
    if (b.dataset.set) {
      s[b.dataset.set] = b.dataset.num ? +b.dataset.val : b.dataset.val;
      b.parentNode.querySelectorAll("button").forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); });
      if (b.dataset.set === "modo") { ajustarModo(s); pintarForm(); }
      pintarRes(); return;
    }
    if (b.dataset.step) { s.nCarg = entre(Math.round(s.nCarg || 1) + +b.dataset.step, 1, 12); $("o-nCarg").textContent = s.nCarg; pintarRes(); return; }
    if (b.dataset.borrar) { $("e-borrar").innerHTML = '<span class="confirmar">¿Borrar esta estación?</span><button type="button" class="btn" data-borrar-si="1">Sí, borrar</button><button type="button" class="btn gris" data-borrar-no="1">No</button>'; return; }
    if (b.dataset.borrarNo) { pintarForm(); return; }
    if (b.dataset.borrarSi) { S.ests = S.ests.filter(function (x) { return x.id !== s.id; }); if (!S.ests.length) S.ests = [estacionNueva()]; irEstacion(S.ests[0].id); window.scrollTo(0, 0); }
  });
  $("e-sel").addEventListener("change", function (e) { irEstacion(e.target.value); });
  function nueva() { var s = estacionNueva(); S.ests.push(s); irEstacion(s.id); var n = $("f-nombre"); if (n) n.scrollIntoView({ block: "center" }); }
  $("e-nueva").addEventListener("click", nueva);
  $("e-propia").addEventListener("click", nueva);
  $("e-mini").addEventListener("click", function (e) { if (e.target.closest("#e-ver")) { e.preventDefault(); $("e-res").scrollIntoView({ behavior: "smooth", block: "start" }); } });
}

/* ============================================================================ MÁS */
var evInst = null;
function instalada() { return (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) || navigator.standalone === true; }
function esIOS() { return /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1); }
function pintarInstalar() {
  var h;
  if (instalada()) h = '<p class="sub">Ya la tenés instalada en este dispositivo. Funciona sin conexión con los últimos datos descargados.</p>';
  else if (evInst) h = '<p class="sub">Queda como una app más en tu teléfono y funciona sin conexión.</p><div><button type="button" class="btn" data-instalar="1">Instalar Nodos</button></div>';
  else if (esIOS()) h = '<p class="sub">En iPhone o iPad, desde Safari: tocá <b>Compartir</b> y después <b>Agregar a inicio</b>. Queda como una app más y funciona sin conexión.</p>';
  else h = '<p class="sub">En Android, desde Chrome: abrí el menú <b>⋮</b> y tocá <b>Instalar app</b> o <b>Agregar a pantalla principal</b>. Queda como una app más y funciona sin conexión.</p>';
  $("m-instalar").innerHTML = h;
  var visto = leer(CLAVE_I) === 1, av = $("aviso-inst");
  av.hidden = instalada() || visto || !(evInst || esIOS());
  if (!av.hidden) av.innerHTML = "<span><b>Instalá Nodos en tu teléfono.</b> " + (evInst ? "Funciona sin conexión." : "En Safari: Compartir y “Agregar a inicio”.") + "</span>" + (evInst ? '<button type="button" class="btn mini" data-instalar="1">Instalar</button>' : "") + '<button type="button" class="btn gris mini" data-inst-no="1">' + (evInst ? "Ahora no" : "Entendido") + "</button>";
}
function pintarMas() {
  var n = { actualizado: 0, sin_cambios: 0, desactualizado: 0, pendiente: 0 }, con = 0;
  DB.distribuidoras.forEach(function (d) { n[d.estado] = (n[d.estado] || 0) + 1; if (d.tarifas.length) con++; });
  $("m-datos").innerHTML = "Período <b>" + esc(periodo(DB.meta.periodo)) + "</b>, último control el <b>" + esc(fecha(DB.meta.actualizado)) + "</b>. Cuadros cargados de <b>" + con + " de " + DB.distribuidoras.length + "</b> distribuidoras; <b>" + n.desactualizado + "</b> tienen un cuadro más nuevo sin cargar. Tarifa de hogares cargada en <b>" + DB.distribuidoras.filter(function (d) { return window.NodosHogar && window.NodosHogar.tieneHogar(d); }).length + "</b>. Con conexión, la app busca los datos más nuevos cada vez que se abre.";
}
function enlazarMas() {
  window.addEventListener("beforeinstallprompt", function (e) { e.preventDefault(); evInst = e; pintarInstalar(); });
  window.addEventListener("appinstalled", function () { evInst = null; pintarInstalar(); });
  document.addEventListener("click", function (e) {
    if (e.target.closest("[data-instalar]") && evInst) { var ev = evInst; evInst = null; ev.prompt(); (ev.userChoice || Promise.resolve()).then(function () { escribir(CLAVE_I, 1); pintarInstalar(); }); return; }
    if (e.target.closest("[data-inst-no]")) { escribir(CLAVE_I, 1); pintarInstalar(); return; }
    if (e.target.closest("[data-borrar-todo]")) { $("m-borrar").innerHTML = '<span class="confirmar">¿Borrar las estaciones y los datos cargados en este teléfono?</span><button type="button" class="btn" data-borrar-todo-si="1">Sí, borrar</button><button type="button" class="btn gris" data-borrar-todo-no="1">No</button>'; return; }
    if (e.target.closest("[data-borrar-todo-no]")) { pintarBorrar(); return; }
    if (e.target.closest("[data-borrar-todo-si]")) {
      try { localStorage.removeItem(CLAVE); localStorage.removeItem(CLAVE_C); localStorage.removeItem(CLAVE_M); } catch (err) { /* sin almacenamiento */ }
      if (window.NodosHogarVista) window.NodosHogarVista.borrar();
      hogarMontado = false; pintarModo();
      C = { prov: "", dist: "", kw: 150, kwh: 20000, ten: "BT", pico: 25, valle: 20, imp: false };
      S.ests = [ejemplo()]; S.sel = "ej-b";
      pintarCostoForm(); pintarCosto(); irEstacion(S.sel); pintarBorrar("Listo: se borraron los datos de este teléfono.");
    }
  });
}
function pintarBorrar(msg) { $("m-borrar").innerHTML = '<button type="button" class="btn gris" data-borrar-todo="1">Borrar mis datos de este teléfono</button>' + (msg ? '<span class="chica">' + esc(msg) + "</span>" : ""); }

/* ============================================================ modo de Cargadores */
/* Hogar usa hogar.js (cálculo) y hogar_vista.js (pantalla): los mismos archivos que la plataforma web. */
var hogarMontado = false, hogarPedido = null;
function modoCarg() { var m = leer(CLAVE_M); return m === "hogar" || m === "estacion" ? m : null; }
function pintarModo() {
  if (!DB) return;
  var m = modoCarg();
  $("cg-elegir").hidden = !!m; $("cg-modo").hidden = !m; $("cg-hogar").hidden = m !== "hogar"; $("cg-estacion").hidden = m !== "estacion";
  document.querySelectorAll("#cg-modo button").forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.modo === m)); });
  $("cg-titulo").textContent = m === "hogar" ? "¿Cuánto sube mi factura con un cargador?" : m === "estacion" ? "¿Tu estación, comercio o industria puede sumar cargadores?" : "¿Dónde querés sumar un cargador?";
  $("cg-bajada").textContent = m === "hogar" ? "Modo Hogar. Con el consumo de tu casa y los kilómetros que hacés por mes. El resultado se actualiza mientras cargás."
    : m === "estacion" ? "Tres pasos con datos de tu factura de luz. El resultado se actualiza mientras cargás." : "Elegí tu caso. Los dos modos calculan con los mismos cuadros tarifarios.";
  if (m === "hogar" && window.NodosHogarVista && (!hogarMontado || hogarPedido)) {
    window.NodosHogarVista.montar($("hg-caja"), DB, hogarPedido ? { modo: hogarPedido } : {}); hogarMontado = true; hogarPedido = null;
  }
}
function enlazarModo() {
  $("v-cargadores").addEventListener("click", function (e) {
    var b = e.target.closest("[data-modo]"); if (!b) return;
    escribir(CLAVE_M, b.dataset.modo); pintarModo(); window.scrollTo(0, 0);
  });
  $("c-quien").addEventListener("click", function (e) {
    var b = e.target.closest("[data-quien]"); if (!b || b.dataset.quien !== "hogar") return;
    escribir(CLAVE_M, "hogar"); hogarPedido = "factura"; pintarModo(); location.hash = "#cargadores";
  });
}

/* =================================================================== navegación */
var VISTAS = ["costo", "cargadores", "mas"];
function vista() {
  var h = (location.hash || "").slice(1); if (VISTAS.indexOf(h) < 0) h = "costo";
  VISTAS.forEach(function (v) { $("v-" + v).hidden = v !== h; });
  document.querySelectorAll("nav.pie a").forEach(function (a) { if (a.dataset.v === h) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
}
window.addEventListener("hashchange", function () { vista(); window.scrollTo(0, 0); });
vista();

/* ======================================================================= inicio */
function iniciar() {
  var g = leer(CLAVE_C), k;
  if (g) for (k in C) if (g[k] != null && typeof g[k] === typeof C[k]) C[k] = g[k];
  if (!prov(C.prov)) { C.prov = ""; C.dist = ""; }
  if (!cargar()) { S.ests = [ejemplo()]; S.sel = "ej-b"; }
  if (!actual()) S.sel = S.ests[0].id;
  pintarCostoForm(); pintarCosto(); enlazarCosto();
  pintarCab(); pintarForm(); pintarRes(); enlazarCargadores();
  pintarMas(); pintarBorrar(); pintarInstalar();
  pintarModo(); enlazarModo();
  $("cargando").hidden = true; $("app").hidden = false;
}
function traer() {
  $("cargando").innerHTML = "Cargando las tarifas…";
  fetch("data/tarifas.json").then(function (r) { if (!r.ok) throw new Error("respuesta " + r.status); return r.json(); })
    .then(function (d) { DB = d; iniciar(); })
    .catch(function () { $("cargando").innerHTML = 'No se pudieron cargar las tarifas. Revisá la conexión y probá de nuevo.<br><button type="button" class="btn" id="reintentar">Reintentar</button>'; $("reintentar").addEventListener("click", traer); });
}
enlazarMas();
traer();
if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol)) {
  window.addEventListener("load", function () { navigator.serviceWorker.register("sw.js").catch(function () { /* sin service worker la app sigue funcionando con conexión */ }); });
}
})();
