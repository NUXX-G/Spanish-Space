"""
Monitor CRT de terminal (años 60-70), carcasa de plástico beige.

Coordenadas de la web: origen en la base, sobre la mesa, mirando a +Z.
La pantalla (la pone el código) mide 0,50 x 0,375 m, centrada a y=0,34, z=0,05,
con un abombamiento de 0,025 m. El frontal queda en z=0,075.
"""

import math

import bpy

import lib
from lib import box, cyl_z, loft, loop_y, loop_z, new_obj, rrect

SCR_Y = 0.34
FRONT_Z = 0.075


def _housing(m_body, m_bezel, m_inner):
    cy = SCR_Y
    loops = [
        (rrect(0.49, 0.365, 0.02, cy=cy), 0.0),
        (rrect(0.49, 0.365, 0.02, cy=cy), 0.050),
        (rrect(0.503, 0.378, 0.026, cy=cy), 0.066),
        (rrect(0.53, 0.405, 0.034, cy=cy), 0.0735),
        (rrect(0.545, 0.42, 0.04, cy=cy), FRONT_Z),
        (rrect(0.612, 0.532, 0.048, cy=cy), FRONT_Z),
        (rrect(0.636, 0.556, 0.058, cy=cy), FRONT_Z - 0.012),
        (rrect(0.64, 0.56, 0.06, cy=cy), FRONT_Z - 0.025),
        (rrect(0.64, 0.56, 0.06, cy=cy), -0.05),
        (rrect(0.626, 0.546, 0.06, cy=cy), -0.068),
        (rrect(0.575, 0.495, 0.07, cy=cy + 0.004), -0.10),
        (rrect(0.37, 0.31, 0.06, cy=cy + 0.03), -0.39),
        (rrect(0.34, 0.28, 0.05, cy=cy + 0.03), -0.415),
    ]
    mats = [2, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0]
    bm = loft([loop_z(p, z) for p, z in loops], mat_idx=mats)
    ob = new_obj("carcasa", bm, [m_body, m_bezel, m_inner], smooth=30)

    # rejilla de ventilación en la tapa superior (ranuras reales con booleana)
    cut = None
    for i in range(13):
        x = -0.21 + i * 0.035
        b = new_obj(f"_slot{i}", box(0.011, 0.03, 0.09, x, SCR_Y + 0.28, -0.0), smooth=0)
        if cut is None:
            cut = b
        else:
            mod = cut.modifiers.new("u", "BOOLEAN")
            mod.operation = "UNION"
            mod.object = b
            bpy.context.view_layer.objects.active = cut
            bpy.ops.object.modifier_apply(modifier="u")
            bpy.data.objects.remove(b)
    mod = ob.modifiers.new("vents", "BOOLEAN")
    mod.operation = "DIFFERENCE"
    mod.object = cut
    mod.solver = "EXACT"
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.modifier_apply(modifier="vents")
    bpy.data.objects.remove(cut)
    lib.bevel(ob, width=0.0015, segments=2, angle=40)
    return ob


def _knob(name, x, y, m_knob, m_mark):
    n = 30
    prof = []
    for i in range(n):
        a = 2 * math.pi * i / n
        r = 0.0135 if i % 2 == 0 else 0.0128
        prof.append((x + r * math.cos(a), y + r * math.sin(a)))
    inner = lib.circle(0.0105, n, x, y)
    rim = lib.circle(0.0142, n, x, y)
    z0 = FRONT_Z
    bm = loft(
        [
            loop_z(rim, z0),
            loop_z(rim, z0 + 0.003),
            loop_z(prof, z0 + 0.004),
            loop_z(prof, z0 + 0.019),
            loop_z(inner, z0 + 0.022),
        ]
    )
    k = new_obj(name, bm, m_knob, smooth=25)
    new_obj(name + "_marca", box(0.0016, 0.007, 0.001, x, y + 0.006, z0 + 0.0222), m_mark, smooth=0)
    return k


def _stand(m_stand):
    cz = -0.1
    loops = [
        (rrect(0.37, 0.31, 0.035, cy=cz), 0.0),
        (rrect(0.38, 0.32, 0.04, cy=cz), 0.006),
        (rrect(0.38, 0.32, 0.04, cy=cz), 0.034),
        (rrect(0.36, 0.30, 0.035, cy=cz), 0.042),
        (rrect(0.20, 0.17, 0.03, cy=cz), 0.046),
        (rrect(0.17, 0.14, 0.03, cy=cz), 0.064),
    ]
    bm = loft([loop_y([(x, z) for x, z in p], y) for p, y in loops])
    ob = new_obj("peana", bm, m_stand, smooth=30)
    lib.bevel(ob, 0.002, 2, 40)
    # tacos de goma
    return ob


