"""
Genera un modelo de la sala y lo exporta a blender/out/<nombre>.glb.

  Con ventana:   blender --factory-startup -P blender/build.py -- monitor
  Sin ventana:   blender -b --factory-startup -P blender/build.py -- monitor

Después, npm run models comprime blender/out/*.glb en public/models/.
"""

import importlib
import os
import sys
import traceback

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import bpy  # noqa: E402

import lib  # noqa: E402

name = sys.argv[sys.argv.index("--") + 1] if "--" in sys.argv else "monitor"
done = os.path.join(lib.OUT, f"{name}.done")
if os.path.exists(done):
    os.remove(done)

try:
    # "console-3" -> módulo assets.console, variante "3"
    base, _, variant = name.partition("-")
    mod = importlib.import_module(f"assets.{base}")
    lib.reset()
    mod.build(variant) if variant else mod.build()
    with open(done, "w", encoding="utf-8") as f:
        f.write("ok\n")
    lib.show_in_viewport()
except Exception:
    msg = traceback.format_exc()
    print(msg)
    with open(done, "w", encoding="utf-8") as f:
        f.write("error\n" + msg)
    if bpy.app.background:
        sys.exit(1)
