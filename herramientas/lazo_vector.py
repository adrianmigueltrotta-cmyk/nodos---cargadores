#!/usr/bin/env python3
"""Redibuja el lazo del logotipo de Nodos como un trazo continuo de bordes lisos.
Uso: python3 -I lazo_vector.py <logotipo.jpg> <lazo_blanco.png> <control.png>

El lazo es una cinta: se la describe por su línea central y su ancho en cada punto, medidos sobre el logotipo
original, y se la vuelve a dibujar. Así el borde sale continuo aunque la imagen de origen sea un JPG chico.
1. Separa el cobre del fondo (más rojo que azul, o muy oscuro).
2. Calcula el eje de la cinta y la distancia al borde en cada punto del eje.
3. Ordena el eje siguiendo el recorrido de la cinta, lo suaviza y redibuja.
4. Recorta los dos extremos con los cortes rectos que tiene el original."""
import sys
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ndi
from scipy.spatial import cKDTree
from skimage.morphology import medial_axis

ORIGEN, SALIDA, CONTROL = sys.argv[1], sys.argv[2], sys.argv[3]
CAJA = (770, 300, 1085, 490)      # zona del lazo dentro del logotipo (1408 x 768)
E = 6                             # se mide a 6 veces el tamaño original
R = 12                            # se dibuja a 12 veces

# recorrido aproximado de la cinta, sólo para ordenar los puntos del eje (coordenadas del recorte)
GUIA = [(280, 57), (242, 44.5), (218, 46), (199, 54), (193, 70), (200, 84), (218, 91), (242, 98.5), (264, 108), (273, 124), (264, 141),
        (242, 148), (218, 147.5), (197, 139), (178, 122), (161, 98), (145, 74), (136, 59), (118, 48), (97.5, 45.5), (62, 52), (40, 75),
        (35.75, 97), (41, 121), (62, 141), (97.5, 148), (120, 143.5), (135, 133.5), (144, 122.5), (150, 110)]
CORTE_S = ((283.0, 44.5), (271.5, 68.0))      # corte recto del extremo de la S
CORTE_COLA = ((141.0, 106.5), (158.7, 133.0)) # corte recto de la cola, paralelo a la banda
I_COLA = 22                                   # índice de GUIA donde empieza la capa de la cola (costado izquierdo del anillo)

im = Image.open(ORIGEN).convert("RGB").crop(CAJA)
rgb = np.asarray(im.resize((im.width * E, im.height * E), Image.BICUBIC)).astype(float)
calidez = rgb[..., 0] - rgb[..., 2]
luz = rgb.mean(axis=2)
calidez, luz = ndi.gaussian_filter(calidez, E * 0.5), ndi.gaussian_filter(luz, E * 0.5)
# cobre: más rojo que azul. A un píxel muy claro se le exige más, porque el blanco pegado al cobre toma algo de su color en el JPG
umbral = 28 + np.clip((luz - 195) / 30, 0, 1) * 17
m = (calidez > 24) | (luz < 120)
# esa exigencia sólo hace falta en la separación angosta entre la cola y la banda; en el resto borraría brillos claros del cobre
y0, y1, x0, x1 = 98 * E, 152 * E, 134 * E, 178 * E
m[y0:y1, x0:x1] = ((calidez > umbral) | (luz < 120))[y0:y1, x0:x1]
m[:, :15 * E] = False                         # la letra D, azul oscuro, queda a la izquierda
etq, n = ndi.label(m)
m = etq == (np.argmax(ndi.sum(m, etq, range(1, n + 1))) + 1)
m = ndi.binary_fill_holes(m) & ~ndi.binary_opening(ndi.binary_fill_holes(m) & ~m, iterations=E * 2)   # tapa sólo huecos chicos (brillos)

eje, dist = medial_axis(m, return_distance=True)
ys, xs = np.nonzero(eje)
r = dist[ys, xs] / E
pts = np.c_[xs, ys] / E
ok = r > 0.72 * np.median(r)                  # descarta ramitas del eje pegadas al borde
pts, r = pts[ok], r[ok]

# ordenar por posición a lo largo de la guía
g = np.array(GUIA, float)
seg = np.hypot(*np.diff(g, axis=0).T)
acum = np.r_[0, np.cumsum(seg)]
t_dens = np.arange(0, acum[-1], 0.5)
guia_d = np.c_[np.interp(t_dens, acum, g[:, 0]), np.interp(t_dens, acum, g[:, 1])]
d, idx = cKDTree(guia_d).query(pts)
ok = d < 9
pts, r, u = pts[ok], r[ok], t_dens[idx[ok]]
# promediar por tramos de 1 px de recorrido y suavizar a lo largo
bordes = np.arange(16, acum[-1] - 27, 1.0)    # sin el final de cada extremo: ahí la cinta está cortada en diagonal y el eje se desvía
cx, cy, cr, cu = [], [], [], []
for a in bordes:
    s = (u >= a) & (u < a + 1.0)
    if s.sum():
        cx.append(pts[s, 0].mean()); cy.append(pts[s, 1].mean()); cr.append(np.median(r[s])); cu.append(a)
