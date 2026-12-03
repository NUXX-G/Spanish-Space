"""
Utilidades comunes para generar los modelos de la sala en Blender.

Convención: todo se modela en las coordenadas de la web (three.js): metros,
Y hacia arriba, +Z hacia el espectador. lib convierte a Blender (Z arriba) al crear
cada malla, y el exportador glTF (+Y up) lo deshace, así que las medidas del
código (src/three/layout.ts) se pueden copiar tal cual.
"""

import math
import os
import random

import bmesh
import bpy
import numpy as np
from mathutils import Euler, Matrix, Vector

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "blender", "out")
os.makedirs(OUT, exist_ok=True)

# three -> Blender: (x, y, z) -> (x, -z, y)  ==  rotación +90° en X
A = Matrix.Rotation(math.radians(90), 4, "X")
A_INV = A.inverted()


# ───────────────────────── escena ─────────────────────────
def reset():
    for ob in list(bpy.data.objects):
        bpy.data.objects.remove(ob)
    for c in (bpy.data.meshes, bpy.data.materials, bpy.data.images, bpy.data.node_groups, bpy.data.curves, bpy.data.cameras, bpy.data.lights, bpy.data.worlds):
        for b in list(c):
            c.remove(b)
    scn = bpy.context.scene
    scn.unit_settings.system = "METRIC"
    random.seed(7)


def three_matrix(pos=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1)):
    """Matriz local en coordenadas three (Euler XYZ de three = 'ZYX' de Blender)."""
    m = (
        Matrix.Translation(Vector(pos))
        @ Euler(rot, "ZYX").to_matrix().to_4x4()
        @ Matrix.Diagonal((*scale, 1))
    )
    return m


def set_xform(obj, pos=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1)):
    obj.matrix_basis = A @ three_matrix(pos, rot, scale) @ A_INV


def new_obj(name, bm_or_mesh, mat=None, parent=None, pos=(0, 0, 0), rot=(0, 0, 0), smooth=40):
    """Crea un objeto a partir de un bmesh con vértices en coordenadas three."""
    if isinstance(bm_or_mesh, bmesh.types.BMesh):
        bm_or_mesh.transform(A)
        me = bpy.data.meshes.new(name)
        bm_or_mesh.to_mesh(me)
        bm_or_mesh.free()
    else:
        me = bm_or_mesh
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    if mat:
        mats = mat if isinstance(mat, (list, tuple)) else [mat]
        for m in mats:
            me.materials.append(m)
    if parent:
        ob.parent = parent
    set_xform(ob, pos, rot)
    if smooth:
        for p in me.polygons:
            p.use_smooth = True
        me.set_sharp_from_angle(angle=math.radians(smooth))
    return ob


def empty(name, parent=None, pos=(0, 0, 0), rot=(0, 0, 0)):
    ob = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(ob)
    ob.empty_display_size = 0.05
    if parent:
        ob.parent = parent
    set_xform(ob, pos, rot)
    return ob


def bevel(ob, width=0.003, segments=3, angle=35, harden=True):
    m = ob.modifiers.new("bevel", "BEVEL")
    m.width = width
    m.segments = segments
    m.limit_method = "ANGLE"
    m.angle_limit = math.radians(angle)
    m.harden_normals = harden
    m.miter_outer = "MITER_ARC"
    return m


def subsurf(ob, levels=2):
    m = ob.modifiers.new("subsurf", "SUBSURF")
    m.levels = levels
    m.render_levels = levels
    return m


# ───────────────────────── geometría (coords three) ─────────────────────────
def rrect(w, h, r, seg=6, cx=0.0, cy=0.0):
    """Rectángulo redondeado (lista de (x, y), antihorario)."""
    r = max(0.0, min(r, w / 2 - 1e-5, h / 2 - 1e-5))
    pts = []
    corners = [(w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90), (-w / 2 + r, -h / 2 + r, 180), (w / 2 - r, -h / 2 + r, 270)]
    for x0, y0, a0 in corners:
        for i in range(seg + 1):
            a = math.radians(a0 + 90 * i / seg)
            pts.append((cx + x0 + r * math.cos(a), cy + y0 + r * math.sin(a)))
    return pts


def circle(r, n=32, cx=0.0, cy=0.0):
    return [(cx + r * math.cos(2 * math.pi * i / n), cy + r * math.sin(2 * math.pi * i / n)) for i in range(n)]


