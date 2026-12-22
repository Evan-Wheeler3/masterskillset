#!/usr/bin/env python3
"""The armory: weapons, shields and armour to choose from, and the room they hang in. Run after gladiators.py.

  python3 scripts/download_assets.py --res 2k $(python3 web/arena/armory.py --assets)
  python3 assets/download_fighters.py
  python3 web/arena/armory.py            # add --items to skip the room, or --props to bake only the furniture again

Writes stock.glb, armory.glb, baked light and textures to web/arena/build/, and adds them to arena.json.
Every weapon is turned and moved so that its grip and blade lie exactly where those of the first sword do,
and every shield likewise, so all of them fit the same hands, swings and parries.
"""
import json, math, subprocess, sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
FREE = ["antique_estoc", "wooden_handle_saber", "wooden_axe", "ornate_medieval_mace", "ornate_war_hammer", "kite_shield"]
ROOM = ["medieval_blocks_03", "gravelly_sand", "weathered_brown_planks", "Lantern_01", "wooden_crate_02", "wooden_barrels_01", "treasure_chest"]
if "--assets" in sys.argv:
    print(" ".join(f"--id {a}" for a in FREE + ROOM)); sys.exit()
ONLY_ITEMS, ONLY_PROPS = "--items" in sys.argv, "--props" in sys.argv
sys.argv = sys.argv[:1]
sys.path.insert(0, str(HERE.parent / "storeroom"))
import build as room  # noqa: E402
import bpy  # noqa: E402
import numpy as np  # noqa: E402
from mathutils import Matrix, Vector  # noqa: E402
from mathutils.bvhtree import BVHTree  # noqa: E402
from PIL import Image  # noqa: E402

r, OUT, SRC = room.r, HERE / "build", HERE.parent.parent / "downloads" / "fighters"
room.OUT = OUT
SWORD, SHIELD, GRIP = .78, .72, -.55  # the scales and grip height that the page uses
tex, ITEMS, WHERE = {}, {}, {}
bpy.ops.wm.read_factory_settings(use_empty=True)
rot = lambda deg, axis: Matrix.Rotation(math.radians(deg), 4, axis)


# ---- The stock
def picture(m, want):
    q = [next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED").inputs[want]]
    while q:
        for l in q.pop().links:
            if l.from_node.type == "TEX_IMAGE": return l.from_node.image
            q += list(l.from_node.inputs)


def keep(m, size=1024):
    """Save the three pictures of an imported material."""
    out = {}
    for k, want, q in (("b", "Base Color", 86), ("n", "Normal", 86), ("a", "Roughness", 80)):
        im = picture(m, want)
        if im is None:
            if k != "a": continue
            b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED"); ro, me = b.inputs["Roughness"].default_value, b.inputs["Metallic"].default_value; mi = picture(m, "Metallic"); print("  no roughness picture:", m.name, round(ro, 2), round(me, 2), mi)
            f = f"stock_{m.name.lower()}_a.webp"; Image.new("RGB", (8, 8), (255, int(max(ro, .32) * 255), int(me * 255))).save(OUT / f, quality=100); out[k] = f; continue
        px = np.empty(im.size[0] * im.size[1] * 4, np.float32); im.pixels.foreach_get(px)
        px = px.reshape(im.size[1], im.size[0], 4)[::-1, :, :3]
        if k == "a": px = px * [0, 1, 1] + [1, 0, 0]  # these carry no shading of their own

        s = size if k != "a" else size // 2; f = f"stock_{m.name.lower()}_{k}.webp"
        Image.fromarray((px.clip(0, 1) * 255 + .5).astype(np.uint8)).resize((s, s), Image.LANCZOS).save(OUT / f, quality=q, method=6); out[k] = f
    return out


def thin(o, count):
    n = sum(len(p.vertices) - 2 for p in o.data.polygons)
    if n > count:
        o.modifiers.new("d", "DECIMATE").ratio = count / n
        me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); o.modifiers.clear(); o.data = me


def new(name, me):
    o = bpy.data.objects.new(name, me.copy()); bpy.context.collection.objects.link(o); ITEMS[name] = o; return o


def ends(o):
    P = np.array([v.co for v in o.data.vertices]); return P.min(0), P.max(0)


def middle(o):
    lo, hi = ends(o); o.data.transform(Matrix.Translation(-Vector((lo + hi) / 2)))


