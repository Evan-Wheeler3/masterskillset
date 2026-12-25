#!/usr/bin/env python3
"""Build Grandpa's living room for On the Fly: place the furniture, bake the light in Cycles, export for three.js.

  pip install bpy pillow pyoidn             # plus Node.js, used to compact the meshes
  python3 web/on-the-fly/fetch.py
  python3 scripts/download_assets.py --res 2k --id book_encyclopedia_set_01
  python3 web/on-the-fly/build.py --look 0  # a quick picture of the room, nothing else
  python3 web/on-the-fly/build.py           # --draft for a fast, blurry bake; --reuse keeps light already baked

Writes web/on-the-fly/build/ (ignored by Git). Uses the storeroom's build script as a library and changes nothing in it.
Two sets of light are baked, daylight and lamplight, so the page can fade from one to the other. Direct sun is live.
"""
import argparse, json, math, random, subprocess, sys
from pathlib import Path

p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
p.add_argument("--draft", action="store_true")
p.add_argument("--reuse", action="store_true")
p.add_argument("--out", type=Path, default=Path(__file__).resolve().parent / "build")
p.add_argument("--look", type=int, default=-1)
A = p.parse_args()
sys.argv = sys.argv[:1]
HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "storeroom"))
import build as room  # noqa: E402
sys.path.insert(0, str(HERE))
import patterns  # noqa: E402
import bpy  # noqa: E402
import numpy as np  # noqa: E402
from mathutils import Matrix, Vector  # noqa: E402
from PIL import Image  # noqa: E402

r, OUT = room.r, A.out.resolve()
OUT.mkdir(exist_ok=True)
room.OUT = OUT
W, D, H = 3.0, 2.5, 2.6                 # half width, half depth, height
WIN = (-1.0, 1.0, .92, 2.2)             # window opening in the south wall: x0, x1, z0, z1
info, GROUP, GLASS, LOOSE, SOLID = {}, {"big": [], "small": [], "trim": []}, [], {}, []
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene


def put(group, aid, at, rot=0, scale=1, keep=1.0, solid=0, **k):
    obs = r.place(aid, at, rot, scale, **k)
    for o in list(obs):
        if all("glass" in m.name for m in o.data.materials):
            GLASS.append(o); obs.remove(o); continue
        if keep < 1 and len(o.data.polygons) > 300:
            o.modifiers.new("d", "DECIMATE").ratio = keep
    if group in GROUP:
        GROUP[group] += obs
    else:
        LOOSE[group] = obs
    if solid:
        lo, hi = bounds(obs)
        SOLID.append([round(v, 3) for v in (lo.x, lo.y, hi.x, hi.y)])
    return obs


def bounds(obs):
    bpy.context.view_layer.update()
    q = [o.matrix_world @ v.co for o in obs for v in o.data.vertices]
    return Vector(map(min, zip(*q))), Vector(map(max, zip(*q)))


def paint(name, colour, rough=.5, metal=0):
    m = bpy.data.materials.get(name)
    if not m:
        m = bpy.data.materials.new(name); m.use_nodes = True
        b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
        b.inputs["Base Color"].default_value, b.inputs["Roughness"].default_value, b.inputs["Metallic"].default_value = (*colour, 1), rough, metal
        info.setdefault("paints", {})[name] = [*colour, rough, metal]
    return m


def drawn(name, im, like):
    """A material with our own colours and a scanned cloth's weave."""
    f = OUT / f"src_{name}.png"; im.save(f)
    m = {**r.maps(r.folder(like), like), "base": f}
    mat = bpy.data.materials.new(name); r.pbr(mat, m); return mat


def cloth(name, aid):
    if aid not in room.MAPS:
        m = bpy.data.materials.new(aid); r.pbr(m, r.maps(r.folder(aid), aid))
    return bpy.data.materials[aid]


