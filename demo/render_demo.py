#!/usr/bin/env python3
"""Render quality demos from the catalogued assets with Blender Cycles.

  pip install bpy                       # Blender 5.x as a Python module, needs its matching Python
  python3 scripts/download_assets.py --res 2k $(python3 demo/render_demo.py --assets)
  python3 demo/render_demo.py forest --width 1920 --samples 200

Scenes: forest, storeroom, desert, alley. Add a scene name to --assets to list only its assets.
.github/workflows/render-demo.yml renders them at 4K on GitHub, each image split across several machines.
"""
import argparse
import math
import random
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DL = ROOT / "assets/downloads"
SCENES = {
    "forest": ["forrest_ground_01", "tree_stump_01", "dead_tree_trunk_02", "boulder_01", "rock_moss_set_01", "rock_moss_set_02", "fern_02",
               "grass_medium_01", "grass_medium_02", "celandine_01", "shrub_04", "tree_small_02", "island_tree_02", "meadow_2"],
    "storeroom": ["medieval_blocks_03", "cobblestone_floor_08", "treasure_chest", "Lantern_01", "kite_shield", "antique_estoc",
                  "wooden_barrels_01", "wooden_crate_02", "book_encyclopedia_set_01", "large_castle_door", "meadow_2"],
    "desert": ["gravelly_sand", "namaqualand_cliff_02", "namaqualand_boulder_02", "namaqualand_boulder_04", "namaqualand_boulders_01",
               "quiver_tree_01", "flower_gazania", "goegap"],
    "alley": ["red_brick_03", "asphalt_02", "rollershutter_door", "exterior_aircon_unit", "security_camera_01", "metal_trash_can", "trashbag",
              "cardboard_box_01", "old_tyre", "fire_hydrant", "utility_box_01", "street_rat", "dikhololo_night"],
}
if "--assets" in sys.argv:
    want = [v for k, v in SCENES.items() if k in sys.argv] or SCENES.values()
    print(" ".join(f"--id {a}" for a in sorted({a for v in want for a in v})))
    sys.exit()

import bpy  # noqa: E402
import numpy as np  # noqa: E402
from mathutils import Euler, Matrix, Vector  # noqa: E402
from mathutils.bvhtree import BVHTree  # noqa: E402

SUFFIX = {"base": ("_diff_", "_coll1_"), "rough": ("_rough_", "_roughness_"), "metal": ("_metal_", "_metallic_"),
          "normal": ("_nor_dx_",), "alpha": ("_alpha_",), "opacity": ("_opacity_",), "arm": ("_arm_",), "disp": ("_disp_",)}


RES = "2k"


def folder(aid):
    hits = list(DL.glob(f"*/{aid}/{RES}"))
    if not hits:
        raise SystemExit(f"{aid} is missing; run scripts/download_assets.py --res {RES} --id {aid}")
    return hits[0]


def maps(directory, prefix):
    """Texture files named <prefix><suffix><res>.<ext>, by role."""
    out = {}
    for f in directory.rglob("*"):
        if f.suffix not in (".jpg", ".png", ".exr"):
            continue
        for role, sufs in SUFFIX.items():
            if any(f.name.lower().startswith((prefix + s).lower()) for s in sufs):
                out[role] = f
    return out


def tex(nt, path, colour=False, scale=None):
    n = nt.nodes.new("ShaderNodeTexImage")
    n.image = bpy.data.images.load(str(path), check_existing=True)
    n.image.colorspace_settings.name = "sRGB" if colour else "Non-Color"
    if scale:
        uv, mp = nt.nodes.new("ShaderNodeTexCoord"), nt.nodes.new("ShaderNodeMapping")
        mp.inputs["Scale"].default_value = (scale, scale, scale)
        nt.links.new(uv.outputs["UV"], mp.inputs["Vector"])
        nt.links.new(mp.outputs["Vector"], n.inputs["Vector"])
    return n.outputs