def scan(name, aid, count):
    obs = [new(f"{name}{i}", me) for i, me in enumerate(r.load(aid).values())]
    if len(obs) > 1:
        bpy.ops.object.select_all(action="DESELECT")
        for o in obs: o.select_set(True)
        bpy.context.view_layer.objects.active = obs[0]; bpy.ops.object.join()
    o = obs[0]
    for i in range(len(obs)): ITEMS.pop(f"{name}{i}")
    o.name = name; ITEMS[name] = o; thin(o, count)
    for m in o.data.materials: tex[m.name] = room.textures(m.name, False)
    return o


def weapon(o, length, grip):
    """length: as held, in metres. grip: how far up the hand sits, as a share of the length."""
    lo, hi = ends(o); s = length / (hi[2] - lo[2]) / SWORD; c = (lo + hi) / 2
    w = min(((v.co.x, v.co.y) for v in o.data.vertices if abs(v.co.z - lo[2] - grip * (hi[2] - lo[2])) < .03 * (hi[2] - lo[2])), key=lambda p: 0, default=c[:2])
    H = [v.co for v in o.data.vertices if abs(v.co.z - lo[2] - grip * (hi[2] - lo[2])) < .05 * (hi[2] - lo[2])]
    cx, cy = [(min(p[i] for p in H) + max(p[i] for p in H)) / 2 for i in (0, 1)]
    o.data.transform(Matrix.Translation((0, 0, GRIP)) @ Matrix.Scale(s, 4) @ Matrix.Translation((-cx, -cy, -(lo[2] + grip * (hi[2] - lo[2])))))


def straighten(o, flat):
    """Turn an object lying at any angle so that its longest side is up and, for flat things, its thinnest side faces front."""
    P = np.array([v.co for v in o.data.vertices]); P = P - P.mean(0); w, E = np.linalg.eigh(P.T @ P)
    up, thinnest = E[:, 2], E[:, 0]; right = np.cross(thinnest, up); y = np.cross(up, right)
    o.data.transform(Matrix((right, y, up)).to_4x4())


def fighter(f, parts):
    """Pieces of a downloaded gladiator, standing upright."""
    old = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=str(SRC / f"{f}.glb")); now = [o for o in bpy.data.objects if o not in old]
    for o in now:
        if o.type == "ARMATURE": o.data.pose_position = "REST"
    bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); out = {}
    for o in now:
        if o.type == "MESH" and o.data.materials and o.data.materials[0].name in parts:
            me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg); me.transform(rot(90, "X") @ o.matrix_world); out[o.data.materials[0].name] = me
    for o in now: bpy.data.objects.remove(o)
    return out


def only(o, test):
    import bmesh
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.delete(bm, geom=[f for f in bm.faces if not test(f.calc_center_median())], context="FACES"); bm.to_mesh(o.data); bm.free()


o = scan("sword", "antique_estoc", 5000); middle(o)
back = lambda o: float(np.median([h[0].y for h in (BVHTree.FromObject(o, bpy.context.evaluated_depsgraph_get()).ray_cast(Vector((x, 2, z)), Vector((0, -1, 0))) for x in np.linspace(-.12, .12, 7) for z in np.linspace(-.2, .2, 9)) if h[0]]))
for name, aid, count, turn, length, grip in (("saber", "wooden_handle_saber", 3000, 90, 1.0, .1), ("axe", "wooden_axe", 3000, 90, .86, .13), ("mace", "ornate_medieval_mace", 6000, 0, .84, .17), ("hammer", "ornate_war_hammer", 4500, 0, .98, .13)):
    o = scan(name, aid, count); o.data.transform(rot(turn, "Z")); weapon(o, length, grip)
    if name in ("axe", "hammer"):  # shafts too thick for the fist: slimmer below the head
        lo, hi = ends(o); v = np.array([q.co for q in o.data.vertices]); mid = np.median(v[v[:, 2] < lo[2] + .5 * (hi[2] - lo[2])], axis=0)
        k = .8 if name == "axe" else .62; t = np.clip((v[:, 2] - lo[2]) / (hi[2] - lo[2]) / .75 - .75, 0, .25) * 4; f = k + (1 - k) * t
        for i in (0, 1): v[:, i] = mid[i] + (v[:, i] - mid[i]) * f
        o.data.vertices.foreach_set("co", v.ravel()); o.data.update()
o = scan("kite", "kite_shield", 6500); middle(o); DEEP = back(o); print("kite back at", DEEP)