def loft(loops, cap_start=True, cap_end=True, mat_idx=None, close=True):
    """
    Une anillos de puntos 3D (mismo número de puntos) con quads.
    mat_idx: lista con el índice de material de cada tramo (len(loops)-1) o None.
    """
    bm = bmesh.new()
    rings = [[bm.verts.new(p) for p in loop] for loop in loops]
    n = len(loops[0])
    for k in range(len(rings) - 1):
        a, b = rings[k], rings[k + 1]
        for i in range(n if close else n - 1):
            j = (i + 1) % n
            f = bm.faces.new((a[i], a[j], b[j], b[i]))
            if mat_idx:
                f.material_index = mat_idx[k]
    if cap_start:
        f = bm.faces.new(list(reversed(rings[0])))
        if mat_idx:
            f.material_index = mat_idx[0]
    if cap_end:
        f = bm.faces.new(rings[-1])
        if mat_idx:
            f.material_index = mat_idx[-1]
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def loop_z(pts2d, z):
    """Anillo en el plano XY (three) a profundidad z."""
    return [(x, y, z) for x, y in pts2d]


def loop_y(pts2d, y):
    """Anillo horizontal (x, z) a altura y."""
    return [(x, y, z) for x, z in pts2d]


def lathe(profile, n=48):
    """Superficie de revolución alrededor del eje Y. profile: [(r, y)] de abajo arriba."""
    loops = [loop_y(circle(max(r, 1e-5), n), y) for r, y in profile]
    return loft(loops, cap_start=profile[0][0] > 1e-4, cap_end=profile[-1][0] > 1e-4)


def box(w, h, d, cx=0, cy=0, cz=0):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=(w, h, d), verts=bm.verts)
    bmesh.ops.translate(bm, vec=(cx, cy, cz), verts=bm.verts)
    return bm


def cyl_z(r, depth, n=32, z0=0.0, r2=None):
    """Cilindro con eje Z (three), de z0 a z0+depth."""
    return loft([loop_z(circle(r, n), z0), loop_z(circle(r2 if r2 is not None else r, n), z0 + depth)])


def cyl_y(r, h, n=32, y0=0.0, r2=None):
    return loft([loop_y(circle(r, n), y0), loop_y(circle(r2 if r2 is not None else r, n), y0 + h)])


def extrude_xy(pts2d, depth, z0=0.0):
    """Prisma de una silueta en el plano XY, extruida en Z."""
    return loft([loop_z(pts2d, z0), loop_z(pts2d, z0 + depth)])


def text_obj(name, body, size, mat, parent=None, pos=(0, 0, 0), rot=(0, 0, 0), depth=0.0006, align="CENTER"):
    cu = bpy.data.curves.new(name, "FONT")
    cu.body = body
    cu.size = size
    cu.extrude = depth
    cu.align_x = align
    cu.align_y = "CENTER"
    tmp = bpy.data.objects.new(name + "_tmp", cu)
    bpy.context.scene.collection.objects.link(tmp)
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(tmp.evaluated_get(dg))
    bpy.data.objects.remove(tmp)
    bpy.data.curves.remove(cu)
    me.transform(Matrix.Translation((0, 0, depth)))
    me.transform(A)
    return new_obj(name, me, mat, parent, pos, rot, smooth=0)


# ───────────────────────── materiales ─────────────────────────
def _nodes(mat):
    mat.use_nodes = True
    nt = mat.node_tree
    for n in list(nt.nodes):
        nt.nodes.remove(n)
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    nt.links.new(bsdf.outputs[0], out.inputs[0])
    return nt, bsdf


def hexcol(h, a=1.0):
    h = h.lstrip("#")
    srgb = [int(h[i : i + 2], 16) / 255 for i in (0, 2, 4)]
    lin = [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in srgb]
    return (*lin, a)