def pbr(mat, m, scale=None, leaf=False, normal=1.0):
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out, b = nt.nodes.new("ShaderNodeOutputMaterial"), nt.nodes.new("ShaderNodeBsdfPrincipled")
    link = nt.links.new
    link(b.outputs[0], out.inputs["Surface"])
    base = tex(nt, m["base"], True, scale)[0]
    link(base, b.inputs["Base Color"])
    if "arm" in m:
        s = nt.nodes.new("ShaderNodeSeparateColor")
        link(tex(nt, m["arm"], False, scale)[0], s.inputs[0])
        link(s.outputs[1], b.inputs["Roughness"])
        link(s.outputs[2], b.inputs["Metallic"])
    for role, sock in (("rough", "Roughness"), ("metal", "Metallic"), ("alpha", "Alpha")):
        if role in m and "arm" not in m:
            link(tex(nt, m[role], False, scale)[0], b.inputs[sock])
    if "normal" in m:  # DirectX to OpenGL: flip green
        s, c = nt.nodes.new("ShaderNodeSeparateColor"), nt.nodes.new("ShaderNodeCombineColor")
        inv, nm = nt.nodes.new("ShaderNodeMath"), nt.nodes.new("ShaderNodeNormalMap")
        inv.operation = "SUBTRACT"
        inv.inputs[0].default_value = 1
        nm.inputs["Strength"].default_value = normal
        link(tex(nt, m["normal"], False, scale)[0], s.inputs[0])
        link(s.outputs[0], c.inputs[0])
        link(s.outputs[1], inv.inputs[1])
        link(inv.outputs[0], c.inputs[1])
        link(s.outputs[2], c.inputs[2])
        link(c.outputs[0], nm.inputs["Color"])
        link(nm.outputs[0], b.inputs["Normal"])
    if leaf:  # let light through leaves
        t, mix, tr, mix2 = (nt.nodes.new(x) for x in ("ShaderNodeBsdfTranslucent", "ShaderNodeMixShader", "ShaderNodeBsdfTransparent", "ShaderNodeMixShader"))
        link(base, t.inputs[0])
        mix.inputs[0].default_value = 0.35
        link(b.outputs[0], mix.inputs[1])
        link(t.outputs[0], mix.inputs[2])
        for l in list(b.inputs["Alpha"].links):
            link(l.from_socket, mix2.inputs[0])
            nt.links.remove(l)
        if not mix2.inputs[0].links:
            mix2.inputs[0].default_value = 1
        link(tr.outputs[0], mix2.inputs[1])
        link(mix.outputs[0], mix2.inputs[2])
        link(mix2.outputs[0], out.inputs["Surface"])
    return b


def glass(mat, tint=(1, 1, 1, 1)):
    nt = mat.node_tree
    nt.nodes.clear()
    out, mix = nt.nodes.new("ShaderNodeOutputMaterial"), nt.nodes.new("ShaderNodeMixShader")
    tr, gl = nt.nodes.new("ShaderNodeBsdfTransparent"), nt.nodes.new("ShaderNodeBsdfGlossy")
    tr.inputs[0].default_value, gl.inputs["Roughness"].default_value, mix.inputs[0].default_value = tint, 0.05, 0.08
    for a, z in ((tr.outputs[0], mix.inputs[1]), (gl.outputs[0], mix.inputs[2]), (mix.outputs[0], out.inputs[0])):
        nt.links.new(a, z)


def emit(mat, colour, strength):
    nt = mat.node_tree
    nt.nodes.clear()
    out, e = nt.nodes.new("ShaderNodeOutputMaterial"), nt.nodes.new("ShaderNodeEmission")
    e.inputs[0].default_value, e.inputs[1].default_value = (*colour, 1), strength
    nt.links.new(e.outputs[0], out.inputs[0])


LIB = {}


def load(aid):
    """Import an asset's FBX once; returns {part name: mesh}, transforms applied, highest LOD only."""
    if aid in LIB:
        return LIB[aid]
    d = folder(aid)
    before, mats = set(bpy.data.objects), set(bpy.data.materials)
    bpy.ops.wm.fbx_import(filepath=str(next(d.glob("*.fbx"))))
    bpy.context.view_layer.update()
    parts = {}
    new = [o for o in bpy.data.objects if o not in before]
    for o in new:
        if o.type == "MESH" and not any(f"_LOD{i}" in o.name for i in range(1, 9)):
            o.data.transform(o.matrix_world)
            parts[o.name.split(".")[0]] = o.data
    for m in [m for m in bpy.data.materials if m not in mats]:
        name = m.name.split(".")[0]
        diff = [Path(n.image.filepath).name for n in m.node_tree.nodes if n.type == "TEX_IMAGE" and n.image and "_diff_" in n.image.filepath]
        prefix = diff[0].split("_diff_")[0] if diff else name
        tx = maps(d, prefix) or maps(d, aid)
        if "base" not in tx:
            print("no textures for", name)
            continue
        shared = diff and maps(d, aid)  # variants such as graffiti reuse the plain set's other maps
        if shared:
            tx = {**{k: v for k, v in shared.items() if k not in ("alpha", "opacity")}, **tx}
        pbr(m, tx, leaf=any(w in name for w in ("leaves", "leaf", "fern", "grass", "celandine", "shrub", "flower")))
        if "glass" in name:
            glass(m)
    for o in new:
        bpy.data.objects.remove(o)
    LIB[aid] = parts
    return parts


