"""
Teclado de terminal: carcasa ('carcasa') y una tecla 1U ('tecla').

La tecla se exporta normalizada a un cubo unidad (x y z en [-0,5, 0,5], y en [0, 1])
para que src/three/Keyboard.tsx la instancie y la escale igual que la caja procedural.
Coordenadas de la carcasa: las del grupo del teclado en Computer.tsx (teclas en y=0,008).
"""

import math

import lib
from mathutils import Matrix
from lib import loft, loop_z, new_obj, rrect

U = 0.03
ROWS = [
    [1.25] + [1] * 10,
    [1] * 13 + [2],
    [1.5] + [1] * 12,
    [1.75] + [1] * 10 + [2.25],
    [2.25] + [1] * 10 + [2.25],
    [7],
]


def key_span():
    widths = [sum(r) for r in ROWS]
    max_w = max(widths)
    x0 = (-max_w / 2 - 1.8) * U
    x1 = (max_w / 2 - 1.3 + 3) * U  # flechas a la derecha
    return x0, x1


def _case(m_case, m_well):
    x0, x1 = key_span()
    cx = (x0 + x1) / 2
    w = (x1 - x0) + 0.05
    # perfil lateral (z, y): frente bajo, dorso alto (las teclas van en y=0,008)
    prof = [
        (0.205, -0.024),
        (0.207, -0.012),
        (0.200, 0.000),
        (0.188, 0.004),
        (-0.030, 0.006),
        (-0.042, 0.002),
        (-0.046, -0.010),
        (-0.044, -0.024),
    ]

    def ring(xx, inset=0.0):
        return [(xx, y - (inset if y > -0.02 else 0), z) for z, y in prof]

    # se extruye a lo largo de X con extremos redondeados (anillos encogidos)
    loops = []
    for t, ins in ((-1.0, 0.004), (-0.995, 0.001), (0.995, 0.001), (1.0, 0.004)):
        loops.append(ring(cx + t * w / 2, ins))
    bm = loft(loops)
    case = new_obj("carcasa", bm, m_case, smooth=35)
    lib.bevel(case, 0.004, 3, 30)

    # pozo oscuro donde van las teclas
    well = new_obj("carcasa_pozo", lib.flat_y(rrect(x1 - x0 + 0.012, 6.3 * U, 0.004, cx=cx, cy=2.6 * U), 0.0062), m_well)
    # placa de marca
    plate = new_obj("carcasa_chapa", loft([loop_z(rrect(0.07, 0.014, 0.003, cx=cx + w / 2 - 0.07, cy=0), 0), loop_z(rrect(0.07, 0.014, 0.003, cx=cx + w / 2 - 0.07, cy=0), 0.0015)]), m_well)
    lib.set_xform(plate, (0, 0.0045, 0.193), (-1.25, 0, 0))
    return [case, well, plate]


def _keycap(m_key):
    # tecla esculpida: base 1x1, techo más pequeño con un leve cóncavo
    loops = []
    steps = [
        (1.00, 1.00, 0.00, 0.10),
        (1.00, 1.00, 0.08, 0.10),
        (0.92, 0.90, 0.70, 0.16),
        (0.84, 0.80, 0.94, 0.20),
        (0.80, 0.76, 1.00, 0.22),
    ]
    for sx, sz, y, r in steps:
        pts = rrect(sx, sz, r * sx, seg=5)
        loops.append([(x, y, z) for x, z in pts])
    # cóncavo: anillo interior más bajo
    pts = rrect(0.62, 0.58, 0.16, seg=5)
    loops.append([(x, 0.965 + 0.02 * (abs(x) / 0.31) ** 2, z) for x, z in pts])
    bm = loft(loops, cap_start=True, cap_end=True)
    # se hornea a tamaño real y lejos de la carcasa; luego se normaliza
    bm.transform(Matrix.Diagonal((U, U, U, 1)))
    return new_obj("tecla", bm, m_key, pos=(1.0, 0, 0), smooth=50)


def build():
    m_case = lib.pbr("carcasa", "#a8987a", rough=0.5, grime=0.5, edge_wear=0.3, wear_color="#c9bc9c", bump=0.06, bump_scale=420)
    m_well = lib.pbr("pozo", "#2a2722", rough=0.6, grime=0.3, bump=0.05)
    m_key = lib.pbr("tecla", "#f4f0e6", rough=0.38, grime=0.25, edge_wear=0.0, bump=0.04, bump_scale=500, color_var=0.02)
    objs = _case(m_case, m_well) + [_keycap(m_key)]
    lib.bake_atlas("keyboard", objs, size=1024)
    key = next(o for o in objs if o.name == "tecla")
    key.data.transform(Matrix.Diagonal((1 / U, 1 / U, 1 / U, 1)))
    lib.set_xform(key)
    lib.export("keyboard")
    import bpy

    bpy.data.objects.remove(key)
    lib.preview("keyboard", (0.25, 0.3, 0.45), (0.0, 0.0, 0.08), lens=50)