cu = np.array(cu)
uu = np.arange(cu[0], cu[-1], 0.5)
X = ndi.gaussian_filter1d(np.interp(uu, cu, cx), 9, mode="nearest")
Y = ndi.gaussian_filter1d(np.interp(uu, cu, cy), 9, mode="nearest")
RR = ndi.gaussian_filter1d(np.interp(uu, cu, cr), 30, mode="nearest")
print("puntos del eje: %d · largo del recorrido: %.0f px · semiancho: %.1f a %.1f px" % (len(pts), uu[-1] - uu[0], RR.min(), RR.max()))


def prolongar(X, Y, RR, al_inicio, largo=60.0):
    """Continúa la cinta más allá de lo medido, siguiendo la misma curva (misma curvatura que su último tramo)."""
    if al_inicio:
        ex, ey, er = prolongar(X[::-1], Y[::-1], RR[::-1], False, largo)
        return ex[::-1], ey[::-1], er[::-1]
    k = 40                                        # 20 px de recorrido para medir dirección y curvatura
    a1 = np.arctan2(Y[-1] - Y[-1 - k // 2], X[-1] - X[-1 - k // 2])
    a0 = np.arctan2(Y[-1 - k // 2] - Y[-1 - k], X[-1 - k // 2] - X[-1 - k])
    giro = (np.unwrap([a0, a1])[1] - a0) / (k / 2 * 0.5)      # radianes por píxel
    ex, ey, ang, x, y = [], [], a1 + giro * (k / 4 * 0.5), X[-1], Y[-1]
    for _ in np.arange(0.5, largo, 0.5):
        ang += giro * 0.5
        x += np.cos(ang) * 0.5; y += np.sin(ang) * 0.5
        ex.append(x); ey.append(y)
    return np.r_[X, ex], np.r_[Y, ey], np.r_[RR, np.full(len(ex), RR[-1])]


i_cola = int(np.argmin(np.abs(uu - acum[I_COLA])))
Xp, Yp, Rp = prolongar(X[:i_cola + 40], Y[:i_cola + 40], RR[:i_cola + 40], True, largo=22.0)          # extremo de la S → costado del anillo
Xc, Yc, Rc = prolongar(X[i_cola - 40:], Y[i_cola - 40:], RR[i_cola - 40:], False)         # costado del anillo → cola

MARGEN = 20
ancho, alto = (im.width + 2 * MARGEN) * R, (im.height + 2 * MARGEN) * R


def trazo(X, Y, RR):
    capa = Image.new("L", (ancho, alto), 0)
    d = ImageDraw.Draw(capa)
    for x, y, rr in zip(X, Y, RR):
        cx, cy, q = (x + MARGEN) * R, (y + MARGEN) * R, rr * R
        d.ellipse([cx - q, cy - q, cx + q, cy + q], fill=255)
    return capa, d


def borrar_mas_alla(d, corte, hacia, largo=60.0, extra=14.0):
    """Borra lo que queda más allá de la recta `corte`, del lado del vector `hacia`."""
    (x1, y1), (x2, y2) = corte
    vx, vy = x2 - x1, y2 - y1
    n = np.hypot(vx, vy); vx, vy = vx / n, vy / n
    hx, hy = hacia
    hn = np.hypot(hx, hy); hx, hy = hx / hn, hy / hn
    a, b = (x1 - vx * extra, y1 - vy * extra), (x2 + vx * extra, y2 + vy * extra)
    pol = [a, b, (b[0] + hx * largo, b[1] + hy * largo), (a[0] + hx * largo, a[1] + hy * largo)]
    d.polygon([((x + MARGEN) * R, (y + MARGEN) * R) for x, y in pol], fill=0)


principal, dp = trazo(Xp, Yp, Rp)
borrar_mas_alla(dp, CORTE_S, (1.0, 0.42))
cola, dc = trazo(Xc, Yc, Rc)
(x1, y1), (x2, y2) = CORTE_COLA
borrar_mas_alla(dc, CORTE_COLA, (y2 - y1, -(x2 - x1)), largo=90.0, extra=60.0)            # hacia la banda (derecha y arriba)
from PIL import ImageChops
todo = ImageChops.lighter(principal, cola)
caja = todo.getbbox()
lazo = todo.crop(caja).resize(((caja[2] - caja[0]) // 3, (caja[3] - caja[1]) // 3), Image.LANCZOS)
blanco = Image.new("RGBA", lazo.size, (255, 255, 255, 0))
blanco.putalpha(lazo)
blanco.save(SALIDA)
print("lazo:", blanco.size)

# control: silueta sola, y su contorno sobre el original
w = 1100
hh = round(w * lazo.height / lazo.width)
hoja = Image.new("RGB", (w + 60, hh * 2 + 90), (170, 98, 58))
hoja.paste((255, 255, 255), (30, 30), lazo.resize((w, hh), Image.LANCZOS))
grande = Image.new("RGB", (ancho, alto), (255, 255, 255))
grande.paste(im.resize((im.width * R, im.height * R), Image.LANCZOS), (MARGEN * R, MARGEN * R))
orig = grande.crop(caja).resize((w, hh), Image.LANCZOS)
from PIL import ImageFilter
borde = todo.crop(caja).resize((w, hh), Image.LANCZOS).filter(ImageFilter.FIND_EDGES).point(lambda v: 255 if v > 30 else 0)
orig.paste((0, 200, 255), (0, 0), borde)
hoja.paste(orig, (30, hh + 60))
hoja.save(CONTROL)
