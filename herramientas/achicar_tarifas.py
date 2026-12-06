#!/usr/bin/env python3
"""Achica la base de tarifas de la plataforma web para la app del teléfono.

Uso: python3 achicar_tarifas.py <tarifas.json de la plataforma web> <data/tarifas.json de la app>

Deja sólo lo que usan la calculadora de costo, el evaluador de cargadores y el modo Hogar: los cargos de cada tarifa,
la tarifa residencial (clave `residencial`, completa salvo las notas de control de lectura), el recargo por exceso,
quién paga las obras, cómo pedir la factibilidad y los impuestos con porcentaje.
Quita notas, regímenes, novedades, estructura, fuentes y el resto de las condiciones. No cambia ningún valor."""
import json, sys

origen, destino = sys.argv[1], sys.argv[2]
d = json.load(open(origen, encoding="utf-8"))


def elegir(o, claves):
    return {k: o[k] for k in claves if k in o and o[k] not in (None, "")} if o else None


dists = []
for x in d["distribuidoras"]:
    c = x.get("cond") or {}
    cond = {
        "exceso": elegir(c.get("exceso"), ("regla", "recargo_pct", "v")),
        "obras": elegir(c.get("obras"), ("paga", "forma", "v")),
        "factibilidad": elegir(c.get("factibilidad"), ("pasos", "plazo", "contacto", "url", "v")),
        "impuestos": [{"c": i["c"], "pct": i["pct"]} for i in (c.get("impuestos") or []) if i.get("pct") is not None],
    }
    dd = {
        "id": x["id"], "nombre": x["nombre"], "estado": x["estado"], "vigencia": x.get("vigencia"), "norma": x.get("norma") or "",
        "tarifas": [{k: t[k] for k in ("cat", "sub", "kw", "t", "kwh", "por", "cargos") if k in t} for t in x["tarifas"]],
        "cond": {k: v for k, v in cond.items() if v},
    }
    if x.get("residencial"):
        # el modo Hogar usa la tarifa residencial tal cual: mismos valores, mismos resultados que en la plataforma web
        dd["residencial"] = {k: v for k, v in x["residencial"].items() if k not in ("control", "fuente")}
    dists.append(dd)

salida = {
    "meta": {"actualizado": d["meta"]["actualizado"], "periodo": d["meta"]["periodo"]},
    "impuestos_nacionales": [{"c": i["c"], "pct": i["pct"]} for i in d.get("impuestos_nacionales", []) if i.get("pct") is not None],
    "provincias": [{"id": p["id"], "nombre": p["nombre"], "ente": p.get("ente", ""), "dists": p["dists"]} for p in d["provincias"]],
    "distribuidoras": dists,
}
assert len(salida["provincias"]) == 24 and len(salida["distribuidoras"]) == 30, "se esperaban 24 provincias y 30 distribuidoras"
json.dump(salida, open(destino, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
n = sum(len(t["cargos"]) for x in dists for t in x["tarifas"])
print("%s: %d distribuidoras, %d valores, %d con tarifa de hogares" % (destino, len(dists), n, sum(1 for x in dists if "residencial" in x)))