def pbr(
    name,
    color,
    rough=0.5,
    metal=0.0,
    grime=0.35,
    edge_wear=0.0,
    wear_color=None,
    bump=0.15,
    bump_scale=180.0,
    rough_var=0.12,
    color_var=0.05,
    brushed=False,
    emission=None,
    emission_strength=0.0,
):
    """
    Material procedural para hornear: color con variación, suciedad en recovecos
    (AO), desgaste en aristas (AO invertido), rugosidad variable y micro relieve.
    """
    mat = bpy.data.materials.new(name)
    nt, bsdf = _nodes(mat)
    L = nt.links
    N = nt.nodes

    tc = N.new("ShaderNodeTexCoord")
    mapping = N.new("ShaderNodeMapping")
    L.new(tc.outputs["Object"], mapping.inputs[0])
    if brushed:
        mapping.inputs["Scale"].default_value = (1, 1, 60)

    # variación de color a baja frecuencia
    n1 = N.new("ShaderNodeTexNoise")
    n1.inputs["Scale"].default_value = 9.0
    n1.inputs["Detail"].default_value = 6.0
    L.new(mapping.outputs[0], n1.inputs["Vector"])
    base = N.new("ShaderNodeRGB")
    base.outputs[0].default_value = hexcol(color)
    var = N.new("ShaderNodeMix")
    var.data_type = "RGBA"
    var.blend_type = "OVERLAY"
    var.inputs["Factor"].default_value = color_var * 4
    L.new(base.outputs[0], var.inputs["A"])
    L.new(n1.outputs["Fac"], var.inputs["B"])
    col = var.outputs["Result"]

    # desgaste en aristas
    if edge_wear > 0:
        aoe = N.new("ShaderNodeAmbientOcclusion")
        aoe.inside = True
        aoe.only_local = True
        aoe.samples = 16
        aoe.inputs["Distance"].default_value = 0.006
        ramp = N.new("ShaderNodeValToRGB")
        ramp.color_ramp.elements[0].position = 0.55
        ramp.color_ramp.elements[1].position = 0.9
        ramp.color_ramp.elements[0].color = (1, 1, 1, 1)
        ramp.color_ramp.elements[1].color = (0, 0, 0, 1)
        nw = N.new("ShaderNodeTexNoise")
        nw.inputs["Scale"].default_value = 60
        nw.inputs["Detail"].default_value = 8
        L.new(mapping.outputs[0], nw.inputs["Vector"])
        mul = N.new("ShaderNodeMath")
        mul.operation = "MULTIPLY"
        L.new(aoe.outputs["AO"], ramp.inputs[0])
        L.new(ramp.outputs[0], mul.inputs[0])
        L.new(nw.outputs["Fac"], mul.inputs[1])
        wmask = N.new("ShaderNodeMath")
        wmask.operation = "MULTIPLY"
        wmask.use_clamp = True
        L.new(mul.outputs[0], wmask.inputs[0])
        wmask.inputs[1].default_value = 2.2 * edge_wear
        wc = N.new("ShaderNodeRGB")
        wc.outputs[0].default_value = hexcol(wear_color or "#b8b2a2")
        wm = N.new("ShaderNodeMix")
        wm.data_type = "RGBA"
        L.new(wmask.outputs[0], wm.inputs["Factor"])
        L.new(col, wm.inputs["A"])
        L.new(wc.outputs[0], wm.inputs["B"])
        col = wm.outputs["Result"]

    # suciedad en recovecos
    if grime > 0:
        ao = N.new("ShaderNodeAmbientOcclusion")
        ao.samples = 16
        ao.inputs["Distance"].default_value = 0.05
        ng = N.new("ShaderNodeTexNoise")
        ng.inputs["Scale"].default_value = 25
        ng.inputs["Detail"].default_value = 10
        L.new(mapping.outputs[0], ng.inputs["Vector"])
        inv = N.new("ShaderNodeMath")
        inv.operation = "SUBTRACT"
        inv.inputs[0].default_value = 1.0
        L.new(ao.outputs["AO"], inv.inputs[1])
        gm = N.new("ShaderNodeMath")
        gm.operation = "MULTIPLY"
        gm.use_clamp = True
        L.new(inv.outputs[0], gm.inputs[0])
        gm.inputs[1].default_value = grime * 2.5
        gm2 = N.new("ShaderNodeMath")
        gm2.operation = "MULTIPLY"
        gm2.use_clamp = True
        L.new(gm.outputs[0], gm2.inputs[0])
        L.new(ng.outputs["Fac"], gm2.inputs[1])
        dirt = N.new("ShaderNodeMix")
        dirt.data_type = "RGBA"
        dirt.blend_type = "MULTIPLY"
        L.new(gm2.outputs[0], dirt.inputs["Factor"])
        L.new(col, dirt.inputs["A"])
        dirt.inputs["B"].default_value = hexcol("#4a4234")
        col = dirt.outputs["Result"]
    L.new(col, bsdf.inputs["Base Color"])

    # rugosidad variable
    nr = N.new("ShaderNodeTexNoise")
    nr.inputs["Scale"].default_value = 40
    nr.inputs["Detail"].default_value = 4
    L.new(mapping.outputs[0], nr.inputs["Vector"])
    rmap = N.new("ShaderNodeMapRange")
    rmap.inputs["To Min"].default_value = max(0.02, rough - rough_var)
    rmap.inputs["To Max"].default_value = min(1.0, rough + rough_var)
    L.new(nr.outputs["Fac"], rmap.inputs["Value"])
    L.new(rmap.outputs["Result"], bsdf.inputs["Roughness"])
    bsdf.inputs["Metallic"].default_value = metal

    # micro relieve
    if bump > 0:
        nb = N.new("ShaderNodeTexNoise")
        nb.inputs["Scale"].default_value = bump_scale
        nb.inputs["Detail"].default_value = 3
        L.new(mapping.outputs[0], nb.inputs["Vector"])
        b = N.new("ShaderNodeBump")
        b.inputs["Strength"].default_value = bump
        b.inputs["Distance"].default_value = 0.0005
        L.new(nb.outputs["Fac"], b.inputs["Height"])
        L.new(b.outputs["Normal"], bsdf.inputs["Normal"])

    if emission:
        bsdf.inputs["Emission Color"].default_value = hexcol(emission)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
        mat["nobake"] = True
    return mat