def mesh(name, vs, fs, uvs, mat, group=None, smooth=False):
    me = bpy.data.meshes.new(name); me.from_pydata(vs, [], fs)
    lay = me.uv_layers.new(name="UVMap")
    lay.data.foreach_set("uv", [c for l in me.loops for c in uvs[l.vertex_index]])
    me.materials.append(mat)
    if smooth: me.shade_smooth()
    o = bpy.data.objects.new(name, me); S.collection.objects.link(o)
    if group: GROUP[group].append(o)
    return o


def box(lo, hi, mat, group="trim", bevel=.004):
    lo, hi = Vector(lo), Vector(hi)
    bpy.ops.mesh.primitive_cube_add(size=1, location=(lo + hi) / 2); o = bpy.context.object
    o.data.transform(Matrix.Diagonal((*(hi - lo), 1))); o.data.uv_layers[0].name = "UVMap"; o.data.materials.append(mat)
    if bevel: m = o.modifiers.new("b", "BEVEL"); m.width = bevel; m.segments = 2
    GROUP[group].append(o); return o


def wall(name, aid, w, h, tile, mw, hole=None):
    """A flat wall, optionally with a rectangular opening. The light picture covers it edge to edge."""
    xs, ys = [-w / 2, w / 2], [0, h]
    if hole: xs, ys = [-w / 2, hole[0], hole[1], w / 2], [0, hole[2], hole[3], h]
    vs = [(x, y, 0) for y in ys for x in xs]; n = len(xs)
    fs = [(j * n + i, j * n + i + 1, (j + 1) * n + i + 1, (j + 1) * n + i) for j in range(len(ys) - 1) for i in range(n - 1) if not (hole and i == 1 and j == 1)]
    o = mesh(name, vs, fs, [(x / tile, y / tile) for x, y, _ in vs], cloth(name, aid))
    room.planar(o.data, "LM", lambda c: (c.x / w + .5, c.y / h)); o.matrix_world = mw
    return o


def curtain(x0, x1, side):
    """Heavy cloth gathered at the side of the window."""
    n, m, vs, uv = 90, 30, [], []
    for j in range(m + 1):
        t = j / m; z = 2.42 - 2.3 * t; pinch = math.exp(-((t - .55) / .2) ** 2)
        for i in range(n + 1):
            s = i / n; x = x0 + (x1 - x0) * s; edge = x0 if side < 0 else x1
            x = edge + (x - edge) * (1 - .55 * pinch)
            fold = math.sin(s * 44 + math.sin(t * 3 + s * 5) * .5) * (.034 + .012 * math.sin(s * 13)) * (1 - .4 * pinch)
            vs.append((x, -D + .12 + fold, z)); uv.append((s * 2.2, t * 3))
    fs = [(j * (n + 1) + i, j * (n + 1) + i + 1, (j + 1) * (n + 1) + i + 1, (j + 1) * (n + 1) + i) for j in range(m) for i in range(n)]
    mesh("curtain", vs, fs, uv, cloth("c", "velour_velvet"), "trim", True)


def rug(cx, cy, w, d):
    n, k = 60, 44
    rng = random.Random(4); vs, uv = [], []
    for j in range(k + 1):
        for i in range(n + 1):
            x, y = w * (i / n - .5), d * (j / k - .5)
            vs.append((cx + x, cy + y, .009 + .0025 * math.sin(x * 7 + 1) * math.sin(y * 6))); uv.append((i / n, j / k))
    fs = [(j * (n + 1) + i, j * (n + 1) + i + 1, (j + 1) * (n + 1) + i + 1, (j + 1) * (n + 1) + i) for j in range(k) for i in range(n)]
    mesh("rug", vs, fs, uv, drawn("persian_rug", patterns.rug(), "quatrefoil_jacquard_fabric"), "big", True)
    e = .05; b = paint("rug_edge", (.16, .035, .03), .95)
    for lo, hi in (((cx - w / 2 - e, cy - d / 2 - e), (cx + w / 2 + e, cy - d / 2)), ((cx - w / 2 - e, cy + d / 2), (cx + w / 2 + e, cy + d / 2 + e)), ((cx - w / 2 - e, cy - d / 2), (cx - w / 2, cy + d / 2)), ((cx + w / 2, cy - d / 2), (cx + w / 2 + e, cy + d / 2))):
        box((*lo, .001), (*hi, .013), b, "big", .003)


