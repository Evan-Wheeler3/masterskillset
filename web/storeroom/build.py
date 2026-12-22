#!/usr/bin/env python3
"""Build the walkable storeroom for phone browsers: simplify the models, bake Cycles light, export for three.js.

  pip install bpy pillow pyoidn
  python3 scripts/download_assets.py --res 2k $(python3 web/storeroom/build.py --assets)
  python3 web/storeroom/build.py            # add --draft for a quick, noisy bake

Writes web/storeroom/build/ (ignored by Git): scene.glb, scene.json and WebP textures. Serve web/storeroom over HTTP.
"""
import argparse
import json
import math
import random
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent.parent / "demo"))
EXTRA = ["weathered_brown_planks", "wooden_bookshelf_worn", "WoodenTable_01"]
if "--assets" in sys.argv:
    sys.argv.append("storeroom")
    print(" ".join(f"--id {a}" for a in EXTRA), end=" ")
import render_demo as r  # noqa: E402  (prints its own list and exits for --assets)
import bpy  # noqa: E402
import numpy as np  # noqa: E402
import pyoidn  # noqa: E402
from mathutils import Matrix, Vector  # noqa: E402
from PIL import Image  # noqa: E402

OUT = HERE / "build"
X0, X1, Y0, Y1, H = -2.6, 3.4, -4.6, 1.6, 3.3  # room, metres
WARM = (1, .5, .17)
MAPS, PROPS, SOLID = {}, [], []

plain_pbr = r.pbr


def pbr(mat, m, *a, **k):
    MAPS[mat.name] = m
    return plain_pbr(mat, m, *a, **k)


r.pbr = pbr


def put(aid, at, rot=0, *a, keep=1.0, solid=False, **k):
    obs = r.place(aid, at, rot, *a, **k)
    if keep < 1:
        for o in obs:
            if len(o.data.polygons) > 400:
                o.modifiers.new("d", "DECIMATE").ratio = keep
    PROPS.extend(obs)
    if solid:
        bpy.context.view_layer.update()
        p = [o.matrix_world @ v.co for o in obs for v in o.data.vertices]
        SOLID.append([round(f(q[i] for q in p), 3) for f in (min, max) for i in (0, 1)])
    return obs


def slab(name, aid, w, h, tile, mw, cells=1):
    """A flat, tiled wall. The scan's relief comes from its normal map."""
    m = r.maps(r.folder(aid), aid)
    mat = bpy.data.materials.get(aid) or bpy.data.materials.new(aid)
    if aid not in MAPS:
        r.pbr(mat, m)
    vs = [(w * (i / cells - .5), h * (j / cells - .5), 0) for j in range(cells + 1) for i in range(cells + 1)]
    n = cells + 1
    me = bpy.data.meshes.new(name)
    me.from_pydata(vs, [], [(j * n + i, j * n + i + 1, (j + 1) * n + i + 1, (j + 1) * n + i) for j in range(cells) for i in range(cells)])
    planar(me, "UVMap", lambda c: (c.x / tile, c.y / tile))
    planar(me, "LM", lambda c: (c.x / w + .5, c.y / h + .5))
    me.materials.append(mat)
    o = bpy.data.objects.new(name, me)
    o.matrix_world = mw
    bpy.context.collection.objects.link(o)
    return o


def planar(me, name, f):
    lay = me.uv_layers.new(name=name)
    lay.data.foreach_set("uv", [c for l in me.loops for c in f(me.vertices[l.vertex_index].co)])


def bar(a, b, rad, mat):
    a, b = Vector(a), Vector(b)
    bpy.ops.mesh.primitive_cylinder_add(vertices=10, radius=rad, depth=(b - a).length, location=(a + b) / 2, rotation=(b - a).to_track_quat("Z", "Y").to_euler())
    o = bpy.context.object
    o.data.uv_layers[0].name = "UVMap"
    o.data.materials.append(mat)
    PROPS.append(o)


