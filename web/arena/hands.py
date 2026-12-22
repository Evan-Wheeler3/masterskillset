#!/usr/bin/env python3
"""Your own arms: the Roman's, with the fingers closed round a grip, and his laced leather wrist guards.

  python3 assets/download_fighters.py
  python3 web/arena/hands.py            # --look draws pictures to build/hand_N.png and writes nothing else

Run after armory.py. Writes hands.glb and its textures. Each arm is stored as seen from what it holds: the middle of the
grip is the origin, x runs from the wrist to the knuckles, y to the thumb's side, and the palm faces -z (right) or +z (left).
arms.js bends them at the wrist and elbow.
"""
import json, math, sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import bpy  # noqa: E402
import numpy as np  # noqa: E402
from mathutils import Matrix, Vector  # noqa: E402
from PIL import Image, ImageFilter  # noqa: E402

from meshes import export  # noqa: E402
from poses import aim  # noqa: E402
import skin as art  # noqa: E402

OUT, SRC, LOOK = HERE / "build", HERE.parent.parent / "downloads" / "fighters", "--look" in sys.argv
RADIUS = .0185  # of the grip
CURL = {"index": (58, 80, 42), "middle": (66, 82, 44), "ring": (70, 82, 46), "pinky": (74, 80, 46)}

bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=str(SRC / "roman_andywoodhead.glb")); bpy.context.view_layer.update()
arm = next(o for o in bpy.data.objects if o.type == "ARMATURE"); W = arm.matrix_world
name = lambda n: next(b.name for b in arm.pose.bones if b.name.rsplit("_", 1)[0] == n)
at = lambda n: W @ arm.pose.bones[name(n)].head


def bend(n, axis, deg):
    p = arm.pose.bones[name(n)]; m = W @ p.matrix; t = Matrix.Translation(m.translation)
    p.matrix = W.inverted() @ t @ Matrix.Rotation(math.radians(deg), 4, axis) @ t.inverted() @ m; bpy.context.view_layer.update()


INFO, FRAMES, JOINTS = {}, {}, {}
for s, sx in (("r", -1), ("l", 1)):
    along = (at(f"middle_01_{s}") - at(f"hand_{s}")).normalized(); thumb = at(f"index_01_{s}") - at(f"pinky_01_{s}"); thumb = (thumb - along * thumb.dot(along)).normalized(); palm = (thumb.cross(along) * -sx).normalized()
    knuckles = sum((at(f"{f}_01_{s}") for f in CURL), Vector()) / 4; print(s, "along", along, "thumb", thumb, "palm", palm)
    grip = knuckles - along * .004 + palm * (RADIUS + .014); rest = {n: at(f"{b}_{s}") for n, b in (("wrist", "hand"), ("elbow", "lowerarm"), ("shoulder", "upperarm"))}
    for f, angles in CURL.items():
        for i, d in enumerate(angles): bend(f"{f}_0{i + 1}_{s}", thumb * -sx, d)
    mix = lambda a, b, c: along * a + thumb * b + palm * c
    aim(arm, name(f"thumb_01_{s}"), mix(.5, .34, .8)); aim(arm, name(f"thumb_02_{s}"), mix(.93, -.02, .36)); bend(f"thumb_03_{s}", thumb * -sx, -34)
    JOINTS[s] = [(at(f"{f}_0{i}_{s}"), (at(f"{f}_0{i}_{s}") - at(f"{f}_0{i - 1}_{s}")).normalized()) for f in CURL for i in (2, 3)]
    F = Matrix((along, thumb, palm * sx)).to_4x4() @ Matrix.Translation(-grip); FRAMES[s] = F; INFO[s] = {n: [round(c, 4) for c in F @ v] for n, v in rest.items()}
print(INFO)

dg = bpy.context.evaluated_depsgraph_get(); parts = {}
for o in [o for o in bpy.data.objects if o.type == "MESH" and o.data.materials and o.data.materials[0].name in ("New_arms", "Wrist_guard1")]:
    for s in "rl":
        me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg); me.transform(o.matrix_world)
        import bmesh
        side = -1 if s == "r" else 1; bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.x * side < .2], context="VERTS"); bm.to_mesh(me); bm.free(); me.transform(FRAMES[s])
        n = f"{'skin' if o.data.materials[0].name == 'New_arms' else 'guard'}_{s}"; parts[n] = bpy.data.objects.new(n, me); print(n, len(me.vertices), "points", sum(len(p.vertices) - 2 for p in me.polygons), "triangles", [l.name for l in me.uv_layers])