def _cable(m_cable):
    pts = [(0.06, 0.25, -0.40), (0.07, 0.18, -0.47), (0.08, 0.04, -0.52), (0.1, 0.008, -0.62), (0.14, 0.008, -0.75)]
    cu = bpy.data.curves.new("cable", "CURVE")
    cu.dimensions = "3D"
    cu.bevel_depth = 0.0045
    cu.bevel_resolution = 3
    sp = cu.splines.new("NURBS")
    sp.points.add(len(pts) - 1)
    for p, (x, y, z) in zip(sp.points, pts):
        p.co = (x, y, z, 1)
    sp.order_u = 3
    sp.use_endpoint_u = True
    tmp = bpy.data.objects.new("cable_tmp", cu)
    bpy.context.scene.collection.objects.link(tmp)
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(tmp.evaluated_get(dg))
    bpy.data.objects.remove(tmp)
    me.transform(lib.A)
    return new_obj("cable", me, m_cable, smooth=60)


def build():
    m_body = lib.pbr("plastico", "#cbbf9f", rough=0.42, grime=0.45, edge_wear=0.3, wear_color="#ddd4bb", bump=0.06, bump_scale=420, color_var=0.035)
    m_bezel = lib.pbr("bisel", "#a99b7c", rough=0.5, grime=0.5, edge_wear=0.25, wear_color="#c4b898", bump=0.06, bump_scale=420)
    m_inner = lib.pbr("interior", "#0c0d0c", rough=0.85, grime=0.0, bump=0.0)
    m_knob = lib.pbr("mando", "#161616", rough=0.32, grime=0.2, bump=0.05)
    m_mark = lib.pbr("marca", "#e9e4d6", rough=0.5, grime=0.0, bump=0.0)
    m_badge = lib.pbr("chapa", "#d9d4c4", rough=0.38, metal=0.35, grime=0.2, bump=0.04, brushed=True)
    m_ink = lib.pbr("tinta", "#121212", rough=0.4, grime=0.0, bump=0.0)
    m_stand = lib.pbr("peana", "#3b413e", rough=0.48, grime=0.4, edge_wear=0.7, wear_color="#8d928e", bump=0.1)
    m_cable = lib.pbr("cable", "#141414", rough=0.55, grime=0.1, bump=0.05)
    m_led = lib.emissive("led", "#ffb444", 6.0)

    objs = [_housing(m_body, m_bezel, m_inner)]
    objs += [_knob("mando_brillo", 0.2, 0.1025, m_knob, m_mark), _knob("mando_contraste", 0.25, 0.1025, m_knob, m_mark)]
    objs += [o for o in bpy.data.objects if o.name.endswith("_marca")]
    # piloto de encendido
    led_ring = new_obj("piloto_aro", cyl_z(0.0065, 0.003, 20, FRONT_Z), m_badge, smooth=30)
    led = new_obj("piloto", lib.lathe([(0.0045, 0), (0.0042, 0.002), (0.002, 0.0038), (0.0, 0.0042)], 20), m_led, pos=(0.145, 0.1025, FRONT_Z + 0.002), rot=(math.pi / 2, 0, 0))
    led_ring.location = led_ring.location  # noqa
    lib.set_xform(led_ring, (0.145, 0.1025, 0))
    objs += [led_ring, led]
    # chapa de marca encima de la pantalla
    plate = new_obj("chapa", loft([loop_z(rrect(0.13, 0.026, 0.004, cx=-0.21, cy=0.567), FRONT_Z), loop_z(rrect(0.13, 0.026, 0.004, cx=-0.21, cy=0.567), FRONT_Z + 0.0025)]), m_badge, smooth=30)
    txt = lib.text_obj("chapa_texto", "SPACE Ñ  CK-OS", 0.0125, m_ink, pos=(-0.21, 0.5665, FRONT_Z + 0.0025))
    objs += [plate, txt, _stand(m_stand), _cable(m_cable)]

    lib.bake_atlas("monitor", objs, size=2048)
    lib.export("monitor")

    # sólo para la vista previa: pantalla encendida y mesa
    scr = new_obj("_pantalla", lib.extrude_xy(rrect(0.5, 0.375, 0.02), 0.001, 0.05), lib.emissive("fosforo", "#1d5a35", 1.5), pos=(0, SCR_Y, 0))
    mesa = new_obj("_mesa", box(1.4, 0.04, 1.0, 0, -0.02, 0), lib.pbr("mesa", "#cdbf9c", 0.6), smooth=0)
    lib.preview("monitor", (0.75, 0.62, 1.15), (0, 0.3, -0.05), lens=45)
