"""
Operador sentado de espaldas (camisa blanca, corbata, cascos) en una silla giratoria.

Nodos que anima src/three/Operator.tsx (mismas posiciones que el maniquí procedural):
  torso       (0, 0.52, 0.04)            respira e inclina
    brazo_izq (-0.21, 0.42, 0) rot (1.22, 0, 0.1)    teclea (rotación X)
    brazo_der ( 0.21, 0.42, 0) rot (1.22, 0, -0.1)
    cabeza    (0, 0.58, 0)               gira y asiente
Origen: centro de la silla en el suelo; el operador mira hacia -Z (la mesa).
"""

import math

import bmesh
from mathutils import Matrix, Vector

import lib
from lib import empty, loft, new_obj


# ───────────────────────── primitivas orgánicas ─────────────────────────
def limb(path, radii, n=18, ratio=1.0, cap=True, side=None):
    """Tubo suave por una polilínea (coords three) con radio por punto y extremos redondeados."""
    P = [Vector(p) for p in path]
    rings = []

    def frame(t):
        ref = Vector(side) if side else (Vector((1, 0, 0)) if abs(t.x) < 0.9 else Vector((0, 1, 0)))
        x = (ref - t * ref.dot(t)).normalized()
        y = t.cross(x).normalized()
        return x, y

    def ring(c, t, r):
        x, y = frame(t)
        return [tuple(c + x * (r * math.cos(2 * math.pi * i / n)) + y * (r * ratio * math.sin(2 * math.pi * i / n))) for i in range(n)]

    tans = []
    for i in range(len(P)):
        a = P[max(0, i - 1)]
        b = P[min(len(P) - 1, i + 1)]
        tans.append((b - a).normalized())
    if cap:
        t0, r0 = tans[0], radii[0]
        for th in (80, 55, 25):
            rad = math.radians(th)
            rings.append(ring(P[0] - t0 * r0 * math.sin(rad), t0, r0 * math.cos(rad)))
    for c, t, r in zip(P, tans, radii):
        rings.append(ring(c, t, r))
    if cap:
        t1, r1 = tans[-1], radii[-1]
        for th in (25, 55, 80):
            rad = math.radians(th)
            rings.append(ring(P[-1] + t1 * r1 * math.sin(rad), t1, r1 * math.cos(rad)))
    return loft(rings)


def ellipsoid(c, r, seg=24, rings=16):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings, radius=1.0)
    bmesh.ops.scale(bm, vec=r, verts=bm.verts)
    bmesh.ops.translate(bm, vec=c, verts=bm.verts)
    return bm


def section_loft(sections, n=28):
    """Torso: secciones elípticas (y, rx, rz, dz) de abajo arriba."""
    loops = []
    for y, rx, rz, dz in sections:
        loops.append([(rx * math.cos(2 * math.pi * i / n), y, dz + rz * math.sin(2 * math.pi * i / n)) for i in range(n)])
    return loft(loops)


def smooth(ob, levels=1):
    lib.subsurf(ob, levels)
    return ob


