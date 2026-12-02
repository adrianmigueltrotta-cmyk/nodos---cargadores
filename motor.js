/* Nodos · motor de factibilidad de cargadores EV (versión navegador).
   Port fiel del núcleo Python "Evaluador_Cargadores_BESS" v0.2: red → demanda → BESS → factibilidad → ranking,
   más costos con cuadros tarifarios de la plataforma de tarifas y finanzas.
   Todos los parámetros marcados PROVISIONAL en el motor original siguen siéndolo acá. */
(function (root) {
"use strict";

var P = {
  cargadores: { rend: 0.95, fs: 1.0, pmin: 50, fMedia: 1.0 },
  escenario: { dur: 0.5, cons: 2, entre: 2.0 },
  red: { coinc: 1.0, fcEstim: 0.45, fracRecarga: 1.0, umbralMT: 300 },
  bess: { dod: 0.90, eta: 0.90, etaC: 0.95, soh: 0.80, margenPcs: 1.10, quimica: "LFP",
          cmax: { LFP: 1.0, NMC: 2.0, LTO: 4.0, PLOMO: 0.2 }, cFisico: 10.0 },
  ranking: {
    ft: { VIABLE_SIN_BESS: 1.00, VIABLE_CON_AMPLIACION_SIN_OBRA_PROBABLE: 0.90, VIABLE_CON_BESS: 0.85, AMPLIACION_A_CONFIRMAR: 0.70,
          AMPLIACION_CON_OBRA_PROBABLE: 0.60, NO_DEMOSTRADA_FALTA_INFO: 0.55, NO_DEMOSTRADA_INVIABLE: 0.15 },
    fc: { ALTA: 1.00, MEDIA: 0.95, BAJA: 0.85 }
  },
  confianza: { mesesMin: 12 },
  demanda: { soc0: 0.20, soc1: 0.80, taper: 0.85, extraMin: 4, horasPico: 2, tipoDefault: "RUTA",
             bev: { bateria: 55, dc: 80 },
             perfil: { RUTA:   [1,1,1,1,1,2,4,6,8,9,9,8,8,8,8,8,9,10,10,8,6,4,2,1],
                       URBANA: [1,1,1,1,1,1,2,4,6,7,7,6,6,6,7,8,9,10,10,9,7,5,3,2] },
             perfilSitio: [5,5,5,5,5,6,7,8,8,8,8,9,9,9,9,9,9,10,10,10,9,8,7,6] },
  costos: { bandasCarg: { p: 0.35, r: 0.50, v: 0.15 }, bandasSitio: { p: 0.25, r: 0.50, v: 0.25 }, recargoDefault: 50 },
  finanzas: { tasa: 0.12, n: 10, g: 0.15, esc: { BAJO: 0.5, BASE: 1.0, ALTO: 1.5 }, anioRep: 10, fracRep: 0.60, opexCarg: 0.03, opexBess: 0.015 }
};

var ORDEN = ["VIABLE_SIN_BESS", "VIABLE_CON_AMPLIACION_SIN_OBRA_PROBABLE", "VIABLE_CON_BESS", "AMPLIACION_A_CONFIRMAR",
             "AMPLIACION_CON_OBRA_PROBABLE", "NO_DEMOSTRADA_FALTA_INFO", "NO_DEMOSTRADA_INVIABLE"];

function num(x) { return x === null || x === undefined || x === "" || isNaN(+x) ? null : +x; }
function V(valor, origen, nota) { return { v: valor === undefined ? null : valor, o: origen || "desconocido", n: nota || "", ok: valor !== null && valor !== undefined }; }
var NADA = function () { return V(null, "desconocido", ""); };

/* ------------------------------------------------------------------ demanda */
function distribuir(perfil, energiaDia, pMax) {
  var s = perfil.reduce(function (a, b) { return a + b; }, 0) || 1, h, k;
  var curva = perfil.map(function (p) { return energiaDia * p / s; });
  for (k = 0; k < 48; k++) {
    var exceso = 0;
    for (h = 0; h < 24; h++) {
      if (curva[h] > pMax) {
        var ex = curva[h] - pMax; curva[h] = pMax; exceso += ex;
        curva[(h + 23) % 24] += ex / 2; curva[(h + 1) % 24] += ex / 2;
      }
    }
    if (exceso < 1e-6) break;
  }
  return curva.map(function (v) { return Math.min(v, pMax); });
}

function evaluarDemanda(e, pCargAc) {
  var D = P.demanda, r = { adv: [], eSes: NADA(), pEf: NADA(), tSes: NADA(), tOcup: NADA(), sesDia: NADA(), eDia: NADA(), eAnual: NADA(),
                           util: NADA(), consPico: NADA(), curva: [], tipo: "" };
  var tipo = (e.tipo || D.tipoDefault).toUpperCase(); if (!D.perfil[tipo]) tipo = D.tipoDefault; r.tipo = tipo;
  if (e.nCarg === null || e.pCarg === null) { r.adv.push("Sin datos de cargadores: no se puede estimar la demanda."); return r; }
  var eSes = D.bev.bateria * (D.soc1 - D.soc0);
  r.eSes = V(eSes, "parametro", "vehículo de referencia: batería de " + D.bev.bateria + " kWh, del 20 % al 80 %");
  var pEf = Math.min(e.pCarg, D.bev.dc) * D.taper;
  r.pEf = V(pEf, "parametro", "potencia media real de carga");
  var tSes = pEf > 0 ? eSes / pEf : null;
  r.tSes = V(tSes, "parametro", "energía de la sesión / potencia media");
  var tOcup = (tSes || 0) + D.extraMin / 60; r.tOcup = V(tOcup, "estimado", "sesión + maniobra");
  var ses = null, origen = "desconocido";
  if (e.vehDia !== null) { ses = e.vehDia; origen = "declarado"; }
  r.sesDia = V(ses, origen, "vehículos por día declarados");
  if (ses === null) { r.adv.push("Sin vehículos por día: no se estima la energía vendida."); return r; }
  var capDia = tOcup > 0 ? e.nCarg * 24 / tOcup : Infinity;
  if (ses > capDia) { r.adv.push("Los " + Math.round(ses) + " vehículos por día superan lo que pueden atender " + e.nCarg + " cargador(es) (" + Math.round(capDia) + " por día): se limita."); ses = capDia; r.sesDia = V(ses, "estimado", "limitado por la capacidad de los cargadores"); }
  var eDia = ses * eSes;
  r.eDia = V(eDia, origen, "sesiones × energía por sesión"); r.eAnual = V(eDia * 365, origen, "× 365");
  r.util = V(Math.min(1, ses * tOcup / (24 * e.nCarg)), "estimado", "horas ocupadas / horas disponibles");
  var rend = P.cargadores.rend, pMax = pCargAc ? pCargAc : e.nCarg * e.pCarg / rend;
  r.curva = distribuir(D.perfil[tipo].slice(), eDia / rend, pMax).map(function (v) { return Math.round(v * 100) / 100; });
  var perfil = D.perfil[tipo], s = perfil.reduce(function (a, b) { return a + b; }, 0), mejor = 0, h, k;
  for (h = 0; h < 24; h++) { var acc = 0; for (k = 0; k < D.horasPico; k++) acc += perfil[(h + k) % 24]; if (acc > mejor) mejor = acc; }
  r.consPico = V(Math.max(1, Math.ceil(ses * (mejor / s) / e.nCarg)), "estimado", "cargas en las " + D.horasPico + " h de mayor demanda, por cargador");
  return r;
}

/* ---------------------------------------------------------------------- red */
function potenciaCargadores(e) {
  if (e.nCarg === null || e.pCarg === null) return V(null, "desconocido", "faltan cantidad y/o potencia de los cargadores");
  var p = e.nCarg * e.pCarg * P.cargadores.fs / P.cargadores.rend;
  return V(p, "parametro", e.nCarg + " × " + e.pCarg + " kW ÷ rendimiento " + P.cargadores.rend);
}

function evaluarRed(e) {
  var r = { pContr: NADA(), pico: NADA(), pCarg: NADA(), pRed: NADA(), deficit: NADA(), pTotal: NADA(), aumento: NADA(), excesoPct: NADA(),
            mt: false, obra: "DESCONOCIDO", notaObra: "", via: "", faltantes: [], adv: [], meses: e.mesesFacturas || 0 };
  if (e.pCarg !== null && e.pCarg < P.cargadores.pmin) r.adv.push("Cargador de " + e.pCarg + " kW: por debajo de 50 kW no es carga rápida, queda fuera del alcance.");
  r.pContr = e.pContratada !== null ? V(e.pContratada, "declarado", "potencia contratada informada") : V(null, "desconocido", "no informada");
  if (e.picoKw !== null) r.pico = V(e.picoKw * P.red.coinc, "factura", "mayor potencia registrada en las facturas");
  else if (e.kwhMax !== null) r.pico = V(e.kwhMax / ((e.dias || 30) * 24 * P.red.fcEstim) * P.red.coinc, "estimado", "estimado desde los kWh del mes (factor de carga " + P.red.fcEstim + ")");
  r.pCarg = potenciaCargadores(e);
  if (!r.pContr.ok) r.faltantes.push("la potencia contratada");
  if (!r.pico.ok) r.faltantes.push("el consumo propio de la estación (potencia máxima o kWh de las facturas)");
  if (!r.pCarg.ok) r.faltantes.push("cuántos cargadores y de qué potencia");
  if (r.meses === 0) r.adv.push("Sin facturas: el consumo propio no puede determinarse.");
  else if (r.meses < P.confianza.mesesMin) r.adv.push("Sólo " + r.meses + " mes(es) de facturas; se recomiendan 12 para captar el mes de mayor consumo.");

  if (r.pContr.ok && r.pico.ok) {
    var disp = r.pContr.v - r.pico.v;
    r.pRed = V(disp, r.pico.o === "estimado" ? "estimado" : "factura", "contratada − consumo propio");
    if (disp < 0) r.adv.push("El consumo propio (" + Math.round(r.pico.v) + " kW) ya supera la potencia contratada (" + Math.round(r.pContr.v) + " kW): la estación opera en exceso hoy.");
  } else if (r.pContr.ok) {
    r.pRed = V(r.pContr.v, "cota", "cota superior: falta el consumo propio");
  }
  if (r.pRed.ok && r.pCarg.ok) {
    var d = r.pCarg.v - r.pRed.v;
    r.deficit = V(d, r.pRed.o, "cargadores − potencia libre");
    if (r.pRed.o === "cota" && d <= 0) r.deficit = V(null, "desconocido", "indeterminado: falta el consumo propio");
  }
  if (r.pico.ok && r.pCarg.ok) {
    r.pTotal = V(r.pico.v + r.pCarg.v, r.pico.o, "consumo propio + cargadores");
    r.mt = r.pTotal.v > P.red.umbralMT && (e.tension || "BT").toUpperCase() !== "MT";
    if (r.pContr.ok) {
      var aum = Math.max(0, r.pTotal.v - r.pContr.v);
      r.aumento = V(aum, r.pTotal.o, "potencia total − contratada");
      if (r.pContr.v > 0) r.excesoPct = V(100 * aum / r.pContr.v, r.pTotal.o, "% sobre la contratada");
    }
  }
  var obra = (e.obra || "DESCONOCIDO").toUpperCase();
  if (obra === "SI" || obra === "SÍ") { r.obra = "SI"; r.notaObra = "La distribuidora confirmó que hace falta una obra de red."; }
  else if (obra === "NO") { r.obra = "NO"; r.notaObra = "La distribuidora informó que no hace falta obra."; }
  else if (r.mt) { r.obra = "PROBABLE"; r.notaObra = "La potencia total supera los " + P.red.umbralMT + " kW: es probable que pidan pasar a media tensión (transformador propio)."; }
  else { r.obra = "DESCONOCIDO"; r.notaObra = "Todavía no se consultó a la distribuidora si el aumento requiere obra."; }

  if (r.deficit.ok && r.deficit.v <= 0) r.via = "VIABLE_SIN_BESS";
  else if (r.deficit.ok) r.via = r.obra === "NO" ? "VIABLE_CON_AMPLIACION_SIN_OBRA_PROBABLE" : (r.obra === "SI" || r.obra === "PROBABLE") ? "AMPLIACION_CON_OBRA_PROBABLE" : "AMPLIACION_A_CONFIRMAR";
  else r.via = "NO_DEMOSTRADA_FALTA_INFO";
  return r;
}

/* --------------------------------------------------------------------- BESS */
function evaluarBess(e, red) {
  var B = P.bess, r = { req: null, quimica: "", cmax: null, pBess: NADA(), eUtil: NADA(), eNomReq: NADA(), eNomPot: NADA(), eNom: NADA(), pcsReq: NADA(), pcs: NADA(),
        tasaC: NADA(), tEntre: NADA(), pRecReq: NADA(), pRecDisp: NADA(), eDiaCarg: NADA(), eDiaRed: NADA(), dimPor: "", tCarga: null, nCargas: null,
        chk: { energia: null, potencia: null, tasaC: null, recarga: null, balance: null, fisico: null }, motivos: [], faltantes: [], adv: [] };
  var q = (e.quimica || B.quimica).toUpperCase(); if (!B.cmax[q]) q = B.quimica; r.quimica = q; r.cmax = B.cmax[q];
  var pRed = red.pRed, pCarg = red.pCarg;
  if (!pCarg.ok) { r.faltantes.push("la potencia de los cargadores"); r.motivos.push("Sin la potencia de los cargadores no se puede evaluar la batería."); return r; }
  if (!pRed.ok) { r.faltantes.push("la potencia libre de red (contratada y consumo propio)"); r.motivos.push("Sin la potencia libre de red no se puede calcular el faltante ni la batería."); return r; }
  var deficit = pCarg.v - pRed.v;
  if (pRed.o === "cota") {
    if (deficit <= 0) { r.req = null; r.faltantes.push("el consumo propio de la estación"); r.motivos.push("Podría alcanzar, pero sin el consumo propio no se puede confirmar."); return r; }
    r.req = true; r.pBess = V(deficit, "cota", "cota inferior: falta el consumo propio");
    r.adv.push("La potencia de batería es un mínimo: el faltante real será mayor cuando se conozca el consumo propio.");
  } else if (deficit <= 0) {
    r.req = false; r.pBess = V(0, pRed.o, "la red libre cubre los cargadores");
    r.motivos.push("La red libre (" + Math.round(pRed.v) + " kW) cubre los cargadores (" + Math.round(pCarg.v) + " kW): no hace falta batería.");
    return r;
  } else { r.req = true; r.pBess = V(deficit, pRed.o, "cargadores − potencia libre"); }

  var tCarga = e.dur !== null ? e.dur : P.escenario.dur, o1 = e.dur !== null ? "declarado" : "parametro";
  var nCargas = e.cons !== null ? e.cons : P.escenario.cons, o2 = e.cons !== null ? "declarado" : "parametro";
  r.tCarga = tCarga; r.nCargas = nCargas;
  var pMedia = Math.max(0, pCarg.v * P.cargadores.fMedia - pRed.v);
  var eUtil = pMedia * tCarga * nCargas;
  r.eUtil = V(eUtil, (o1 === "parametro" || o2 === "parametro" || r.pBess.o === "estimado" || r.pBess.o === "cota") ? "estimado" : "declarado",
              Math.round(pMedia) + " kW × " + tCarga + " h × " + Math.round(nCargas) + " cargas");
  var tEntre = e.entre !== null ? e.entre : P.escenario.entre;
  r.tEntre = V(tEntre, e.entre !== null ? "declarado" : "parametro", "");
  r.pRecDisp = V(Math.max(0, pRed.v) * P.red.fracRecarga, pRed.o, "potencia libre de red");
  if (e.sesDia !== null && e.sesDia !== undefined) {
    var nC = Math.max(1, Math.floor(e.nCarg || 1)), eSes = (pCarg.v / nC) * P.cargadores.fMedia * tCarga;
    r.eDiaCarg = V(eSes * e.sesDia, "estimado", e.sesDia + " cargas por día × " + Math.round(eSes) + " kWh");
    r.eDiaRed = V(Math.max(0, pRed.v) * 24 * B.eta, pRed.o, "potencia libre × 24 h × rendimiento");
  }
  var pBess = r.pBess.v;
  var eNomReq = eUtil / (B.dod * B.eta * B.soh); r.eNomReq = V(eNomReq, r.eUtil.o, "energía útil ÷ (DoD × rendimiento × SoH)");
  var eNomPot = pBess / r.cmax; r.eNomPot = V(eNomPot, r.pBess.o, "potencia ÷ tasa C máxima");
  var eAd, pcsAd;
  if (e.eNomKwh !== null || e.pcsKw !== null) {
    r.dimPor = "equipo declarado";
    eAd = e.eNomKwh !== null ? e.eNomKwh : Math.max(eNomReq, eNomPot);
    pcsAd = e.pcsKw !== null ? e.pcsKw : pBess * B.margenPcs;
    r.eNom = V(eAd, e.eNomKwh !== null ? "declarado" : "estimado", "equipo cotizado"); r.pcs = V(pcsAd, e.pcsKw !== null ? "declarado" : "estimado", "equipo cotizado");
  } else {
    r.dimPor = eNomPot > eNomReq ? "potencia" : "energia";
    eAd = Math.max(eNomReq, eNomPot); pcsAd = pBess * B.margenPcs;
    r.eNom = V(eAd, r.eNomReq.o, "el mayor entre el tamaño por energía y por potencia"); r.pcs = V(pcsAd, "estimado", "potencia × margen " + B.margenPcs);
  }
  r.pcsReq = V(pBess, r.pBess.o, "inversor ≥ potencia faltante");
  r.chk.energia = eAd >= eNomReq * (1 - 1e-9);
  if (!r.chk.energia) r.motivos.push("Energía insuficiente: el equipo (" + Math.round(eAd) + " kWh) no llega a los " + Math.round(eNomReq) + " kWh necesarios.");
  r.chk.potencia = pcsAd >= pBess * (1 - 1e-9);
  if (!r.chk.potencia) r.motivos.push("Potencia insuficiente: el inversor (" + Math.round(pcsAd) + " kW) no puede entregar los " + Math.round(pBess) + " kW que faltan.");
  var tasaC = eAd > 0 ? pBess / eAd : Infinity;
  r.tasaC = V(isFinite(tasaC) ? tasaC : null, r.pBess.o, "potencia ÷ capacidad");
  r.chk.tasaC = isFinite(tasaC) && tasaC <= r.cmax * (1 + 1e-9);
  if (!r.chk.tasaC) r.motivos.push("La batería tendría que descargarse demasiado rápido (" + tasaC.toFixed(2) + " C; el máximo para " + q + " es " + r.cmax + " C).");
  if (pRed.o === "cota") { r.chk.recarga = null; r.faltantes.push("el consumo propio (para verificar la recarga de la batería)"); }
  else if (tEntre === null || tEntre <= 0) { r.chk.recarga = false; r.motivos.push("No hay tiempo entre picos para recargar la batería."); }
  else {
    var pRec = eUtil / (B.etaC * tEntre); r.pRecReq = V(pRec, r.eUtil.o, "energía útil ÷ (rendimiento × " + tEntre + " h)");
    r.chk.recarga = pRec <= r.pRecDisp.v * (1 + 1e-9);
    if (!r.chk.recarga) r.motivos.push("No llega a recargarse: necesita " + Math.round(pRec) + " kW durante " + tEntre + " h y la red sólo deja " + Math.round(r.pRecDisp.v) + " kW libres.");
  }
  if (r.eDiaCarg.ok && r.eDiaRed.ok) {
    r.chk.balance = r.eDiaCarg.v <= r.eDiaRed.v * (1 + 1e-9);
    if (!r.chk.balance) r.motivos.push("Balance diario negativo: los cargadores piden " + Math.round(r.eDiaCarg.v) + " kWh por día y la red libre sólo puede dar " + Math.round(r.eDiaRed.v) + " kWh. La batería traslada energía, no la crea.");
  }
  var fis = [];
  if (!(pBess > 0 && pBess < pCarg.v * (1 + 1e-9))) fis.push("potencia de batería fuera de rango");
  if (eUtil < 0 || eAd <= 0) fis.push("capacidad no positiva");
  if (r.dimPor !== "equipo declarado" && eAd < eUtil) fis.push("capacidad menor que la energía útil");
  if (isFinite(tasaC) && tasaC > B.cFisico) fis.push("tasa C inverosímil");
  r.chk.fisico = !fis.length;
  if (fis.length) r.motivos.push("Resultado físicamente inválido: " + fis.join("; ") + ".");
  if (r.dimPor === "equipo declarado" && (r.chk.energia === false || r.chk.potencia === false || r.chk.tasaC === false))
    r.adv.push("El equipo cotizado no alcanza. Mínimo para este uso: inversor de " + Math.round(pBess) + " kW y " + Math.round(Math.max(eNomReq, eNomPot)) + " kWh.");
  return r;
}
function bessViable(b) {
  if (b.req === null) return null; if (b.req === false) return true;
  var c = [b.chk.energia, b.chk.potencia, b.chk.tasaC, b.chk.recarga, b.chk.fisico];
  if (c.indexOf(false) >= 0 || b.chk.balance === false) return false;
  if (c.indexOf(null) >= 0) return null;
  return true;
}

/* ------------------------------------------------------------- factibilidad */
function mejor(a, b) { return ORDEN.indexOf(a) <= ORDEN.indexOf(b) ? a : b; }
function clasificar(red, bess) {
  var sin = red.via || "NO_DEMOSTRADA_FALTA_INFO", v = bessViable(bess), via;
  if (bess.req === false) via = "VIABLE_SIN_BESS"; else if (bess.req === null) via = "NO_DEMOSTRADA_FALTA_INFO";
  else if (v === true) via = "VIABLE_CON_BESS"; else if (v === null) via = "NO_DEMOSTRADA_FALTA_INFO"; else via = "NO_DEMOSTRADA_INVIABLE";
  if (sin === "VIABLE_SIN_BESS" || via === "NO_DEMOSTRADA_INVIABLE") return { sin: sin, via: via, con: sin };
  return { sin: sin, via: via, con: mejor(sin, via) };
}
function confianza(e, red, bess) {
  var nivel = 0, motivos = [], estimados = [];
  [["la potencia contratada", red.pContr], ["el consumo propio", red.pico], ["la potencia de los cargadores", red.pCarg]].forEach(function (x) {
    if (!x[1].ok) { nivel = 2; motivos.push("falta " + x[0]); }
    else if (x[1].o === "estimado" || x[1].o === "cota") { nivel = Math.max(nivel, x[1].o === "estimado" ? 1 : 2); estimados.push(x[0] + " (" + x[1].n + ")"); }
  });
  if (red.meses < P.confianza.mesesMin) { nivel = Math.min(2, nivel + 1); motivos.push(red.meses + " de 12 meses de facturas"); }
  if (bess.req) {
    if (e.dur === null || e.cons === null || e.entre === null) { nivel = Math.max(nivel, 1); estimados.push("el uso esperado de los cargadores es un valor típico, no el tuyo"); }
    else if (e.escenarioOrigen === "demanda") { nivel = Math.max(nivel, 1); estimados.push("el uso esperado se estimó con un vehículo de referencia"); }
  }
  if (red.obra === "DESCONOCIDO" && red.deficit.ok && red.deficit.v > 0) motivos.push("falta la consulta a la distribuidora");
  var falt = red.faltantes.concat(bess.faltantes).filter(function (x, i, a) { return a.indexOf(x) === i; });
  return { nivel: ["ALTA", "MEDIA", "BAJA"][nivel], motivos: motivos, estimados: estimados, faltantes: falt };
}

/* ----------------------------------------------------------- tarifas (costos) */
function grupoTarifa(d, kw, kwh, ten) {
  var c = d.tarifas.filter(function (t) { return t.kw && kw >= t.kw[0] && (t.kw[1] == null || kw < t.kw[1]); });
  if (!c.length) return null;
  var ct = c.filter(function (t) { return t.t === ten; });
  if (!ct.length) ct = c.filter(function (t) { return !t.t; });
  if (!ct.length) return null;
  var ck = ct.filter(function (t) { if (!t.kwh) return true; var q = t.por === "bimestre" ? kwh * 2 : kwh; return q >= t.kwh[0] && (t.kwh[1] == null || q <= t.kwh[1]); });
  if (ck.length) ct = ck;
  return { g: ct[0], varias: ct.length > 1 };
}
function costoTarifa(g, kw, kwh, pp, pv) {
  var fijo = 0, potUnit = 0, E = [], hay = { p: 0, r: 0, v: 0 }, bloques = [], nf = 0;
  g.cargos.forEach(function (k) {
    if (k.u === "$/mes") { fijo += k.v; nf++; } else if (k.u === "$/bimestre") { fijo += k.v / 2; nf++; } else if (k.u === "$/kW-mes") potUnit += k.v;
    else if (k.u === "$/kWh") {
      var n = k.c.toLowerCase(), m;
      if ((m = n.match(/(primeros|siguientes|hasta)\s*([\d.]+)\s*kwh(\/kw)?/)) || /excedente|restantes kwh/.test(n)) { bloques.push([m ? +m[2].replace(/\./g, "") * (m[3] ? kw : 1) : Infinity, k.v]); return; }
      var t = /fuera de (pico|punta)|resto|restante/.test(n) ? "r" : /valle/.test(n) ? "v" : /pico|punta/.test(n) ? "p" : "t"; E.push([t, k.v]); if (t !== "t") hay[t]++;
    }
  });
  var sp = pp, sv = hay.v ? pv : 0, sr = 1 - sp - sv, en = 0, queda = kwh;
  E.forEach(function (x) { en += x[1] * kwh * (x[0] === "p" ? (hay.r || hay.v ? sp : 1) : x[0] === "v" ? sv : x[0] === "r" ? sr : 1); });
  bloques.forEach(function (b) { var q = Math.min(queda, b[0]); en += q * b[1]; queda -= q; });
  var dudoso = nf > 1 || hay.p > 1 || hay.r > 1 || hay.v > 1 || E.filter(function (x) { return x[0] === "t"; }).length > 2;
  return { fijo: fijo, pot: potUnit * kw, potUnit: potUnit, en: en, total: fijo + potUnit * kw + en, dudoso: dudoso };
}
/* Costo mensual por alternativa con el cuadro de la distribuidora (pesos, sin impuestos). */
function evaluarCostos(e, red, bess, dem, dist) {
  var res = { ok: false, motivo: "", esc: [], eSitio: null, eCarg: null, dist: dist || null, adv: [], recargoPct: null, recargoVerif: false, sinConsumo: false };
  if (!dist) { res.motivo = "Elegí la distribuidora para estimar los costos."; return res; }
  if (!dist.tarifas || !dist.tarifas.length) { res.motivo = dist.nombre + " todavía no tiene el cuadro tarifario cargado en la plataforma de tarifas."; return res; }
  if (!(red.pContr.ok && red.pico.ok && red.pCarg.ok)) { res.motivo = "Faltan la potencia contratada o el consumo propio para calcular costos."; return res; }
  var eSitio = e.kwhProm !== null && e.kwhProm !== undefined ? e.kwhProm : (e.kwhMax !== null ? e.kwhMax : null);
  if (eSitio === null) { eSitio = 0; res.sinConsumo = true; res.adv.push("Sin los kWh mensuales de la estación: se muestra sólo el costo adicional por los cargadores."); }
  var eCarg = dem.eDia.ok ? dem.eDia.v * 365 / 12 / P.cargadores.rend : 0;
  if (!dem.eDia.ok) res.adv.push("Sin vehículos por día: el costo sólo refleja la potencia, no la energía vendida.");
  res.eSitio = eSitio; res.eCarg = eCarg;
  var ten = (e.tension || "BT").toUpperCase(), pC = red.pContr.v, pTot = red.pTotal.v, bs = P.costos.bandasSitio, bc = P.costos.bandasCarg;
  function bandas(en) { var tot = eSitio + eCarg; if (!(en > eSitio) || tot <= 0) return bs; return { p: (eSitio * bs.p + eCarg * bc.p) / tot, v: (eSitio * bs.v + eCarg * bc.v) / tot }; }
  function esc(clave, nombre, kw, en, nota, exceso) {
    var g = grupoTarifa(dist, kw, en, ten); if (!g) return null;
    var b = bandas(en), c = costoTarifa(g.g, kw, en, b.p, b.v), rec = 0;
    if (exceso > 0) rec = exceso * c.potUnit * (1 + res.recargoPct / 100);
    return { clave: clave, nombre: nombre, kw: kw, kwh: en, tarifa: g.g.cat + ", " + g.g.sub, fijo: c.fijo, pot: c.pot, en: c.en, rec: rec, total: c.total + rec, dudoso: c.dudoso || g.varias, nota: nota || "", inc: 0 };
  }
  var ex = dist.cond && dist.cond.exceso; res.recargoPct = ex && ex.recargo_pct != null ? ex.recargo_pct : P.costos.recargoDefault; res.recargoVerif = !!(ex && ex.recargo_pct != null && ex.v);
  var base = esc("HOY", "Hoy, sin cargadores", pC, eSitio, "");
  if (!base) { res.motivo = "El cuadro de " + dist.nombre + " no tiene una tarifa para " + Math.round(pC) + " kW en " + ten + "."; return res; }
  var lista = [base], perd = 1 - P.bess.eta;
  if (bess.req === true) lista.push(esc("BESS", "Con batería, sin pedir más potencia", pC, eSitio + eCarg * (1 + perd), "la batería pierde cerca de un " + Math.round(perd * 100) + " % de la energía que almacena"));
  else lista.push(esc("MANTENER", "Con cargadores, la potencia alcanza", pC, eSitio + eCarg, ""));
  if (bess.req === true) {
    lista.push(esc("AMPLIAR", "Pidiendo más potencia", Math.max(pTot, pC), eSitio + eCarg, "contratando " + Math.round(Math.max(pTot, pC)) + " kW; no incluye el costo de una obra"));
    lista.push(esc("EXCESO", "Sin cambiar nada y pagando el exceso", pC, eSitio + eCarg, "recargo del " + res.recargoPct + " % sobre los kW excedidos" + (res.recargoVerif ? "" : " (referencial)"), Math.max(0, pTot - pC)));
  }
  lista = lista.filter(Boolean);
  lista.forEach(function (x) { x.inc = x.total - base.total; x.incKwh = eCarg > 0 && x !== base ? x.inc / eCarg : null; });
  res.esc = lista; res.ok = true;
  return res;
}

/* ------------------------------------------------------------------ finanzas */
function van(tasa, f) { return f.reduce(function (a, x, t) { return a + x / Math.pow(1 + tasa, t); }, 0); }
function tir(f) {
  var lo = -0.99, hi = 10, fl = van(lo, f), fh = van(hi, f), i, mid, fm;
  if (fl * fh > 0) return null;
  for (i = 0; i < 200; i++) { mid = (lo + hi) / 2; fm = van(mid, f); if (Math.abs(fm) < 1e-6) return mid; if (fl * fm < 0) { hi = mid; fh = fm; } else { lo = mid; fl = fm; } }
  return (lo + hi) / 2;
}
function payback(f, tasa) {
  var acum = 0, prev = 0, t, fd;
  for (t = 0; t < f.length; t++) { fd = tasa == null ? f[t] : f[t] / Math.pow(1 + tasa, t); prev = acum; acum += fd; if (t > 0 && acum >= 0 && prev < 0) return (t - 1) + (fd ? -prev / fd : 0); }
  return null;
}
function evaluarFinanzas(e, red, bess, clases, dem, costos) {
  var F = P.finanzas, c = e.costos || {}, res = { ok: false, faltantes: [], casos: [], mejor: "", adv: [], sup: {} };
  var capexCarg = num(c.capexCarg), precio = num(c.precioUsdKwh), tc = num(c.tc);
  if (capexCarg === null) res.faltantes.push("la inversión en cargadores");
  if (precio === null) res.faltantes.push("el precio de venta por kWh");
  if (!dem.eAnual.ok) res.faltantes.push("los vehículos por día");
  if (!(costos && costos.ok)) res.faltantes.push("el cuadro tarifario de la distribuidora");
  if (tc === null) res.faltantes.push("el tipo de cambio");
  if (res.faltantes.length) return res;
  var obra = num(c.obraUsd) || 0, adec = num(c.adecUsd) || 0, regul = num(c.regulUsd) || 0, opexCarg = capexCarg * F.opexCarg, usdKwh = num(c.bessUsdKwh), usdKw = num(c.pcsUsdKw) || 0;
  res.sup = { tasa: F.tasa, n: F.n, g: F.g, opexCarg: opexCarg };
  if ((red.obra === "SI" || red.obra === "PROBABLE") && obra === 0) res.adv.push("Hay una obra de red probable sin costo cargado: la alternativa de pedir más potencia subestima la inversión.");
  var eAnual = dem.eAnual.v, capAnual = null;
  if (dem.tOcup.ok && e.nCarg && dem.sesDia.ok && dem.sesDia.v > 0) capAnual = e.nCarg * (24 / dem.tOcup.v) * (eAnual / (dem.sesDia.v * 365)) * 365 * 0.9;
  var alts = [], deficit = red.deficit.ok && red.deficit.v > 0;
  if (!deficit) alts.push(["MANTENER", { cargadores: capexCarg, regulatorio: regul }]);
  else {
    alts.push(["AMPLIAR", { cargadores: capexCarg, obra: obra, adecuacion: adec, regulatorio: regul }]);
    if (clases.via === "VIABLE_CON_BESS" && bess.eNom.ok) {
      if (usdKwh === null) res.adv.push("La batería es viable, pero sin su precio por kWh no se evalúa su rentabilidad.");
      else alts.push(["BESS", { cargadores: capexCarg, regulatorio: regul, bess: bess.eNom.v * usdKwh + (bess.pcs.v || 0) * usdKw }]);
    }
    alts.push(["EXCESO", { cargadores: capexCarg, regulatorio: regul }]);
  }
  alts.forEach(function (a) {
    var alt = a[0], det = a[1], capex = 0, k; for (k in det) capex += det[k];
    var fila = costos.esc.filter(function (x) { return x.clave === alt; })[0];
    if (!fila || fila.incKwh === null) { res.adv.push("Sin costo de energía para la alternativa " + alt + "."); return; }
    var costoE = fila.incKwh / tc, opex = opexCarg + (det.bess || 0) * F.opexBess, casos = {};
    Object.keys(F.esc).forEach(function (escn) {
      var g = F.g * F.esc[escn], fl = [-capex], t;
      for (t = 1; t <= F.n; t++) {
        var kwh = eAnual * Math.pow(1 + g, t - 1); if (capAnual) kwh = Math.min(kwh, capAnual);
        var rep = (alt === "BESS" && t === F.anioRep && t < F.n) ? (det.bess || 0) * F.fracRep : 0;
        fl.push(kwh * (precio - costoE) - opex - rep);
      }
      casos[escn] = { van: van(F.tasa, fl), tir: tir(fl), pb: payback(fl, null), pbd: payback(fl, F.tasa), flujoAnio1: fl[1] };
    });
    res.casos.push({ alt: alt, capex: capex, det: det, costoE: costoE, margen: precio - costoE, esc: casos });
  });
  if (!res.casos.length) return res;
  res.ok = true;
  var cand = res.casos.filter(function (x) { return x.alt !== "EXCESO"; });
  if (cand.length) res.mejor = cand.reduce(function (a, b) { return b.esc.BASE.van > a.esc.BASE.van ? b : a; }).alt;
  return res;
}

/* -------------------------------------------------------------- orquestación */
function normalizar(s) {
  var o = { id: s.id || "", nombre: s.nombre || "", tension: s.tension || "BT", tipo: s.tipo || "", quimica: s.quimica || "", obra: s.obra || "DESCONOCIDO",
            mesesFacturas: num(s.mesesFacturas) || 0, costos: s.costos || {}, escenarioOrigen: "" };
  ["pContratada", "picoKw", "kwhMax", "kwhProm", "nCarg", "pCarg", "dur", "cons", "entre", "vehDia", "pcsKw", "eNomKwh", "prioridad", "dias"].forEach(function (k) { o[k] = num(s[k]); });
  o.sesDia = null;
  return o;
}
function evaluar(s, dist) {
  var e = normalizar(s);
  var pc = potenciaCargadores(e), dem = evaluarDemanda(e, pc.v), usoTipico = { dur: e.dur === null, cons: e.cons === null, entre: e.entre === null };
  // completar el escenario de uso con la demanda (igual que el motor original)
  var origenes = [];
  if (e.dur === null && dem.tSes.ok) { e.dur = Math.round(dem.tSes.v * 1000) / 1000; origenes.push(dem.tSes.o); }
  if (e.cons === null && dem.consPico.ok) { e.cons = Math.floor(dem.consPico.v); origenes.push(dem.consPico.o); }
  if (dem.sesDia.ok) { e.sesDia = Math.round(dem.sesDia.v * 100) / 100; origenes.push(dem.sesDia.o); }
  if (origenes.length) e.escenarioOrigen = origenes.some(function (o) { return o === "estimado" || o === "parametro"; }) ? "demanda" : "demanda_declarado";
  var red = evaluarRed(e), bess = evaluarBess(e, red), cl = clasificar(red, bess), conf = confianza(e, red, bess);
  var costos = evaluarCostos(e, red, bess, dem, dist), fin = evaluarFinanzas(e, red, bess, cl, dem, costos);
  return { id: e.id, est: s, e: e, red: red, bess: bess, dem: dem, clases: cl, clase: cl.con, conf: conf, costos: costos, fin: fin, usoTipico: usoTipico,
           escenario: { dur: bess.tCarga !== null ? bess.tCarga : (e.dur !== null ? e.dur : P.escenario.dur), cons: bess.nCargas !== null ? bess.nCargas : (e.cons !== null ? e.cons : P.escenario.cons), entre: e.entre !== null ? e.entre : P.escenario.entre },
           prioridad: null, sBase: null, sSin: null, sCon: null, rBase: null, rSin: null, rCon: null };
}
function rankear(evs) {
  var decl = evs.filter(function (ev) { return ev.e.prioridad !== null; });
  var vmax = decl.reduce(function (m, ev) { return Math.max(m, ev.e.prioridad); }, 0);
  evs.forEach(function (ev) {
    ev.prioridad = ev.e.prioridad;
    ev.sBase = ev.e.prioridad !== null && vmax > 0 ? 100 * ev.e.prioridad / vmax : 0;
    var fc = P.ranking.fc[ev.conf.nivel];
    ev.sSin = ev.sBase * P.ranking.ft[ev.clases.sin] * fc; ev.sCon = ev.sBase * P.ranking.ft[ev.clases.con] * fc;
  });
  [["sBase", "rBase"], ["sSin", "rSin"], ["sCon", "rCon"]].forEach(function (p) {
    evs.slice().sort(function (a, b) { return (b[p[0]] - a[p[0]]) || ((b.e.prioridad || 0) - (a.e.prioridad || 0)) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0); })
       .forEach(function (ev, i) { ev[p[1]] = i + 1; });
  });
  return evs;
}
function evaluarLote(lista, buscarDist) { return rankear(lista.map(function (s) { return evaluar(s, buscarDist ? buscarDist(s) : null); })); }

var api = { P: P, ORDEN: ORDEN, evaluar: evaluar, evaluarLote: evaluarLote, rankear: rankear, bessViable: bessViable, van: van, tir: tir, payback: payback,
            grupoTarifa: grupoTarifa, costoTarifa: costoTarifa };
if (typeof module !== "undefined" && module.exports) module.exports = api; else root.NodosMotor = api;
})(typeof window !== "undefined" ? window : this);
