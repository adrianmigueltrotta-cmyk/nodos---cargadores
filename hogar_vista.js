/* Nodos · modo Hogar: pantalla (formulario y resultado). Es el MISMO archivo en la plataforma web y en la app del teléfono.
   El cálculo vive en hogar.js (window.NodosHogar); acá sólo está la pantalla. Usa los colores de Nodos por variables CSS
   (claro y oscuro) y está pensada primero para el ancho de un teléfono. */
(function (root) {
"use strict";
var H = root.NodosHogar, CLAVE = "nodos-hogar-v1", DB = null, CAJA = null, OPC = {};
var E = { modo: "cargador", prov: "", dist: "", veh: "auto", km: null, kwh100: null, carg: 7.4, horario: "noche", casa: null, pot: null, sub: "nose", bloque: null, perdidas: null, iva: false };

var CSS = "" +
".hg{display:flex;flex-direction:column;gap:14px;min-width:0}" +
".hg *{box-sizing:border-box}" +
".hg-dos{display:grid;grid-template-columns:minmax(0,1fr);gap:14px;align-items:start}" +
"@media (min-width:940px){.hg-dos{grid-template-columns:minmax(0,5fr) minmax(0,6fr)}}" +
".hg-col{display:flex;flex-direction:column;gap:14px;min-width:0}" +
".hg-card{background:var(--panel);border:1px solid var(--linea);border-radius:var(--r,14px);padding:16px;display:flex;flex-direction:column;gap:12px;min-width:0}" +
".hg-card h2{font-size:16px;font-weight:700;margin:0;line-height:1.25}" +
".hg-card p{margin:0}" +
".hg-sub{color:var(--tenue);font-size:13.5px}" +
".hg-chica{color:var(--tenue);font-size:12.5px}" +
".hg-campo{display:flex;flex-direction:column;gap:5px;min-width:0}" +
".hg-campo>label,.hg-campo>.hg-lbl{font-size:13px;font-weight:600}" +
".hg-par{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px}" +
".hg input[type=number],.hg select{font:inherit;color:var(--tinta);background:var(--panel);border:1px solid var(--linea);border-radius:9px;padding:9px 11px;min-height:44px;width:100%}" +
".hg-uni{position:relative}.hg-uni input{padding-right:78px}.hg-uni span{position:absolute;right:12px;top:50%;transform:translateY(-50%);font-size:13px;color:var(--tenue);pointer-events:none}" +
".hg-chips{display:flex;flex-wrap:wrap;gap:6px}" +
".hg-chips button{font:inherit;cursor:pointer;color:var(--tinta);border:1px solid var(--linea);background:var(--panel);border-radius:9px;padding:8px 12px;font-weight:600;font-size:14px;min-height:44px;text-align:left}" +
".hg-chips button small{display:block;font-weight:400;font-size:11.5px;opacity:.85}" +
".hg-chips button[aria-pressed=true]{background:var(--cobre);border-color:var(--cobre);color:var(--sobre-cobre)}" +
".hg-tip{font-size:11px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;background:var(--falta-f);color:var(--falta);border-radius:5px;padding:1px 6px;margin-left:6px}" +
".hg details summary{cursor:pointer;font-weight:600;font-size:13.5px;min-height:32px}" +
".hg details>div{display:flex;flex-direction:column;gap:12px;margin-top:10px}" +
".hg-tilde{display:flex;gap:9px;align-items:center;font-size:14px;min-height:40px}.hg-tilde input{width:20px;height:20px;accent-color:var(--tinta)}" +
".hg-eti{display:inline-block;font-size:11px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;background:var(--amarillo);color:var(--sobre-amarillo);border-radius:5px;padding:2px 7px}" +
".hg-hero{background:var(--cobre-s);border:1px solid transparent;border-radius:var(--r,14px);padding:18px;display:flex;flex-direction:column;gap:8px}" +
".hg-hero .hg-num{font-size:clamp(30px,9vw,40px);font-weight:700;line-height:1.05;font-variant-numeric:tabular-nums;color:var(--tinta)}" +
".hg-hero .hg-num small{font-size:15px;font-weight:500;color:var(--tenue)}" +
".hg-hero p{color:var(--tinta)}" +
".hg-vs{display:grid;grid-template-columns:1fr 1fr;gap:10px}" +
".hg-vs>div{background:var(--panel2);border-radius:10px;padding:11px 12px;min-width:0}" +
".hg-vs b{display:block;font-size:20px;font-weight:700;font-variant-numeric:tabular-nums;line-height:1.2}" +
".hg-vs span{font-size:12.5px;color:var(--tenue);display:block}" +
".hg-barra{display:flex;height:14px;border-radius:7px;overflow:hidden;background:var(--linea2)}" +
".hg-barra i{display:block;height:100%}.hg-barra .a{background:var(--ok)}.hg-barra .b{background:var(--obra)}.hg-barra .c{background:var(--usa,#77776f)}" +
".hg-ley{display:flex;flex-wrap:wrap;gap:6px 14px;font-size:12.5px;color:var(--tenue)}.hg-ley i{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:5px;vertical-align:-1px}" +
".hg-alerta{border-radius:var(--r,14px);padding:14px 16px;display:flex;flex-direction:column;gap:6px;border-left:5px solid currentColor}" +
".hg-alerta b{font-size:15px}.hg-alerta p{color:var(--tinta);margin:0;font-size:14px}" +
".hg-alerta.cons{color:var(--cons);background:var(--cons-f)}.hg-alerta.obra{color:var(--obra);background:var(--obra-f)}.hg-alerta.falta{color:var(--falta);background:var(--falta-f)}.hg-alerta.no{color:var(--no);background:var(--no-f)}" +
".hg-kv{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:10px}" +
".hg-kv>div{background:var(--panel2);border-radius:9px;padding:9px 12px}.hg-kv b{display:block;font-size:18px;font-weight:700;font-variant-numeric:tabular-nums;line-height:1.2}.hg-kv span{font-size:12.5px;color:var(--tenue)}" +
".hg ul{margin:0;padding-left:18px;display:flex;flex-direction:column;gap:6px;font-size:14px}" +
".hg-btn{font:inherit;cursor:pointer;border:1px solid var(--amarillo);background:var(--amarillo);color:var(--sobre-amarillo);border-radius:9px;padding:9px 15px;font-weight:600;min-height:44px;align-self:flex-start}" +
".hg a{color:inherit}";

function $(s) { return CAJA.querySelector(s); }
function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
function n0(v) { return Math.round(v).toLocaleString("es-AR"); }
function n1(v) { return (Math.round(v * 10) / 10).toLocaleString("es-AR", { maximumFractionDigits: 1 }); }
function pesos(v) { return "$ " + n0(v); }
function fecha(s) { if (!s) return "sin dato"; var p = s.split("-"); return p.length === 3 ? p[2] + "/" + p[1] + "/" + p[0] : s; }
function mes(s) { var m = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"], p = String(s || "").split("-"); return p.length >= 2 ? m[+p[1] - 1] + " de " + p[0] : ""; }
function numOr(v) { v = String(v == null ? "" : v).replace(",", ".").trim(); return v === "" || isNaN(+v) ? null : +v; }
function leer() { try { var g = JSON.parse(localStorage.getItem(CLAVE) || "null"); if (g && typeof g === "object") Object.keys(E).forEach(function (k) { if (g[k] !== undefined) E[k] = g[k]; }); } catch (e) { /* sin almacenamiento */ } }
function guardar() { try { localStorage.setItem(CLAVE, JSON.stringify(E)); } catch (e) { /* sin almacenamiento: sigue funcionando */ } }
function dist(id) { return DB && id ? DB.distribuidoras.filter(function (d) { return d.id === id; })[0] || null : null; }
function prov(id) { return DB ? DB.provincias.filter(function (p) { return p.id === id; })[0] || null : null; }
function distsDe(id) { var p = prov(id); return p ? p.dists.map(dist).filter(Boolean) : []; }
function chips(k, lista, val) { return '<div class="hg-chips" role="group">' + lista.map(function (o) { return '<button type="button" data-k="' + k + '" data-v="' + esc(o[0]) + '" aria-pressed="' + (String(val) === String(o[0])) + '">' + esc(o[1]) + (o[2] ? "<small>" + esc(o[2]) + "</small>" : "") + "</button>"; }).join("") + "</div>"; }
function campo(id, k, label, uni, val, ph, ayuda, tip) {
  return '<div class="hg-campo"><label for="' + id + '">' + esc(label) + (tip ? '<span class="hg-tip" id="' + id + '-tip">típico</span>' : "") + '</label><div class="hg-uni"><input type="number" id="' + id + '" data-k="' + k + '" inputmode="decimal" min="0" step="any" value="' + (val == null ? "" : esc(val)) + '" placeholder="' + esc(ph || "") + '"><span>' + esc(uni) + "</span></div>" + (ayuda ? '<span class="hg-chica">' + ayuda + "</span>" : "") + "</div>";
}
function entrada() {
  return { veh: E.veh, km: E.modo === "factura" ? 0 : E.km, kwh100: E.kwh100, cargKw: E.carg, casaKwh: E.casa, potContr: E.pot, horario: E.horario,
           subsidio: E.sub, bloque: E.bloque, perdidas: E.perdidas, iva: E.iva };
}

/* ------------------------------------------------------------------ formulario */
function pintarForm() {
  var V = H.P.vehiculos[E.veh] || H.P.vehiculos.auto, d = dist(E.dist), ds = distsDe(E.prov), conCarg = E.modo !== "factura";
  var provs = DB.provincias.slice().sort(function (a, b) { return a.nombre.localeCompare(b.nombre, "es"); });
  var h = '<div class="hg-card"><h2>¿Qué querés calcular?</h2>' + chips("modo", [["cargador", "Sumar un cargador", "cuánto sube la factura"], ["factura", "Sólo mi factura", "cuánto pago hoy"]], E.modo) + "</div>";

  h += '<div class="hg-card"><h2>Dónde vivís</h2><div class="hg-campo"><label for="hg-prov">Provincia</label><select id="hg-prov" data-k="prov"><option value="">Elegí la provincia</option>' +
    provs.map(function (p) { return '<option value="' + esc(p.id) + '"' + (p.id === E.prov ? " selected" : "") + ">" + esc(p.nombre) + "</option>"; }).join("") + "</select></div>" +
    (ds.length ? '<div class="hg-campo"><span class="hg-lbl">Distribuidora</span>' + chips("dist", ds.map(function (x) { return [x.id, x.nombre, H.tieneHogar(x) ? "" : "sin dato de hogares"]; }), E.dist) +
      '<span class="hg-chica">Es la empresa que te manda la factura de luz.</span></div>' : "") + "</div>";

  if (conCarg) {
    h += '<div class="hg-card"><h2>Tu vehículo</h2><div class="hg-campo"><span class="hg-lbl">Tipo</span>' + chips("veh", [["auto", "Auto"], ["moto", "Moto"], ["bici", "Bici"]], E.veh) + "</div>" +
      '<div class="hg-par">' + campo("hg-km", "km", "Kilómetros por mes", "km", E.km, String(V.km), "", E.km == null) +
      campo("hg-cons", "kwh100", "Consumo del vehículo", "kWh/100 km", E.kwh100, String(V.kwh100).replace(".", ","), "Si no lo sabés, dejalo vacío: se usa un valor típico.", E.kwh100 == null) + "</div>" +
      '<div class="hg-campo"><span class="hg-lbl">Cargador</span>' + chips("carg", H.P.cargadores.map(function (c) { return [c.kw, c.n, c.kw === 2.3 ? "2,3 kW" : (c.fases === 3 ? "trifásico" : "monofásico")]; }), E.carg) +
      '<span class="hg-chica">En casa se carga en corriente alterna (AC). Los cargadores de corriente continua (DC) están en el modo Comercio.</span></div>' +
      '<div class="hg-campo"><span class="hg-lbl">Horario habitual de carga</span>' + chips("horario", [["noche", "De noche"], ["dia", "De día"], ["indistinto", "Indistinto"]], E.horario) + "</div></div>";
  }

  var subOp = [["si", "Sí"], ["no", "No"], ["nose", "No sé"]], r = d && d.residencial, bq = r && r.sub ? r.sub.bloque / (r.por === "bimestre" ? 2 : 1) : null;
  h += '<div class="hg-card"><h2>Tu casa</h2><div class="hg-par">' +
    campo("hg-casa", "casa", "Consumo actual de la casa", "kWh/mes", E.casa, "ej.: 250", "Está en la factura como «consumo» o «kWh del período». Si tu factura es bimestral, dividilo por dos.") +
    (conCarg ? campo("hg-pot", "pot", "Potencia contratada (opcional)", "kW", E.pot, "ej.: 5", "En la factura figura como «potencia contratada» o «carga declarada». Si no la encontrás, dejala vacía.") : "") + "</div>" +
    '<div class="hg-campo"><span class="hg-lbl">¿Tenés subsidio de energía?</span>' + chips("sub", subOp, E.sub) +
    '<span class="hg-chica">Se ve en la factura: suele figurar como «Subsidio Estado Nacional» o como un bloque de consumo con precio bonificado.</span></div>' +
    (E.sub === "si" && bq ? campo("hg-bloque", "bloque", "Bloque con subsidio", "kWh/mes", E.bloque, n0(bq), "Sale del cuadro de " + esc(mes(r.sub.mes)) + ". Cambia según el mes y la zona: si tu factura dice otro, ponelo acá.", E.bloque == null) : "") +
    '<details' + (E.perdidas != null || E.iva ? " open" : "") + '><summary>Otros supuestos</summary><div>' +
    (conCarg ? campo("hg-perd", "perdidas", "Energía que se pierde al cargar", "%", E.perdidas, String(H.P.perdidas), "Parte de la energía no llega a la batería.", E.perdidas == null) : "") +
    '<label class="hg-tilde" for="hg-iva"><input type="checkbox" id="hg-iva" data-k="iva"' + (E.iva ? " checked" : "") + "> Sumar IVA (" + H.P.iva + " %)</label>" +
    '<span class="hg-chica">Los valores de la base son sin impuestos. Las tasas provinciales y municipales no están incluidas.</span></div></details></div>';
  $(".hg-form").innerHTML = h;
}

/* ------------------------------------------------------------------- resultado */
function alerta(cls, titulo, texto) { return '<div class="hg-alerta ' + cls + '"><b>' + titulo + "</b>" + (texto ? "<p>" + texto + "</p>" : "") + "</div>"; }
function cuadroHTML(R) {
  var c = R.cuadro, t = "Cuadro de " + esc(R.dist.nombre) + (c.norma ? ": " + esc(c.norma) : "") + ", vigente desde el " + fecha(c.vigencia) + ". Datos de Nodos al " + fecha(c.datos) + ".";
  return '<div><span class="hg-eti">Estimación</span></div><p class="hg-chica">' + t + (c.por === "bimestre" ? " Esta distribuidora factura por bimestre: los importes están llevados a un mes." : "") + " " + esc(R.impuestos.texto) + "</p>";
}
function viejoHTML(R) {
  var c = R.cuadro; if (!c.viejo) return "";
  var cuanto = c.atraso >= 12 ? "más de un año" : c.atraso >= 2 ? c.atraso + " meses" : "";
  return alerta("cons", "Tarifa desactualizada", "El cuadro cargado de " + esc(R.dist.nombre) + " es de " + esc(mes(c.vigencia)) + (cuanto ? " (" + cuanto + " de atraso)" : "") + ". Las tarifas actuales son distintas, así que el resultado es sólo orientativo.");
}
function subHTML(R, conCarg) {
  var s = R.sub, h = "";
  if (s.aplicado) {
    h += "<p>Bloque con subsidio: <b>" + n0(s.bloque) + " kWh por mes</b>" + (s.mes ? " (cuadro de " + esc(mes(s.mes)) + ")" : "") + ".</p>";
    if (conCarg && R.kwhExtra > 0) {
      var tot = s.kwhCargSub + s.kwhCargPleno || 1;
      h += '<div class="hg-barra" role="img" aria-label="Carga con subsidio y a precio pleno"><i class="a" style="width:' + (100 * s.kwhCargSub / tot).toFixed(1) + '%"></i><i class="b" style="width:' + (100 * s.kwhCargPleno / tot).toFixed(1) + '%"></i></div>' +
        '<div class="hg-ley"><span><i style="background:var(--ok)"></i>' + n0(s.kwhCargSub) + ' kWh de la carga entran con subsidio</span><span><i style="background:var(--obra)"></i>' + n0(s.kwhCargPleno) + " kWh se pagan a precio pleno</span></div>" +
        '<div class="hg-kv"><div><b>' + pesos(s.kwhCargaConSub) + "</b><span>por kWh de carga, con tu subsidio</span></div><div><b>" + pesos(s.kwhCargaSinSub) + "</b><span>por kWh de carga, sin subsidio</span></div></div>";
    } else h += "<p>" + n0(R.hoy.kwhSub) + " kWh de tu consumo entran con subsidio y " + n0(R.hoy.kwh - R.hoy.kwhSub) + " kWh se pagan a precio pleno.</p>";
    if (s.aviso) h += "<p><b>" + esc(s.aviso) + "</b></p>";
    if (s.nota) h += '<p class="hg-chica">' + esc(s.nota) + "</p>";
    h += '<p class="hg-chica">El bloque y el descuento los fija la Secretaría de Energía mes a mes: este cálculo vale para el mes del cuadro.</p>';
  } else {
    h += "<p><b>" + esc(s.aviso || (s.pedido === "no" ? "Sin subsidio: todo el consumo se paga a precio pleno." : "")) + "</b></p>";
    if (s.pedido === "nose") h += '<p class="hg-chica">Para saberlo, mirá tu factura: si tenés subsidio suele figurar como «Subsidio Estado Nacional». Marcá «Sí» arriba para ver cuánto de la carga entra en el bloque subsidiado.</p>';
  }
  return '<div class="hg-card"><h2>Subsidio</h2>' + h + "</div>";
}
function pintarRes() {
  var caja = $(".hg-res"), d = dist(E.dist), conCarg = E.modo !== "factura";
  if (!E.prov || !d) { caja.innerHTML = '<div class="hg-card"><p class="hg-sub">Elegí la provincia y la distribuidora para ver el resultado.</p></div>'; return; }
  var R = H.calcular(entrada(), d, DB);
  if (!R.ok) {
    caja.innerHTML = R.motivo === "sin_dato" ? alerta("falta", "Sin dato", esc(R.texto)) : '<div class="hg-card"><p class="hg-sub">' + esc(R.texto) + "</p></div>";
    return;
  }
  var h = '<div class="hg-card">' + cuadroHTML(R) + "</div>" + viejoHTML(R);
  if (!conCarg) {
    h += '<div class="hg-hero"><span class="hg-sub">Tu factura estimada</span><div class="hg-num">' + pesos(R.hoy.total) + " <small>por mes</small></div><p>Por <b>" + n0(R.hoy.kwh) + " kWh</b> al mes, en la categoría <b>" + esc(R.hoy.cat) + "</b>.</p></div>" +
      '<div class="hg-kv"><div><b>' + pesos(R.hoy.fijo) + "</b><span>cargo fijo</span></div><div><b>" + pesos(R.hoy.energia) + "</b><span>energía</span></div>" + (R.hoy.kwh > 0 ? "<div><b>" + pesos(R.hoy.total / R.hoy.kwh) + "</b><span>por kWh, en promedio</span></div>" : "") + "</div>" +
      subHTML(R, false) + '<button type="button" class="hg-btn" data-k="modo" data-v="cargador">Sumar un cargador</button>';
    caja.innerHTML = h; return;
  }
  var V = H.P.vehiculos[R.supuestos.veh] || H.P.vehiculos.auto, km = R.supuestos.km;
  h += '<div class="hg-hero"><span class="hg-sub">Tu factura subiría</span><div class="hg-num">+ ' + pesos(R.pesosExtra) + " <small>por mes</small></div><p>Cargar tu " + esc(V.n.toLowerCase()) + " suma <b>" + n0(R.kwhExtra) + " kWh</b> por mes a la casa.</p></div>" +
    '<div class="hg-vs"><div><span>Factura de hoy</span><b>' + pesos(R.hoy.total) + "</b><span>" + n0(R.hoy.kwh) + ' kWh</span></div><div><span>Con cargador</span><b>' + pesos(R.con.total) + "</b><span>" + n0(R.con.kwh) + " kWh</span></div></div>";
  if (R.cambio.categoria) h += alerta("obra", "Cambiás de categoría: de " + esc(R.cambio.de) + " a " + esc(R.cambio.a), (R.cambio.fijoSube ? "El cargo fijo pasa de " + pesos(R.cambio.fijoDe) + " a " + pesos(R.cambio.fijoA) + " por mes. " : "") + "Al superar el tope de tu categoría, la factura se calcula con los valores de la siguiente.");
  else if (R.cambio.escalon) h += alerta("cons", "Parte de la carga cae en un tramo más caro", "Tu distribuidora cobra el kWh más caro a medida que sube el consumo, y el cargador te lleva a un tramo superior.");
  else if (R.cambio.fijoSube) h += alerta("cons", "Sube el cargo fijo", "Con el cargador superás el bloque con subsidio y el cargo fijo pasa de " + pesos(R.cambio.fijoDe) + " a " + pesos(R.cambio.fijoA) + " por mes.");
  h += subHTML(R, true);
  h += '<div class="hg-card"><h2>Cuánto cuesta cargar</h2><div class="hg-kv"><div><b>' + (R.pesosKwhCarga != null ? pesos(R.pesosKwhCarga) : "sin dato") + "</b><span>por kWh de carga</span></div>" +
    (km > 0 ? "<div><b>" + pesos(R.pesosExtra / km * 100) + "</b><span>cada 100 km</span></div>" : "") + "<div><b>" + n1(R.inst.horasMes) + " h</b><span>de carga por mes</span></div></div>" +
    '<p class="hg-chica">Incluye el efecto del cambio de categoría o de cargo fijo, si lo hay.</p></div>';
  h += '<div class="hg-card"><h2>De noche o de día</h2><p>' + esc(R.horario.texto) + "</p></div>";
  h += '<div class="hg-card"><h2>Antes de instalar</h2><ul>' + R.inst.avisos.map(function (a, i) { return "<li>" + (i === 0 && (R.inst.superaPotencia || R.inst.superaT1) ? "<b>" + esc(a) + "</b>" : esc(a)) + "</li>"; }).join("") + "</ul></div>";
  var S = R.supuestos;
  h += '<div class="hg-card"><h2>Supuestos de esta estimación</h2><ul><li>' + n0(S.km) + " km por mes con un consumo de " + n1(S.kwh100) + " kWh cada 100 km.</li><li>Se pierde el " + n0(S.perdidas) + " % de la energía al cargar.</li><li>La casa consume hoy " + n0(S.casaKwh) + " kWh por mes.</li><li>" +
    (R.sub.aplicado ? "Con subsidio, sobre un bloque de " + n0(R.sub.bloque) + " kWh por mes." : "Sin subsidio.") + "</li><li>" + esc(R.impuestos.texto) + '</li></ul><p class="hg-chica">Podés cambiar todos estos valores en el formulario.' + (R.cuadro.nota ? " " + esc(R.cuadro.nota) : "") + "</p></div>";
  caja.innerHTML = h;
}

/* --------------------------------------------------------------------- eventos */
function poner(k, v) {
  if (k === "prov") { E.prov = v; var ds = distsDe(v); E.dist = ds.length === 1 ? ds[0].id : ""; E.bloque = null; return true; }
  if (k === "dist") { E.dist = v; E.bloque = null; return true; }
  if (k === "veh") { E.veh = v; E.km = null; E.kwh100 = null; if (v !== "auto" && E.carg > 3.7) E.carg = 2.3; return true; }
  if (k === "carg") { E.carg = +v; return true; }
  if (k === "modo" || k === "horario" || k === "sub") { E[k] = v; return true; }
  if (k === "iva") { E.iva = !!v; return false; }
  E[k] = numOr(v); return false;
}
function enlazar() {
  CAJA.addEventListener("click", function (e) {
    var b = e.target.closest("button[data-k]"); if (!b) return;
    var rehacer = poner(b.getAttribute("data-k"), b.getAttribute("data-v")); guardar();
    if (rehacer) pintarForm(); pintarRes();
    if (b.getAttribute("data-k") === "modo" && b.classList.contains("hg-btn")) CAJA.scrollIntoView({ block: "start" });
  });
  CAJA.addEventListener("input", function (e) {
    var t = e.target, k = t.getAttribute("data-k"); if (!k || t.tagName === "SELECT") return;
    poner(k, t.type === "checkbox" ? t.checked : t.value); guardar();
    var tip = CAJA.querySelector("#" + t.id + "-tip"); if (tip) tip.hidden = t.value !== "";
    pintarRes();
  });
  CAJA.addEventListener("change", function (e) {
    var t = e.target; if (t.tagName !== "SELECT") return;
    poner(t.getAttribute("data-k"), t.value); guardar(); pintarForm(); pintarRes();
  });
}

/* Monta la pantalla dentro de `caja`. opc.modo fuerza "cargador" o "factura". */
function montar(caja, db, opc) {
  DB = db; OPC = opc || {};
  if (!document.getElementById("hg-css")) { var st = document.createElement("style"); st.id = "hg-css"; st.textContent = CSS; document.head.appendChild(st); }
  if (CAJA !== caja) {
    CAJA = caja; leer();
    caja.innerHTML = '<div class="hg"><div class="hg-dos"><div class="hg-col hg-form"></div><div class="hg-col hg-res" aria-live="polite"></div></div></div>';
    enlazar();
  }
  if (OPC.modo) E.modo = OPC.modo;
  if (E.dist && !dist(E.dist)) E.dist = "";
  pintarForm(); pintarRes();
}
function modo(m) { if (!CAJA) return; E.modo = m === "factura" ? "factura" : "cargador"; guardar(); pintarForm(); pintarRes(); }
function borrar() { try { localStorage.removeItem(CLAVE); } catch (e) { /* nada */ } }

root.NodosHogarVista = { montar: montar, modo: modo, borrar: borrar, estado: function () { return E; }, CLAVE: CLAVE };
})(window);