# ───────────────────────── silla ─────────────────────────
def chair(m):
    parts = []
    # estrella de 5 radios con ruedas
    for i in range(5):
        a = 2 * math.pi * i / 5 + math.pi / 2
        d = Vector((math.cos(a), 0, math.sin(a)))
        p0 = Vector((0, 0.085, 0)) + d * 0.04
        p1 = Vector((0, 0.065, 0)) + d * 0.29
        parts.append(new_obj(f"silla_radio{i}", limb([p0, (p0 + p1) / 2, p1], [0.022, 0.017, 0.014], n=10, ratio=0.6, side=(0, 1, 0)), m["chrome"]))
        # rueda doble
        wc = Vector((0, 0.032, 0)) + d * 0.3
        fork = new_obj(f"silla_horquilla{i}", lib.cyl_y(0.012, 0.03, 12, 0.045), m["plastic"], pos=tuple(d * 0.3), smooth=30)
        parts.append(fork)
        side = Vector((-d.z, 0, d.x))
        for s in (-1, 1):
            c = wc + side * 0.011 * s
            wheel = limb([c - side * 0.007, c + side * 0.007], [0.028, 0.028], n=20, cap=False)
            parts.append(new_obj(f"silla_rueda{i}{s}", wheel, m["plastic"], smooth=30))
            cap1 = new_obj(f"silla_ruedatapa{i}{s}", limb([c - side * 0.0075, c + side * 0.0075], [0.012, 0.012], n=14), m["chrome"])
            parts.append(cap1)
    hub = new_obj("silla_cubo", lib.lathe([(0.0, 0.05), (0.05, 0.05), (0.055, 0.075), (0.045, 0.1), (0.0, 0.1)], 28), m["chrome"])
    parts.append(hub)
    # columna con fuelle
    bell = [(0.036 if k % 2 == 0 else 0.03, 0.1 + k * 0.012) for k in range(16)]
    parts.append(new_obj("silla_fuelle", lib.lathe([(0.0, 0.1)] + bell + [(0.0, bell[-1][1])], 28), m["plastic"]))
    parts.append(new_obj("silla_columna", lib.cyl_y(0.022, 0.15, 24, 0.29), m["chrome"], smooth=30))
    # mecanismo y asiento
    parts.append(new_obj("silla_mecanismo", lib.box(0.22, 0.04, 0.24, 0, 0.42, 0.0), m["metal"], smooth=0))
    seat_loops = []
    for y, w, d, r in ((0.425, 0.42, 0.40, 0.07), (0.44, 0.46, 0.44, 0.09), (0.47, 0.465, 0.445, 0.1), (0.488, 0.44, 0.42, 0.1), (0.494, 0.38, 0.36, 0.09)):
        pts = lib.rrect(w, d, r, seg=6)
        seat_loops.append([(x, y, z) for x, z in pts])
    seat = new_obj("silla_asiento", loft(seat_loops), m["vinyl"], smooth=60)
    parts.append(smooth(seat, 1))
    # respaldo con espina de acero
    spine = new_obj("silla_espina", limb([(0, 0.43, 0.15), (0, 0.45, 0.24), (0, 0.6, 0.27), (0, 0.72, 0.25)], [0.018, 0.018, 0.018, 0.018], n=10, ratio=0.4, side=(1, 0, 0)), m["chrome"])
    parts.append(spine)
    back_loops = []
    for z, w, h, r in ((0.29, 0.38, 0.36, 0.08), (0.275, 0.42, 0.40, 0.1), (0.245, 0.42, 0.40, 0.1), (0.232, 0.38, 0.36, 0.09)):
        pts = lib.rrect(w, h, r, seg=6, cy=0.82)
        back_loops.append([(x, y, z) for x, y in pts])
    back = new_obj("silla_respaldo", loft(back_loops), m["vinyl"], smooth=60, rot=(0.1, 0, 0))
    parts.append(smooth(back, 1))
    return parts