def emissive(name, color, strength=4.0):
    mat = bpy.data.materials.new(name)
    nt, bsdf = _nodes(mat)
    bsdf.inputs["Base Color"].default_value = hexcol(color)
    bsdf.inputs["Emission Color"].default_value = hexcol(color)
    bsdf.inputs["Emission Strength"].default_value = strength
    bsdf.inputs["Roughness"].default_value = 0.3
    mat["nobake"] = True
    return mat


def glass(name, color="#0b1510", rough=0.05):
    mat = bpy.data.materials.new(name)
    nt, bsdf = _nodes(mat)
    bsdf.inputs["Base Color"].default_value = hexcol(color)
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = 0.0
    mat["nobake"] = True
    return mat


# ───────────────────────── horneado ─────────────────────────
def _gpu():
    prefs = bpy.context.preferences.addons["cycles"].preferences
    for t in ("OPTIX", "CUDA"):
        try:
            prefs.compute_device_type = t
            prefs.get_devices()
            for d in prefs.devices:
                d.use = d.type == t
            return True
        except Exception:
            pass
    return False


def apply_modifiers(objs):
    for ob in objs:
        if ob.type != "MESH" or not ob.modifiers:
            continue
        bpy.context.view_layer.objects.active = ob
        for m in list(ob.modifiers):
            bpy.ops.object.modifier_apply(modifier=m.name)


def _select(objs, active=None):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = active or objs[0]


def _image(name, size, non_color=False):
    img = bpy.data.images.new(name, size, size, alpha=False, float_buffer=False)
    if non_color:
        img.colorspace_settings.name = "Non-Color"
    return img


def _set_target(mats, img):
    for m in mats:
        nt = m.node_tree
        node = nt.nodes.get("__bake__") or nt.nodes.new("ShaderNodeTexImage")
        node.name = "__bake__"
        node.image = img
        nt.nodes.active = node
        node.select = True


def _route_to_emission(mats, socket_name):
    """Conecta temporalmente una entrada del Principled a una emisión para hornearla."""
    saved = []
    for m in mats:
        nt = m.node_tree
        bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
        out = next(n for n in nt.nodes if n.type == "OUTPUT_MATERIAL")
        em = nt.nodes.new("ShaderNodeEmission")
        em.name = "__em__"
        sock = bsdf.inputs[socket_name]
        if sock.is_linked:
            nt.links.new(sock.links[0].from_socket, em.inputs["Color"])
        else:
            v = sock.default_value
            em.inputs["Color"].default_value = (v, v, v, 1) if isinstance(v, float) else tuple(v)
        surf_from = out.inputs["Surface"].links[0].from_socket
        nt.links.new(em.outputs[0], out.inputs["Surface"])
        saved.append((nt, surf_from, out, em))
    return saved