# ---- The room itself
drawn("wallpaper", patterns.wallpaper(), "floral_jacquard")
X, Z = Matrix.Rotation(math.pi / 2, 4, "X"), lambda a: Matrix.Rotation(math.radians(a), 4, "Z")
T = Matrix.Translation
SHELL = {
    "north": (wall("north", "wallpaper", 2 * W, H, .86, T((0, D, 0)) @ X), 1024, 512),
    "south": (wall("south", "wallpaper", 2 * W, H, .86, T((0, -D, 0)) @ Z(180) @ X, (-WIN[1], -WIN[0], WIN[2], WIN[3])), 1024, 512),
    "west": (wall("west", "wallpaper", 2 * D, H, .86, T((-W, 0, 0)) @ Z(90) @ X), 1024, 512),
    "east": (wall("east", "wallpaper", 2 * D, H, .86, T((W, 0, 0)) @ Z(-90) @ X), 1024, 512),
    "floor": (wall("floor", "herringbone_parquet", 2 * W, 2 * D, 1.5, T((0, -D, 0))), 1024, 1024),
    "ceiling": (wall("ceiling", "plastered_wall", 2 * W, 2 * D, 2, T((0, D, H)) @ Matrix.Rotation(math.pi, 4, "X")), 1024, 1024),
}
white, brass = paint("white_paint", (.72, .69, .62), .42), paint("brass", (.62, .43, .18), .32, 1)
for (x0, y0, x1, y1) in ((-W, D - .018, W, D), (-W, -D, W, -D + .018), (-W, -D, -W + .018, D), (W - .018, -D, W, D)):
    box((x0, y0, 0), (x1, y1, .13), white)
    box((x0, y0, .13), (x1, y1, .142), white, bevel=.005)
for (x0, y0, x1, y1) in ((-W, D - .05, W, D), (-W, -D, W, -D + .05), (-W, -D, -W + .05, D), (W - .05, -D, W, D)):
    box((x0, y0, H - .05), (x1, y1, H), white, bevel=.018)
x0, x1, z0, z1 = WIN
for a, b in (((x0 - .07, -D, z0 - .02), (x0, -D + .03, z1 + .08)), ((x1, -D, z0 - .02), (x1 + .07, -D + .03, z1 + .08)), ((x0 - .07, -D, z1), (x1 + .07, -D + .03, z1 + .08)), ((x0 - .12, -D - .16, z0 - .045), (x1 + .12, -D + .1, z0))):
    box(a, b, white)
for a, b in (((x0 - .02, -D - .16, z0), (x0, -D, z1)), ((x1, -D - .16, z0), (x1 + .02, -D, z1)), ((x0, -D - .16, z1), (x1, -D, z1 + .02))):
    box(a, b, white, bevel=0)  # the depth of the wall
mid, f = (z0 + z1) / 2, .035
def sash(lo, hi, y, group):
    for a, b in (((x0, y, lo), (x0 + f, y + .03, hi)), ((x1 - f, y, lo), (x1, y + .03, hi)), ((x0 + f, y, lo), (x1 - f, y + .03, lo + f)), ((x0 + f, y, hi - f), (x1 - f, y + .03, hi)), ((-.012, y + .006, lo + f), (.012, y + .024, hi - f))):
        box(a, b, white, group, .003)
sash(mid - .01, z1, -D - .13, "trim")
GROUP["sash"] = []; sash(z0, mid + .02, -D - .09, "sash"); LOOSE["sash"] = GROUP.pop("sash")
bpy.ops.mesh.primitive_cylinder_add(vertices=14, radius=.013, depth=2.9, location=(0, -D + .12, 2.44), rotation=(0, math.pi / 2, 0)); rod = bpy.context.object
rod.data.uv_layers[0].name = "UVMap"; rod.data.materials.append(brass); GROUP["trim"].append(rod)
curtain(-1.42, -.86, -1); curtain(.86, 1.42, 1)