BOX = {}


def box(meshes):
    key = tuple(me.name for me in meshes)
    if key not in BOX:
        pts = [v.co for me in meshes for v in me.vertices]
        BOX[key] = Vector(map(min, zip(*pts))), Vector(map(max, zip(*pts)))
    return BOX[key]


def place(aid, at=(0, 0, 0), rot=0, scale=1, pick=None, tilt=(0, 0), centre=True, skip=None):
    """Add an asset (or the parts whose name contains `pick`), standing on its base at `at`."""
    parts = [me for n, me in load(aid).items() if (not pick or pick in n) and not (skip and skip in n)]
    assert parts, (aid, pick, list(load(aid)))
    off = Matrix()
    if centre:
        lo, hi = box(parts)
        off = Matrix.Translation((-(lo.x + hi.x) / 2, -(lo.y + hi.y) / 2, -lo.z))
    mw = Matrix.Translation(at) @ Euler((math.radians(tilt[0]), math.radians(tilt[1]), math.radians(rot))).to_matrix().to_4x4() @ Matrix.Scale(scale, 4) @ off
    obs = []
    for me in parts:
        o = bpy.data.objects.new(me.name, me)
        bpy.context.collection.objects.link(o)
        o.matrix_world = mw
        obs.append(o)
    return obs


def surface(aid, size, tile, n=400, disp=0.05, bump=None, matrix=Matrix(), wet=0.0):
    """A tiled scan as a dense grid with real displacement. bump(x, y) adds large-scale shape."""
    m = maps(folder(aid), aid)
    img = bpy.data.images.load(str(m["disp"]))
    img.colorspace_settings.name = "Non-Color"
    w, h = img.size
    ch = img.channels
    px = np.empty(w * h * ch, np.float32)
    img.pixels.foreach_get(px)
    sx, sy = size
    nx, ny = n, max(2, int(n * sy / sx))
    vs, uvs = [], []
    for j in range(ny + 1):
        for i in range(nx + 1):
            x, y = sx * (i / nx - .5), sy * (j / ny - .5)
            u, v = x / tile, y / tile
            d = float(px[(int(v % 1 * h) % h * w + int(u % 1 * w) % w) * ch])
            vs.append((x, y, (d - .5) * disp + (bump(x, y) if bump else 0)))
            uvs.append((u, v))
    fs = [(j * (nx + 1) + i, j * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i) for j in range(ny) for i in range(nx)]
    me = bpy.data.meshes.new(aid)
    me.from_pydata(vs, [], fs)
    lay = me.uv_layers.new()
    lay.data.foreach_set("uv", [c for l in me.loops for c in uvs[l.vertex_index]])
    me.shade_smooth()
    mat = bpy.data.materials.new(aid)
    mat.use_nodes = True
    b = pbr(mat, m)
    if wet:
        nt = mat.node_tree
        co, no, ramp, mix = (nt.nodes.new(x) for x in ("ShaderNodeTexCoord", "ShaderNodeTexNoise", "ShaderNodeMapRange", "ShaderNodeMix"))
        no.inputs["Scale"].default_value, no.inputs["Detail"].default_value = 0.9, 4
        ramp.inputs["From Min"].default_value, ramp.inputs["From Max"].default_value = 0.44, 0.58
        old = b.inputs["Roughness"].links[0].from_socket
        nt.links.new(co.outputs["Object"], no.inputs["Vector"])
        nt.links.new(no.outputs[0], ramp.inputs[0])
        nt.links.new(ramp.outputs[0], mix.inputs[0])
        nt.links.new(old, mix.inputs[2])
        mix.inputs[3].default_value = wet
        nt.links.new(mix.outputs[0], b.inputs["Roughness"])
        nm = next(x for x in nt.nodes if x.type == "NORMAL_MAP")
        flat = nt.nodes.new("ShaderNodeMapRange")
        flat.inputs["To Min"].default_value, flat.inputs["To Max"].default_value = 1, 0.12
        nt.links.new(ramp.outputs[0], flat.inputs[0])
        nt.links.new(flat.outputs[0], nm.inputs["Strength"])
    me.materials.append(mat)
    o = bpy.data.objects.new(aid, me)
    o.matrix_world = matrix
    bpy.context.collection.objects.link(o)
    return BVHTree.FromPolygons(vs, fs)


