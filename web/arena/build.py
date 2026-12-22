#!/usr/bin/env python3
"""Prepare the files for the arena test fight in web/arena/build/ (ignored by Git).

  pip install bpy pillow pyoidn
  npm install three@0.180.0 @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions
  python3 scripts/download_assets.py --res 2k $(python3 web/arena/build.py --assets)
  python3 web/arena/build.py <Universal Animation Library .glb> <Universal Animation Library 2 .glb>

The two animation packs are CC0, by Quaternius; assets/FIGHTER.md has the links.
"""
import json
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ASSETS = ["antique_estoc", "kite_shield", "gravelly_sand", "medieval_blocks_03", "goegap"]
if "--assets" in sys.argv:
    print(" ".join(f"--id {a}" for a in ASSETS))
    sys.exit()
if len(sys.argv) != 3:
    raise SystemExit(__doc__)

sys.path.insert(0, str(HERE.parent / "storeroom"))
import build as room  # noqa: E402
import bpy  # noqa: E402
import numpy as np  # noqa: E402
from mathutils import Matrix  # noqa: E402
from PIL import Image  # noqa: E402

r, OUT = room.r, HERE / "build"
OUT.mkdir(exist_ok=True)
room.OUT = OUT
bpy.ops.wm.read_factory_settings(use_empty=True)


def gear(aid, name, keep):
    """One mesh per item, standing up, centred on its own middle."""
    for me in r.load(aid).values():
        o = bpy.data.objects.new(name, me)
        bpy.context.collection.objects.link(o)
        o.modifiers.new("d", "DECIMATE").ratio = keep
        room.PROPS.append(o)
    o = room.merge(room.PROPS, name)
    room.PROPS.clear()
    lo, hi = r.box([o.data])
    o.data.transform(Matrix.Translation(-(lo + hi) / 2))
    print(name, "size", [round(v, 3) for v in hi - lo], "triangles", sum(len(p.vertices) - 2 for p in o.data.polygons))
    return o


items = [gear("antique_estoc", "sword", .6), gear("kite_shield", "shield", .7)]
mats = {s.material for o in items for s in o.material_slots}
tex = {m.name: room.textures(m.name, False) for m in mats}
for aid in ("gravelly_sand", "medieval_blocks_03"):
    room.MAPS[aid] = r.maps(r.folder(aid), aid)
    tex[aid] = room.textures(aid, True)
for m in mats:
    m.node_tree.nodes.clear()
    a, b = m.node_tree.nodes.new("ShaderNodeOutputMaterial"), m.node_tree.nodes.new("ShaderNodeBsdfPrincipled")
    m.node_tree.links.new(b.outputs[0], a.inputs[0])
bpy.ops.object.select_all(action="DESELECT")
for o in items:
    o.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(OUT / "gear.glb"), use_selection=True, export_animations=False, export_yup=True)

im = bpy.data.images.load(str(next(r.folder("goegap").glob("*.exr"))))
px = np.empty(im.size[0] * im.size[1] * im.channels, np.float32)
im.pixels.foreach_get(px)
px = px.reshape(im.size[1], im.size[0], im.channels)[::-1, :, :3]
y, x = divmod(int(px.sum(-1).argmax()), px.shape[1])
sun = [round((x + .5) / px.shape[1], 4), round((y + .5) / px.shape[0], 4)]
v = np.clip(px * .8, 0, 1)
v = np.where(v <= .0031308, v * 12.92, 1.055 * v ** (1 / 2.4) - .055)
Image.fromarray((v * 255 + .5).astype(np.uint8)).resize((2048, 1024), Image.LANCZOS).save(OUT / "sky.webp", quality=86, method=6)

subprocess.run(["node", str(HERE / "fighter.mjs"), *sys.argv[1:], str(OUT)], check=True)
names = ["fighter.glb", "gear.glb", "moves.json", "sky.webp", *(f for t in tex.values() for f in t.values())]
(OUT / "arena.json").write_text(json.dumps({"materials": tex, "sun": sun, "files": names, "bytes": sum((OUT / f).stat().st_size for f in names)}))
print("done", sun, sum((OUT / f).stat().st_size for f in names) / 1e6, "MB")
