"""
Sala de control: suelo de losetas de vinilo, paredes con paneles acústicos y zócalo,
falso techo de placas con luminarias fluorescentes, fila delantera de consolas
(las pantallas y luces las pone el código), puerta con rótulo de salida, rejillas
de ventilación y extintor.

Medidas de src/three/Room.tsx: sala de 16 m de ancho, de z=-6,6 (pared de la pantalla)
a z=6,5, y 4,8 m de alto.
"""

import math

import bpy

import lib
from lib import box, loft, loop_z, new_obj, rrect

W, BACK, H, WALL_Z = 16.0, 6.5, 4.8, -6.6
TRENCH_X = [-3.8, -1.9, 0.0, 1.9, 3.8]
TRENCH_Z = -3.3
LIGHTS_Z = [-4.5, -1.5, 1.5]
LIGHTS_X = [-4.0, 0.0, 4.0]


def _floor_mat():
    """Losetas de vinilo de 30 cm alternas, con juntas y desgaste."""
    m = bpy.data.materials.new("suelo_proc")
    m.use_nodes = True
    nt = m.node_tree
    N, L = nt.nodes, nt.links
    bsdf = N["Principled BSDF"]
    tc = N.new("ShaderNodeTexCoord")
    br = N.new("ShaderNodeTexBrick")
    br.offset = 0.0
    br.squash = 1.0
    br.inputs["Scale"].default_value = 1.0
    br.inputs["Brick Width"].default_value = 0.3
    br.inputs["Row Height"].default_value = 0.3
    br.inputs["Mortar Size"].default_value = 0.0025
    br.inputs["Mortar Smooth"].default_value = 0.3
    br.inputs["Color1"].default_value = lib.hexcol("#2b3530")
    br.inputs["Color2"].default_value = lib.hexcol("#323d37")
    br.inputs["Mortar"].default_value = lib.hexcol("#151a17")
    L.new(tc.outputs["Object"], br.inputs["Vector"])
    nz = N.new("ShaderNodeTexNoise")
    nz.inputs["Scale"].default_value = 14
    nz.inputs["Detail"].default_value = 10
    L.new(tc.outputs["Object"], nz.inputs["Vector"])
    mix = N.new("ShaderNodeMix")
    mix.data_type = "RGBA"
    mix.blend_type = "OVERLAY"
    mix.inputs["Factor"].default_value = 0.35
    L.new(br.outputs["Color"], mix.inputs["A"])
    L.new(nz.outputs["Fac"], mix.inputs["B"])
    # motas del vinilo
    sp = N.new("ShaderNodeTexVoronoi")
    sp.inputs["Scale"].default_value = 260
    L.new(tc.outputs["Object"], sp.inputs["Vector"])
    ramp = N.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.0
    ramp.color_ramp.elements[1].position = 0.06
    ramp.color_ramp.elements[0].color = (0.55, 0.58, 0.54, 1)
    ramp.color_ramp.elements[1].color = (1, 1, 1, 1)
    L.new(sp.outputs["Distance"], ramp.inputs[0])
    mul = N.new("ShaderNodeMix")
    mul.data_type = "RGBA"
    mul.blend_type = "MULTIPLY"
    mul.inputs["Factor"].default_value = 0.6
    L.new(mix.outputs["Result"], mul.inputs["A"])
    L.new(ramp.outputs[0], mul.inputs["B"])
    L.new(mul.outputs["Result"], bsdf.inputs["Base Color"])
    # rugosidad: encerado con zonas mates
    rr = N.new("ShaderNodeMapRange")
    rr.inputs["To Min"].default_value = 0.22
    rr.inputs["To Max"].default_value = 0.55
    L.new(nz.outputs["Fac"], rr.inputs["Value"])
    L.new(rr.outputs["Result"], bsdf.inputs["Roughness"])
    bump = N.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.4
    L.new(br.outputs["Fac"], bump.inputs["Height"])
    L.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    return m