def _restore(saved):
    for nt, surf_from, out, em in saved:
        nt.links.new(surf_from, out.inputs["Surface"])
        nt.nodes.remove(em)


def _px(img):
    a = np.empty(img.size[0] * img.size[1] * 4, dtype=np.float32)
    img.pixels.foreach_get(a)
    return a.reshape(-1, 4)


def bake_atlas(name, objs, size=2048, samples=48, ao_strength=0.55, unwrap=True):
    """
    Hornea varios objetos a un único atlas PBR y les asigna el material resultante.
    Los materiales con la propiedad 'nobake' (emisivos, cristal) se conservan.
    Devuelve el material horneado.
    """
    scn = bpy.context.scene
    scn.render.engine = "CYCLES"
    if _gpu():
        scn.cycles.device = "GPU"
    scn.cycles.samples = samples
    scn.render.bake.margin = 6
    scn.render.bake.use_clear = True

    apply_modifiers(objs)
    objs = [o for o in objs if o.type == "MESH"]
    # sólo las caras con materiales horneables entran en el atlas
    bake_mats = sorted({m for o in objs for m in o.data.materials if m and not m.get("nobake")}, key=lambda m: m.name)

    bake_objs = [o for o in objs if any(m in bake_mats for m in o.data.materials)]
    # UVs compartidas
    _select(bake_objs)
    for o in bake_objs:
        if not o.data.uv_layers:
            o.data.uv_layers.new(name="UVMap")
    if unwrap:
        bpy.ops.object.mode_set(mode="EDIT")
        bpy.ops.mesh.select_all(action="SELECT")
        bpy.ops.uv.smart_project(angle_limit=math.radians(55), island_margin=0.002, area_weight=0.0, scale_to_bounds=False)
        bpy.ops.uv.pack_islands(margin=0.003, rotate=True)
        bpy.ops.object.mode_set(mode="OBJECT")

    _select(bake_objs)

    imgs = {}
    for ch, nc in (("col", False), ("rough", True), ("metal", True), ("nrm", True), ("ao", True)):
        imgs[ch] = _image(f"{name}_{ch}", size, nc)

    def run(kind, img, **kw):
        _set_target(bake_mats, img)
        bpy.ops.object.bake(type=kind, **kw)

    for ch, sock in (("col", "Base Color"), ("rough", "Roughness"), ("metal", "Metallic")):
        saved = _route_to_emission(bake_mats, sock)
        run("EMIT", imgs[ch])
        _restore(saved)
    run("NORMAL", imgs["nrm"], normal_space="TANGENT")
    scn.cycles.samples = max(samples, 96)
    run("AO", imgs["ao"])
    scn.cycles.samples = samples

    # combina: color con oclusión suave + ORM (R=AO, G=rugosidad, B=metal)
    col = _px(imgs["col"])
    ao = _px(imgs["ao"])[:, 0:1]
    col[:, :3] *= (1 - ao_strength) + ao_strength * ao
    final_col = _image(f"{name}_basecolor", size)
    final_col.pixels.foreach_set(col.ravel())
    orm = np.ones_like(col)
    orm[:, 0] = ao[:, 0]
    orm[:, 1] = _px(imgs["rough"])[:, 0]
    orm[:, 2] = _px(imgs["metal"])[:, 0]
    final_orm = _image(f"{name}_orm", size, True)
    final_orm.pixels.foreach_set(orm.ravel())
    for im in (final_col, final_orm, imgs["nrm"]):
        im.filepath_raw = os.path.join(OUT, f"{im.name}.png")
        im.file_format = "PNG"
        im.save()

    m = baked_material(name, final_col, final_orm, imgs["nrm"])
    for o in bake_objs:
        for i, slot in enumerate(o.material_slots):
            if slot.material in bake_mats:
                o.material_slots[i].material = m
    for bm in bake_mats:
        bpy.data.materials.remove(bm)
    return m


def _gltf_output_group():
    ng = bpy.data.node_groups.get("glTF Material Output")
    if ng:
        return ng
    ng = bpy.data.node_groups.new("glTF Material Output", "ShaderNodeTree")
    ng.interface.new_socket("Occlusion", in_out="INPUT", socket_type="NodeSocketFloat")
    return ng


