"""
Cohete V1 (mismas medidas que src/lib/rocketSpec.ts): cuerpo impreso en PETG,
bahía de aviónica, ojiva ojival, 4 aletas y tobera.

Cada pieza es un hijo directo de la escena con el nombre que usa el despiece del Hangar:
tobera, cuerpo, bahia-avionica, ojiva, aleta-1..4. Los detalles cuelgan de su pieza.
Origen: base del cuerpo en y=0, eje Y hacia arriba.
"""

import math

from mathutils import Vector

import lib
from lib import loft, loop_z, new_obj

BODY_R = 0.1


def ogive(r, y0, length, n=40):
    pts = []
    for i in range(n + 1):
        t = i / n
        rr = r * math.sqrt(max(0.0, 1 - t * t)) * (1 - 0.15 * t)
        pts.append((max(rr, 0.0), y0 + length * t))
    # punta redondeada
    pts[-1] = (0.0, y0 + length)
    pts[-2] = (pts[-2][0] * 0.8, pts[-2][1])
    return pts


def fin_shape():
    # contorno (radio, y) de rocketSpec con bordes redondeados: se extruye y se bisela
    return [(0.1, 0.36), (0.27, 0.16), (0.27, 0.02), (0.1, 0.04)]


def build():
    white = lib.pbr("petg_blanco", "#ece8de", rough=0.35, grime=0.25, edge_wear=0.15, wear_color="#d6d0c2", bump=0.05, bump_scale=500, color_var=0.03)
    red = lib.pbr("petg_rojo", "#b8281a", rough=0.32, grime=0.25, edge_wear=0.25, wear_color="#d2563f", bump=0.05, bump_scale=500, color_var=0.04)
    black = lib.pbr("petg_negro", "#1a1a1a", rough=0.4, grime=0.2, bump=0.04)
    alu = lib.pbr("aluminio", "#a9acae", rough=0.28, metal=1.0, grime=0.35, bump=0.03, brushed=True)
    graphite = lib.pbr("grafito", "#2c2c2e", rough=0.55, metal=0.3, grime=0.6, bump=0.15)
    steel = lib.pbr("acero", "#8c9092", rough=0.3, metal=1.0, grime=0.2, bump=0.0)
    decal = lib.pbr("vinilo", "#141414", rough=0.45, grime=0.0, bump=0.0)

    objs = []
    # cuerpo: tubo con juntas de impresión cada 0,25 m
    body_prof = [(0.096, 0.04), (0.1, 0.045)]
    for k in range(1, 4):
        y = 0.04 + 0.25 * k
        body_prof += [(0.1, y - 0.003), (0.0985, y), (0.1, y + 0.003)]
    body_prof += [(0.1, 1.035), (0.098, 1.04), (0.0, 1.04)]
    body = new_obj("cuerpo", lib.lathe([(0.0, 0.04)] + body_prof, 64), white, smooth=40)
    objs.append(body)
    # guías de raíl y rótulo
    for i, y in enumerate((0.25, 0.85)):
        rb = new_obj(f"cuerpo_guia{i}", lib.lathe([(0.0, 0.0), (0.009, 0.0), (0.009, 0.004), (0.005, 0.006), (0.005, 0.011), (0.011, 0.012), (0.011, 0.016), (0.0, 0.017)], 24), black, parent=body, pos=(0, y, -BODY_R + 0.001), rot=(-math.pi / 2, 0, 0))
        objs.append(rb)
    # rótulo vertical en el costado +X, leyéndose de abajo arriba
    txt = lib.text_obj("cuerpo_rotulo", "SPACE Ñ", 0.04, decal, parent=body, pos=(BODY_R - 0.0008, 0.62, 0), rot=(0, math.pi / 2, math.pi / 2), depth=0.0012)
    objs.append(txt)

    # bahía de aviónica con tornillos y puertos estáticos
    bay = new_obj("bahia-avionica", lib.lathe([(0.0, 1.04), (0.101, 1.04), (0.103, 1.043), (0.103, 1.197), (0.101, 1.2), (0.0, 1.2)], 64), black, smooth=40)
    objs.append(bay)
    for i in range(4):
        a = 2 * math.pi * i / 4 + math.pi / 4
        d = Vector((math.cos(a), 0, math.sin(a)))
        for y in (1.06, 1.18):
            s = new_obj(f"bahia_tornillo{i}_{y}", lib.lathe([(0.0, 0.0), (0.0045, 0.0), (0.0045, 0.0012), (0.003, 0.0022), (0.0, 0.0025)], 16), steel, parent=bay)
            pos = d * 0.1028
            lib.set_xform(s, (pos.x, y, pos.z), (0, -a, -math.pi / 2))
            objs.append(s)
    for i, a in enumerate((0.0, math.pi)):
        d = Vector((math.cos(a), 0, math.sin(a)))
        port = new_obj(f"bahia_puerto{i}", lib.cyl_z(0.0035, 0.002, 12, 0.0), steel, parent=bay)
        lib.set_xform(port, (d.x * 0.1025, 1.12, d.z * 0.1025), (0, math.pi / 2 - a, 0))
        objs.append(port)

    # ojiva con hombro
    nose = new_obj("ojiva", lib.lathe([(0.0, 1.2), (0.1, 1.2)] + ogive(0.1, 1.2, 0.44)[1:], 64), red, smooth=50)
    objs.append(nose)

    # tobera y retén del motor
    noz_prof = [(0.0, 0.04), (0.06, 0.04), (0.062, 0.03), (0.058, 0.0), (0.05, -0.02), (0.042, -0.035), (0.046, -0.06), (0.062, -0.095), (0.072, -0.11), (0.066, -0.112), (0.055, -0.098), (0.036, -0.05), (0.03, -0.035), (0.0, -0.035)]
    noz = new_obj("tobera", lib.lathe(noz_prof, 48), graphite, smooth=35)
    objs.append(noz)
    ret = new_obj("tobera_reten", lib.lathe([(0.064, 0.0), (0.09, 0.0), (0.094, 0.006), (0.094, 0.03), (0.09, 0.036), (0.064, 0.036)], 48), alu, parent=noz, smooth=35)
    objs.append(ret)

    # aletas con canto redondeado
    for i in range(4):
        a = (i / 4) * 2 * math.pi + math.pi / 4
        bm = lib.extrude_xy(fin_shape(), 0.01, -0.005)
        fin = new_obj(f"aleta-{i + 1}", bm, red, rot=(0, -a, 0), smooth=40)
        lib.bevel(fin, 0.0045, 4, 60)
        objs.append(fin)
        # filete de unión al cuerpo
        for zz in (-0.005, 0.005):
            fil = new_obj(f"aleta-{i + 1}_filete{zz}", lib.cyl_y(0.005, 0.29, 12, 0.055), white, parent=fin, pos=(0.1, 0, zz))
            objs.append(fil)

    lib.bake_atlas("rocket", objs, size=2048)
    lib.export("rocket")
    lib.preview("rocket", (1.4, 1.2, 1.9), (0, 0.78, 0), lens=40)