# ───────────────────────── cuerpo ─────────────────────────
def build():
    m = {
        "skin": lib.pbr("piel", "#c49a7c", rough=0.5, grime=0.05, bump=0.05, bump_scale=900, color_var=0.06),
        "hair": lib.pbr("pelo", "#2b2019", rough=0.5, grime=0.0, bump=0.6, bump_scale=300, brushed=True, color_var=0.08),
        "shirt": lib.pbr("camisa", "#ebe7dc", rough=0.82, grime=0.2, bump=0.35, bump_scale=60, color_var=0.03),
        "tie": lib.pbr("corbata", "#1f2a3a", rough=0.6, grime=0.0, bump=0.1, bump_scale=400),
        "trousers": lib.pbr("pantalon", "#2c2f34", rough=0.85, grime=0.15, bump=0.2, bump_scale=200),
        "shoes": lib.pbr("zapatos", "#14120f", rough=0.3, grime=0.2, edge_wear=0.2, wear_color="#3a3128", bump=0.05),
        "belt": lib.pbr("cinturon", "#1b1510", rough=0.4, grime=0.1, bump=0.1),
        "plastic": lib.pbr("plastico_negro", "#141414", rough=0.38, grime=0.2, bump=0.03),
        "metal": lib.pbr("metal", "#5b5f5d", rough=0.4, metal=1.0, grime=0.4, bump=0.03),
        "chrome": lib.pbr("cromo", "#d9d9d6", rough=0.12, metal=1.0, grime=0.25, bump=0.0, rough_var=0.05),
        "vinyl": lib.pbr("vinilo", "#3b3f37", rough=0.42, grime=0.35, edge_wear=0.25, wear_color="#5c6157", bump=0.12, bump_scale=350),
        "cushion": lib.pbr("almohadilla", "#1b1b1a", rough=0.7, grime=0.1, bump=0.1, bump_scale=400),
    }
    root = empty("operador")
    objs = chair(m)
    for o in objs:
        o.parent = root

    # pelvis y piernas
    pelvis = new_obj("pelvis", ellipsoid((0, 0.55, 0.05), (0.165, 0.085, 0.14)), m["trousers"], parent=root)
    objs.append(smooth(pelvis))
    belt = new_obj("cinturon", section_loft([(0.585, 0.158, 0.118, 0.04), (0.615, 0.156, 0.116, 0.04)]), m["belt"], parent=root)
    objs.append(belt)
    for s in (-1, 1):
        hip = (s * 0.095, 0.53, 0.02)
        knee = (s * 0.1, 0.53, -0.36)
        ankle = (s * 0.105, 0.1, -0.38)
        thigh = limb([hip, (s * 0.098, 0.535, -0.17), knee], [0.085, 0.075, 0.058], n=20)
        objs.append(smooth(new_obj(f"muslo{s}", thigh, m["trousers"], parent=root)))
        shin = limb([knee, (s * 0.103, 0.32, -0.372), ankle], [0.058, 0.05, 0.043], n=18)
        objs.append(smooth(new_obj(f"pierna{s}", shin, m["trousers"], parent=root)))
        shoe = limb([(s * 0.105, 0.045, -0.33), (s * 0.105, 0.04, -0.4), (s * 0.106, 0.035, -0.47)], [0.042, 0.044, 0.034], n=18, ratio=0.62, side=(1, 0, 0))
        objs.append(smooth(new_obj(f"zapato{s}", shoe, m["shoes"], parent=root)))

    # torso (pivote en la cadera)
    torso = empty("torso", root, pos=(0, 0.52, 0.04))
    body = section_loft(
        [
            (0.05, 0.150, 0.112, 0.0),
            (0.12, 0.142, 0.102, 0.0),
            (0.22, 0.150, 0.104, 0.0),
            (0.32, 0.170, 0.108, 0.005),
            (0.40, 0.188, 0.104, 0.01),
            (0.445, 0.196, 0.094, 0.012),
            (0.475, 0.170, 0.082, 0.012),
            (0.505, 0.105, 0.068, 0.01),
            (0.535, 0.058, 0.055, 0.005),
        ]
    )
    objs.append(smooth(new_obj("camisa", body, m["shirt"], parent=torso)))
    # cuello de la camisa y corbata (por delante, hacia la mesa)
    collar = limb([(0, 0.53, 0.0), (0, 0.56, 0.0)], [0.066, 0.064], n=24, cap=False)
    objs.append(new_obj("cuello_camisa", collar, m["shirt"], parent=torso))
    tie = limb([(0, 0.52, -0.072), (0, 0.42, -0.105), (0, 0.24, -0.108)], [0.016, 0.03, 0.034], n=12, ratio=0.15, side=(1, 0, 0))
    objs.append(new_obj("corbata", tie, m["tie"], parent=torso))

    # brazos: hombro arriba, codo, antebrazo hacia el teclado (pose pensada para rot X 1,22)
    d1 = Vector((0, -0.94, 0.34)).normalized()
    d2 = Vector((0, -0.905, -0.425)).normalized()
    for s, nm in ((-1, "brazo_izq"), (1, "brazo_der")):
        arm = empty(nm, torso, pos=(s * 0.21, 0.42, 0), rot=(1.22, 0, -s * 0.1))
        sh = Vector((0, 0, 0))
        el = sh + d1 * 0.29
        wr = el + d2 * 0.25
        sleeve = limb([sh, sh + d1 * 0.09, sh + d1 * 0.17], [0.062, 0.058, 0.054], n=20)
        objs.append(smooth(new_obj(f"{nm}_manga", sleeve, m["shirt"], parent=arm)))
        upper = limb([sh + d1 * 0.15, el], [0.044, 0.04], n=16)
        objs.append(smooth(new_obj(f"{nm}_biceps", upper, m["skin"], parent=arm)))
        fore = limb([el, el + d2 * 0.12, wr], [0.04, 0.036, 0.028], n=16, ratio=0.85, side=(1, 0, 0))
        objs.append(smooth(new_obj(f"{nm}_antebrazo", fore, m["skin"], parent=arm)))
        hand = limb([wr, wr + d2 * 0.06, wr + d2 * 0.12, wr + d2 * 0.16], [0.03, 0.042, 0.038, 0.022], n=16, ratio=0.4, side=(1, 0, 0))
        objs.append(smooth(new_obj(f"{nm}_mano", hand, m["skin"], parent=arm)))
        thumb = limb([wr + d2 * 0.04 + Vector((-s * 0.03, 0, 0)), wr + d2 * 0.09 + Vector((-s * 0.045, 0.008, 0))], [0.012, 0.01], n=10)
        objs.append(smooth(new_obj(f"{nm}_pulgar", thumb, m["skin"], parent=arm)))

    # cabeza (pivote en la base del cuello)
    head = empty("cabeza", torso, pos=(0, 0.58, 0))
    neck = limb([(0, -0.07, 0.005), (0, 0.0, 0.0), (0, 0.04, -0.005)], [0.054, 0.052, 0.05], n=20)
    objs.append(smooth(new_obj("cuello", neck, m["skin"], parent=head)))
    skull = ellipsoid((0, 0.1, 0.008), (0.077, 0.108, 0.096), 32, 20)
    objs.append(smooth(new_obj("craneo", skull, m["skin"], parent=head)))
    jaw = ellipsoid((0, 0.045, -0.035), (0.062, 0.05, 0.065), 24, 14)
    objs.append(smooth(new_obj("mandibula", jaw, m["skin"], parent=head)))
    nose = limb([(0, 0.1, -0.094), (0, 0.075, -0.108)], [0.011, 0.014], n=12)
    objs.append(smooth(new_obj("nariz", nose, m["skin"], parent=head)))
    for s in (-1, 1):
        ear = ellipsoid((s * 0.079, 0.095, 0.01), (0.012, 0.03, 0.02), 16, 10)
        objs.append(smooth(new_obj(f"oreja{s}", ear, m["skin"], parent=head)))
    # pelo: casquete que cubre arriba y detrás, recortado sobre frente y orejas
    hb = ellipsoid((0, 0.106, 0.012), (0.083, 0.114, 0.102), 36, 22)
    cut = [v for v in hb.verts if v.co.y < 0.095 + max(0.0, -v.co.z) * 0.55 - max(0.0, v.co.z) * 0.6 or (v.co.z < -0.06 and v.co.y < 0.17)]
    bmesh.ops.delete(hb, geom=cut, context="VERTS")
    bmesh.ops.solidify(hb, geom=hb.faces[:], thickness=0.006)
    objs.append(smooth(new_obj("pelo", hb, m["hair"], parent=head)))

    # cascos con micro
    band = [(math.cos(a) * 0.098, 0.1 + math.sin(a) * 0.118, 0.012) for a in [math.radians(t) for t in range(5, 176, 10)]]
    objs.append(new_obj("cascos_diadema", limb(band, [0.008] * len(band), n=10, ratio=0.35, side=(0, 0, 1)), m["metal"], parent=head))
    for s in (-1, 1):
        cup = limb([(s * 0.088, 0.09, 0.012), (s * 0.112, 0.09, 0.012)], [0.042, 0.038], n=24)
        objs.append(smooth(new_obj(f"cascos_auricular{s}", cup, m["plastic"], parent=head)))
        pad = limb([(s * 0.082, 0.09, 0.012), (s * 0.09, 0.09, 0.012)], [0.04, 0.041], n=24)
        objs.append(new_obj(f"cascos_almohadilla{s}", pad, m["cushion"], parent=head))
    boom = limb([(0.1, 0.07, 0.0), (0.09, 0.04, -0.05), (0.05, 0.03, -0.1), (0.022, 0.035, -0.115)], [0.004] * 4, n=8)
    objs.append(new_obj("cascos_micro", boom, m["metal"], parent=head))
    objs.append(new_obj("cascos_capsula", ellipsoid((0.018, 0.035, -0.118), (0.012, 0.01, 0.012)), m["cushion"], parent=head))
    cable = limb([(-0.11, 0.06, 0.02), (-0.1, -0.05, 0.06), (-0.08, -0.2, 0.1)], [0.003] * 3, n=6)
    objs.append(new_obj("cascos_cable", cable, m["plastic"], parent=head))

    lib.bake_atlas("operator", objs, size=2048)
    lib.export("operator")
    lib.preview("operator", (0.9, 1.4, 1.6), (0, 0.8, 0.0), lens=40)