def baked_material(name, col, orm, nrm):
    mat = bpy.data.materials.new(f"M_{name}")
    nt, bsdf = _nodes(mat)
    N, L = nt.nodes, nt.links
    tc = N.new("ShaderNodeTexImage")
    tc.image = col
    L.new(tc.outputs[0], bsdf.inputs["Base Color"])
    to = N.new("ShaderNodeTexImage")
    to.image = orm
    sep = N.new("ShaderNodeSeparateColor")
    L.new(to.outputs[0], sep.inputs[0])
    L.new(sep.outputs[1], bsdf.inputs["Roughness"])
    L.new(sep.outputs[2], bsdf.inputs["Metallic"])
    g = N.new("ShaderNodeGroup")
    g.node_tree = _gltf_output_group()
    L.new(sep.outputs[0], g.inputs[0])
    tn = N.new("ShaderNodeTexImage")
    tn.image = nrm
    nm = N.new("ShaderNodeNormalMap")
    L.new(tn.outputs[0], nm.inputs["Color"])
    L.new(nm.outputs[0], bsdf.inputs["Normal"])
    return mat


# ───────────────────────── exportar y previsualizar ─────────────────────────
def export(name, objs=None):
    path = os.path.join(OUT, f"{name}.glb")
    if objs is not None:
        _select(objs)
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format="GLB",
        use_selection=objs is not None,
        export_apply=True,
        export_yup=True,
        export_texcoords=True,
        export_normals=True,
        export_tangents=False,
        export_materials="EXPORT",
        export_image_format="AUTO",
        export_cameras=False,
        export_lights=False,
        export_extras=False,
    )
    print(f"[build] exportado {path}")
    return path


def preview(name, cam_pos, target, lens=50, size=(1280, 800), world_strength=0.8):
    """Render rápido en EEVEE para revisar el modelo (blender/out/<name>.png)."""
    scn = bpy.context.scene
    for eng in ("BLENDER_EEVEE", "BLENDER_EEVEE_NEXT"):
        try:
            scn.render.engine = eng
            break
        except TypeError:
            pass
    scn.render.resolution_x, scn.render.resolution_y = size
    scn.render.film_transparent = False
    try:
        scn.view_settings.view_transform = "AgX"
    except TypeError:
        pass
    w = bpy.data.worlds.new("preview")
    w.use_nodes = True
    bg = w.node_tree.nodes.get("Background")
    sky = w.node_tree.nodes.new("ShaderNodeTexGradient")
    ramp = w.node_tree.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].color = hexcol("#2a2c28")
    ramp.color_ramp.elements[1].color = hexcol("#d8d2c4")
    tc = w.node_tree.nodes.new("ShaderNodeTexCoord")
    sep = w.node_tree.nodes.new("ShaderNodeSeparateXYZ")
    w.node_tree.links.new(tc.outputs["Generated"], sep.inputs[0])
    w.node_tree.links.new(sep.outputs["Z"], ramp.inputs[0])
    w.node_tree.links.new(ramp.outputs[0], bg.inputs[0])
    bg.inputs[1].default_value = world_strength
    scn.world = w

    cam_data = bpy.data.cameras.new("cam")
    cam_data.lens = lens
    cam = bpy.data.objects.new("cam", cam_data)
    scn.collection.objects.link(cam)
    p = A @ Vector(cam_pos)
    t = A @ Vector(target)
    cam.location = p
    cam.rotation_euler = (t - p).to_track_quat("-Z", "Y").to_euler()
    scn.camera = cam

    key = bpy.data.lights.new("key", "AREA")
    key.energy = 120
    key.size = 1.5
    k = bpy.data.objects.new("key", key)
    scn.collection.objects.link(k)
    k.location = A @ Vector((cam_pos[0] + 1.5, cam_pos[1] + 1.5, cam_pos[2] + 0.5))
    k.rotation_euler = (t - k.location).to_track_quat("-Z", "Y").to_euler()

    scn.render.filepath = os.path.join(OUT, f"{name}.png")
    bpy.ops.render.render(write_still=True)
    # quita la cámara y luces de la escena para que no estorben al exportar de nuevo
    print(f"[build] preview {scn.render.filepath}")