# ---- Furniture. Things face south (-y) when not turned
rug(-.55, .05, 2.3, 2.9)
put("big", "modern_wooden_cabinet", (-W + .3, .05, 0), 90, .82, keep=.35, solid=1, skip="path")
top = bounds(GROUP["big"][-3:])[1].z
put("tv", "Television_01", (-W + .33, .05, top), 90, 1.12)
put("big", "ArmChair_01", (.42, .05, .012), -90, 1.06, solid=1)
put("big", "CoffeeTable_01", (-1.02, .05, .012), 90, .86, keep=.6, solid=1)
tab = bounds(GROUP["big"][-1:])[1].z - .001
put("big", "sofa_03", (.35, D - .56, 0), 0, .92, keep=.9, solid=1)
put("small", "throw_pillows_01", (-.42, D - .62, .53), 12, .8, pick="pillow01", keep=.5)
put("big", "side_table_tall_01", (.5, .92, 0), 0, .86, keep=.5, solid=1)
side = bounds(GROUP["big"][-1:])[1].z
put("small", "vintage_oil_lamp", (.5, .92, side), 0, 1, keep=.6, skip="flame")
info["flame"] = [.5, .92, side + .475]
put("big", "round_wooden_table_01", (1.95, -1.32, 0), 0, .82, keep=.6, solid=1)
dine = bounds(GROUP["big"][-2:])[1].z
put("big", "painted_wooden_chair_01", (1.16, -1.5, 0), 98, 1, solid=1)
put("big", "painted_wooden_chair_01", (2.05, -.52, 0), 5, 1, solid=1)
put("big", "wooden_bookshelf_worn", (W - .3, .42, 0), -90, .94, keep=.8, solid=1)
shelf = bounds(GROUP["big"][-1:])
put("clock", "vintage_grandfather_clock_01", (W - .24, 1.62, 0), -90, 1, keep=.8, solid=1, pick="Body")
GROUP["big"] += LOOSE.pop("clock")
hand = Matrix.Translation((W - .24, 1.62, 0)) @ Z(-90)
info["clock"] = [*(hand @ Vector((0, -.118, 1.725))), 0]
rng, k = random.Random(8), 0
for z in (.365, .625, .9, 1.2):
    y = shelf[0].y + .12
    while y < shelf[0].y + rng.uniform(.55, 1.05):
        k = k % 20 + 1
        put("small", "book_encyclopedia_set_01", (W - .36 + rng.uniform(-.02, .02), y, z), -90 + rng.uniform(-3, 3), .95, pick=f"book{k:02}", keep=.14); y += .046
put("big", "potted_plant_02", (-W + .42, D - .42, 0), 200, 1.25, keep=.35, pick="leaves", solid=1, centre=False)
put("big", "potted_plant_02", (-W + .42, D - .42, 0), 200, 1.25, keep=.5, pick="pot", skip="leaves", centre=False)
put("big", "potted_plant_02", (-W + .42, D - .42, 0), 200, 1.25, keep=.06, pick="dirt", centre=False)
put("big", "side_table_tall_01", (-2.4, -2.05, 0), 0, 1, keep=.5, solid=1)
side2 = bounds(GROUP["big"][-1:])[1].z
put("small", "Ukulele_01", (-1.62, -D + .13, .02), 8, 1.1, keep=.6, tilt=(-9, 0))