def _ceiling_mat():
    """Placas acústicas de 60 cm con perfil en T y perforaciones."""
    m = bpy.data.materials.new("techo_proc")
    m.use_nodes = True
    nt = m.node_tree
    N, L = nt.nodes, nt.links
    bsdf = N["Principled BSDF"]
    tc = N.new("ShaderNodeTexCoord")
    br = N.new("ShaderNodeTexBrick")
    br.offset = 0.0
    br.inputs["Scale"].default_value = 1.0
    br.inputs["Brick Width"].default_value = 0.6
    br.inputs["Row Height"].default_value = 0.6
    br.inputs["Mortar Size"].default_value = 0.012
    br.inputs["Color1"].default_value = lib.hexcol("#8a8a80")
    br.inputs["Color2"].default_value = lib.hexcol("#86867c")
    br.inputs["Mortar"].default_value = lib.hexcol("#b0b2ae")
    L.new(tc.outputs["Object"], br.inputs["Vector"])
    vo = N.new("ShaderNodeTexVoronoi")
    vo.inputs["Scale"].default_value = 90
    vo.inputs["Randomness"].default_value = 1.0
    L.new(tc.outputs["Object"], vo.inputs["Vector"])
    holes = N.new("ShaderNodeValToRGB")
    holes.color_ramp.elements[0].position = 0.0
    holes.color_ramp.elements[1].position = 0.08
    holes.color_ramp.elements[0].color = (0.35, 0.35, 0.33, 1)
    holes.color_ramp.elements[1].color = (1, 1, 1, 1)
    L.new(vo.outputs["Distance"], holes.inputs[0])
    mul = N.new("ShaderNodeMix")
    mul.data_type = "RGBA"
    mul.blend_type = "MULTIPLY"
    mul.inputs["Factor"].default_value = 1.0
    L.new(br.outputs["Color"], mul.inputs["A"])
    L.new(holes.outputs[0], mul.inputs["B"])
    L.new(mul.outputs["Result"], bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = 0.9
    bump = N.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.6
    L.new(br.outputs["Fac"], bump.inputs["Height"])
    L.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    return m


def _trench(x, m, objs):
    """Consola de la fila delantera (sin operador). Pantallas y luces: código."""
    g = []
    w, d = 1.5, 0.8
    body = new_obj(f"fila_{x}_armario", box(w, 0.7, d - 0.04, x, 0.37, TRENCH_Z - 0.02), m["paint"], smooth=0)
    lib.bevel(body, 0.006, 3, 30)
    g.append(body)
    g.append(new_obj(f"fila_{x}_zocalo", box(w - 0.02, 0.06, d - 0.1, x, 0.03, TRENCH_Z - 0.03), m["rubber"], smooth=0))
    top = new_obj(f"fila_{x}_tablero", box(w + 0.04, 0.04, d + 0.04, x, 0.74, TRENCH_Z), m["laminate"], smooth=0)
    lib.bevel(top, 0.003, 2, 30)
    g.append(top)
    trim = new_obj(f"fila_{x}_canto", box(w + 0.05, 0.045, 0.02, x, 0.74, TRENCH_Z + d / 2 + 0.02), m["alu"], smooth=0)
    lib.bevel(trim, 0.003, 2, 30)
    g.append(trim)
    # carcasa inclinada de las dos pantallas (como en Room.tsx: centro (0,1.05,-0.28) rot -0.25)
    hz = TRENCH_Z - 0.28
    hood = new_obj(f"fila_{x}_pantallas", box(1.4, 0.58, 0.22, 0, 0, 0), m["bakelite"], pos=(x, 1.05, hz), rot=(-0.25, 0, 0), smooth=0)
    lib.bevel(hood, 0.02, 4, 30)
    g.append(hood)
    for sx in (-0.38, 0.38):
        bez = loft([loop_z(rrect(0.44, 0.33, 0.02, cx=sx), 0.0), loop_z(rrect(0.5, 0.39, 0.035, cx=sx), 0.015)], cap_start=False, cap_end=False)
        g.append(new_obj(f"fila_{x}_bisel{sx}", bez, m["bakelite_dark"], pos=(x, 1.06, TRENCH_Z - 0.16 - 0.005), rot=(-0.25, 0, 0), smooth=30))
    # panel inclinado de luces (Room.tsx: (0,0.88,0.05) rot -1.1)
    pnl = new_obj(f"fila_{x}_panel", box(0.8, 0.14, 0.03, 0, 0, -0.018), m["panel"], pos=(x, 0.88, TRENCH_Z + 0.05), rot=(-1.1, 0, 0), smooth=0)
    lib.bevel(pnl, 0.004, 2, 30)
    g.append(pnl)
    objs += g


def build():
    m = {
        "paint": lib.pbr("esmalte", "#5b6145", rough=0.42, grime=0.55, edge_wear=0.5, wear_color="#8b8f86", bump=0.08, bump_scale=260, color_var=0.06),
        "laminate": lib.pbr("laminado", "#cdbf9c", rough=0.34, grime=0.3, bump=0.03, bump_scale=600, rough_var=0.18),
        "alu": lib.pbr("aluminio", "#c3c6c4", rough=0.3, metal=1.0, grime=0.3, bump=0.03, brushed=True),
        "bakelite": lib.pbr("baquelita", "#c9bd9c", rough=0.45, grime=0.45, edge_wear=0.3, wear_color="#ddd4bb", bump=0.05, bump_scale=420),
        "bakelite_dark": lib.pbr("baquelita_osc", "#a5977a", rough=0.5, grime=0.5, bump=0.05),
        "panel": lib.pbr("panel", "#373d3a", rough=0.5, grime=0.45, edge_wear=0.5, wear_color="#7e8580", bump=0.06),
        "rubber": lib.pbr("goma", "#151614", rough=0.8, grime=0.1, bump=0.05),
        "steel": lib.pbr("acero", "#9aa09d", rough=0.35, metal=1.0, grime=0.4, bump=0.03),
        "fixture": lib.pbr("luminaria", "#d8d8d2", rough=0.35, grime=0.3, bump=0.02),
        "door": lib.pbr("puerta", "#4a5040", rough=0.4, grime=0.5, edge_wear=0.5, wear_color="#8a8e84", bump=0.06),
        "red": lib.pbr("rojo", "#a8201a", rough=0.3, grime=0.3, edge_wear=0.2, bump=0.03),
        "grille": lib.pbr("rejilla", "#6f7570", rough=0.45, metal=0.6, grime=0.6, bump=0.03),
        "frame": lib.pbr("marco", "#2e322b", rough=0.5, metal=0.3, grime=0.3, edge_wear=0.3, bump=0.03),
    }
    tube = lib.emissive("tubo", "#fff3df", 7.0)
    exit_m = lib.emissive("salida", "#43ff7a", 4.0)

    # ── superficies con textura que se repite ──
    floor_m = lib.bake_tile("suelo", _floor_mat(), size_m=1.2, res=1024)
    ceil_m = lib.bake_tile("techo", _ceiling_mat(), size_m=1.2, res=1024)
    wall_m = lib.bake_tile("pared", lib.pbr("pintura", "#3b4136", rough=0.85, grime=0.0, bump=0.12, bump_scale=120, color_var=0.04), size_m=2.0, res=512)
    acoustic_m = lib.bake_tile("acustico", lib.pbr("tela", "#4e5444", rough=0.95, grime=0.0, bump=0.45, bump_scale=700, color_var=0.05), size_m=1.0, res=512)
    wainscot_m = lib.bake_tile("friso", lib.pbr("madera", "#4a3a28", rough=0.45, grime=0.0, bump=0.08, bump_scale=80, brushed=True, color_var=0.12), size_m=1.0, res=512)

    surf = []
    floor = new_obj("suelo", lib.flat_y([(-W / 2, WALL_Z), (W / 2, WALL_Z), (W / 2, BACK), (-W / 2, BACK)], 0.0), floor_m, smooth=0)
    surf.append((floor, 1.2))
    ceil = new_obj("techo", lib.flat_y([(-W / 2, WALL_Z), (W / 2, WALL_Z), (W / 2, BACK), (-W / 2, BACK)], H), ceil_m, smooth=0)
    ceil.data.flip_normals()
    surf.append((ceil, 1.2))
    for nm, bm in (
        ("pared_fondo", box(W, H, 0.1, 0, H / 2, WALL_Z - 0.05)),
        ("pared_trasera", box(W, H, 0.1, 0, H / 2, BACK + 0.05)),
        ("pared_izq", box(0.1, H, BACK - WALL_Z, -W / 2 - 0.05, H / 2, (BACK + WALL_Z) / 2)),
        ("pared_der", box(0.1, H, BACK - WALL_Z, W / 2 + 0.05, H / 2, (BACK + WALL_Z) / 2)),
    ):
        surf.append((new_obj(nm, bm, wall_m, smooth=0), 2.0))
    for ob, s in surf:
        lib.world_uv(ob, s)

    # paneles acústicos en marcos de aluminio (laterales) y friso de madera (fondo)
    props = []
    for s in (-1, 1):
        for i in range(11):
            z = WALL_Z + 0.6 + i * 1.12
            pn = new_obj(f"panel_ac_{s}_{i}", box(0.04, 2.2, 1.04, s * (W / 2 - 0.02), 1.2, z), acoustic_m, smooth=0)
            lib.bevel(pn, 0.01, 2, 30)
            lib.apply_modifiers([pn])
            lib.world_uv(pn, 1.0)
            fr = loft([loop_z(rrect(1.08, 2.24, 0.004), 0), loop_z(rrect(1.08, 2.24, 0.004), 0.03)], cap_start=False, cap_end=False)
            props.append(new_obj(f"panel_marco_{s}_{i}", fr, m["frame"], pos=(s * (W / 2 - 0.01), 1.2, z), rot=(0, -s * math.pi / 2, 0), smooth=0))
    for i in range(14):
        x = -W / 2 + 0.6 + i * 1.12
        pn = new_obj(f"friso_{i}", box(1.04, 1.6, 0.03, x, 0.9, WALL_Z + 0.015), wainscot_m, smooth=0)
        lib.bevel(pn, 0.006, 2, 30)
        lib.apply_modifiers([pn])
        lib.world_uv(pn, 1.0)
    rail = new_obj("friso_moldura", box(W, 0.05, 0.05, 0, 1.72, WALL_Z + 0.025), m["frame"], smooth=0)
    lib.bevel(rail, 0.008, 3, 30)
    props.append(rail)
    for s in (-1, 1):
        base = new_obj(f"rodapie{s}", box(0.03, 0.12, BACK - WALL_Z, s * (W / 2 - 0.015), 0.06, (BACK + WALL_Z) / 2), m["rubber"], smooth=0)
        props.append(base)

    # luminarias: carcasa, rejilla de lamas y dos tubos (emisivos, no se hornean)
    lights = []
    for z in LIGHTS_Z:
        for x in LIGHTS_X:
            hous = new_obj(f"luminaria_{x}_{z}", box(2.2, 0.07, 0.5, x, H - 0.035, z), m["fixture"], smooth=0)
            lib.bevel(hous, 0.006, 2, 30)
            props.append(hous)
            for k in range(-5, 6):
                props.append(new_obj(f"lama_{x}_{z}_{k}", box(0.004, 0.035, 0.46, x + k * 0.19, H - 0.088, z), m["fixture"], smooth=0))
            for tz in (-0.12, 0.12):
                lights.append(new_obj(f"tubo_{x}_{z}_{tz}", lib.limb_x(x - 1.0, x + 1.0, H - 0.07, z + tz, 0.016), tube, smooth=60))

    # fila delantera
    for x in TRENCH_X:
        _trench(x, m, props)

    # puerta con rótulo de salida en la pared izquierda
    dz = 4.2
    door = new_obj("puerta", box(0.06, 2.1, 1.0, -W / 2 + 0.03, 1.05, dz), m["door"], smooth=0)
    lib.bevel(door, 0.006, 2, 30)
    props.append(door)
    jamb = loft([loop_z(rrect(1.12, 2.2, 0.0, cy=1.1), 0), loop_z(rrect(1.12, 2.2, 0.0, cy=1.1), 0.07)], cap_start=False, cap_end=False)
    props.append(new_obj("puerta_marco", jamb, m["frame"], pos=(-W / 2 + 0.005, 0, dz), rot=(0, math.pi / 2, 0), smooth=0))
    handle = lib.limb_x(0, 0.12, 0, 0, 0.011)
    props.append(new_obj("puerta_tirador", handle, m["steel"], pos=(-W / 2 + 0.07, 1.0, dz - 0.38), rot=(0, math.pi / 2, 0), smooth=40))
    sign = new_obj("salida_caja", box(0.08, 0.16, 0.42, -W / 2 + 0.04, 2.45, dz), m["frame"], smooth=0)
    props.append(sign)
    lights.append(lib.text_obj("salida_texto", "SALIDA", 0.09, exit_m, pos=(-W / 2 + 0.081, 2.45, dz), rot=(0, math.pi / 2, 0), depth=0.002))

    # rejillas de ventilación en lo alto de la pared del fondo
    for s in (-1, 1):
        gx = s * 6.2
        props.append(new_obj(f"rejilla_marco{s}", box(1.2, 0.6, 0.04, gx, 4.1, WALL_Z + 0.02), m["grille"], smooth=0))
        for k in range(10):
            props.append(new_obj(f"rejilla_lama{s}_{k}", box(1.12, 0.012, 0.05, gx, 3.85 + k * 0.055, WALL_Z + 0.04), m["grille"], rot=(0.5, 0, 0), smooth=0))

    # extintor junto a la puerta
    ext = lib.lathe([(0.0, 0.0), (0.075, 0.0), (0.08, 0.02), (0.08, 0.5), (0.06, 0.56), (0.02, 0.58), (0.0, 0.58)], 32)
    props.append(new_obj("extintor", ext, m["red"], pos=(-W / 2 + 0.12, 0.35, dz + 0.9), smooth=40))
    props.append(new_obj("extintor_valvula", lib.cyl_y(0.018, 0.08, 16, 0.58), m["steel"], pos=(-W / 2 + 0.12, 0.35, dz + 0.9), smooth=30))

    lib.bake_atlas("room_props", props, size=2048, samples=32)
    lib.export("room")
    lib.preview("room", (0, 3.45, 5.9), (0, 1.6, -2.6), lens=32, world_strength=0.3)