def ground_z(bvh, x, y):
    p = bvh.ray_cast((x, y, 50), (0, 0, -1))[0]
    return p.z if p else 0


def scatter(ground, aid, count, area, rng, scale=(.8, 1.2), keep=lambda x, y: True, sink=0.0):
    parts, done = list(load(aid)), 0
    for _ in range(count * 6):
        x, y = rng.uniform(area[0], area[1]), rng.uniform(area[2], area[3])
        if done >= count or not keep(x, y):
            continue
        done += 1
        place(aid, (x, y, ground_z(ground, x, y) - sink), rng.uniform(0, 360), rng.uniform(*scale), pick=rng.choice(parts),
              tilt=(rng.uniform(-8, 8), rng.uniform(-8, 8)))


def world(aid, strength=1.0, rot=0, tint=None):
    w = bpy.data.worlds.new("w")
    bpy.context.scene.world = w
    w.use_nodes = True
    nt = w.node_tree
    nt.nodes.clear()
    co, mp, env, bg, out = (nt.nodes.new(x) for x in ("ShaderNodeTexCoord", "ShaderNodeMapping", "ShaderNodeTexEnvironment", "ShaderNodeBackground", "ShaderNodeOutputWorld"))
    env.image = bpy.data.images.load(str(next(folder(aid).glob("*.exr"))))
    mp.inputs["Rotation"].default_value[2] = math.radians(rot)
    bg.inputs[1].default_value = strength
    for a, z in ((co.outputs["Generated"], mp.inputs[0]), (mp.outputs[0], env.inputs[0]), (env.outputs[0], bg.inputs[0]), (bg.outputs[0], out.inputs[0])):
        nt.links.new(a, z)


def light(kind, at, energy, colour=(1, 1, 1), aim=None, size=.1, **kw):
    d = bpy.data.lights.new(kind, kind)
    d.energy, d.color = energy, colour
    if kind == "SUN":
        d.angle = math.radians(size)
    elif kind == "AREA":
        d.size = size
    else:
        d.shadow_soft_size = size
    for k, v in kw.items():
        setattr(d, k, v)
    o = bpy.data.objects.new(kind, d)
    o.location = at
    if aim is not None:
        o.rotation_euler = (Vector(aim) - Vector(at)).to_track_quat("-Z", "Y").to_euler()
    bpy.context.collection.objects.link(o)


def camera(at, aim, lens, fstop, focus=None):
    c = bpy.data.cameras.new("c")
    c.lens, c.dof.use_dof, c.dof.aperture_fstop = lens, True, fstop
    c.dof.focus_distance = (Vector(focus or aim) - Vector(at)).length
    o = bpy.data.objects.new("c", c)
    o.location, o.rotation_euler = at, (Vector(aim) - Vector(at)).to_track_quat("-Z", "Y").to_euler()
    bpy.context.collection.objects.link(o)
    bpy.context.scene.camera = o


