"""
Mesa de consola de control (acero esmaltado oliva, tablero de laminado beige).

Variantes por ancho (las mismas fórmulas que src/three/Console.tsx):
  console-3       puesto de 3 ordenadores (2,72 m)
  console-2       puesto de 2 ordenadores (1,98 m)
  console-launch  consola central (1,10 m)
Origen: centro del puesto, en el suelo. Frente de la mesa en z=0,38, tablero a y=0,74.
"""

import math

import lib
from lib import box, loft, loop_z, new_obj, rrect

DESK_Y = 0.74
FRONT = 0.38
DEPTH = 0.95


def _width(variant):
    if variant == "launch":
        return 1.1
    n = int(variant)
    return max(1.6, n * 0.74 + 0.5)


def _side_profile_body():
    """Silueta lateral (z, y) del armario con hueco de zócalo."""
    zb = FRONT - DEPTH + 0.03
    return [
        (zb, 0.08),
        (FRONT - 0.07, 0.08),
        (FRONT - 0.07, 0.0),
        (FRONT - 0.045, 0.0),
        (FRONT - 0.045, 0.10),
        (FRONT - 0.035, 0.11),
        (FRONT - 0.035, DESK_Y - 0.045),
        (zb, DESK_Y - 0.045),
    ]


def _extrude_x(prof_zy, x0, x1):
    loops = [[(x, y, z) for z, y in prof_zy] for x in (x0, x1)]
    return loft(loops)