def room(cells):
    w, d, cx, cy = X1 - X0, Y1 - Y0, (X0 + X1) / 2, (Y0 + Y1) / 2
    shell = {}
    r.surface("cobblestone_floor_08", (w, d), 2.4, cells, .05, matrix=Matrix.Translation((cx, cy, 0)))
    f = bpy.context.scene.objects["cobblestone_floor_08"]
    f.data.uv_layers[0].name = "UVMap"
    planar(f.data, "LM", lambda c: (c.x / w + .5, c.y / d + .5))
    shell["floor"] = (f, 2048, 2048)
    up = Matrix.Rotation(math.pi / 2, 4, "X")
    for name, at, turn, size in (("north", (cx, Y1 - .045, H / 2), 0, w), ("south", (cx, Y0, H / 2), 180, w), ("west", (X0, cy, H / 2), 90, d), ("east", (X1, cy, H / 2), -90, d)):
        shell[name] = (slab(name, "medieval_blocks_03", size, H, 2.6, Matrix.Translation(at) @ Matrix.Rotation(math.radians(turn), 4, "Z") @ up), 2048, 1024)
    shell["ceiling"] = (slab("ceiling", "weathered_brown_planks", w, d, 2, Matrix.Translation((cx, cy, H)) @ Matrix.Rotation(math.pi, 4, "X")), 1024, 1024)

    # The view from the still
    put("large_castle_door", (-1.45, 1.4, 0))
    put("wooden_barrels_01", (1.75, 1.1, 0), 20, pick="barrel01", keep=.7, solid=True)
    put("wooden_barrels_01", (2.5, .85, 0), 110, pick="barrel02", keep=.7, solid=True)
    lid, hinge = r.load("treasure_chest")["treasure_chest_lid"], Vector((0, .26, .42))
    lid.transform(Matrix.Translation(hinge) @ Matrix.Rotation(math.radians(-68), 4, "X") @ Matrix.Translation(-hinge))
    put("treasure_chest", (-.3, .3, .02), 16, centre=False, skip="lock", keep=.5, solid=True)
    put("wooden_crate_02", (1.3, .1, .02), 72, solid=True)
    lantern((1.12, .02, .5), 30, 34)
    for i, a in enumerate((20, 34, 8)):
        put("book_encyclopedia_set_01", (1.42, .12, .52 + i * .034), a, tilt=(0, 90), pick=f"book0{i + 1}", keep=.4)
    put("kite_shield", (.72, 1.22, .03), 4, tilt=(-11, 3))
    put("antique_estoc", (1.16, 1.48, 1.48), 0, tilt=(169, 0), keep=.7)

    # The rest of the room
    shelf = put("wooden_bookshelf_worn", (0, 0, 0))
    lo, hi = r.box([o.data for o in shelf])
    deep, wide = sorted((hi.x - lo.x, hi.y - lo.y))
    turn = -90 if hi.x - lo.x > hi.y - lo.y else 0
    for o in shelf:
        o.matrix_world = Matrix.Translation((X1 - deep / 2 - .03, -1.55, .02)) @ Matrix.Rotation(math.radians(turn), 4, "Z") @ o.matrix_world
    SOLID.append([X1 - deep - .05, -1.55 - wide / 2, X1, -1.55 + wide / 2])
    rng, k = random.Random(3), 0
    for z in (.405, .685, .975, 1.295):
        y = -1.55 - .55
        while y < -1.55 + rng.uniform(.1, .55):
            k = k % 20 + 1
            put("book_encyclopedia_set_01", (X1 - .4 + rng.uniform(-.02, .02), y, z), -90 + rng.uniform(-3, 3), pick=f"book{k:02}", keep=.2)
            y += .047
    table = put("WoodenTable_01", (.7, Y0 + .6, .01), 0, solid=True)
    top = r.box([o.data for o in table])
    top = top[1].z - top[0].z + .01
    lantern((.35, Y0 + .55, top), 200, 36)
    for i, a in enumerate((80, 97, 70, 88)):
        put("book_encyclopedia_set_01", (.98, Y0 + .6, top + .02 + i * .034), a, tilt=(0, 90), pick=f"book{i + 11}", keep=.4)
    for x, y, a, k in ((-2.05, -3.95, 40, 1), (-1.25, -4.1, 200, 2), (-2.1, -3.1, 130, 2)):
        put("wooden_barrels_01", (x, y, 0), a, pick=f"barrel0{k}", keep=.7, solid=True)
    put("wooden_barrels_01", (-1.75, -3.6, .92), 75, pick="barrel01", keep=.7)
    put("wooden_crate_02", (2.6, Y0 + .5, .02), 4, solid=True)
    put("wooden_crate_02", (2.55, Y0 + .48, .5), -7, .92)

    # Ceiling hatch: the cool light
    iron = bpy.data.materials.new("iron")
    iron.use_nodes = True
    b = next(n for n in iron.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    b.inputs["Base Color"].default_value, b.inputs["Roughness"].default_value = (.03, .03, .035, 1), .5
    hx, hy, s = -1.75, -1.7, .45
    for i in range(-2, 3):
        bar((hx + i * .18, hy - s, H - .03), (hx + i * .18, hy + s, H - .03), .012, iron)
    for x0, y0, x1, y1 in ((-s, -s, s, -s), (-s, s, s, s), (-s, -s, -s, s), (s, -s, s, s)):
        bar((hx + x0, hy + y0, H - .02), (hx + x1, hy + y1, H - .02), .03, iron)
    r.light("AREA", (hx, hy, H - .06), 260, (.55, .7, 1), aim=(hx + 1.3, hy + 1.6, .2), size=.8)
    return shell, dict(hatch=[hx, hy, H - .005, s])


LANTERNS = []


def lantern(at, rot, watts):
    put("Lantern_01", at, rot, 1.35, keep=.4)
    p = (at[0], at[1], at[2] + .15)
    r.light("POINT", p, watts, WARM, size=.014)
    LANTERNS.append([*p, watts])


def merge(objects, name):
    """Apply modifiers and join into one mesh, keeping material slots."""
    dg = bpy.context.evaluated_depsgraph_get()
    done = []
    for o in objects:
        me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg)
        me.transform(o.matrix_world)
        if o.matrix_world.determinant() < 0:
            me.flip_normals()
        while len(me.uv_layers) > 1:
            me.uv_layers.remove(me.uv_layers[-1])
        me.uv_layers[0].name = "UVMap"
        n = bpy.data.objects.new(o.name, me)
        bpy.context.collection.objects.link(n)
        done.append(n)
    for o in objects:
        bpy.data.objects.remove(o)
    bpy.ops.object.select_all(action="DESELECT")
    for n in done:
        n.select_set(True)
    bpy.context.view_layer.objects.active = done[0]
    if len(done) > 1:
        bpy.ops.object.join()
    done[0].name = name
    return done[0]