rome = fighter("roman_andywoodhead", ("Sword2_1", "Scutum_04_01", "Helmet3", "Armour_top", "Full_figure_42_T_pose_02"))
mur = fighter("gladiator_andywoodhead", ("Sword_Shield", "Helm_1", "Shoulder_armour1_4"))
celt = fighter("celt_andywoodhead", ("Shield",))
o = new("gladius", rome["Sword2_1"]); thin(o, 3500); straighten(o, False); o.data.transform(rot(180, "X")) if np.mean([v.co.z for v in o.data.vertices]) > sum(ends(o)[i][2] for i in (0, 1)) / 2 else None
weapon(o, .82, .13)
for name, me, tall, front, count in (("scutum", rome["Scutum_04_01"], 1.0, 1, 4000), ("parma", mur["Sword_Shield"], .64, 1, 4000), ("oval", celt["Shield"], .98, 1, 4500)):
    o = new(name, me)
    if name == "parma": only(o, lambda c: c.x > .2)
    thin(o, count); straighten(o, True); middle(o); lo, hi = ends(o)
    # Thinner than the first shield, so they sit further out, clear of the fingers. The hollow side is the back
    y = np.array([v.co for v in o.data.vertices]); mid = np.hypot(y[:, 0] / hi[0], y[:, 2] / hi[2]) < .45; rim = np.hypot(y[:, 0] / hi[0], y[:, 2] / hi[2]) > .85
    if y[mid, 1].mean() > y[rim, 1].mean(): o.data.transform(rot(180, "Z"))
    o.data.transform(Matrix.Scale(tall / (hi[2] - lo[2]) / SHIELD, 4)); o.data.transform(Matrix.Translation((0, DEEP - back(o) - .06, 0)))
for name, me, count in (("galea", rome["Helmet3"], 6000), ("crest", mur["Helm_1"], 4000), ("plate", rome["Armour_top"], 9000), ("manica", mur["Shoulder_armour1_4"], 6500)):
    o = new(name, me)
    if name == "plate":  # shoulders and chest are separate pieces
        o2 = new("chest", rome["Full_figure_42_T_pose_02"]); ITEMS.pop("chest"); bpy.ops.object.select_all(action="DESELECT"); o.select_set(True); o2.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.join()
    thin(o, count); middle(o)
old = json.loads((OUT / "arena.json").read_text())
SHARED = {"Helm_1": "helm", "Shoulder_armour1_4": "shoulder"}  # the Murmillo already wears these
for o in ITEMS.values():
    for m in o.data.materials:
        if m.name not in tex: tex[m.name] = old["fighters"]["murmillo"][SHARED[m.name]] if m.name in SHARED else keep(m, 512 if m.name in ("Sword2_1", "Sword_Shield") else 1024)
    lo, hi = ends(o); print(o.name, [round(float(v), 2) for v in hi - lo], "triangles", sum(len(p.vertices) - 2 for p in o.data.polygons), [m.name for m in o.data.materials])

# ---- Where everything hangs. The wall is at y = 0 and you look at it along +y
W0, W1, D, H = -2.9, 3.3, 4.6, 3.0
hang = lambda n, m: WHERE.__setitem__(n, m)
for i, n in enumerate(("sword", "gladius", "saber", "axe", "mace", "hammer")):
    o = ITEMS[n]; lo, hi = ends(o); hang(n, Matrix.Translation((-1.55, -.13, 2.12 - i * .27)) @ rot(90, "Y") @ Matrix.Scale(SWORD, 4) @ Matrix.Translation((0, 0, -(lo[2] + hi[2]) / 2)))
for n, x, z in (("kite", -.32, 1.72), ("scutum", .42, 1.72), ("parma", -.32, .72), ("oval", .42, .68)):
    hang(n, Matrix.Translation((x, -.1 - SHIELD * float(ends(ITEMS[n])[1][1]), z)) @ Matrix.Scale(SHIELD, 4))
for n, x in (("galea", 1.16), ("crest", 1.72)):
    hang(n, Matrix.Translation((x, -.3, 1.485 - float(ends(ITEMS[n])[0][2]))) @ rot(-8, "Z"))
hang("plate", Matrix.Translation((2.62, -.6, 1.52)) @ rot(-14, "Z")); hang("manica", Matrix.Translation((1.44, -.22, 1.0)))


def pack(name):
    """Shrink a mesh file with 16-bit coordinates."""
    try: subprocess.run(["node", "--input-type=module", "-e", """
import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions'; import { quantize, weld, prune } from '@gltf-transform/functions';
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS), d = await io.read(process.argv[1]); await d.transform(weld(), prune({ keepAttributes: true }), quantize({ quantizePosition: 16, quantizeTexcoord: 16, quantizeNormal: 10 })); await io.write(process.argv[1], d);""", str(OUT / name)], check=True, cwd=HERE)
    except (OSError, subprocess.CalledProcessError) as e: print("not compacted:", e)


