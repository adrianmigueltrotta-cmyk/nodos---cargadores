/* Nodos Cargadores · informe en PDF. Dibuja el PDF con jsPDF a partir de un modelo de datos en texto plano
   que arma app.js (modeloInforme / modeloResumen). No calcula nada: sólo presenta. */
(function (root) {
"use strict";

var C = {
  tinta: [42, 52, 66], tenue: [92, 104, 118], linea: [216, 221, 227], panel2: [245, 247, 249], blanco: [255, 255, 255],
  cobre: [163, 98, 59], cobreS: [245, 233, 223], usa: [86, 101, 122], libre: [185, 198, 212],
  ok: [27, 116, 71], okF: [220, 241, 228], amp: [13, 110, 104], ampF: [215, 239, 236], bat: [31, 94, 166], batF: [221, 233, 247],
  cons: [138, 90, 6], consF: [251, 238, 205], obra: [173, 79, 23], obraF: [251, 227, 211], falta: [92, 104, 118], faltaF: [231, 234, 238], no: [176, 38, 31], noF: [248, 220, 218]
};
var MX = 16, ANCHO = 178, PIE_Y = 283, TOPE = 274;

/* Las fuentes estándar del PDF sólo cubren Latin-1: se reemplaza lo que queda afuera. */
function N(v) { return Math.round(v).toLocaleString("es-AR"); }
function T(s) {
  return String(s == null ? "" : s).replace(/[–—]/g, "-").replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/…/g, "...")
    .replace(/→/g, ">").replace(/≥/g, ">=").replace(/≤/g, "<=").replace(/₂/g, "2").replace(/ /g, " ").replace(/[^\x00-\xFF]/g, "");
}

function crear(jsPDF, d) {
  var doc = new jsPDF({ unit: "mm", format: "a4", compress: true }), y = 0;
  function color(c) { doc.setTextColor(c[0], c[1], c[2]); }
  function relleno(c) { doc.setFillColor(c[0], c[1], c[2]); }
  function trazo(c, w) { doc.setDrawColor(c[0], c[1], c[2]); if (w != null) doc.setLineWidth(w); }
  function fuente(pt, negrita) { doc.setFont("helvetica", negrita ? "bold" : "normal"); doc.setFontSize(pt); }
  function alto(pt, f) { return pt * 0.3528 * (f || 1.32); }
  function partir(t, w, pt, negrita) { fuente(pt, negrita); return doc.splitTextToSize(T(t), w); }
  /* párrafo: devuelve la y siguiente */
  function par(t, x, yy, w, pt, c, negrita, f) {
    var ls = partir(t, w, pt, negrita); color(c || C.tinta); fuente(pt, negrita);
    doc.text(ls, x, yy + pt * 0.3528 * 0.82, { lineHeightFactor: f || 1.32 });
    return yy + ls.length * alto(pt, f);
  }
  function txt(t, x, yy, pt, c, negrita, align) { fuente(pt, negrita); color(c || C.tinta); doc.text(T(t), x, yy, { align: align || "left" }); }
  function icono(e, x, yy) { // yy = línea base del texto
    if (e === "si") { trazo(C.ok, 0.55); doc.lines([[1.1, 1.1], [2.2, -2.6]], x, yy - 1.5, [1, 1], "S"); }
    else if (e === "no") { trazo(C.no, 0.55); doc.line(x + 0.2, yy - 2.8, x + 2.8, yy - 0.2); doc.line(x + 2.8, yy - 2.8, x + 0.2, yy - 0.2); }
    else { fuente(9, true); color(C.tenue); doc.text("?", x + 0.7, yy); }
  }

  /* ------------------------------------------------------------- página */
  function encabezado() {
    if (d.logos && d.logos.nod) { try { doc.addImage(d.logos.nod, "PNG", MX, 11, 21.1, 7); } catch (e) { /* sin logo */ } }
    if (d.logos && d.logos.lazo) { try { doc.addImage(d.logos.lazo, "PNG", MX + 21.4, 11, 13.25, 7); } catch (e) { /* sin logo */ } }
    if (!(d.logos && d.logos.nod)) txt("NODOS", MX, 17, 15, C.tinta, true);
    txt("Informe de factibilidad", MX + ANCHO, 14.2, 9.5, C.tinta, true, "right");
    txt("Cargadores para vehículos eléctricos · " + d.fecha, MX + ANCHO, 18.6, 8.5, C.tenue, false, "right");
    trazo(C.linea, 0.3); doc.line(MX, 22, MX + ANCHO, 22);
    y = 29;
  }
  function pagina() { doc.addPage(); encabezado(); }
  function hace_falta(h) { if (y + h > TOPE) pagina(); }
  function titulo(t) { hace_falta(14); relleno(C.cobre); doc.rect(MX, y + 0.6, 1.2, 4.2, "F"); txt(t, MX + 3.2, y + 4.3, 12.5, C.tinta, true); y += 8.5; }
  function tabla(cols, filas) { // cols: [{t, w, num}], filas: [{c:[...], res:bool, sub:[...]}]
    var x0 = MX, pad = 2.2, h0 = 7;
    hace_falta(h0 + 10);
    relleno(C.panel2); doc.rect(x0, y, ANCHO, h0, "F");
    var x = x0; cols.forEach(function (c) { txt(c.t, c.num ? x + c.w - pad : x + pad, y + 4.7, 8, C.tenue, true, c.num ? "right" : "left"); x += c.w; });
    y += h0;
    filas.forEach(function (f) {
      var lineas = cols.map(function (c, i) { return partir(f.c[i] == null ? "" : f.c[i], c.w - 2 * pad, 9.5, i === 0); });
      var subs = cols.map(function (c, i) { return f.sub && f.sub[i] ? partir(f.sub[i], c.w - 2 * pad, 8, false) : []; });
      var h = 0; cols.forEach(function (c, i) { h = Math.max(h, lineas[i].length * alto(9.5) + subs[i].length * alto(8)); }); h += 3.6;
      if (y + h > TOPE) { pagina(); }
      if (f.res) { relleno(C.cobreS); doc.rect(x0, y, ANCHO, h, "F"); }
      var xx = x0;
      cols.forEach(function (c, i) {
        var tx = c.num ? xx + c.w - pad : xx + pad, al = c.num ? "right" : "left", yy = y + 1.8 + 9.5 * 0.3528 * 0.82;
        fuente(9.5, i === 0 || f.neg === i); color(C.tinta); doc.text(lineas[i], tx, yy, { align: al, lineHeightFactor: 1.32 });
        if (subs[i].length) { fuente(8, false); color(C.tenue); doc.text(subs[i], tx, yy + lineas[i].length * alto(9.5), { align: al, lineHeightFactor: 1.32 }); }
        xx += c.w;
      });
      y += h; trazo(C.linea, 0.2); doc.line(x0, y, x0 + ANCHO, y);
    });
    y += 3;
  }

  /* ------------------------------------------------------ bloques del informe */
  function cabeceraEstacion(m) {
    y = par(m.nombre, MX, y, ANCHO, 17.5, C.tinta, true, 1.15) + 1;
    y = par(m.lugar + "  ·  " + m.plan, MX, y, ANCHO, 10.5, C.tenue) + 0.6;
    var extra = [];
    if (d.para) extra.push("Preparado para: " + d.para);
    if (m.ejemplo) extra.push("Estación de ejemplo: los datos no son reales");
    if (extra.length) y = par(extra.join("  ·  "), MX, y, ANCHO, 9, C.cobre, true) + 0.4;
    y += 2.5;
  }
  function veredicto(m) {
    var c = C[m.color], f = C[m.color + "F"], pad = 5, ls = partir(m.exp, ANCHO - 2 * pad, 10.5), h = pad + 13.4 + ls.length * alto(10.5) + pad - 1;
    relleno(f); doc.roundedRect(MX, y, ANCHO, h, 3, 3, "F");
    txt("RESULTADO PRELIMINAR", MX + pad, y + pad + 1.6, 7.5, c, true);
    // confianza: tres barritas
    var nv = { ALTA: 3, MEDIA: 2, BAJA: 1 }[m.confianza] || 1, tx = "Confianza " + String(m.confianza).toLowerCase();
    fuente(8.5, true); var w = doc.getTextWidth(tx) + 13; relleno(C.blanco); doc.roundedRect(MX + ANCHO - pad - w, y + pad - 2.4, w, 6, 3, 3, "F");
    [0, 1, 2].forEach(function (i) { relleno(i < nv ? C.tinta : C.linea); doc.rect(MX + ANCHO - pad - w + 2.6 + i * 2, y + pad - 0.8, 1.3, 2.8, "F"); });
    txt(tx, MX + ANCHO - pad - 2.4, y + pad + 1.5, 8.5, C.tinta, true, "right");
    txt(m.corto, MX + pad, y + pad + 10.6, 19.5, c, true);
    par(m.exp, MX + pad, y + pad + 13.4, ANCHO - 2 * pad, 10.5, C.tinta);
    y += h + 5.5;
  }
  function cuenta(m) {
    var n = m.nums; titulo("La cuenta de potencia");
    var def = n.falta != null, t4 = !def ? ["?", "Falta un dato para saberlo", "falta"] : n.falta > 0 ? [N(n.falta) + " kW", "Es lo que falta", "obra"] : [N(-n.falta) + " kW", "Es lo que sobra", "ok"];
    var tiles = [[n.contratada != null ? N(n.contratada) + " kW" : "?", "Potencia contratada"], [n.usa != null ? N(n.usa) + " kW" : "?", "Ya usa la estación" + (m.usaEstimado ? " (estimado)" : "")], [n.cargadores != null ? N(n.cargadores) + " kW" : "?", "Piden los cargadores"], t4];
    var g = 3.5, w = (ANCHO - 3 * g) / 4, h = 15.5;
    tiles.forEach(function (t, i) {
      var x = MX + i * (w + g), col = t[2] ? C[t[2]] : C.tinta;
      relleno(t[2] ? C[t[2] + "F"] : C.panel2); doc.roundedRect(x, y, w, h, 2.2, 2.2, "F");
      txt(t[0], x + 3.5, y + 7.4, 14.5, col, true); txt(t[1], x + 3.5, y + 12.3, 8.2, t[2] ? col : C.tenue, !!t[2]);
    });
    y += h + 4.5;
    if (n.contratada != null && n.usa != null && n.cargadores != null) {
      var esc = Math.max(n.contratada, n.usa + n.cargadores) || 1, k = ANCHO / esc, hb = 6.5;
      var libre = Math.max(0, n.contratada - n.usa), cub = Math.min(n.cargadores, libre), fal = Math.max(0, n.falta);
      function barra(rot, der, segs) {
        txt(rot, MX, y + 2.8, 9, C.tinta, true); txt(der, MX + ANCHO, y + 2.8, 9, C.tenue, false, "right"); y += 4.4;
        relleno([232, 235, 239]); doc.roundedRect(MX, y, ANCHO, hb, 1.6, 1.6, "F");
        var x = MX;
        segs.forEach(function (s) {
          if (s[0] <= 0) return; var ww = s[0] * k; relleno(s[1]); doc.rect(x, y, ww, hb, "F");
          if (ww > 17) { fuente(8.2, true); color(s[2] || C.blanco); doc.text(T(N(s[0]) + " kW"), x + ww / 2, y + 4.4, { align: "center" }); }
          x += ww;
        });
      }
      barra("Hoy", N(Math.min(n.usa, n.contratada)) + " de " + N(n.contratada) + " kW en uso", [[Math.min(n.usa, n.contratada), C.usa], [libre, C.libre, C.tinta]]);
      y += hb + 3.2;
      barra("Con los cargadores", N(n.usa + n.cargadores) + " kW en el momento de mayor uso", [[n.usa, C.usa], [cub, C.ok], [fal, C.obra]]);
      var xt = MX + n.contratada * k; trazo(C.tinta, 0.45); doc.setLineDashPattern([1.1, 0.9], 0); doc.line(xt, y - 1.6, xt, y + hb + 1.6); doc.setLineDashPattern([], 0);
      txt("Contratada " + N(n.contratada) + " kW", Math.min(Math.max(xt, MX + 17), MX + ANCHO - 17), y + hb + 4.8, 8, C.tinta, true, "center");
      y += hb + 7.2;
      var lx = MX; [["Lo que ya usa la estación", C.usa], ["Libre", C.libre], ["Cargadores que la red cubre", C.ok]].concat(fal > 0 ? [["Lo que falta", C.obra]] : []).forEach(function (l) {
        relleno(l[1]); doc.roundedRect(lx, y, 2.6, 2.6, 0.6, 0.6, "F"); fuente(8.2, false); color(C.tenue); doc.text(T(l[0]), lx + 3.8, y + 2.3); lx += doc.getTextWidth(T(l[0])) + 9.5;
      });
      y += 5.5;
    }
    y = par(m.frase, MX, y, ANCHO, 10.5, C.tinta) + 5;
  }
  function opciones(m) {
    if (!m.opciones.length) return;
    var n = m.opciones.length, g = 4, w = (ANCHO - (n - 1) * g) / n, pad = 4;
    var medidas = m.opciones.map(function (o) {
      var hh = pad + (o.etiqueta ? 4.2 : 0) + partir(o.titulo, w - 2 * pad, 10.5, true).length * alto(10.5) + 8.2 + (o.sub ? 4 : 0) + 1.5;
      o.puntos.forEach(function (p) { hh += partir(p.t, w - 2 * pad - 5, 9).length * alto(9) + 0.8; });
      if (o.costo) hh += 3 + partir(o.costo, w - 2 * pad, 8.5).length * alto(8.5);
      return hh + pad - 1;
    });
    var h = Math.max.apply(null, medidas);
    hace_falta(h + 14); titulo(n > 1 ? "Las opciones" : "El camino");
    m.opciones.forEach(function (o, i) {
      var x = MX + i * (w + g), yy = y + pad, rec = !!o.etiqueta;
      relleno(o.apagada ? C.panel2 : C.blanco); trazo(rec ? C.cobre : C.linea, rec ? 0.7 : 0.3); doc.roundedRect(x, y, w, h, 2.4, 2.4, "FD");
      if (o.etiqueta) { txt(o.etiqueta.toUpperCase(), x + pad, yy + 2.4, 7.2, C.cobre, true); yy += 4.2; }
      yy = par(o.titulo, x + pad, yy, w - 2 * pad, 10.5, C.tinta, true);
      txt(o.numero, x + pad, yy + 6, 14.5, C.tinta, true); yy += 8.2;
      if (o.sub) { txt(o.sub, x + pad, yy + 1.6, 8.5, C.tenue); yy += 4; }
      yy += 1.5;
      o.puntos.forEach(function (p) { icono(p.e, x + pad, yy + 3.1); yy = par(p.t, x + pad + 5, yy, w - 2 * pad - 5, 9, C.tinta) + 0.8; });
      if (o.costo) { var lc = partir(o.costo, w - 2 * pad, 8.5), yc = y + h - pad + 1 - lc.length * alto(8.5); trazo(C.linea, 0.2); doc.setLineDashPattern([0.8, 0.8], 0); doc.line(x + pad, yc - 1.6, x + w - pad, yc - 1.6); doc.setLineDashPattern([], 0); par(o.costo, x + pad, yc, w - 2 * pad, 8.5, C.tenue); }
    });
    y += h + 5.5;
  }
  function queHacer(m) {
    var pad = 5, ls = partir(m.paso, ANCHO - 2 * pad, 11, true), h = 2 * pad + ls.length * alto(11) - 1;
    hace_falta(h + 14); titulo("Qué hacer ahora");
    relleno(C.cobreS); doc.roundedRect(MX, y, ANCHO, h, 2.6, 2.6, "F");
    par(m.paso, MX + pad, y + pad, ANCHO - 2 * pad, 11, C.tinta, true); y += h + 3;
    lista("", m.avisos); y += 2.5;
  }
  function lista(tit, items) {
    if (!items.length) return;
    hace_falta(10); if (tit) { txt(tit, MX, y + 3, 9.5, C.tinta, true); y += 5.2; }
    items.forEach(function (t) { hace_falta(6); relleno(C.cobre); doc.circle(MX + 1.4, y + 1.9, 0.6, "F"); y = par(t, MX + 4.2, y, ANCHO - 4.2, 9.5, C.tenue) + 0.9; });
    y += 1.5;
  }
  function mejoras(m) { lista("Para tener un resultado más firme", m.mejoras); y += 2; }

  /* ---------------------------------------------- esquema de la instalación */
  function esquema(m) {
    var e = m.esquema; if (!e) return;
    var AE = 152, k = AE / 640, H = 350 * k, ff = 0.87, ox = MX + (ANCHO - AE) / 2;
    hace_falta(H + 24); titulo("Cómo quedaría la instalación");
    var oy = y - 3, X = function (v) { return ox + v * k; }, Y = function (v) { return oy + v * k; };
    function ln(c, pts, dash) { trazo(c, 0.8); if (dash) doc.setLineDashPattern([1.4, 1.6], 0); for (var i = 0; i < pts.length - 1; i++) doc.line(X(pts[i][0]), Y(pts[i][1]), X(pts[i + 1][0]), Y(pts[i + 1][1])); doc.setLineDashPattern([], 0); }
    function L(x, yy, t, pt, c, neg, al) { txt(t, X(x), Y(yy), pt * ff, c, neg, al || "center"); }
    doc.setLineCap(1); doc.setLineJoin(1);
    var y1 = 78, xRed = 62, xTr = 206, xMed = 350, xTab = 500, tr = e.tr, nuevoC = C.cobre;
    // líneas de la fila superior
    if (tr) { ln(C.usa, [[xRed + 22, y1], [xTr - 31, y1]], tr.dash); ln(C.usa, [[xTr + 31, y1], [xMed - 26, y1]], tr.dash); } else ln(C.usa, [[xRed + 22, y1], [xMed - 26, y1]]);
    ln(C.usa, [[xMed + 26, y1], [xTab - 30, y1]]);
    // poste de la red
    trazo(C.tinta, 0.8); doc.line(X(xRed), Y(y1 - 44), X(xRed), Y(y1 + 34)); doc.line(X(xRed - 22), Y(y1 - 30), X(xRed + 22), Y(y1 - 30)); doc.line(X(xRed - 15), Y(y1 - 14), X(xRed + 15), Y(y1 - 14));
    relleno(C.tinta); doc.circle(X(xRed - 22), Y(y1 - 30), 1, "F"); doc.circle(X(xRed + 22), Y(y1 - 30), 1, "F");
    trazo(C.tinta, 0.45); doc.line(X(xRed + 22), Y(y1 - 30), X(xRed + 22), Y(y1));
    L(xRed, y1 + 54, "Red de la", 9.5, C.tinta, true); L(xRed, y1 + 70, "distribuidora", 9.5, C.tinta, true);
    // transformador
    if (tr) {
      var ct = tr.nuevo ? nuevoC : C.tinta; trazo(ct, 0.55); if (tr.dash) doc.setLineDashPattern([1.3, 1.3], 0);
      doc.circle(X(xTr - 11), Y(y1), 19 * k, "S"); doc.circle(X(xTr + 11), Y(y1), 19 * k, "S"); doc.setLineDashPattern([], 0);
      if (tr.n) L(xTr, y1 - 30, tr.n, 7.2, C.cobre, true);
      L(xTr, y1 + 54, tr.t, 9.5, C.tinta, true); L(xTr, y1 + 70, tr.s, 8.5, C.tenue);
    }
    // medidor
    var cm = e.cambia ? nuevoC : C.tinta; relleno(e.cambia ? C.cobreS : C.panel2); trazo(cm, 0.55); doc.circle(X(xMed), Y(y1), 25 * k, "FD");
    var arco = [], a; for (a = 0; a <= 12; a++) { var ang = Math.PI + a * Math.PI / 12; arco.push([xMed + 15 * Math.cos(ang), y1 + 6 + 15 * Math.sin(ang)]); }
    trazo(cm, 0.45); for (a = 0; a < arco.length - 1; a++) doc.line(X(arco[a][0]), Y(arco[a][1]), X(arco[a + 1][0]), Y(arco[a + 1][1]));
    doc.line(X(xMed), Y(y1 + 6), X(xMed + 8), Y(y1 - 7));
    if (e.cambia) L(xMed, y1 - 34, "CAMBIA", 7.2, C.cobre, true);
    L(xMed, y1 + 54, "Medidor", 9.5, C.tinta, true); L(xMed, y1 + 70, e.med, 8.5, C.tenue); if (e.med2) L(xMed, y1 + 86, e.med2, 8.5, C.tenue);
    if (e.kwRed != null) L((xMed + xTab) / 2 - 2, y1 - 10, e.kwRed + " kW", 9.5, C.tinta, true);
    // tablero
    relleno(C.panel2); trazo(C.tinta, 0.55); doc.roundedRect(X(xTab - 30), Y(y1 - 34), 60 * k, 68 * k, 1.6, 1.6, "FD");
    relleno(C.tinta); [-16, -3, 10].forEach(function (dx) { doc.rect(X(xTab + dx), Y(y1 - 20), 7 * k, 18 * k, "F"); });
    trazo(C.tinta, 0.45); doc.line(X(xTab - 18), Y(y1 + 14), X(xTab + 18), Y(y1 + 14));
    L(xTab + 76, y1 - 4, "Tablero", 9.5, C.tinta, true); L(xTab + 76, y1 + 12, "general", 9.5, C.tinta, true);
    // fila inferior
    var yB = 196, y2 = 262, con = !!e.bat, xs = con ? [110, 318, 524] : [170, 400], xE = xs[0], xC = xs[1], xB = xs[2];
    ln(C.usa, [[xTab, y1 + 34], [xTab, yB], [xE, yB], [xE, y2 - 36]]); ln(C.usa, [[xC, yB], [xC, y2 - 36]]);
    if (con) ln(C.bat, [[xB - 37, y2 - 20], [xB - 37, yB], [xTab + 1, yB]]);
    // estación
    relleno(C.panel2); trazo(C.tinta, 0.55); doc.rect(X(xE - 46), Y(y2 - 30), 92 * k, 12 * k, "FD");
    trazo(C.tinta, 0.45); doc.line(X(xE - 36), Y(y2 - 18), X(xE - 36), Y(y2 + 30)); doc.line(X(xE + 36), Y(y2 - 18), X(xE + 36), Y(y2 + 30)); doc.line(X(xE - 50), Y(y2 + 30), X(xE + 50), Y(y2 + 30));
    relleno(C.panel2); trazo(C.tinta, 0.55); doc.roundedRect(X(xE - 14), Y(y2 - 2), 28 * k, 32 * k, 0.8, 0.8, "FD"); relleno(C.tinta); doc.rect(X(xE - 8), Y(y2 + 4), 16 * k, 8 * k, "F");
    L(xE, y2 + 54, "Tu estación", 9.5, C.tinta, true); L(xE, y2 + 70, e.estacion, 8.5, C.tenue); if (e.kwEst != null) L(xE + 8, yB + 24, e.kwEst + " kW", 9, C.tinta, true, "left");
    // cargadores
    var dib = Math.min(4, e.nCarg), x0 = xC - (dib - 1) * 15, i;
    for (i = 0; i < dib; i++) { var cx = x0 + i * 30;
      relleno(C.cobreS); trazo(nuevoC, 0.55); doc.roundedRect(X(cx - 10), Y(y2 - 32), 20 * k, 62 * k, 1.3, 1.3, "FD"); relleno(nuevoC); doc.rect(X(cx - 6), Y(y2 - 26), 12 * k, 10 * k, "F");
      trazo(nuevoC, 0.45); doc.line(X(cx + 10), Y(y2 - 4), X(cx + 17), Y(y2 + 4)); doc.line(X(cx + 17), Y(y2 + 4), X(cx + 17), Y(y2 + 14)); doc.line(X(cx + 17), Y(y2 + 14), X(cx + 10), Y(y2 + 22)); }
    L(xC - 30, yB + 24, "NUEVO", 7.2, C.cobre, true); L(xC, y2 + 54, e.carg, 9.5, C.tinta, true); L(xC, y2 + 70, e.carg2, 8.5, C.tenue); if (e.kwCarg != null) L(xC + 8, yB + 24, e.kwCarg + " kW", 9, C.tinta, true, "left");
    // batería
    if (con) {
      relleno(C.batF); trazo(C.bat, 0.55); doc.roundedRect(X(xB - 52), Y(y2 - 20), 30 * k, 40 * k, 1.3, 1.3, "FD"); txt("~", X(xB - 37), Y(y2 + 1), 11, C.bat, true, "center"); trazo(C.bat, 0.45); doc.line(X(xB - 45), Y(y2 + 9), X(xB - 29), Y(y2 + 9));
      ln(C.bat, [[xB - 22, y2], [xB - 8, y2]]);
      relleno(C.batF); trazo(C.bat, 0.55); doc.roundedRect(X(xB - 8), Y(y2 - 30), 58 * k, 60 * k, 1.6, 1.6, "FD"); relleno(C.bat); doc.rect(X(xB + 12), Y(y2 - 36), 18 * k, 6 * k, "F");
      [0, 1, 2].forEach(function (q) { doc.roundedRect(X(xB + 2), Y(y2 - 20 + q * 15), 38 * k, 9 * k, 0.5, 0.5, "F"); });
      L(xB + 46, yB + 24, "NUEVO", 7.2, C.bat, true); L(xB, y2 + 54, e.bat, 9.5, C.tinta, true); L(xB, y2 + 70, e.bat2, 8.5, C.tenue); L(xB - 29, yB + 24, e.kwBat + " kW", 9, C.tinta, true, "left");
    }
    doc.setLineCap(0); doc.setLineJoin(0);
    y = oy + H;
    y = par(e.frase, MX, y, ANCHO, 10, C.tinta) + 1.5;
    y = par("En cobre, lo que se agrega o cambia." + (con ? " En azul, la batería." : "") + (tr && tr.dash ? " En punteado, lo que depende de la respuesta de la distribuidora." : "") + " Los kW son los del momento de mayor uso. Es un esquema orientativo, no un plano eléctrico.", MX, y, ANCHO, 8.5, C.tenue) + 6;
  }
  function bateria(m) {
    var b = m.bateria; if (!b) return;
    hace_falta(40); titulo("La batería");
    y = par(b.texto, MX, y, ANCHO, 10.5, C.tinta) + 2.5;
    b.checks.forEach(function (p) { hace_falta(6); icono(p.e, MX + 0.5, y + 3.2); y = par(p.t, MX + 5.5, y, ANCHO - 5.5, 9.5, C.tinta) + 0.9; });
    y += 3;
    if (b.marcas && b.marcas.length) {
      hace_falta(30); txt("Marcas que se consiguen en Argentina", MX, y + 3, 10.5, C.tinta, true); y += 6;
      tabla([{ t: "Marca y modelo", w: 62 }, { t: "Para este caso", w: 116 }], b.marcas.map(function (x) { return { c: [x.m, x.caso], sub: [x.prod, x.donde] }; }));
      y = par(b.nota, MX, y, ANCHO, 8.5, C.tenue) + 6;
    }
  }
  function costos(m) {
    var c = m.costos; if (!c) return;
    hace_falta(46); titulo("Costo mensual de la luz");
    tabla([{ t: "Alternativa", w: 88 }, { t: "Adicional por mes", w: 46, num: true }, { t: "Por kWh vendido", w: 44, num: true }], c.filas.map(function (f) { return { c: [f.nombre, f.inc, f.incKwh], sub: [f.nota, "", ""], neg: 1 }; }));
    y = par(c.pie, MX, y, ANCHO, 8.5, C.tenue) + 6;
  }
  function finanzas(m) {
    var f = m.finanzas; if (!f) return;
    hace_falta(46); titulo("Rentabilidad");
    tabla([{ t: "Alternativa", w: 50 }, { t: "Inversión", w: 28, num: true }, { t: "Ganancia a 10 años", w: 52, num: true }, { t: "Rinde por año", w: 22, num: true }, { t: "Se recupera en", w: 26, num: true }],
      f.filas.map(function (x) { return { c: [x.nombre, x.capex, x.van, x.tir, x.pb], sub: [x.mejor ? "la más conveniente" : "", "", x.rango, "", ""], res: x.mejor, neg: 2 }; }));
    y = par(f.pie, MX, y, ANCHO, 8.5, C.tenue) + 6;
  }
  function glosario(g, opcional) {
    var wc = (ANCHO - 8) / 2, i, alturas = [];
    for (i = 0; i < g.length; i += 2) alturas.push(Math.max(partir(g[i][1], wc, 8.5).length, g[i + 1] ? partir(g[i + 1][1], wc, 8.5).length : 0) * alto(8.5) + 5.4);
    var total = alturas.reduce(function (a, b) { return a + b; }, 0) + 9.5;
    if (opcional && y + total > TOPE) return;
    hace_falta(total); titulo("Palabras clave");
    for (i = 0; i < g.length; i += 2) {
      [g[i], g[i + 1]].forEach(function (x, j) { if (!x) return; var xx = MX + j * (wc + 8); txt(x[0], xx, y + 3, 9, C.tinta, true); par(x[1], xx, y + 4.4, wc, 8.5, C.tenue); });
      y += alturas[i / 2];
    }
    y += 3;
  }
  function resumen(r) {
    y = par(r.titulo, MX, y, ANCHO, 19, C.tinta, true, 1.15) + 1.2;
    y = par(r.sub, MX, y, ANCHO, 10.5, C.tenue) + (d.para ? 0.6 : 4);
    if (d.para) y = par("Preparado para: " + d.para, MX, y, ANCHO, 9, C.cobre, true) + 4;
    var n = r.cuentas.length, g = 3.5, w = Math.min(44, (ANCHO - (n - 1) * g) / n), h = 16;
    r.cuentas.forEach(function (c, i) { var x = MX + i * (w + g); relleno(C[c.color + "F"]); doc.roundedRect(x, y, w, h, 2.2, 2.2, "F"); txt(String(c.n), x + 3.2, y + 8, 16, C[c.color], true); var ls = partir(c.corto, w - 6, 7.8, true); color(C[c.color]); doc.text(ls, x + 3.2, y + 11.6, { lineHeightFactor: 1.15 }); });
    y += h + 7;
    titulo("Orden de prioridad");
    y = par(r.intro, MX, y, ANCHO, 10, C.tinta) + 3;
    var cols = [{ t: "Puesto", w: 14 }, { t: "Estación", w: 48 }, { t: "Situación", w: 44 }, { t: "Qué hacer ahora", w: 72 }], pad = 2.2;
    relleno(C.panel2); doc.rect(MX, y, ANCHO, 7, "F"); var x = MX; cols.forEach(function (c) { txt(c.t, x + pad, y + 4.7, 8, C.tenue, true); x += c.w; }); y += 7;
    r.filas.forEach(function (f) {
      var l1 = partir(f.nombre, cols[1].w - 2 * pad, 9.5, true), l1b = partir(f.lugar, cols[1].w - 2 * pad, 8), l2 = partir(f.corto, cols[2].w - 2 * pad - 3.5, 9, true), l3 = partir(f.paso, cols[3].w - 2 * pad, 8.8);
      var l2b = partir("Confianza " + String(f.confianza).toLowerCase() + (f.bateria ? " · " + f.bateria : ""), cols[2].w - 2 * pad, 8);
      var h = Math.max(l1.length * alto(9.5) + l1b.length * alto(8), l2.length * alto(9) + l2b.length * alto(8), l3.length * alto(8.8)) + 4;
      if (y + h > TOPE) pagina();
      var yy = y + 1.9 + 9.5 * 0.3528 * 0.82, xx = MX;
      txt(String(f.puesto), xx + pad + 1, yy + 0.6, 12, C.tinta, true); xx += cols[0].w;
      fuente(9.5, true); color(C.tinta); doc.text(l1, xx + pad, yy, { lineHeightFactor: 1.32 }); fuente(8, false); color(C.tenue); doc.text(l1b, xx + pad, yy + l1.length * alto(9.5), { lineHeightFactor: 1.32 }); xx += cols[1].w;
      relleno(C[f.color]); doc.circle(xx + pad + 1.1, yy - 1.1, 1.1, "F"); fuente(9, true); color(C[f.color]); doc.text(l2, xx + pad + 3.5, yy, { lineHeightFactor: 1.32 });
      fuente(8, false); color(C.tenue); doc.text(l2b, xx + pad, yy + l2.length * alto(9) + 0.3, { lineHeightFactor: 1.32 }); xx += cols[2].w;
      fuente(8.8, false); color(C.tinta); doc.text(l3, xx + pad, yy, { lineHeightFactor: 1.32 });
      y += h; trazo(C.linea, 0.2); doc.line(MX, y, MX + ANCHO, y);
    });
    y += 5;
    y = par(r.pie, MX, y, ANCHO, 8.5, C.tenue) + 4;
  }

  /* ------------------------------------------------------------- armado */
  var inc = d.inc || {}, primera = true;
  encabezado();
  if (d.resumen) { resumen(d.resumen); primera = false; }
  (d.modelos || []).forEach(function (m) {
    if (!primera) pagina(); primera = false;
    cabeceraEstacion(m); veredicto(m); queHacer(m); cuenta(m); opciones(m);
    if (inc.esquema) esquema(m);
    if (inc.bateria) bateria(m);
    if (inc.costos) costos(m);
    if (inc.finanzas) finanzas(m);
    mejoras(m);
  });
  if (inc.glosario && d.glosario) glosario(d.glosario, !(d.modelos || []).length);
  // pie y numeración
  var total = doc.getNumberOfPages(), p;
  for (p = 1; p <= total; p++) {
    doc.setPage(p); trazo(C.linea, 0.3); doc.line(MX, PIE_Y - 4.5, MX + ANCHO, PIE_Y - 4.5);
    fuente(7.8, false); color(C.tenue);
    doc.text(doc.splitTextToSize(T("Evaluación preliminar hecha con Nodos Cargadores. No reemplaza la factibilidad que emite la distribuidora ni el proyecto eléctrico. Los valores típicos y los factores usados son provisionales."), ANCHO - 30), MX, PIE_Y, { lineHeightFactor: 1.25 });
    doc.text("Página " + p + " de " + total, MX + ANCHO, PIE_Y, { align: "right" });
  }
  return doc;
}

var api = { crear: crear, limpiar: T };
if (typeof module !== "undefined" && module.exports) module.exports = api; else root.NodosInforme = api;
})(typeof window !== "undefined" ? window : this);
