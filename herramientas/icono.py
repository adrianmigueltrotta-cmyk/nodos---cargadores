#!/usr/bin/env python3
"""Ícono elegido para la app Nodos: fondo cobre, lazo blanco y la palabra NODOS debajo.
Uso: python3 -I icono_final.py <lazo.png> <Montserrat-ExtraBold.ttf> <carpeta icons de salida> [captura.jpg carpeta_vista_previa]"""
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter, ImageFont

LAZO, FUENTE, OUT = sys.argv[1], sys.argv[2], Path(sys.argv[3])
OUT.mkdir(parents=True, exist_ok=True)
N = 1024
BLANCO = (255, 255, 255)


def degradado(c1, c2):
    im = Image.new("RGB", (N, N))
    d = ImageDraw.Draw(im)
    for y in range(N):
        t = y / (N - 1)
        d.line([(0, y), (N, y)], fill=tuple(round(a + (b - a) * t) for a, b in zip(c1, c2)))
    return im.convert("RGBA")


def lazo(ancho):
    src = Image.open(LAZO).convert("RGBA")
    src = src.crop(src.getbbox())
    alto = round(ancho * src.height / src.width)
    # la imagen original es chica: se suaviza el contorno al doble de tamaño y se vuelve a definir el borde, para que quede liso
    a = src.getchannel("A").point(lambda v: 255 if v > 40 else 0).resize((ancho * 2, alto * 2), Image.LANCZOS)
    a = a.filter(ImageFilter.GaussianBlur(ancho / 55)).point(lambda v: max(0, min(255, round((v - 128) * 9 + 128))))
    a = a.resize((ancho, alto), Image.LANCZOS)
    out = Image.new("RGBA", (ancho, alto), BLANCO + (0,))
    out.putalpha(a)
    return out


def con_sombra(base, capa, x, y, fuerza=0.28):
    s = Image.new("RGBA", base.size, (0, 0, 0, 0))
    negro = Image.new("RGBA", capa.size, (0, 0, 0, 0))
    negro.putalpha(capa.getchannel("A").point(lambda v: round(v * fuerza)))
    s.paste(negro, (x, y + round(N * 0.012)), negro)
    base.alpha_composite(s.filter(ImageFilter.GaussianBlur(N * 0.012)))
    base.alpha_composite(capa, (x, y))


def icono(con_nombre=True):
    im = degradado((201, 122, 72), (140, 76, 40))
    if not con_nombre:  # favicon: a 64 px el nombre no se lee
        l = lazo(round(N * 0.74))
        con_sombra(im, l, (N - l.width) // 2, (N - l.height) // 2)
        return im
    # todo dentro del círculo central del 80 %, la zona que ningún teléfono recorta
    l = lazo(round(N * 0.60))
    con_sombra(im, l, (N - l.width) // 2, round(N * 0.405 - l.height / 2))
    capa = Image.new("RGBA", (N, N), (0, 0, 0, 0))
    d = ImageDraw.Draw(capa)
    f = ImageFont.truetype(FUENTE, round(N * 0.128))
    t, esp = "NODOS", N * 0.016
    anchos = [d.textlength(ch, font=f) for ch in t]
    x = N / 2 - (sum(anchos) + esp * (len(t) - 1)) / 2
    for ch, w in zip(t, anchos):
        d.text((x, N * 0.695), ch, font=f, fill=BLANCO + (255,), anchor="lm")
        x += w + esp
    caja = capa.getbbox()
    con_sombra(im, capa, 0, 0, fuerza=0.22)
    # control de la zona segura
    import math
    for (px, py) in [(caja[0], caja[3]), (caja[2], caja[3]), ((N - l.width) // 2, round(N * 0.405 - l.height / 2)), ((N + l.width) // 2, round(N * 0.405 - l.height / 2))]:
        r = math.hypot(px - N / 2, py - N / 2) / N
        assert r <= 0.40, "fuera de la zona segura: %.3f" % r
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
redondeado(icono(False), 64).save(OUT / "favicon.png", optimize=True)
for p in sorted(OUT.glob("*.png")):
    print("%7d  %s  %s" % (p.stat().st_size, p.name, Image.open(p).size))

if len(sys.argv) > 5:  # vista previa sobre la captura del teléfono, al lado del ícono en grande
    cap = Image.open(sys.argv[4]).convert("RGB")
    prev = Path(sys.argv[5]); prev.mkdir(parents=True, exist_ok=True)
    CX, CY, INT = 665, 1056, 112
    g = INT * 4
    m = Image.new("L", (g, g), 0); px = m.load(); r = g / 2
    for y in range(g):
        for x in range(g):
            if abs((x + .5 - r) / r) ** 4.6 + abs((y + .5 - r) / r) ** 4.6 <= 1:
                px[x, y] = 255
    m = m.resize((INT, INT), Image.LANCZOS)
    p = cap.load()
    y0, y1, x0, x1 = 1138, 1204, 560, 770
    for x in range(x0, x1):
        a, b = p[x, y0 - 1], p[x, y1]
        for y in range(y0, y1):
            t = (y - y0 + 1) / (y1 - y0 + 1)
            p[x, y] = tuple(round(u + (v - u) * t) for u, v in zip(a, b))
    zona = cap.crop((x0 - 6, y0 - 6, x1 + 6, y1 + 6)).filter(ImageFilter.GaussianBlur(5))
    cap.paste(zona.crop((6, 6, zona.width - 6, zona.height - 6)), (x0, y0))
    cap.paste(base.convert("RGB").resize((INT, INT), Image.LANCZOS), (CX - INT // 2, CY - INT // 2), m)
    import subprocess
    reg = subprocess.run(["fc-match", "-f", "%{file}", "Inter:style=Regular"], capture_output=True, text=True).stdout
    ImageDraw.Draw(cap).text((CX, 1171), "Nodos", font=ImageFont.truetype(reg, 35), fill=BLANCO, anchor="mm")
    fila = cap.crop((0, 962, 1080, 1216))
    hoja = Image.new("RGB", (1080, 254 + 24 + 560), (242, 244, 246))
    hoja.paste(fila, (0, 0))
    grande = redondeado(base, 512)
    hoja.paste(grande, ((1080 - 512) // 2, 254 + 24 + 24), grande)
    hoja.save(prev / "icono-elegido.png", optimize=True)
    print("vista previa:", prev / "icono-elegido.png")