pics = {}
for o in parts.values():
    m = o.data.materials[0]
    if m.name in pics: continue
    b = m.node_tree.nodes["Principled BSDF"]; print(m.name, [(i.name, i.links[0].from_node.type, i.links[0].from_socket.name) for i in b.inputs if i.is_linked], [round(b.inputs[k].default_value, 2) for k in ("Metallic", "Roughness")])
    def image(sock):
        n = b.inputs[sock].links[0].from_node if b.inputs[sock].is_linked else None
        while n and n.type != "TEX_IMAGE": n = next((l.links[0].from_node for l in n.inputs if l.is_linked), None)
        return n and n.image
    pics[m.name] = {"b": image("Base Color"), "n": image("Normal"), "a": image("Roughness")}
print({k: {a: i and (i.name, tuple(i.size)) for a, i in v.items()} for k, v in pics.items()})
for o in list(bpy.data.objects):
    if o not in parts.values(): bpy.data.objects.remove(o)
for o in parts.values(): bpy.context.collection.objects.link(o)

if LOOK:
    S = bpy.context.scene; S.render.engine = "CYCLES"; S.cycles.samples = 16; S.cycles.use_denoising = True; S.world = bpy.data.worlds.new("w"); S.world.use_nodes = True; S.world.node_tree.nodes["Background"].inputs[1].default_value = .8; S.world.node_tree.nodes["Background"].inputs[0].default_value = (.6, .7, .9, 1)
    l = bpy.data.objects.new("l", bpy.data.lights.new("l", "SUN")); l.data.energy = 3; l.rotation_euler = (-.7, .5, 0); S.collection.objects.link(l)
    bpy.ops.mesh.primitive_cylinder_add(radius=RADIUS, depth=.3, rotation=(math.pi / 2, 0, 0)); rod = bpy.context.object; mt = bpy.data.materials.new("rod"); mt.use_nodes = True; mt.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (.05, .12, .05, 1); rod.data.materials.append(mt)
    c = bpy.data.objects.new("c", bpy.data.cameras.new("c")); S.collection.objects.link(c); S.camera = c; c.data.lens = 60; S.render.resolution_x = S.render.resolution_y = 520
    for i, (hide, at_) in enumerate((("l", (-.5, .3, .25)), ("l", (-.05, .25, -.5)), ("l", (.5, .15, -.1)), ("l", (-.1, .1, .55)), ("r", (-.05, .25, .5)), ("r", (-.3, .5, -.1)))):
        for n, o in parts.items(): o.hide_render = n.endswith(hide)
        c.location = at_; c.rotation_euler = (Vector((-.04, 0, 0)) - Vector(at_)).to_track_quat("-Z", "Y").to_euler(); S.render.filepath = str(OUT / f"hand_{i}.png"); bpy.ops.render.render(write_still=True)
    sys.exit()

# ---- Write the page's files. The left arm is the right one in a mirror
for n in [n for n in parts if n.endswith("_l")]: bpy.data.objects.remove(parts.pop(n))
tex = {}
for o in parts.values():
    while len(o.data.uv_layers) > 1: o.data.uv_layers.remove(o.data.uv_layers[1])
    while o.data.color_attributes: o.data.color_attributes.remove(o.data.color_attributes[0])
o = parts["guard_r"]; mat = o.data.materials[0]; o.modifiers.new("d", "DECIMATE").ratio = .45; o.data = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); o.modifiers.clear()