def show_in_viewport():
    """En modo con ventana: sombreado de material y encuadre de todo."""
    if bpy.app.background:
        return

    def _do():
        for win in bpy.context.window_manager.windows:
            for area in win.screen.areas:
                if area.type == "VIEW_3D":
                    for sp in area.spaces:
                        if sp.type == "VIEW_3D":
                            sp.shading.type = "MATERIAL"
                    region = next(r for r in area.regions if r.type == "WINDOW")
                    with bpy.context.temp_override(window=win, area=area, region=region):
                        bpy.ops.view3d.view_all()
        return None

    bpy.app.timers.register(_do, first_interval=1.0)


def flat(pts2d, z=0.0):
    """Polígono plano en el plano XY (three) a profundidad z, mirando a +Z."""
    bm = bmesh.new()
    vs = [bm.verts.new((x, y, z)) for x, y in pts2d]
    bm.faces.new(vs)
    return bm


def flat_y(pts2d, y=0.0):
    """Polígono horizontal (x, z) a altura y, mirando hacia arriba."""
    bm = bmesh.new()
    vs = [bm.verts.new((x, y, z)) for x, z in reversed(pts2d)]
    f = bm.faces.new(vs)
    f.normal_update()
    if f.normal.y < 0:
        f.normal_flip()
    return bm


def bake_tile(name, mat, size_m=1.0, res=1024, samples=32):
    """
    Hornea un material procedural a una textura que se repite cada size_m metros.
    Devuelve el material horneado (aplícalo con world_uv sobre las superficies).
    """
    pts = [(0, 0), (size_m, 0), (size_m, size_m), (0, size_m)]
    plane = new_obj(f"_tile_{name}", flat(pts), mat, smooth=0)
    uv = plane.data.uv_layers.new(name="UVMap")
    for loop in plane.data.loops:
        co = plane.data.vertices[loop.vertex_index].co  # Blender: x, -z, y  -> plano XY three = X, Z(bl)
        uv.data[loop.index].uv = (co.x / size_m, co.z / size_m)
    m = bake_atlas(name, [plane], size=res, samples=samples, ao_strength=0.0, unwrap=False)
    bpy.data.objects.remove(plane)
    return m


def world_uv(ob, size_m=1.0, offset=(0.0, 0.0, 0.0)):
    """UV por proyección de caja en coordenadas de mundo (metros / size_m)."""
    me = ob.data
    uv = me.uv_layers.get("UVMap") or me.uv_layers.new(name="UVMap")
    mw = ob.matrix_world
    nm = mw.to_3x3().inverted().transposed()
    for p in me.polygons:
        n = (nm @ p.normal).normalized()
        ax = max(range(3), key=lambda i: abs(n[i]))
        for li in p.loop_indices:
            co = mw @ me.vertices[me.loops[li].vertex_index].co
            co = [co[i] + offset[i] for i in range(3)]
            if ax == 0:
                u, v = co[1], co[2]
            elif ax == 1:
                u, v = co[0], co[2]
            else:
                u, v = co[0], co[1]
            uv.data[li].uv = (u / size_m, v / size_m)


def face_uv(ob):
    """UV 0..1 por cara dominante del objeto (un panel = una textura completa)."""
    me = ob.data
    uv = me.uv_layers.get("UVMap") or me.uv_layers.new(name="UVMap")
    xs = [v.co for v in me.vertices]
    lo = [min(c[i] for c in xs) for i in range(3)]
    hi = [max(c[i] for c in xs) for i in range(3)]
    span = [max(hi[i] - lo[i], 1e-6) for i in range(3)]
    for p in me.polygons:
        ax = max(range(3), key=lambda i: abs(p.normal[i]))
        a, b = [(1, 2), (0, 2), (0, 1)][ax]
        for li in p.loop_indices:
            co = me.vertices[me.loops[li].vertex_index].co
            uv.data[li].uv = ((co[a] - lo[a]) / span[a], (co[b] - lo[b]) / span[b])


def limb_x(x0, x1, y, z, r, n=20):
    """Cilindro horizontal a lo largo de X (coords three)."""
    loops = [[(x, y + r * math.cos(2 * math.pi * i / n), z + r * math.sin(2 * math.pi * i / n)) for i in range(n)] for x in (x0, x1)]
    return loft(loops)