def forest():
    rng = random.Random(4)
    hills = lambda x, y: .16 * math.sin(x * .7 + 1) * math.cos(y * .55) + .035 * max(0, y - 2) ** 1.5
    g = surface("forrest_ground_01", (26, 26), 2.2, 700, .09, hills)
    z = lambda x, y, s=0.0: (x, y, ground_z(g, x, y) - s)
    place("tree_stump_01", z(-.75, .5, .06), 200)
    place("dead_tree_trunk_02", z(1.7, 2.2, .1), 18)
    for i, (x, y, r, s) in enumerate([(-3.1, 2.4, 40, .8), (3.9, 3.9, 160, .9), (-1.4, 5.4, 280, 1.1), (5.6, 6.5, 10, 1.3), (-5.4, 5.6, 90, 1.3)]):
        place("rock_moss_set_01", z(x, y, .15), r, s, pick=f"rock0{i + 1}")
    for i, (x, y, r, s) in enumerate([(.75, .1, 20, .45), (-1.75, -.15, 100, .4), (1.6, .8, 250, .5), (-.1, 2.6, 60, .8)]):
        place("rock_moss_set_02", z(x, y, .06), r, s, pick=f"rock{('08', '09', '12', '11')[i]}")
    clear = lambda x, y: math.hypot(x + .75, y - .5) > .75 and not (abs(y - 2.2 - .32 * (x - 1.7)) < .5 and -.4 < x < 3.8)
    scatter(g, "fern_02", 330, (-9, 9, -1, 11), rng, (.7, 1.5), lambda x, y: clear(x, y) and (y > 1.2 or abs(x) > 1.1), .02)
    scatter(g, "grass_medium_01", 5200, (-6, 6, -1.7, 8), rng, (.7, 1.3), lambda x, y: clear(x, y) and math.sin(x * 1.7) + math.cos(y * 1.3 + 1) > -1.1, .015)
    scatter(g, "grass_medium_02", 1300, (-6, 6, -1.7, 8), rng, (.5, 1), clear, .015)
    scatter(g, "celandine_01", 520, (-3.5, 3.5, -1.5, 4), rng, (.6, .95), lambda x, y: clear(x, y) and math.sin(x * 2.1 + 2) + math.cos(y * 1.9) > .1, .01)
    scatter(g, "shrub_04", 90, (-10, 10, 5, 12), rng, (1, 2))
    for x, y, r, s in [(-4.2, 7.2, 0, 1.5), (3.4, 9, 120, 1.7), (-.6, 10.5, 230, 1.8), (7.6, 9.5, 70, 1.7), (-8.4, 9.5, 300, 1.7)]:
        place("tree_small_02", z(x, y, .1), r, s)
    for x, y, r in [(-2.4, 11.8, 20), (5.6, 11.5, 200), (1.6, 12, 90), (-6.4, 12, 140), (9.6, 12, 40)]:
        place("island_tree_02", z(x, y, .1), r, 2)
    world("meadow_2", 1.1, 150)
    light("SUN", (0, 0, 9), 7, (1, .84, .62), aim=(5, 1.6, 4.6), size=1.2)
    camera((.25, -3.1, .85), (-.05, 1.6, .74), 28, 3.5, (-.6, .2, .4))


def storeroom():
    surface("cobblestone_floor_08", (8, 8), 2.4, 800, .05)
    wall = Matrix.Translation((0, 1.6, 2)) @ Matrix.Rotation(math.pi / 2, 4, "X")
    surface("medieval_blocks_03", (8, 4), 2.6, 800, .09, matrix=wall)
    surface("medieval_blocks_03", (8, 4), 2.6, 500, .09, matrix=Matrix.Translation((-2.6, 0, 2)) @ Matrix.Rotation(math.pi / 2, 4, "Z") @ Matrix.Rotation(math.pi / 2, 4, "X"))
    place("large_castle_door", (-1.45, 1.4, 0))
    place("wooden_barrels_01", (1.75, 1.1, 0), 20, pick="barrel01")
    place("wooden_barrels_01", (2.5, .85, 0), 110, pick="barrel02")
    lid = load("treasure_chest").get("treasure_chest_lid")
    hinge = Vector((0, .26, .42))
    lid.transform(Matrix.Translation(hinge) @ Matrix.Rotation(math.radians(-68), 4, "X") @ Matrix.Translation(-hinge))
    place("treasure_chest", (-.3, .3, .02), 16, centre=False, skip="lock")
    place("wooden_crate_02", (1.3, .1, .02), 72)
    place("Lantern_01", (1.12, .02, .5), 30, 1.35)
    light("POINT", (1.12, .02, .5 + .15), 34, (1, .5, .17), size=.014)
    for i, r in enumerate((20, 34, 8)):
        place("book_encyclopedia_set_01", (1.42, .12, .52 + i * .034), r, tilt=(0, 90), pick=f"book0{i + 1}")
    place("kite_shield", (.72, 1.22, .03), 4, tilt=(-11, 3))
    place("antique_estoc", (1.16, 1.48, 1.48), 0, tilt=(169, 0))
    world("meadow_2", .06, 0)
    light("AREA", (-2.1, -1.7, 3.3), 230, (.55, .7, 1), aim=(.1, .8, .3), size=.8)
    camera((.3, -2.75, 1.15), (.36, .7, .6), 32, 4, (-.2, .1, .4))