def unwrap(o):
    lm = o.data.uv_layers.new(name="LM")
    o.data.uv_layers.active = lm
    o.data.uv_layers["UVMap"].active_render = True
    bpy.ops.object.select_all(action="DESELECT")
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=.0008, area_weight=0, correct_aspect=False, scale_to_bounds=False)
    bpy.ops.object.mode_set(mode="OBJECT")


def bake(o, w, h, samples):
    """Light only (no surface colour), relief included. Returns linear RGB, bottom row first."""
    img = bpy.data.images.new("bake_" + o.name, w, h, float_buffer=True, alpha=False)
    img.colorspace_settings.name = "Non-Color"
    for s in o.material_slots:
        nt = s.material.node_tree
        n = nt.nodes.get("BAKE") or nt.nodes.new("ShaderNodeTexImage")
        n.name, n.image, nt.nodes.active = "BAKE", img, n
    o.data.uv_layers["UVMap"].active_render = True
    o.data.uv_layers.active = o.data.uv_layers["LM"]
    bpy.ops.object.select_all(action="DESELECT")
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.context.scene.cycles.samples = samples
    bpy.ops.object.bake(type="DIFFUSE", pass_filter={"DIRECT", "INDIRECT"}, uv_layer="LM", margin=6, margin_type="EXTEND")
    px = np.empty(w * h * 4, np.float32)
    img.pixels.foreach_get(px)
    np.save(OUT / f"{o.name}.npy", px.reshape(h, w, 4)[..., :3])
    return px.reshape(h, w, 4)[..., :3]


