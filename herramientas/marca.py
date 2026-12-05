#!/usr/bin/env python3
"""Marca Nodos (identidad "Circuito", amarillo y negro): arma el logotipo como SVG sin depender de la tipografía
y genera los íconos de la app y el logo en PNG para el informe.

El logotipo es la N de circuito (un trazo con un aro en cada punta) seguida de "odos" en Space Grotesk Bold,
convertido a trazados para que se vea igual aunque la tipografía no cargue.

Uso: python3 -I marca.py <space-grotesk-latin-700-normal.woff2> <carpeta de salida>
Deja: logo.svg (para pegar en la página), logo.png (negro, fondo transparente), icons/*.png y marca.json (medidas)."""
import json, sys
from pathlib import Path
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen

FUENTE, OUT = sys.argv[1], Path(sys.argv[2])
(OUT / "icons").mkdir(parents=True, exist_ok=True)
AMARILLO, NEGRO = "#ffc81f", "#121212"

# ---- la N de circuito, en un lienzo de 100 x 100
N_TRAZO = "M24 69 L24 27 L76 73 L76 31"
AROS = ((24, 79), (76, 21))
R_ARO = 7.5


def n_svg(color, aro, grosor, g_aro, extra=""):
    return ('<path d="%s" fill="none" stroke="%s" stroke-width="%s" stroke-linejoin="round"%s></path>' % (N_TRAZO, color, grosor, extra)
            + "".join('<circle cx="%d" cy="%d" r="%s" fill="none" stroke="%s" stroke-width="%s"%s></circle>' % (x, y, R_ARO, aro, g_aro, extra) for x, y in AROS))


# ---- "odos" como trazados (unidades de la fuente: 1000 por cuadratín; y hacia abajo)
f = TTFont(FUENTE)
upm = f["head"].unitsPerEm
gs, cmap, hmtx = f.getGlyphSet(), f.getBestCmap(), f["hmtx"]
ESP = -0.02 * upm                      # interletra
K = 0.86 * upm / 85                    # la N ocupa 0,86 de cuadratín de alto (su caja es de 80 x 85)
N_ANCHO, N_BAJA = 80 * K, 0.075 * upm  # la N baja 0,075 por debajo de la línea de base
x = N_ANCHO + 0.03 * upm
trozos = []
for ch in "odos":
    g = cmap[ord(ch)]
    pen = SVGPathPen(gs)
    gs[g].draw(TransformPen(pen, (1, 0, 0, -1, x, 0)))
    trozos.append(pen.getCommands())
    x += hmtx[g][0] + ESP
ANCHO = round(x - ESP)
ARRIBA, ABAJO = -(0.86 * upm - N_BAJA) - 6, N_BAJA + 6
VB = "0 %d %d %d" % (round(ARRIBA), ANCHO, round(ABAJO - ARRIBA))
N_TR = "translate(%.2f %.2f) scale(%.4f)" % (-10 * K, N_BAJA - 92.5 * K, K)
LETRAS = " ".join(trozos)


def logo(color="currentColor", aro="var(--aro, currentColor)", attrs='class="logo" role="img" aria-label="Nodos"'):
    return ('<svg %s viewBox="%s" xmlns="http://www.w3.org/2000/svg"><g transform="%s">%s</g><path d="%s" fill="%s"></path></svg>'
            % (attrs, VB, N_TR, n_svg(color, aro, 13, 7), LETRAS, color))


(OUT / "logo.svg").write_text(logo() + "\n", encoding="utf-8")
vb = [float(v) for v in VB.split()]
json.dump({"viewBox": VB, "aspecto": round(vb[2] / vb[3], 4)}, open(OUT / "marca.json", "w"))


# ---- PNG con el navegador
def icono_html(lado, redondo, simbolo=0.72, grosor=11, g_aro=6.5):
    s = int(lado * simbolo)
    return ('<div id="i" style="width:%dpx;height:%dpx;background:%s;border-radius:%s;display:flex;align-items:center;justify-content:center">'
            '<svg viewBox="0 0 100 100" width="%d" height="%d">%s</svg></div>') % (lado, lado, AMARILLO, "22.5%" if redondo else "0", s, s, n_svg(NEGRO, NEGRO, grosor, g_aro))


from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_page(viewport={"width": 1100, "height": 1100}, device_scale_factor=1)

    def foto(html, sel, destino, transparente=True):
        pg.set_content('<body style="margin:0;background:transparent">%s</body>' % html)
        pg.locator(sel).screenshot(path=str(destino), omit_background=transparente)

    alto = 240
    foto(logo(NEGRO, NEGRO, 'id="i" height="%d" style="display:block"' % alto), "#i", OUT / "logo.png")
    foto(icono_html(512, False), "#i", OUT / "icons" / "icon-512-maskable.png", False)
    foto(icono_html(512, True), "#i", OUT / "icons" / "icon-512.png")
    foto(icono_html(192, True), "#i", OUT / "icons" / "icon-192.png")
    foto(icono_html(180, False), "#i", OUT / "icons" / "apple-touch-icon.png", False)
    foto(icono_html(64, True, 0.78, 12.5, 7.5), "#i", OUT / "icons" / "favicon.png")
    b.close()

from PIL import Image
Image.open(OUT / "icons" / "apple-touch-icon.png").convert("RGB").save(OUT / "icons" / "apple-touch-icon.png", optimize=True)
for n in ("icon-512-maskable", "icon-512", "icon-192", "favicon"):
    im = Image.open(OUT / "icons" / (n + ".png")); im.save(OUT / "icons" / (n + ".png"), optimize=True)
im = Image.open(OUT / "logo.png"); im.save(OUT / "logo.png", optimize=True)
print("logo", VB, "png", im.size, "aspecto", round(vb[2] / vb[3], 4))
