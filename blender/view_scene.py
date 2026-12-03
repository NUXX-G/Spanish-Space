"""
Abre en Blender (con ventana) la sala montada con los modelos generados.

  blender --factory-startup -P blender/view_scene.py

Coloca cada .glb de blender/out donde lo pone la web (src/three/layout.ts).
"""

import math
import os

import bpy

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "out")

# (archivo, posición x, y, z en la web, giro Y)
PLACES = [
    ("room.glb", (0, 0, 0), 0),
    ("console-3.glb", (-1.85, 0, 0), 0),
    ("console-2.glb", (1.85, 0, 0), 0),
    ("console-launch.glb", (0, 0, 0), 0),
    ("operator.glb", (-1.85, 0, 0.8), 0),
    ("operator.glb", (1.85, 0, 0.8), 0),
]
# monitores y teclados (computerTransform: 3 en flight, 2 en capcom)
for cx, n in ((-1.85, 3), (1.85, 2)):
    for i in range(n):
        off = (i - (n - 1) / 2) * 0.74
        PLACES.append(("monitor.glb", (cx + off, 0.74, -0.14 - abs(off) * 0.06), -off * 0.22))
# cohete a un lado, para verlo
PLACES.append(("rocket.glb", (-0.9, 0.0, 1.6), 0))


def load():
    for ob in list(bpy.data.objects):
        bpy.data.objects.remove(ob)
    for f, (x, y, z), ry in PLACES:
        path = os.path.join(OUT, f)
        if not os.path.exists(path):
            continue
        before = set(bpy.data.objects)
        bpy.ops.import_scene.gltf(filepath=path)
        new = [o for o in bpy.data.objects if o not in before and o.parent is None]
        for o in new:
            o.location = (o.location.x + x, o.location.y - z, o.location.z + y)
            o.rotation_euler.z += ry
    scn = bpy.context.scene
    scn.render.engine = "BLENDER_EEVEE"
    for win in bpy.context.window_manager.windows:
        for area in win.screen.areas:
            if area.type == "VIEW_3D":
                for sp in area.spaces:
                    if sp.type == "VIEW_3D":
                        sp.shading.type = "MATERIAL"
                        r3d = sp.region_3d
                        r3d.view_location = (0, 0, 1.0)
                        r3d.view_distance = 6.5
                        r3d.view_rotation = (
                            __import__("mathutils").Euler((math.radians(68), 0, 0)).to_quaternion()
                        )
    return None


bpy.app.timers.register(load, first_interval=1.5)