def denoise(px):
    """Open Image Denoise's lightmap filter; Blender does not denoise bakes itself."""
    src, out = np.ascontiguousarray(px, np.float32), np.empty(px.shape, np.float32)
    with pyoidn.Device() as dev:
        dev.commit()
        f = pyoidn.Filter(dev, "RTLightmap")
        f.set_image("color", src, pyoidn.OIDN_FORMAT_FLOAT3)
        f.set_image("output", out, pyoidn.OIDN_FORMAT_FLOAT3)
        f.commit()
        f.execute()
        if dev.get_error():
            raise RuntimeError(dev.get_error())
        f.release()
    return np.maximum(out, 0)


def encode(px, name):
    """Log-encode HDR light into 8 bits; the page decodes exp2(texel * (hi - lo) + lo)."""
    lum = px.max(-1)
    lit = lum[lum > 1e-5]
    lo, hi = max(-7.5, math.log2(np.percentile(lit, .5)) - 1), min(6, math.log2(np.percentile(lit, 99.97)))
    t = np.clip((np.log2(np.maximum(px, 1e-6)) - lo) / (hi - lo), 0, 1)
    t += (np.random.default_rng(1).random(t.shape[:2] + (1,)) - .5) / 255  # dither
    Image.fromarray((np.clip(t[::-1], 0, 1) * 255 + .5).astype(np.uint8)).save(OUT / f"lm_{name}.webp", quality=90, method=6)
    return [round(lo, 4), round(hi, 4)]


def textures(name, big):
    m, out = MAPS[name], {}
    size = {"b": 2048 if big else 1024, "n": 1024, "a": 1024}
    if any(w in name for w in ("Lantern", "book", "estoc", "clamps")):
        size = dict.fromkeys("bna", 512)

    def save(im, kind, q):
        f = f"{name}_{kind}.webp"
        im.convert("RGB").resize((size[kind],) * 2, Image.LANCZOS).save(OUT / f, quality=q, method=6)
        out[kind] = f

    def read(p):
        if p.suffix == ".exr":  # Pillow cannot read these
            im = bpy.data.images.load(str(p))
            im.colorspace_settings.name = "Non-Color"
            px = np.empty(im.size[0] * im.size[1] * im.channels, np.float32)
            im.pixels.foreach_get(px)
            px = px.reshape(im.size[1], im.size[0], im.channels)[::-1]
            px = np.repeat(px[..., :1], 3, -1) if im.channels < 3 else px[..., :3]
            return Image.fromarray((np.clip(px, 0, 1) * 255 + .5).astype(np.uint8))
        im = Image.open(p)
        return Image.fromarray((np.asarray(im) >> 8).astype(np.uint8)) if im.mode.startswith("I") else im

    def grey(p):
        return read(p).convert("L")

    save(read(m["base"]), "b", 84)
    if "normal" in m:
        save(read(m["normal"]), "n", 90)
    else:  # only an OpenGL map: flip green to match the rest
        x, y, z = read(next(m["base"].parent.glob(m["base"].name.split("_diff_")[0] + "_nor_gl_*"))).convert("RGB").split()
        save(Image.merge("RGB", (x, y.point(lambda v: 255 - v), z)), "n", 90)
    if "arm" in m:
        save(read(m["arm"]), "a", 80)
    else:
        ro = grey(m["rough"])
        me = grey(m["metal"]).resize(ro.size) if "metal" in m else Image.new("L", ro.size, 0)
        save(Image.merge("RGB", (Image.new("L", ro.size, 255), ro, me)), "a", 80)
    return out