def build(variant="3"):
    w = _width(variant)
    zc = FRONT - DEPTH / 2

    paint = lib.pbr("esmalte", "#5b6145", rough=0.42, grime=0.55, edge_wear=0.55, wear_color="#8b8f86", bump=0.08, bump_scale=260, color_var=0.06)
    paint_dark = lib.pbr("esmalte_osc", "#3c402f", rough=0.55, grime=0.5, edge_wear=0.4, wear_color="#7d817a", bump=0.08)
    laminate = lib.pbr("laminado", "#cdbf9c", rough=0.34, grime=0.25, edge_wear=0.0, bump=0.03, bump_scale=600, rough_var=0.18, color_var=0.05)
    alu = lib.pbr("aluminio", "#c3c6c4", rough=0.3, metal=1.0, grime=0.3, bump=0.03, brushed=True)
    panel = lib.pbr("panel", "#373d3a", rough=0.5, grime=0.45, edge_wear=0.5, wear_color="#7e8580", bump=0.06)
    rubber = lib.pbr("goma", "#151614", rough=0.8, grime=0.1, bump=0.05)
    vent_m = lib.pbr("rejilla", "#1c1e1a", rough=0.6, grime=0.3, bump=0.0)

    objs = []
    # armario (una pieza con el hueco del zócalo)
    body = new_obj("armario", _extrude_x(_side_profile_body(), -w / 2, w / 2), paint, smooth=0)
    lib.bevel(body, 0.006, 3, 30)
    objs.append(body)
    # zócalo retranqueado
    kick = new_obj("zocalo", box(w - 0.01, 0.08, DEPTH - 0.14, 0, 0.04, zc - 0.02), rubber, smooth=0)
    lib.bevel(kick, 0.002, 1)
    objs.append(kick)

    # paneles frontales con juntas (tapas atornilladas) y rejillas
    n_pan = max(2, round(w / 0.55))
    pw = (w - 0.06) / n_pan
    for i in range(n_pan):
        x = -w / 2 + 0.03 + pw * (i + 0.5)
        p = new_obj(f"tapa{i}", box(pw - 0.012, 0.5, 0.012, x, 0.39, FRONT - 0.035 + 0.006), paint, smooth=0)
        lib.bevel(p, 0.004, 3, 30)
        objs.append(p)
        # rejilla de lamas en la parte baja de cada tapa
        for k in range(6):
            sl = new_obj(f"lama{i}_{k}", box(pw * 0.5, 0.006, 0.006, x, 0.2 + k * 0.016, FRONT - 0.035 + 0.013), vent_m, smooth=0)
            objs.append(sl)
        # tornillos
        for sx in (-1, 1):
            for sy in (-1, 1):
                s = new_obj(f"tornillo{i}_{sx}_{sy}", lib.cyl_z(0.005, 0.003, 12, FRONT - 0.035 + 0.012), alu, pos=(x + sx * (pw / 2 - 0.025), 0.39 + sy * 0.225, 0), smooth=30)
                objs.append(s)

    # tablero de laminado con canto de aluminio
    top = new_obj("tablero", loft([loop_z(rrect(w + 0.04, 0.04, 0.008, cy=DESK_Y - 0.02), z) for z in (zc - DEPTH / 2, zc + DEPTH / 2 - 0.012)]), laminate, smooth=0)
    lib.bevel(top, 0.002, 2, 30)
    objs.append(top)
    trim = new_obj("canto", loft([loop_z(rrect(w + 0.05, 0.046, 0.012, cy=DESK_Y - 0.02), z) for z in (FRONT - 0.014, FRONT + 0.01)]), alu, smooth=35)
    lib.bevel(trim, 0.002, 2, 30)
    objs.append(trim)

    # elevador trasero
    rz = zc - DEPTH / 2 + 0.07
    riser = new_obj("elevador", box(w, 0.84, 0.14, 0, DESK_Y + 0.42, rz), paint, smooth=0)
    lib.bevel(riser, 0.008, 3, 30)
    objs.append(riser)
    cap = new_obj("elevador_tapa", box(w + 0.02, 0.025, 0.17, 0, DESK_Y + 0.85, rz), paint_dark, smooth=0)
    lib.bevel(cap, 0.006, 3, 30)
    objs.append(cap)

    # panel inclinado de instrumentos (las luces y palancas las pone el código encima)
    py, pz = DESK_Y + 0.78, zc - DEPTH / 2 + 0.2
    pan = new_obj("panel", box(w, 0.2, 0.03, 0, 0, 0), panel, pos=(0, py, pz), rot=(-0.5, 0, 0), smooth=0)
    lib.bevel(pan, 0.005, 3, 30)
    objs.append(pan)
    frame = new_obj("panel_marco", loft([loop_z(rrect(w + 0.012, 0.212, 0.008), z) for z in (-0.02, 0.012)]), paint_dark, pos=(0, py, pz), rot=(-0.5, 0, 0), smooth=0)
    objs.append(frame)
    # soporte del panel (cuña bajo el panel hasta el elevador)
    wedge = new_obj("panel_cuna", _extrude_x([(rz + 0.07, py - 0.12), (pz + 0.02, py - 0.07), (rz + 0.07, py + 0.02)], -w / 2 + 0.01, w / 2 - 0.01), paint, smooth=0)
    objs.append(wedge)
    # líneas de rotulación en el panel (franjas de cinta Dymo)
    for i, x in enumerate((-w / 4, w / 4)):
        d = new_obj(f"dymo{i}", box(min(0.3, w / 4), 0.012, 0.002, x, -0.085, 0.016), rubber, pos=(0, py, pz), rot=(-0.5, 0, 0), smooth=0)
        objs.append(d)

    # laterales con faldón y patas niveladoras
    for s in (-1, 1):
        side = new_obj(f"lateral{s}", _extrude_x(_side_profile_body(), s * w / 2 - (0.012 if s > 0 else 0), s * w / 2 + (0.0 if s > 0 else 0.012)), paint_dark, smooth=0)
        lib.bevel(side, 0.004, 2, 30)
        objs.append(side)
        for z in (FRONT - 0.1, zc - DEPTH / 2 + 0.1):
            foot = new_obj(f"pata{s}{z:.2f}", lib.cyl_y(0.022, 0.012, 16, 0.0), rubber, pos=(s * (w / 2 - 0.05), 0, z), smooth=30)
            objs.append(foot)

    # pasacables en el tablero, detrás de los monitores
    for i, x in enumerate((-w / 3, w / 3)):
        g = new_obj(f"pasacables{i}", lib.cyl_y(0.03, 0.004, 24, DESK_Y), rubber, pos=(x, 0, zc - DEPTH / 2 + 0.2), smooth=30)
        objs.append(g)

    name = f"console-{variant}"
    lib.bake_atlas(name, objs, size=2048)
    lib.export(name)
    lib.preview(name, (w * 0.55, 1.9, 2.3), (0, 0.8, -0.1), lens=35)
