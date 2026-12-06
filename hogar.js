/* Nodos · modo Hogar: cuánto sube la factura de luz de una casa al sumar un cargador de auto, moto o bici.
   Sólo cálculo, sin pantalla. Es el MISMO archivo en la plataforma web y en la app del teléfono: no editar una copia sola.
   Lee la tarifa residencial de la clave `residencial` de cada distribuidora de data/tarifas.json. No inventa valores:
   si la distribuidora no tiene tarifa residencial cargada devuelve "sin dato". Todos los importes son estimaciones. */
(function (root) {
"use strict";

var P = {
  vehiculos: {
    auto: { n: "Auto", kwh100: 17, km: 1000 },
    moto: { n: "Moto", kwh100: 5, km: 500 },
    bici: { n: "Bici", kwh100: 1, km: 300 }
  },
  /* cargadores de hogar: sólo corriente alterna. Los de corriente continua viven en el modo Comercio. */
  cargadores: [
    { kw: 2.3, n: "Enchufe común", fases: 1, amp: 10 },
    { kw: 3.7, n: "AC 3,7 kW", fases: 1, amp: 16 },
    { kw: 7.4, n: "AC 7,4 kW", fases: 1, amp: 32 },
    { kw: 11, n: "AC 11 kW", fases: 3, amp: 16 },
    { kw: 22, n: "AC 22 kW", fases: 3, amp: 32 }
  ],
  perdidas: 10,        /* % de la energía que se pierde entre el enchufe y la batería */
  iva: 21,             /* % de IVA de un hogar (consumidor final) */
  topeT1: 10,          /* kW: hasta acá llegan las tarifas de pequeñas demandas (T1) */
  mesesViejo: 2        /* un cuadro con este atraso o más se marca como desactualizado */
};

function num(x) { return x === null || x === undefined || x === "" || isNaN(+x) ? null : +x; }
function meses(a, b) { /* meses enteros entre "AAAA-MM..." a y b */
  if (!a || !b) return null;
  return (+b.slice(0, 4) - +a.slice(0, 4)) * 12 + (+b.slice(5, 7) - +a.slice(5, 7));
}
/* energía de q kWh con una lista de escalones [[kWh del escalón | null, $/kWh], ...]; el último precio sigue hasta el final */
function integrar(esc, q) {
  var tot = 0, queda = q, i, tramo;
  for (i = 0; i < esc.length && queda > 0; i++) {
    tramo = (esc[i][0] === null || i === esc.length - 1) ? queda : Math.min(queda, esc[i][0]);
    tot += tramo * esc[i][1]; queda -= tramo;
  }
  return tot;
}
function escalonDe(esc, q) { var ac = 0, i; for (i = 0; i < esc.length; i++) { if (esc[i][0] === null) return i; ac += esc[i][0]; if (q <= ac) return i; } return esc.length - 1; }
function categoria(res, q) { var i; for (i = 0; i < res.cats.length; i++) if (res.cats[i].kwh[1] === null || q <= res.cats[i].kwh[1]) return res.cats[i]; return res.cats[res.cats.length - 1]; }

/* Costo mensual de una casa que consume kwhMes. conSub: aplicar el subsidio. bloqueMes: bloque subsidiado en kWh por mes. */
function costoMes(res, kwhMes, conSub, bloqueMes) {
  var f = res.por === "bimestre" ? 2 : 1, q = kwhMes * f, c = categoria(res, q);
  var fijo = c.fijo, energia = integrar(c.e, q), kSub = 0, aplicado = false;
  if (conSub && c.s && bloqueMes > 0) {
    var B = bloqueMes * f, qb = Math.min(q, B);
    energia = integrar(c.s.e, qb) + (integrar(c.e, q) - integrar(c.e, qb));
    kSub = qb / f; aplicado = true;
    if (c.s.fijo !== undefined && !(res.sub && res.sub.fijoSoloBase && q > B)) fijo = c.s.fijo;
  }
  return { cat: c.id, catKwh: c.kwh, fijo: fijo / f, energia: energia / f, total: (fijo + energia) / f,
           kwh: kwhMes, kwhSub: kSub, kwhPleno: kwhMes - kSub, subAplicado: aplicado, escalon: escalonDe(c.e, q), escalones: c.e.length };
}

function cargador(kw) { var i; for (i = 0; i < P.cargadores.length; i++) if (P.cargadores[i].kw === kw) return P.cargadores[i]; return null; }

function sinDato(dist, motivo, texto) { return { ok: false, motivo: motivo, texto: texto, dist: dist ? { id: dist.id, nombre: dist.nombre } : null }; }

/* e: { veh, km, kwh100, cargKw, casaKwh, potContr, horario, subsidio ("si" | "no" | "nose" | ""), bloque, perdidas, iva }
   dist: la distribuidora de data/tarifas.json. db: la base completa (para la fecha de los datos). */
function calcular(e, dist, db) {
  if (!dist) return sinDato(null, "sin_distribuidora", "Elegí la provincia y la distribuidora.");
  var res = dist.residencial;
  if (!res || !res.cats || !res.cats.length)
    return sinDato(dist, "sin_dato", "Sin dato: Nodos todavía no tiene cargada la tarifa de hogares de " + dist.nombre + ". No se muestra un número para no inventarlo.");

  var veh = P.vehiculos[e.veh] || P.vehiculos.auto;
  var km = num(e.km), kwh100 = num(e.kwh100), casa = num(e.casaKwh), cargKw = num(e.cargKw), pot = num(e.potContr);
  var perd = num(e.perdidas); if (perd === null) perd = P.perdidas; perd = Math.max(0, Math.min(40, perd));
  if (km === null) km = veh.km; if (kwh100 === null) kwh100 = veh.kwh100; if (cargKw === null) cargKw = 2.3;
  if (casa === null || casa < 0 || km < 0 || kwh100 <= 0)
    return sinDato(dist, "faltan_datos", "Falta el consumo actual de la casa en kWh por mes (está en la factura).");

  var kwhVeh = km * kwh100 / 100, extra = kwhVeh / (1 - perd / 100);
  var f = res.por === "bimestre" ? 2 : 1;

  /* subsidio */
  var pedido = e.subsidio === "si" ? "si" : e.subsidio === "no" ? "no" : "nose";
  var hayCuadroSub = !!(res.sub && res.cats.some(function (c) { return !!c.s; }));
  var bloqueCuadro = res.sub ? res.sub.bloque / f : null;
  var bloque = num(e.bloque); if (bloque === null || bloque < 0) bloque = bloqueCuadro;
  var usarSub = pedido === "si" && hayCuadroSub && bloque > 0;

  var hoySin = costoMes(res, casa, false, 0), conSin = costoMes(res, casa + extra, false, 0);
  var hoy = hoySin, con = conSin;
  if (usarSub) { hoy = costoMes(res, casa, true, bloque); con = costoMes(res, casa + extra, true, bloque); }
  var subReal = usarSub && (hoy.subAplicado || con.subAplicado);

  var iva = e.iva ? P.iva : 0, k = 1 + iva / 100;
  function imp(x) { return x * k; }
  var deltaSin = conSin.total - hoySin.total, delta = con.total - hoy.total;

  var kCargSub = 0;
  if (usarSub) kCargSub = Math.max(0, Math.min(casa + extra, bloque) - Math.min(casa, bloque));
  if (usarSub && !con.subAplicado) kCargSub = 0;

  var sub = {
    pedido: pedido, aplicado: subReal, hayCuadro: hayCuadroSub,
    bloque: usarSub ? bloque : null, bloqueCuadro: bloqueCuadro, origen: res.sub ? res.sub.origen : null, mes: res.sub ? res.sub.mes : null,
    nota: res.sub && res.sub.nota ? res.sub.nota : "",
    kwhCargSub: kCargSub, kwhCargPleno: extra - kCargSub,
    extraConSub: usarSub ? imp(delta) : null, extraSinSub: imp(deltaSin),
    kwhCargaConSub: usarSub && extra > 0 ? imp(delta) / extra : null, kwhCargaSinSub: extra > 0 ? imp(deltaSin) / extra : null,
    aviso: ""
  };
  if (pedido === "nose") sub.aviso = "Estimación sin subsidio. Si tu hogar tiene subsidio, podría ser menor.";
  else if (pedido === "si" && !hayCuadroSub) sub.aviso = "El cuadro cargado de " + dist.nombre + " no trae los valores con subsidio: esta estimación es sin subsidio y con subsidio podría ser menor.";
  else if (pedido === "si" && usarSub && !subReal) sub.aviso = "El cuadro no informa el precio con subsidio para tu categoría de consumo: esta estimación es sin subsidio.";
  else if (subReal && sub.kwhCargPleno > 0.5 && kCargSub > 0.5) sub.aviso = "Parte de la carga queda fuera del bloque subsidiado y se paga a precio pleno.";
  else if (subReal && kCargSub <= 0.5) sub.aviso = "Tu casa ya usa todo el bloque subsidiado: toda la carga del vehículo se paga a precio pleno.";
  else if (subReal) sub.aviso = "Toda la carga entra en el bloque subsidiado.";

  /* cambio de categoría o de escalón */
  var cambia = hoy.cat !== con.cat;
  var cambio = { categoria: cambia, de: hoy.cat, a: con.cat, fijoDe: imp(hoy.fijo), fijoA: imp(con.fijo), escalon: !cambia && con.escalon > hoy.escalon,
                 fijoSube: con.fijo - hoy.fijo > 0.005 };

  /* fecha del cuadro */
  var periodo = db && db.meta ? db.meta.periodo : null, atraso = meses(res.vigencia, periodo);
  var viejo = dist.estado === "desactualizado" || (atraso !== null && atraso >= P.mesesViejo);
  var cuadro = { vigencia: res.vigencia, norma: res.norma || "", fuente: res.fuente || "", estado: dist.estado, atraso: atraso, viejo: viejo,
                 por: res.por, nota: res.nota || "", datos: db && db.meta ? db.meta.actualizado : null };

  /* instalación */
  var cg = cargador(cargKw) || { kw: cargKw, n: cargKw + " kW", fases: cargKw > 7.4 ? 3 : 1, amp: Math.round(cargKw * 1000 / (cargKw > 7.4 ? 400 * Math.sqrt(3) : 230)) };
  var inst = { kw: cg.kw, amp: cg.amp, fases: cg.fases, horasMes: extra / cg.kw, horasDia: extra / cg.kw / 30, avisos: [], superaPotencia: false, superaT1: false };
  if (cg.kw >= P.topeT1) { inst.superaT1 = true; inst.avisos.push("Las tarifas de hogar llegan hasta " + P.topeT1 + " kW de potencia. Con un cargador de " + coma(cg.kw) + " kW es probable que la distribuidora te pase a otra tarifa: consultala antes de comprarlo."); }
  if (pot !== null && pot > 0 && cg.kw > pot) { inst.superaPotencia = true; inst.avisos.push("El cargador solo (" + coma(cg.kw) + " kW) supera tu potencia contratada (" + coma(pot) + " kW). Hay que pedir más potencia antes de instalarlo."); }
  else if (pot !== null && pot > 0 && cg.kw > 0.7 * pot) inst.avisos.push("El cargador usa buena parte de tu potencia contratada (" + coma(cg.kw) + " de " + coma(pot) + " kW). Si se suma a otros consumos grandes puede saltar la térmica: conviene cargar cuando la casa consume poco.");
  if (cg.fases === 3) inst.avisos.push("Un cargador de " + coma(cg.kw) + " kW necesita suministro trifásico. Si tu casa es monofásica, hay que pedir el cambio.");
  else if (cg.kw >= 7.4) inst.avisos.push("7,4 kW son unos 32 A en monofásico: necesita un circuito exclusivo, con cable y protecciones a medida. Revisá también tu potencia contratada.");
  else if (cg.kw >= 3.7) inst.avisos.push("3,7 kW son unos 16 A: conviene un circuito exclusivo con su térmica y disyuntor.");
  else inst.avisos.push("Un enchufe común entrega unos 10 A (2,3 kW). Usá un tomacorriente en buen estado, con puesta a tierra, y sin alargues ni adaptadores.");
  inst.avisos.push("Esto no reemplaza la revisión de un electricista matriculado.");

  /* franjas horarias */
  var horario = { franjas: false, elegido: e.horario || "indistinto",
                  texto: "La tarifa de hogar cargada de " + dist.nombre + " no tiene franjas horarias: cargar de noche o de día cuesta lo mismo." };

  return {
    ok: true, estimacion: true, dist: { id: dist.id, nombre: dist.nombre },
    kwhVeh: kwhVeh, kwhExtra: extra, pesosExtra: imp(delta), pesosKwhCarga: extra > 0 ? imp(delta) / extra : null,
    hoy: { kwh: casa, total: imp(hoy.total), fijo: imp(hoy.fijo), energia: imp(hoy.energia), cat: hoy.cat, kwhSub: hoy.kwhSub },
    con: { kwh: casa + extra, total: imp(con.total), fijo: imp(con.fijo), energia: imp(con.energia), cat: con.cat, kwhSub: con.kwhSub },
    sub: sub, cambio: cambio, cuadro: cuadro, inst: inst, horario: horario,
    impuestos: { iva: iva, texto: iva ? "Con IVA del " + iva + " %. No incluye otros impuestos ni tasas provinciales o municipales." : "Sin impuestos." },
    supuestos: { veh: e.veh || "auto", km: km, kwh100: kwh100, perdidas: perd, cargKw: cg.kw, casaKwh: casa, potContr: pot, subsidio: pedido, bloque: sub.bloque, iva: !!e.iva }
  };
}
function coma(x) { return String(Math.round(x * 10) / 10).replace(".", ","); }

/* distribuidoras de una provincia, con una marca de si tienen tarifa de hogar */
function tieneHogar(dist) { return !!(dist && dist.residencial && dist.residencial.cats && dist.residencial.cats.length); }

var api = { P: P, calcular: calcular, costoMes: costoMes, tieneHogar: tieneHogar, version: "1.0" };
if (typeof module !== "undefined" && module.exports) module.exports = api; else root.NodosHogar = api;
})(typeof window !== "undefined" ? window : this);