# Skin: the artist's paint, then pores, creases, veins and hair
SIZE = 2048; o = parts["skin_r"]; mat = o.data.materials[0]; parts["guard_r"].hide_render = True; bpy.context.scene.world = bpy.data.worlds.new("w")
uv = o.data.uv_layers["UVMap"]; at_ = np.array([d.uv for d in uv.data]); fit = o.data.uv_layers.new(name="fit"); lo, hi = at_.min(0) - .01, at_.max(0) + .01; fit.data.foreach_set("uv", ((at_ - lo) / (hi - lo)).astype(np.float32).ravel())  # one arm fills the picture
b = art.bake(o, "fit", SIZE, pics["New_arms"]["b"], pics["New_arms"]["n"], "UVMap", .03); m = b["mask"]; p, old, ao = b["pos"][m], b["old"][m], np.clip(b["ao"][m] * .75 + .25, .5, 1)
c, h, rough = art.flesh(p + np.array([.4, 0, 1.3], np.float32), ao, (.70, .475, .36)); c = art.scars(c, old, np.median(old, 0)); rough = rough - .04
wrist = INFO["r"]["wrist"]; back = art.step(.004, .024, p[:, 2] - np.interp(p[:, 0], [wrist[0], 0], [wrist[2], .02])); arm_ = art.step(wrist[0] + .01, wrist[0] - .03, p[:, 0])
q = p * np.array([.16, 1, 1], np.float32); ridge = lambda size, seed, w: np.clip(1 - np.abs(art.noise(q, size, seed) - .5) / w, 0, 1) ** 1.5  # long, wandering lines
vein = ridge(.024, 21, .11) * np.maximum(back * art.step(-.005, -.03, p[:, 0]), arm_ * .8) * art.step(.4, .6, art.noise(p, .05, 22) + .15)
h = h * 1.7 + vein * .0008; c = art.mix(c, [.50, .40, .36], vein * .2)
fine = np.abs(art.noise(p * np.array([1.6, .7, 1], np.float32), .0032, 23) - .5) * 2; h -= (1 - fine) ** 4 * .00012  # the net of tiny folds
for j, way in JOINTS["r"]:
    j = np.array(FRAMES["r"] @ j); way = np.array(FRAMES["r"].to_3x3() @ way); d = p - j; along_, off = d @ way, np.linalg.norm(d, axis=1); near = np.exp(-(along_ / .0055) ** 2) * (off < .017)
    out = np.clip(np.linalg.norm(p[:, [0, 2]], axis=1) - RADIUS - .008, 0, .008) / .008; k = near * out  # only on the outside of the bend
    h += k * (np.cos(along_ * 2 * math.pi / .0023 + art.noise(p, .004, 24) * 4) * .00016 + .0002); c = art.mix(c, [.62, .33, .26], k * .4)
c[:] = art.mix(c, [.62, .36, .28], (np.clip(.75 - ao, 0, .4))); tex["skin"] = art.save(OUT, "hand_skin", b, c, art.emboss(b, h), rough); o.data.materials.clear(); o.data.materials.append(mat); o.data.uv_layers.remove(o.data.uv_layers["UVMap"])
print("skin tone", c.mean(0), "covered", m.mean())
# Leather: relief from its own paint
i = pics["Wrist_guard1"]["b"]; w, H = i.size; px = np.empty(w * H * 4, np.float32); i.pixels.foreach_get(px); px = px.reshape(H, w, 4)[::-1, :, :3]
g = px.mean(2); g = np.asarray(Image.fromarray(g).resize((w, H))); blur = np.asarray(Image.fromarray((g * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(12)), np.float32) / 255; g = (g - blur) * 5
n = np.dstack([-(np.roll(g, -1, 1) - np.roll(g, 1, 1)), np.roll(g, -1, 0) - np.roll(g, 1, 0), np.ones_like(g)]); n /= np.linalg.norm(n, axis=2, keepdims=True)
for a, v in (("b", px), ("n", n * .5 + .5)): Image.fromarray((v.clip(0, 1) * 255 + .5).astype(np.uint8)).save(OUT / f"hand_guard_{a}.webp", quality=86, method=6); tex.setdefault("guard", {})[a] = f"hand_guard_{a}.webp"
for o in parts.values(): o.data.transform(Matrix.Rotation(math.pi / 2, 4, "X"))  # the file is written with y up; this undoes that turn
export(list(parts.values()), "hands.glb")
info = json.loads((OUT / "arena.json").read_text()); info["hands"] = {"tex": tex, "joints": INFO["r"]}
names = ["hands.glb", *(f for t in tex.values() for f in t.values())]; info["files"] = list(dict.fromkeys(info["files"] + names)); info["bytes"] = sum((OUT / f).stat().st_size for f in info["files"]); (OUT / "arena.json").write_text(json.dumps(info))
print("done", {f: (OUT / f).stat().st_size // 1000 for f in names}, round(info["bytes"] / 1e6, 1), "MB")