# ---- What a fly dreams about
C = (-.8, .2)
put("small", "tea_set_01", (*C, tab), 0, 1.35, pick="plate_large_circular", keep=.6)
put("small", "carrot_cake", (*C, tab + .014), 30, .92)
info["cake"] = [*C, tab + .014, .106, .095]
cup = (-.72, -.24)
put("small", "tea_set_01", (*cup, tab), 0, 1, pick="saucer_circular_04", keep=.8)
c = put("small", "tea_set_01", (*cup, tab + .008), 60, 1, pick="cup_small_01")
lo, hi = bounds(c); info["cup"] = [round(v, 4) for v in ((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, lo.z, hi.z)]
put("small", "round_spectacles", (-1.1, -.12, tab + .012), 60, .95, keep=.35)
put("small", "standing_picture_frame_01", (-W + .3, .72, top), 70, .95)
put("small", "potted_plant_04", (-W + .3, -.72, top), 0, .95)
put("small", "wooden_cutting_board", (1.72, -1.2, dine), 35, .8, keep=.5)
put("small", "croissant", (1.72, -1.2, dine + .032), 20, .95)
put("small", "wooden_bowl_01", (2.12, -1.5, dine), 0, .95, keep=.5)
put("small", "food_apple_01", (2.07, -1.5, dine + .028), 0, .9, keep=.5)
put("small", "food_apple_01", (2.17, -1.46, dine + .03), 80, .85, keep=.5, tilt=(20, 10))
put("small", "bananas", (2.2, -1.08, dine), 120, .95, pick="bananas_bunch", keep=.35)
put("small", "tea_set_01", (1.75, -1.62, dine), 140, 1, pick="teapot_01", keep=.7, centre=False)
put("small", "rubber_duck_toy", (.62, -D - .03, z0), 25, .42)

# ---- Pictures, and where their paintings are
pics = [("fancy_picture_frame_01", (.35, D - .012, 1.68), 0, 1.5, (.54, .40)), ("fancy_picture_frame_02", (-W + .012, .05, 1.75), 90, .95, (.39, .50)), ("hanging_picture_frame_02", (2.1, -D + .012, 1.72), 180, .95, (.6, .36))]
info["pictures"] = []
for aid, at, rot, s, (w, h) in pics:
    put("trim", aid, at, rot, s, keep=.3 if aid.endswith("e_02") and "fancy" in aid else 1, centre=False)
    info["pictures"].append([*at, rot, w * s, h * s])

# ---- Things that move or break
FAN = (-1.0, .05, H)
put("trim", "ceiling_fan", FAN, 0, 1, keep=.5, skip="blades", centre=False)
put("fan", "ceiling_fan", (0, 0, 0), 0, 1, pick="blades", centre=False)
info["fan"] = FAN
put("vase", "ceramic_vase_01", (0, 0, 0), 0, .72, keep=.4)
info["vases"] = [[-2.4, -2.05, side2], [-W + .28, -.42, top], [1.95, -1.05, dine], [.18, D - .1, 1.0]][:3]
info.update(room=[W, D, H], window=[*WIN], solid=SOLID, tv=[-W + .33, .05, top, 1.12], table=tab, chair=[.42, .05])

SKY = lambda e: r.light("AREA", (0, -D - .02, (WIN[2] + WIN[3]) / 2), e, (.74, .87, 1), aim=(0, D, .9), size=1.9, shape="RECTANGLE", size_y=1.2)
SUN = lambda e: r.light("SUN", (0, -6, 6), e, (1, .86, .66), aim=(.4, -1.2, 0.3), size=.6)
def LAMP():
    r.light("POINT", info["flame"], 26, (1, .55, .24), size=.03)
    r.light("POINT", (FAN[0], FAN[1], H - .6), 34, (1, .72, .42), size=.12)
    r.light("AREA", (-W + .62, .05, top + .25), 5, (.45, .6, 1), aim=(0, .05, .6), size=.4)


def clear():
    for o in [o for o in S.objects if o.type == "LIGHT"]: bpy.data.objects.remove(o)


S.render.engine = "CYCLES"; S.world = bpy.data.worlds.new("w")
S.cycles.max_bounces, S.cycles.diffuse_bounces, S.cycles.sample_clamp_indirect = 7, 6, 8
if A.look >= 0:
    views = [((2.6, -1.9, 2.1), (-1, .5, .7), 19), ((-2.5, 2.0, 1.9), (.8, -.8, .7), 19), ((-.35, -.75, .78), (-.95, .25, tab), 30), ((-.6, .05, 1.1), (-2.7, .05, .9), 35), ((1.2, -.6, 1.4), (2.7, .9, 1.1), 24)]
    SKY(170); SUN(22); LAMP() if A.look == 4 else 0
    r.camera(*views[A.look], 16); S.cycles.samples = 24; S.cycles.use_denoising = True
    S.render.resolution_x, S.render.resolution_y = 800, 500; S.view_settings.exposure = .6
    for o in LOOSE["fan"]: o.matrix_world = T(FAN)
    S.render.filepath = str(OUT / f"look{A.look}.png"); bpy.ops.render.render(write_still=True)
    for a in ("tv",): print(a, [tuple(round(c, 3) for c in v) for v in bounds(LOOSE[a])])
    print({k: v for k, v in info.items() if k != "paints"}); sys.exit()

# ---- Join, unwrap
for n, obs in GROUP.items():
    o = room.merge(obs, n); room.unwrap(o); SHELL[n] = (o, *((2048, 2048) if n == "big" else (1024, 1024)))
glass = room.merge(GLASS, "glass")
loose = {}
for n, obs in LOOSE.items():
    loose[n] = room.merge(obs, n); loose[n].hide_render = n in ("fan", "vase")
for m in bpy.data.materials:  # bake every surface as non-metal, so metals keep their light too
    for n in (m.node_tree.nodes if m.node_tree else ()):
        if n.type == "BSDF_PRINCIPLED":
            for l in list(n.inputs["Metallic"].links): m.node_tree.links.remove(l)
            n.inputs["Metallic"].default_value = 0


def bake(o, w, h, samples, passes, tag):
    old = OUT / f"{o.name}_{tag}.npy"
    if A.reuse and old.exists(): return np.load(old)
    img = bpy.data.images.new("bake", w, h, float_buffer=True, alpha=False); img.colorspace_settings.name = "Non-Color"
    for s in o.material_slots:
        nt = s.material.node_tree; n = nt.nodes.get("BAKE") or nt.nodes.new("ShaderNodeTexImage"); n.name, n.image, nt.nodes.active = "BAKE", img, n
    o.data.uv_layers["UVMap"].active_render = True; o.data.uv_layers.active = o.data.uv_layers["LM"]
    bpy.ops.object.select_all(action="DESELECT"); o.select_set(True); bpy.context.view_layer.objects.active = o
    S.cycles.samples = samples
    bpy.ops.object.bake(type="DIFFUSE", pass_filter=passes, uv_layer="LM", margin=5, margin_type="EXTEND")
    px = np.empty(w * h * 4, np.float32); img.pixels.foreach_get(px); px = room.denoise(px.reshape(h, w, 4)[..., :3]); bpy.data.images.remove(img)
    np.save(old, px); return px


q, n = (4, 12) if A.draft else (1, 20)
light, sets = {}, {}
for tag, make, passes in (("sky", lambda: SKY(170), {"DIRECT", "INDIRECT"}), ("sun", lambda: SUN(22), {"INDIRECT"}), ("lamp", LAMP, {"DIRECT", "INDIRECT"})):
    clear(); make()
    for name, (o, w, h) in SHELL.items():
        sets[name, tag] = bake(o, w // q, h // q, n, passes, tag); print("baked", tag, name, sets[name, tag].mean().round(4), flush=True)
for name in SHELL:
    light[name] = dict(day=room.encode(sets[name, "sky"] + sets[name, "sun"], name + "_day"), lamp=room.encode(sets[name, "lamp"], name + "_lamp"))

# ---- Pictures of the surfaces, sized by how close a fly gets
SIZE = dict(carrot_cake=1024, wallpaper=1024, herringbone_parquet=1024, CoffeeTable_01=1024, ArmChair_01=1024, Armchair_01=1024, sofa_03=1024, round_wooden_table_01=1024, vintage_grandfather_clock_01=1024, Television_01=1024, persian_rug=1024, wooden_bookshelf_worn=1024, tea_set_01=1024, croissant=1024, fancy_picture_frame_01_canvas=1024, plastered_wall=1024)


def read(f):
    if f.suffix == ".exr":
        im = bpy.data.images.load(str(f)); im.colorspace_settings.name = "Non-Color"
        px = np.empty(im.size[0] * im.size[1] * im.channels, np.float32); im.pixels.foreach_get(px)
        px = px.reshape(im.size[1], im.size[0], im.channels)[::-1]
        px = np.repeat(px[..., :1], 3, -1) if im.channels < 3 else px[..., :3]
        return Image.fromarray((np.clip(px, 0, 1) * 255 + .5).astype(np.uint8))
    im = Image.open(f)
    return Image.fromarray((np.asarray(im) >> 8).astype(np.uint8)) if im.mode.startswith("I") else im


def textures(name):
    m, out, big = room.MAPS[name], {}, SIZE.get(name, 512)
    fit = lambda im, s: im.resize((s, s), Image.LANCZOS)
    def save(im, kind, quality):
        out[kind] = f"{name.replace('.', '_')}_{kind}.webp"; im.save(OUT / out[kind], quality=quality, method=6)
    base = fit(read(m["base"]).convert("RGB"), big)
    if "alpha" in m: base.putalpha(fit(read(m["alpha"]).convert("L"), big)); out["cut"] = True
    save(base, "b", 84)
    if "normal" in m: save(fit(read(m["normal"]).convert("RGB"), big), "n", 88)
    else:
        gl = list(m["base"].parent.glob(m["base"].name.split("_diff_")[0] + "_nor_gl_*"))
        if gl: x, y, z = fit(read(gl[0]).convert("RGB"), big).split(); save(Image.merge("RGB", (x, y.point(lambda v: 255 - v), z)), "n", 88)
    if "arm" in m: save(fit(read(m["arm"]).convert("RGB"), big // 2), "a", 80)
    else:
        ro = fit(read(m["rough"]).convert("L"), big // 2) if "rough" in m else Image.new("L", (big // 2,) * 2, 150)
        me = fit(read(m["metal"]).convert("L"), big // 2) if "metal" in m else Image.new("L", ro.size, 0)
        save(Image.merge("RGB", (Image.new("L", ro.size, 255), ro, me)), "a", 80)
    return out


objs = [glass, *loose.values(), *(v[0] for v in SHELL.values())]
used = {s.material for o in objs for s in o.material_slots if s.material}
mats = {m.name: textures(m.name) for m in used if m.name in room.MAPS and "glass" not in m.name}
print("plain:", [m.name for m in used if m.name not in mats])
for m in used:  # the page builds its own materials and needs only the names
    m.node_tree.nodes.clear(); a, b = m.node_tree.nodes.new("ShaderNodeOutputMaterial"), m.node_tree.nodes.new("ShaderNodeBsdfPrincipled"); m.node_tree.links.new(b.outputs[0], a.inputs[0])
bpy.ops.object.select_all(action="DESELECT"); tris = {}
for o in objs:
    o.hide_render = False; o.select_set(True); o.data.calc_loop_triangles(); tris[o.name] = len(o.data.loop_triangles); o.data.uv_layers.active_index = 0
bpy.ops.export_scene.gltf(filepath=str(OUT / "raw.glb"), use_selection=True, export_materials="EXPORT", export_animations=False, export_yup=True)
room.pack()
info.update(light=light, materials=mats, triangles=tris)
info["files"] = ["scene.glb", *(f"lm_{n}_{t}.webp" for n in light for t in ("day", "lamp")), *sorted({f for m in mats.values() for k, f in m.items() if k != "cut"})]
(OUT / "scene.json").write_text(json.dumps(info))
print("done", tris, sum(tris.values()), "triangles", round(sum((OUT / f).stat().st_size for f in info["files"]) / 1e6, 1), "MB")
