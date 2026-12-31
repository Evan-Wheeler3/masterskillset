#!/usr/bin/env python3
"""Prepare the museum's models and textures in web/museum/build/ (ignored by Git).

  pip install bpy pillow pyoidn        # plus Node.js, used to compact the mesh
  python3 scripts/download_assets.py --res 1k $(python3 web/museum/build.py --assets)
  python3 web/museum/build.py

Every exhibit becomes one mesh called prop_<kind>, standing on z = 0 and centred, facing -y in Blender (+z in three.js).
Materials are exported by name only; museum.json says which texture files each one uses.
"""
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
SURFACES = ["marble_01", "wood_floor_worn", "plastered_wall", "concrete_floor_worn_001"]
MODELS = ["marble_bust_01", "horse_statue_01", "lion_head", "cannon_01", "ship_pinnace", "treasure_chest", "kite_shield", "antique_estoc",
          "ornate_war_hammer", "Sofa_01", "ArmChair_01", "WoodenTable_01", "wooden_bookshelf_worn", "Television_01", "wooden_crate_02",
          "wooden_barrels_01", "Barrel_01", "security_camera_01", "metal_trash_can", "moon_rock_01", "cardboard_box_01", "propane_tank", "fire_hydrant"]
if "--assets" in sys.argv:
    print(" ".join(f"--id {a}" for a in SURFACES + MODELS))
    sys.exit()

sys.path.insert(0, str(HERE.parent / "storeroom"))
import build as room  # noqa: E402
import bpy  # noqa: E402
from mathutils import Matrix, Vector  # noqa: E402
from PIL import Image  # noqa: E402