def bare(objects):
    """The page builds its own materials and needs only the names."""
    for m in {s.material for o in objects for s in o.material_slots}:
        t = m.node_tree; t.nodes.clear(); a, b = t.nodes.new("ShaderNodeOutputMaterial"), t.nodes.new("ShaderNodeBsdfPrincipled"); t.links.new(b.outputs[0], a.inputs[0])


def export(objects, name):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objects: o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=str(OUT / name), use_selection=True, export_animations=False, export_yup=True); pack(name)


Y_UP = Matrix(((1, 0, 0, 0), (0, 0, 1, 0), (0, -1, 0, 0), (0, 0, 0, 1)))
info = {"where": {n: [round(v, 5) for col in (Y_UP @ m @ Y_UP.inverted()).transposed() for v in col] for n, m in WHERE.items()}}
if ONLY_ITEMS:
    info = {**old["armory"], **info}
else:
    s = bpy.context.scene; s.render.engine = "CYCLES"; s.cycles.max_bounces, s.cycles.diffuse_bounces, s.cycles.sample_clamp_indirect = 6, 4, 6; s.world = bpy.data.worlds.new("w")
    casts = []
    for n, m in WHERE.items():  # they throw their shadows on the wall
        c = bpy.data.objects.new("cast_" + n, ITEMS[n].data); s.collection.objects.link(c); c.matrix_world = m; casts.append(c)
    for o in ITEMS.values(): o.hide_render = True
    up, w, cx, cy = rot(90, "X"), W1 - W0, (W0 + W1) / 2, -D / 2
    shell = {"floor": (room.slab("floor", "gravelly_sand", w, D, 2.6, Matrix.Translation((cx, cy, 0))), 1024, 1024), "ceiling": (room.slab("ceiling", "weathered_brown_planks", w, D, 2, Matrix.Translation((cx, cy, H)) @ rot(180, "X")), 512, 512)}
    for n, at, turn, size, px in (("north", (cx, 0, H / 2), 0, w, 2048), ("south", (cx, -D, H / 2), 180, w, 256), ("west", (W0, cy, H / 2), 90, D, 1024), ("east", (W1, cy, H / 2), -90, D, 1024)):
        shell[n] = (room.slab(n, "medieval_blocks_03", size, H, 2.2, Matrix.Translation(at) @ rot(turn, "Z") @ up), px, px // 2)
    planks = bpy.data.materials["weathered_brown_planks"]

    def beam(x0, y0, z0, x1, y1, z1):
        """A wooden box, its grain along the longest side."""
        bpy.ops.mesh.primitive_cube_add(size=1, location=((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)); o = bpy.context.object; o.scale = (x1 - x0, y1 - y0, z1 - z0); bpy.ops.object.transform_apply(location=False, rotation=False)
        big = max(range(3), key=lambda i: o.dimensions[i]); uv = o.data.uv_layers[0]; uv.name = "UVMap"
        for f in o.data.polygons:
            k = max(range(3), key=lambda i: abs(f.normal[i])); a, b = [i for i in range(3) if i != k]
            if a == big: a, b = b, a
            for l in f.loop_indices: c = o.data.vertices[o.data.loops[l].vertex_index].co; uv.data[l].uv = (c[a] * .7 + x0 * .37, c[b] * .7 + z0 * .61)
        o.modifiers.new("b", "BEVEL").width = .006; o.data.materials.append(planks); room.PROPS.append(o)

    iron = bpy.data.materials.new("iron"); iron.use_nodes = True; b = next(n for n in iron.node_tree.nodes if n.type == "BSDF_PRINCIPLED"); b.inputs["Base Color"].default_value, b.inputs["Roughness"].default_value = (.05, .05, .055, 1), .5
    for x in (-1.88, -1.28): beam(x - .045, -.05, .55, x + .045, 0, 2.38)  # weapon rack, with a peg under each weapon
    for i, n in enumerate(("sword", "gladius", "saber", "axe", "mace", "hammer")):
        me, m = ITEMS[n].data, WHERE[n]; P = [m @ v.co for v in me.vertices]
        for x in (-1.88, -1.28):
            z = min((p.z for p in P if abs(p.x - x) < .03), default=2.1 - i * .27) - .012; room.bar((x, -.04, z), (x, -.18, z + .012), .011, iron)
    for n in ("kite", "scutum", "parma", "oval"):
        p = WHERE[n].translation; room.bar((p.x, 0, p.z + .05), (p.x, -.12, p.z + .05), .014, iron)
    beam(.86, -.5, 1.44, 2.02, 0, 1.475); beam(.92, -.4, 1.2, .97, 0, 1.44); beam(1.91, -.4, 1.2, 1.96, 0, 1.44)  # helmet shelf
    room.bar((1.44, 0, 1.03), (1.44, -.3, 1.03), .016, iron)
    x, y = 2.62, -.6; beam(x - .03, y - .03, .02, x + .03, y + .03, 1.62); beam(x - .27, y - .025, 1.56, x + .27, y + .025, 1.61); beam(x - .26, y - .05, 0, x + .26, y + .05, .05); beam(x - .05, y - .26, 0, x + .05, y + .26, .05)
    for x in (-2.2, -.2, 1.8): beam(x - .09, -D, H - .16, x + .09, 0, H)
    lid, hinge = r.load("treasure_chest")["treasure_chest_lid"], Vector((0, .26, .42)); lid.transform(Matrix.Translation(hinge) @ rot(-68, "X") @ Matrix.Translation(-hinge))
    room.put("treasure_chest", (1.4, -.5, .0), 8, .85, centre=False, skip="lock", keep=.12)
    room.put("wooden_barrels_01", (-2.5, -.42, 0), 20, pick="barrel01", keep=.3); room.put("wooden_barrels_01", (-2.45, -1.25, 0), 100, pick="barrel02", keep=.3)
    room.put("wooden_crate_02", (2.95, -1.6, 0), 84)

    def lamp(x, y, z, watts, hung=True):
        room.lantern((x, y, z), 30, watts)
        if hung: room.bar((x, y, z + .4), (x, y, H - .1), .006, iron)
    lamp(-.75, -1.15, 2.2, 62); lamp(1.75, -1.25, 2.2, 62); lamp(-2.5, -.42, .9, 16, False)
    r.light("AREA", (.6, -3.2, H - .1), 90, (.55, .7, 1), aim=(.4, -.3, 1), size=1)
    bpy.context.view_layer.update()
    glass = room.merge([o for o in room.PROPS if "glass" in o.data.materials[0].name], "glass")
    props = room.merge([o for o in s.objects if o.type == "MESH" and o not in casts and o.name not in shell and o.name != "glass" and o not in ITEMS.values()], "props")
    room.unwrap(props); shell["props"] = (props, 1024, 1024)
    for m in {q.material for o, *_ in shell.values() for q in o.material_slots}:
        for n in m.node_tree.nodes:
            if n.type == "BSDF_PRINCIPLED":
                for l in list(n.inputs["Metallic"].links): m.node_tree.links.remove(l)
                n.inputs["Metallic"].default_value = 0
    light = {}
    for n, (o, a, b) in shell.items():
        if n == "south": continue
        if ONLY_PROPS and n != "props": light[n] = old["armory"]["light"][n]; continue
        px = room.bake(o, a, b, 48); (OUT / f"{o.name}.npy").unlink(missing_ok=True); light[n] = room.encode(room.denoise(px), "armory_" + n); print("baked", n, light[n], flush=True)
    shown = [v[0] for n, v in shell.items() if n != "south"]; mats = {}
    for m in {q.material.name for o in shown for q in o.material_slots}:
        if m in room.MAPS: mats[m] = old["materials"].get(m) or room.textures(m, False)
    bare(shown + [glass]); export(shown + [glass], "armory.glb"); info.update(light=light, room=mats, lamps=[[x, z, -y, w] for x, y, z, w in room.LANTERNS])

bare(ITEMS.values())
for o in ITEMS.values(): o.location = (0, 0, 0); o.hide_render = False
export(ITEMS.values(), "stock.glb"); (OUT / "gear.glb").unlink(missing_ok=True)

for n in ("antique_estoc", "kite_shield_body", "kite_shield_clamps_and_trim"): old["materials"].pop(n, None)
info["stock"] = tex; old["armory"] = info; pics = lambda d: [f for t in d.values() for f in t.values()]
old["files"] = list(dict.fromkeys(["fighter.glb", "moves.json", "sky.webp", "stock.glb", "armory.glb", *pics(old["materials"]), *(f for n, m in old["fighters"].items() for f in (n + ".glb", *pics(m))), *pics(tex), *pics(info["room"]), *(f"lm_armory_{n}.webp" for n in info["light"])]))
old["bytes"] = sum((OUT / f).stat().st_size for f in old["files"]); (OUT / "arena.json").write_text(json.dumps(old)); print("done", round(old["bytes"] / 1e6, 2), "MB", len(old["files"]), "files")