def desert():
    rng = random.Random(11)
    dunes = lambda x, y: .35 * math.sin(x * .22 + .5) * math.cos(y * .2) + .1 * math.sin(x * .8 + y * .5) + .012 * max(0, y - 6) ** 1.5
    g = surface("gravelly_sand", (64, 64), 3.2, 900, .1, dunes)
    z = lambda x, y, s=0.0: (x, y, ground_z(g, x, y) - s)
    place("namaqualand_cliff_02", z(5, 17, .9), 0, 1.0)
    place("namaqualand_cliff_02", z(-13, 21, .9), 14, 1.05)
    for a, x, y, r, s in [("4", 2.9, 3.3, 30, .95), ("2", 4.9, 2.4, 200, 1), ("4", -4.7, 6.6, 140, 1.2), ("2", -2.9, 5.4, 70, 1), ("4", 7.5, 8, 250, 1.4), ("2", .8, 8.6, 15, 1.4), ("2", -1.45, .5, 120, .42)]:
        place(f"namaqualand_boulder_0{a}", z(x, y, .16 * s), r, s)
    for x, y, r, s in [(1.25, 3.3, 0, 1.15), (-3.6, 7.4, 130, 1.35), (5.9, 8.6, 220, 1.3), (-7.5, 11, 60, 1.4), (1.7, 12.5, 300, 1.4), (10, 12, 100, 1.4)]:
        place("quiver_tree_01", z(x, y, .06), r, s)
    scatter(g, "namaqualand_boulders_01", 130, (-7, 9, -1.5, 13), rng, (.15, .75), sink=.03)
    near = lambda x, y: math.sin(x * 1.3 + 4) + math.cos(y * 1.1) > .15
    scatter(g, "flower_gazania", 420, (-4, 5, -1.4, 6), rng, (.7, 1.15), near, .005)
    place("namaqualand_boulder_04", z(-4.7, 13.2, .4), 60, 2)
    place("namaqualand_boulder_02", z(-7.2, 14, .3), 20, 2)
    world("goegap", .6, 60)
    light("SUN", (0, 0, 9), 5.5, (1, .7, .42), aim=(6, 1.1, 6), size=.6)
    camera((-.15, -3.1, .72), (.55, 3, 1.05), 30, 5.6, (.9, 1.6, .6))


def alley():
    surface("asphalt_02", (12, 11), 3, 900, .02, wet=.03)
    surface("red_brick_03", (12, 5), 2.1, 1000, .03, matrix=Matrix.Translation((0, 1.8, 2.5)) @ Matrix.Rotation(math.pi / 2, 4, "X"))
    place("rollershutter_door", (.1, 1.6, 0), pick="graffiti")
    place("exterior_aircon_unit", (1.65, 1.5, 1.6), pick="rusted")
    place("exterior_aircon_unit", (2.6, 1.5, 1.6), pick="exterior_aircon_unit", skip="rusted")
    place("security_camera_01", (-.85, 1.5, 2.1), 25)
    place("utility_box_01", (-1.2, 1.5, 0))
    place("metal_trash_can", (1.2, 1.2, 0), 15, pick="rust", skip="lid")
    place("metal_trash_can", (1.95, 1.25, 0), 200, pick="metal_trash_can", skip="rust")
    for x, y, r, s in [(1.45, .5, 30, .95), (2.1, .6, 150, 1.05), (2.75, 1.05, 260, 1.1)]:
        place("trashbag", (x, y, 0), r, s)
    place("cardboard_box_01", (.82, .5, 0), 24)
    place("cardboard_box_01", (.86, .54, .33), 58, .8)
    place("old_tyre", (-1.85, 1.45, 0), 5, tilt=(-14, 0))
    place("fire_hydrant", (-1.35, .1, 0), -20, skip="aged")
    place("street_rat", (-.12, -1.35, .006), 130, 1.5)
    light("SPOT", (-2.2, -.3, 3.6), 1100, (1, .58, .25), aim=(-.1, .6, .2), size=.07, spot_size=math.radians(130), spot_blend=.6)
    light("AREA", (3.4, -1.6, 2.6), 170, (.16, .45, 1), aim=(1, 1, .6), size=.6)
    light("AREA", (-.5, 1.2, 4.2), 90, (1, .3, .35), aim=(-.2, -1.2, 0), size=.5)
    world("dikhololo_night", .4)
    camera((.12, -3.15, .36), (.2, 1, .88), 27, 4, (-.1, -.8, .2))


