#!/usr/bin/env python3
"""Variante del ícono de Nodos sin la palabra: sólo el lazo blanco, más grande y centrado, sobre el fondo cobre.
Uso: python3 -I icono_solo.py <lazo_blanco.png> <carpeta icons de salida> [captura.jpg icono_actual_512_maskable.png vista.png]"""
import math, subprocess, sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter, ImageFont

LAZO, OUT = sys.argv[1], Path(sys.argv[2])
OUT.mkdir(parents=True, exist_ok=True)
N = 1024
ANCHO = 0.70          # ancho del lazo respecto del ícono; con 0,70 sus esquinas quedan dentro del círculo seguro del 80 %


def degradado(c1, c2):
    im = Image.new("RGB", (N, N)); d = ImageDraw.Draw(im)
    for y in range(N):
        t = y / (N - 1)
        d.line([(0, y), (N, y)], fill=tuple(round(a + (b - a) * t) for a, b in zip(c1, c2)))
    return im.convert("RGBA")


def icono(ancho=ANCHO):
    im = degradado((201, 122, 72), (140, 76, 40))
    src = Image.open(LAZO).convert("RGBA"); src = src.crop(src.getbbox())
    l = src.resize((round(N * ancho), round(N * ancho * src.height / src.width)), Image.LANCZOS)
    x, y = (N - l.width) // 2, (N - l.height) // 2
    if ancho <= ANCHO:   # el ícono chico de la pestaña no se recorta: puede ir más grande
        assert math.hypot(l.width / 2, l.height / 2) / N <= 0.40, "el lazo se sale de la zona segura"
    s = Image.new("RGBA", im.size, (0, 0, 0, 0)); negro = Image.new("RGBA", l.size, (0, 0, 0, 0))
    negro.putalpha(l.getchannel("A").point(lambda v: round(v * 0.28)))
    s.paste(negro, (x, y + round(N * 0.012)), negro)
    im.alpha_composite(s.filter(ImageFilter.GaussianBlur(N * 0.012)))
    im.alpha_composite(l, (x, y))
    return im


def redondeado(im, tam, radio=0.225):
    chico = im.resize((tam, tam), Image.LANCZOS)
    m = Image.new("L", (tam * 4, tam * 4), 0)
    ImageDraw.Draw(m).rounded_rectangle([0, 0, tam * 4 - 1, tam * 4 - 1], radius=round(tam * 4 * radio), fill=255)
    chico.putalpha(m.resize((tam, tam), Image.LANCZOS))
    return chico


base = icono()
base.resize((512, 512), Image.LANCZOS).save(OUT / "icon-512-maskable.png", optimize=True)
redondeado(base, 512).save(OUT / "icon-512.png", optimize=True)
redondeado(base, 192).save(OUT / "icon-192.png", optimize=True)
base.resize((180, 180), Image.LANCZOS).convert("RGB").save(OUT / "apple-touch-icon.png", optimize=True)
redondeado(icono(0.74), 64).save(OUT / "favicon.png", optimize=True)
print("íconos:", sorted(p.name for p in OUT.glob("*.png")))

if len(sys.argv) > 5:
    CAPTURA, ACTUAL, VISTA = sys.argv[3], Image.open(sys.argv[4]).convert("RGBA"), sys.argv[5]
    CX, CY, INT = 665, 1056, 112
    g = INT * 4; m = Image.new("L", (g, g), 0); px = m.load(); r = g / 2
    for y in range(g):
        for x in range(g):
            if abs((x + .5 - r) / r) ** 4.6 + abs((y + .5 - r) / r) ** 4.6 <= 1: px[x, y] = 255
    m = m.resize((INT, INT), Image.LANCZOS)
    reg = subprocess.run(["fc-match", "-f", "%{file}", "Inter:style=Regular"], capture_output=True, text=True).stdout
    neg = subprocess.run(["fc-match", "-f", "%{file}", "Inter Display:style=ExtraBold"], capture_output=True, text=True).stdout

    def fila(ic):
        cap = Image.open(CAPTURA).convert("RGB"); p = cap.load()
        y0, y1, x0, x1 = 1138, 1204, 560, 770
        for x in range(x0, x1):
            a, b = p[x, y0 - 1], p[x, y1]
            for y in range(y0, y1):
                t = (y - y0 + 1) / (y1 - y0 + 1); p[x, y] = tuple(round(u + (v - u) * t) for u, v in zip(a, b))
        zona = cap.crop((x0 - 6, y0 - 6, x1 + 6, y1 + 6)).filter(ImageFilter.GaussianBlur(5))
        cap.paste(zona.crop((6, 6, zona.width - 6, zona.height - 6)), (x0, y0))
        cap.paste(ic.convert("RGB").resize((INT, INT), Image.LANCZOS), (CX - INT // 2, CY - INT // 2), m)
        ImageDraw.Draw(cap).text((CX, 1171), "Nodos", font=ImageFont.truetype(reg, 35), fill=(255, 255, 255), anchor="mm")
        return cap.crop((0, 962, 1080, 1216))

    hoja = Image.new("RGB", (1080, 254 * 2 + 8 + 470), (242, 244, 246))
    d = ImageDraw.Draw(hoja); f = ImageFont.truetype(neg, 34)
    for i, (rot, ic) in enumerate((("Publicado hoy", ACTUAL), ("Nuevo: sólo el lazo", base))):
        y = i * 262
        hoja.paste(fila(ic), (0, y))
        w = d.textlength(rot, font=f)
        d.rounded_rectangle([14, y + 12, 14 + w + 28, y + 12 + 52], radius=13, fill=(0, 0, 0)); d.text((28, y + 38), rot, font=f, fill=(255, 255, 255), anchor="lm")
        gr = redondeado(ic, 360); x = 120 + i * 480
        hoja.paste(gr, (x, 254 * 2 + 8 + 30), gr)
        d.text((x + 180, 254 * 2 + 8 + 30 + 360 + 34), rot, font=ImageFont.truetype(neg, 30), fill=(42, 52, 66), anchor="mm")
    hoja.save(VISTA, optimize=True)
    print("vista:", VISTA)