r, OUT = room.r, HERE / "build"
r.RES, room.OUT = "1k", OUT
OUT.mkdir(exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
BUDGET = 4500  # triangles per exhibit

# kind: (asset, scale, plinth (width, depth, height) or None, degrees to turn, extra)
KINDS = {
    "bust": ("marble_bust_01", 1.35, (.46, .46, 1.0), 0, {}),
    "lion": ("lion_head", 1.5, (.56, .46, .85), 0, {}),
    "horse": ("horse_statue_01", 4.4, (.86, .5, .8), 0, {}),
    "moonrock": ("moon_rock_01", 3.2, (.8, .5, .85), 0, {}),
    "shield": ("kite_shield", 1.0, (.62, .4, .3), 0, {"sink": .06}),
    "sword": ("antique_estoc", 1.0, (.46, .46, .5), 0, {"flip": True, "sink": .25}),
    "hammer": ("ornate_war_hammer", 1.7, (.46, .46, .55), 0, {"sink": .06}),
    "ship": ("ship_pinnace", .052, (.62, 1.7, .4), 90, {}),
    "cannon": ("cannon_01", 1.0, None, 0, {"skip": ("ball",)}),
    "chest": ("treasure_chest", 1.15, None, 0, {}),
    "sofa": ("Sofa_01", 1.1, None, 0, {}),
    "armchair": ("ArmChair_01", 1.0, None, 0, {}),
    "table": ("WoodenTable_01", 1.0, None, 0, {}),
    "bookshelf": ("wooden_bookshelf_worn", 1.0, None, 0, {}),
    "television": ("Television_01", 1.15, (.62, .5, .5), 0, {"wood": True}),
    "crate": ("wooden_crate_02", 1.15, None, 0, {}),
    "cask": ("wooden_barrels_01", 1.0, None, 0, {"only": ("barrel01",)}),
    "barrel": ("Barrel_01", 1.0, None, 0, {}),
    "trash": ("metal_trash_can", 1.0, None, 0, {"skip": ("rust", "lid")}),
    "box": ("cardboard_box_01", 1.5, None, 0, {}),
    "propane": ("propane_tank", 1.3, None, 0, {}),
    "hydrant": ("fire_hydrant", 1.0, None, 0, {"skip": ("aged",)}),
    # not exhibits: used to dress the building
    "tv": ("Television_01", 1.0, None, 0, {}),
    "camera": ("security_camera_01", 1.4, None, 0, {}),
}


def plinth(w, d, h, wood):
    """A block with a base and a cap; its texture runs at two metres a tile."""
    me = bpy.data.meshes.new("plinth")
    v, f, uv = [], [], []
    for (x, y, z0, z1) in ((w + .08, d + .08, 0, .08), (w - .04, d - .04, .08, h - .05), (w, d, h - .05, h)):
        n = len(v)
        v += [(sx * x / 2, sy * y / 2, z) for z in (z0, z1) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        for q, (a, b) in (((0, 1, 5, 4), (0, 2)), ((1, 2, 6, 5), (1, 2)), ((2, 3, 7, 6), (0, 2)), ((3, 0, 4, 7), (1, 2)), ((4, 5, 6, 7), (0, 1)), ((3, 2, 1, 0), (0, 1))):
            f.append([n + i for i in q])
            uv += [(v[n + i][a] / 2, v[n + i][b] / 2) for i in q]
    me.from_pydata(v, [], f)
    lay = me.uv_layers.new(name="UVMap")
    for i, c in enumerate(uv):
        lay.data[i].uv = c
    name = "wood_floor_worn" if wood else "plastered_wall"
    me.materials.append(bpy.data.materials.get(name) or bpy.data.materials.new(name))
    o = bpy.data.objects.new("plinth", me)
    bpy.context.collection.objects.link(o)
    return o


def exhibit(kind, aid, scale, base, turn, extra):
    parts = {n: m for n, m in r.load(aid).items() if len(m.polygons) and not any(s in n for s in extra.get("skip", ()))
             and (not extra.get("only") or any(s in n for s in extra["only"]))}
    lo, hi = r.box(list(parts.values()))
    m = Matrix.Rotation(turn * 3.14159265 / 180, 4, "Z") @ Matrix.Scale(scale, 4) @ Matrix.Translation(-Vector(((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, lo.z)))
    if extra.get("flip"):
        m = Matrix.Translation((0, 0, (hi.z - lo.z) * scale)) @ Matrix.Rotation(3.14159265, 4, "Y") @ m
    m = Matrix.Translation((0, 0, (base[2] if base else 0) - extra.get("sink", 0))) @ m
    total = sum(len(me.polygons) and sum(len(p.vertices) - 2 for p in me.polygons) for me in parts.values())
    obs = []
    for n, me in parts.items():
        o = bpy.data.objects.new(n, me)
        o.matrix_world = m
        bpy.context.collection.objects.link(o)
        if total > BUDGET and len(me.polygons) > 60:
            o.modifiers.new("d", "DECIMATE").ratio = BUDGET / total
        obs.append(o)
    if base:
        b = plinth(*base, extra.get("wood"))
        if turn == 90:
            b.data.transform(Matrix.Rotation(3.14159265 / 2, 4, "Z"))
        obs.append(b)
    bpy.context.view_layer.update()
    o = room.merge(obs, "prop_" + kind)
    lo, hi = r.box([o.data])
    print(f"{kind:<11} {sum(len(p.vertices) - 2 for p in o.data.polygons):>6} triangles, size", [round(v, 2) for v in hi - lo])
    return o, [round(hi.x - lo.x, 3), round(hi.z - lo.z, 3), round(hi.y - lo.y, 3)]


made = {k: exhibit(k, *v) for k, v in KINDS.items()}
names = sorted({s.material.name for o, _ in made.values() for s in o.material_slots if s.material} | set(SURFACES))
tex = {}
for n in names:
    if n in SURFACES:
        room.MAPS[n] = r.maps(r.folder(n), n)
    if n not in room.MAPS:
        print("plain material:", n)
        continue
    tex[n] = room.textures(n, False)
    if n not in SURFACES:  # exhibits are only ever seen on small screens for now
        for kind, f in tex[n].items():
            Image.open(OUT / f).resize((512, 512), Image.LANCZOS).save(OUT / f, quality=84, method=6)
for m in {s.material for o, _ in made.values() for s in o.material_slots if s.material}:
    m.node_tree.nodes.clear()
    a, b = m.node_tree.nodes.new("ShaderNodeOutputMaterial"), m.node_tree.nodes.new("ShaderNodeBsdfPrincipled")
    m.node_tree.links.new(b.outputs[0], a.inputs[0])
bpy.ops.object.select_all(action="DESELECT")
for o, _ in made.values():
    o.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(OUT / "raw.glb"), use_selection=True, export_animations=False, export_yup=True)
room.pack()
art = []
for f in sorted((HERE.parent.parent / "demo").glob("*.jpg")):  # this repository's own renders hang on the walls as paintings
    art.append(f"art_{f.stem}.webp")
    Image.open(f).convert("RGB").resize((640, 360), Image.LANCZOS).save(OUT / art[-1], quality=80, method=6)
files = ["scene.glb", *art, *(f for t in tex.values() for f in t.values())]
size = sum((OUT / f).stat().st_size for f in files)
(OUT / "museum.json").write_text(json.dumps({"materials": tex, "art": art, "sizes": {k: s for k, (_, s) in made.items()}, "files": files, "bytes": size}))
print(len(files), "files,", round(size / 1e6, 1), "MB")