def pack():
    """Shrink the mesh with 16-bit coordinates, which every WebGL browser reads without a decoder."""
    try:
        subprocess.run(["npx", "--yes", "@gltf-transform/cli@4.5.1", "quantize", str(OUT / "raw.glb"), str(OUT / "scene.glb")], check=True, stdout=subprocess.DEVNULL)
        (OUT / "raw.glb").unlink()
    except (OSError, subprocess.CalledProcessError) as e:
        print("not compacted, larger download:", e)
        (OUT / "raw.glb").replace(OUT / "scene.glb")


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--draft", action="store_true")
    p.add_argument("--reuse", action="store_true", help="keep light that is already baked")
    p.add_argument("--samples", type=int, default=0)
    a = p.parse_args()
    OUT.mkdir(exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = "CYCLES"
    s.cycles.max_bounces, s.cycles.diffuse_bounces, s.cycles.sample_clamp_indirect = 6, 5, 6
    s.world = bpy.data.worlds.new("w")
    shell, info = room(200)
    glass = merge([o for o in PROPS if "glass" in o.data.materials[0].name], "glass")
    props = merge([o for o in s.objects if o.type == "MESH" and o.name != "glass" and o.name not in shell and o != shell["floor"][0]], "props")
    shell["floor"][0].name = "floor"
    unwrap(props)
    shell["props"] = (props, 2048, 2048)
    for m in bpy.data.materials:  # bake every surface as non-metal, so metals keep their light too
        for n in m.node_tree.nodes:
            if n.type == "BSDF_PRINCIPLED":
                for l in list(n.inputs["Metallic"].links):
                    m.node_tree.links.remove(l)
                n.inputs["Metallic"].default_value = 0
    light = {}
    for name, (o, w, h) in shell.items():
        q = 4 if a.draft else 1
        old = OUT / f"{name}.npy"
        px = np.load(old) if a.reuse and old.exists() else bake(o, w // q, h // q, a.samples or (24 if a.draft else 64))
        light[name] = encode(denoise(px), name)
        print("baked", name, light[name], flush=True)
    used = {sl.material for o, *_ in shell.values() for sl in o.material_slots}
    mats = {m.name: textures(m.name, m.name in ("medieval_blocks_03", "cobblestone_floor_08", "treasure_chest"))
            for m in used if m.name in MAPS}
    for m in used:  # the page builds its own materials and needs only the names
        m.node_tree.nodes.clear()
        out, b = m.node_tree.nodes.new("ShaderNodeOutputMaterial"), m.node_tree.nodes.new("ShaderNodeBsdfPrincipled")
        m.node_tree.links.new(b.outputs[0], out.inputs[0])
    bpy.ops.object.select_all(action="DESELECT")
    tris = 0
    for o in [glass] + [v[0] for v in shell.values()]:
        o.select_set(True)
        o.data.calc_loop_triangles()
        tris += len(o.data.loop_triangles)
        o.data.uv_layers.active_index = 0
    bpy.ops.export_scene.gltf(filepath=str(OUT / "raw.glb"), use_selection=True, export_materials="EXPORT", export_animations=False, export_yup=True)
    pack()
    size = sum((OUT / f).stat().st_size for f in ["scene.glb", *(f"lm_{n}.webp" for n in light), *(f for m in mats.values() for f in m.values())])
    info.update(bytes=size, light=light, materials=mats, lanterns=LANTERNS, solid=SOLID, room=[X0, Y0, X1, Y1, H], triangles=tris)
    (OUT / "scene.json").write_text(json.dumps(info))
    print("done", tris, "triangles", {k: len(v[0].data.vertices) for k, v in shell.items()})


if __name__ == "__main__":
    main()