def share(s, k, n, out):
    """Render 1/N of the samples with its own noise pattern, keeping the raw light, surface colour and normals."""
    s.cycles.samples, s.cycles.seed = math.ceil(s.cycles.samples / n), k
    s.cycles.adaptive_threshold *= math.sqrt(n)  # so that the merged noise matches a single full render
    s.cycles.use_denoising = False
    layer = s.view_layers[0]
    layer.cycles.denoising_store_passes = True
    layer.update_render_passes()
    s.render.image_settings.media_type = "MULTI_LAYER_IMAGE"
    s.render.image_settings.file_format, s.render.image_settings.color_depth = "OPEN_EXR_MULTILAYER", "32"
    exr = out.with_suffix(".exr")
    out.parent.mkdir(parents=True, exist_ok=True)
    s.render.filepath = str(exr)
    bpy.ops.render.render(write_still=True)
    import OpenEXR
    chans = {name: c for part in OpenEXR.File(str(exr), separate_channels=True).parts for name, c in part.channels.items()}

    def grab(name, axes):
        return np.dstack([next(c.pixels for key, c in chans.items() if key.endswith(f"{name}.{x}")) for x in axes])

    np.savez_compressed(out, colour=grab("Combined", "RGB").astype(np.float16), albedo=grab("Denoising Albedo", "RGB").astype(np.float16),
                        normal=grab("Denoising Normal", "XYZ").astype(np.float16))
    exr.unlink()
    print("share", k, "of", n, "saved to", out)


def merge(directory, s):
    import pyoidn
    files = sorted(directory.rglob("*.npz"))
    if not files:
        raise SystemExit(f"no shares in {directory}")
    total = {}
    for f in files:
        with np.load(f) as z:
            for key in z.files:
                total[key] = total.get(key, 0) + z[key].astype(np.float32) / len(files)
    px = pyoidn.denoise(np.ascontiguousarray(total["colour"]), albedo=np.ascontiguousarray(np.clip(total["albedo"], 0, 1)), normal=np.ascontiguousarray(total["normal"]), hdr=True)
    h, w = px.shape[:2]
    im = bpy.data.images.new("merged", w, h, float_buffer=True, alpha=False)
    im.colorspace_settings.name = "Linear Rec.709"
    im.pixels.foreach_set(np.dstack([px[::-1], np.ones((h, w), np.float32)]).astype(np.float32).ravel())
    im.save_render(s.render.filepath, scene=s)
    print("merged", len(files), "shares into", s.render.filepath)


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("scene", choices=SCENES)
    p.add_argument("--width", type=int, default=1920)
    p.add_argument("--samples", type=int, default=200)
    p.add_argument("--res", default="2k", choices=["1k", "2k", "4k"], help="texture resolution, as downloaded")
    p.add_argument("--part", help="K/N: render share K of N of the samples, for merging; writes a .npz instead of an image")
    p.add_argument("--merge", type=Path, help="combine the .npz shares in this folder, denoise and save the image (needs pyoidn)")
    p.add_argument("--threads", type=int, default=0)
    p.add_argument("--out", type=Path)
    a = p.parse_args()
    global RES
    RES = a.res
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    if not a.merge:
        globals()[a.scene]()
    s.render.engine = "CYCLES"
    s.cycles.samples, s.cycles.use_denoising, s.cycles.denoiser = a.samples, True, "OPENIMAGEDENOISE"
    s.cycles.use_adaptive_sampling, s.cycles.adaptive_threshold = True, .02
    s.cycles.sample_clamp_indirect, s.cycles.transparent_max_bounces, s.cycles.max_bounces = 6, 24, 8
    s.render.resolution_x, s.render.resolution_y = a.width, round(a.width * 9 / 16)
    if a.threads:
        s.render.threads_mode, s.render.threads = "FIXED", a.threads
    s.view_settings.view_transform, s.view_settings.look = "AgX", "AgX - Medium High Contrast"
    s.render.image_settings.file_format, s.render.image_settings.quality = "JPEG", 92
    s.render.filepath = str((a.out or ROOT / "demo" / f"{a.scene}.jpg").resolve())
    if a.merge:
        return merge(a.merge, s)
    print(a.scene, len(s.objects), "objects")
    if a.part:
        return share(s, *map(int, a.part.split("/")), Path(s.render.filepath).with_suffix(".npz"))
    bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    main()
