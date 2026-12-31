#!/usr/bin/env python3
"""Forest creek: a 21-second film in one unbroken shot, built from the catalogue's scans and rendered in Blender Cycles.

  pip install bpy==5.1.2 scipy pillow
  python3 scripts/download_assets.py --res 1k $(python3 video/creek.py --list-assets)
  python3 video/creek.py --time 6 10 17 --width 960 --samples 24     # stills to look at
  python3 video/creek.py --frames 0:504 --out frames                 # the film, as EXR
  python3 video/finish.py frames --out film.mp4                      # mist, light, colour and sound

Every frame depends only on its number, so machines can share the work (.github/workflows/render-creek.yml).
"""
import argparse
import math
import random
import sys
import time
from pathlib import Path

ASSETS = ["forest_leaves_02", "Gravel043", "rock_moss_set_01", "rock_moss_set_02", "boulder_01", "fir_tree_01", "fir_sapling", "tree_small_02",
          "shrub_02", "shrub_04", "fern_02", "grass_medium_01", "grass_medium_02", "celandine_01", "flower_gazania", "nettle_plant",
          "dead_tree_trunk_02", "root_cluster_01", "meadow_2"]
if "--list-assets" in sys.argv:
    print(" ".join(f"--id {a}" for a in ASSETS))
    sys.exit()

ROOT = Path(__file__).resolve().parent.parent
sys.path[:0] = [str(ROOT / "demo"), str(ROOT / "video")]
import bpy  # noqa: E402
import numpy as np  # noqa: E402
from mathutils import Matrix, Quaternion, Vector  # noqa: E402
from mathutils.bvhtree import BVHTree  # noqa: E402

import creatures as C  # noqa: E402
import render_demo as R  # noqa: E402
import timeline as T  # noqa: E402

FALL_Y, LIP = 7.75, 1.62
SPRAY = 0.95


def load(aid, _import=R.load):
    """Reading the FBX files takes most of a minute, so keep the imported meshes in a .blend file."""
    if aid not in R.LIB:
        f = R.folder(aid) / "meshes.blend"
        if f.exists():
            with bpy.data.libraries.load(str(f)) as (src, dst):
                dst.meshes = [n for n in src.meshes if n.startswith("part:")]
            R.LIB[aid] = {me["part"]: me for me in dst.meshes}
        else:
            parts = _import(aid)
            for n, me in parts.items():
                me["part"], me.name = n, "part:" + n
            bpy.data.libraries.write(str(f), set(parts.values()), path_remap="ABSOLUTE")
    return R.LIB[aid]


R.load = load


# ---- node helpers -----------------------------------------------------------------------------------------------------
class Nodes:
    def __init__(self, name):
        self.mat = bpy.data.materials.new(name)
        self.mat.use_nodes = True
        self.nt = self.mat.node_tree
        self.nt.nodes.clear()

    def __call__(self, kind, *inputs, **settings):
        n = self.nt.nodes.new("ShaderNode" + kind)
        for k, v in settings.items():
            setattr(n, k, v)
        for i, v in enumerate(inputs):
            self.put(n.inputs[i], v)
        return n

    def put(self, sock, v):
        if v is None:
            return
        if hasattr(v, "bl_idname") and hasattr(v, "outputs"):
            v = v.outputs[0]
        if isinstance(v, bpy.types.NodeSocket):
            self.nt.links.new(v, sock)
        else:
            sock.default_value = v

    def math(self, op, a, b=None, c=None, clamp=False):
        return self("Math", a, b, c, operation=op, use_clamp=clamp).outputs[0]

    def out(self, v):
        self.put(self("OutputMaterial").inputs[0], v)
        return self.mat


def attribute(me, name, values, kind="FLOAT"):
    a = me.attributes.get(name) or me.attributes.new(name, kind, "POINT")
    a.data.foreach_set("value" if kind == "FLOAT" else "vector", np.asarray(values, np.float32).ravel())


def grid_mesh(name, rows, cols, uv=None):
    i = np.arange((rows - 1) * cols).reshape(rows - 1, cols)[:, :-1].ravel()
    f = np.c_[i, i + 1, i + cols + 1, i + cols]
    me = bpy.data.meshes.new(name)
    me.from_pydata(np.zeros((rows * cols, 3)), [], f)
    if uv is not None:
        me.uv_layers.new().data.foreach_set("uv", uv[f.ravel()].astype(np.float32).ravel())
    me.polygons.foreach_set("use_smooth", [True] * len(f))
    return me


def set_points(me, v):
    me.vertices.foreach_set("co", np.asarray(v, np.float32).ravel())
    me.update()


# ---- ground -----------------------------------------------------------------------------------------------------------
def step(a, b, x):
    x = min(1.0, max(0.0, (x - a) / (b - a)))
    return x * x * (3 - 2 * x)


def bank(x, y):
    """Distance outside the creek's edge (negative over water)."""
    return abs(x - float(T.creek_x(y))) - float(T.creek_w(y))


def land(x, y):
    d = bank(x, y)
    n = .05 * math.sin(2.3 * x + 1.1 * y) + .04 * math.sin(3.1 * y - 1.3 * x + 2) + .02 * math.sin(7 * x + 5 * y)
    low = -.30 - .22 * math.exp(-((y - 6.6) / .8) ** 2) + (.30 + .24 + n) * step(-.35, .38, d) + .13 * max(0, d - .3) ** 1.15 * (1 if d < 6 else 6 / d)
    # behind the waterfall the ground is higher, with the upper creek cut into it
    side = abs(x - float(T.creek_x(7.8)))
    high = LIP + .5 * step(.45, 1.1, side) + .16 * max(0, side - .8) - .10 * (1 - step(.3, .6, side)) + n + .05 * max(0, y - 9)
    return low + (high - low) * step(FALL_Y - .35 + .9 * step(.6, 3, side), FALL_Y + .15 + 2.6 * step(.6, 3, side), y)


def darken_wet(mat, moss=0.0, wet=0.0, dark=1.0, level=.10):
    """Rework a scan's material: moss on what faces up, and dark, shiny surfaces near the water."""
    nt = mat.node_tree
    b = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    N = nt.nodes.new
    link = nt.links.new
    col, ro = b.inputs["Base Color"].links[0].from_socket, b.inputs["Roughness"].links[0].from_socket if b.inputs["Roughness"].links else None
    geo, sep, pos = N("ShaderNodeNewGeometry"), N("ShaderNodeSeparateXYZ"), N("ShaderNodeSeparateXYZ")
    link(geo.outputs["Normal"], sep.inputs[0])
    link(geo.outputs["Position"], pos.inputs[0])
    noise = N("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value, noise.inputs["Detail"].default_value = 3.2, 7
    link(geo.outputs["Position"], noise.inputs[0])

    def mth(op, a, c, clamp=False):
        m = N("ShaderNodeMath")
        m.operation, m.use_clamp = op, clamp
        for i, v in enumerate((a, c)):
            link(v, m.inputs[i]) if isinstance(v, bpy.types.NodeSocket) else setattr(m.inputs[i], "default_value", v)
        return m.outputs[0]

    def mix(k, a, c, mode="MIX"):
        m = N("ShaderNodeMix")
        m.data_type, m.blend_type = "RGBA", mode
        for i, v in ((0, k), (6, a), (7, c)):
            link(v, m.inputs[i]) if isinstance(v, bpy.types.NodeSocket) else setattr(m.inputs[i], "default_value", v)
        return m.outputs[2]

    col = mix(1.0, col, (dark, dark, dark, 1), "MULTIPLY")
    if moss:
        k = mth("ADD", mth("MULTIPLY", sep.outputs[2], .9), mth("MULTIPLY", mth("SUBTRACT", noise.outputs[0], .5), 3.2))
        k = mth("MULTIPLY", mth("SUBTRACT", k, .35), 2.2, True)
        fine = N("ShaderNodeTexNoise")
        fine.inputs["Scale"].default_value, fine.inputs["Detail"].default_value = 90, 4
        link(geo.outputs["Position"], fine.inputs[0])
        green = mix(fine.outputs[0], (.020, .045, .006, 1), (.105, .160, .028, 1))
        col = mix(mth("MULTIPLY", k, moss), col, green)
        bump = N("ShaderNodeBump")
        bump.inputs["Strength"].default_value, bump.inputs["Distance"].default_value = .8, .012
        link(mth("MULTIPLY", fine.outputs[0], k), bump.inputs["Height"])
        if b.inputs["Normal"].links:
            link(b.inputs["Normal"].links[0].from_socket, bump.inputs["Normal"])
        link(bump.outputs[0], b.inputs["Normal"])
    if wet:
        near = mth("SUBTRACT", 1.0, mth("DIVIDE", mth("SUBTRACT", mth("ADD", pos.outputs[2], mth("MULTIPLY", noise.outputs[0], -.12)), level - .06), .08), True)
        col = mix(mth("MULTIPLY", near, wet), col, (.42, .40, .36, 1), "MULTIPLY")
        if ro:
            m = N("ShaderNodeMix")
            link(mth("MULTIPLY", near, wet), m.inputs[0])
            link(ro, m.inputs[2])
            m.inputs[3].default_value = .16
            link(m.outputs[0], b.inputs["Roughness"])
    link(col, b.inputs["Base Color"])


def terrain():
    before = set(bpy.data.materials)
    ground = R.surface("forest_leaves_02", (34, 34), 1.9, 760, .06, lambda x, y: land(x, y + 6), matrix=Matrix.Translation((0, 6, 0)))
    inside = lambda x, y: abs(x) < 16.7 and -10.7 < y < 22.7
    hills = R.surface("forest_leaves_02", (90, 72), 1.9, 300, .06, lambda x, y: land(x, y + 22) - (1.2 if abs(x) < 16 and -10 < y + 22 < 22 else 0), matrix=Matrix.Translation((0, 22, 0)))
    for m in set(bpy.data.materials) - before:
        darken_wet(m, moss=.8, wet=1.0, dark=.75)
    before = set(bpy.data.materials)
    bed = lambda x, y: land(x, y + 2.4) + .04 - .22 * step(-.02, .30, bank(x, y + 2.4)) - 2.5 * step(6.9, 7.3, y + 2.4)
    R.surface("Gravel043", (5, 11.6), .85, 330, .035, bed, matrix=Matrix.Translation((0, 2.4, 0)))
    for m in set(bpy.data.materials) - before:
        darken_wet(m, dark=.85, wet=.35)
    return lambda x, y: R.ground_z(ground, x, y - 6) if inside(x, y) else R.ground_z(hills, x, y - 22)


def pebbles(ground):
    """Smooth river stones on the bed, thickest where the fish holds."""
    rng = random.Random(8)
    npr = np.random.default_rng(8)
    n = Nodes("pebble")
    info, co = n("ObjectInfo"), n("TexCoord")
    ramp = n("ValToRGB", info.outputs["Random"])
    ramp.color_ramp.interpolation = "CONSTANT"
    stops = [(.20, .16, .11), (.30, .25, .18), (.11, .105, .10), (.27, .235, .175), (.25, .15, .09), (.16, .17, .15), (.34, .315, .265), (.21, .19, .16)]
    while len(ramp.color_ramp.elements) < len(stops):
        ramp.color_ramp.elements.new(.5)
    for i, (e, c) in enumerate(zip(ramp.color_ramp.elements, stops)):
        e.position, e.color = i / len(stops), (*c, 1)
    speck = n("TexNoise", co.outputs["Object"])
    speck.inputs["Scale"].default_value, speck.inputs["Detail"].default_value = 2.2, 9
    k = n("MapRange", speck.outputs[0], .3, .7, .55, 1.35)
    col = n("Mix", data_type="RGBA", blend_type="MULTIPLY")
    n.put(col.inputs[0], 1.0)
    n.put(col.inputs[6], ramp.outputs[0])
    n.put(col.inputs[7], k.outputs[0])
    b = n("BsdfPrincipled")
    n.put(b.inputs["Base Color"], col.outputs[2])
    b.inputs["Roughness"].default_value = .38
    mat = n.out(b)
    kinds = []
    for i in range(10):
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=4, radius=1)
        o = bpy.context.object
        me = o.data
        v = np.empty(len(me.vertices) * 3)
        me.vertices.foreach_get("co", v)
        v = v.reshape(-1, 3)
        r = np.ones(len(v))
        for _ in range(7):
            d = npr.normal(size=3)
            r += npr.uniform(.04, .09) * np.sin(v @ d * 1.5 + npr.uniform(0, 6))
        v = v * r[:, None] * (1, npr.uniform(.62, .95), npr.uniform(.38, .62))
        set_points(me, v)
        me.shade_smooth()
        me.materials.append(mat)
        bpy.data.objects.remove(o)
        kinds.append(me)
    total = 0
    for _ in range(12500):
        near = rng.random() < .62
        x, y = (rng.gauss(-.1, .62), rng.gauss(.75, .75)) if near else (rng.uniform(-2.2, 1.6), rng.uniform(-3, 6))
        d = bank(x, y)
        if d > .12 or (d > -.1 and rng.random() < .5):
            continue
        s = min(.075, .009 * math.exp(rng.gauss(.45, .55)))
        home = math.hypot((x - T.FISH[0]) / 1.35, y - T.FISH[1])  # finer, paler gravel under the fish makes it stand out
        if home < .34:
            s = min(s, .010 + .05 * max(0, home - .14))
        o = bpy.data.objects.new("pebble", rng.choice(kinds))
        bpy.context.collection.objects.link(o)
        z = max(ground(x, y), land(x, y) + .035 + .008)
        o.matrix_world = Matrix.Translation((x, y, z + s * .25)) @ Matrix.Rotation(rng.uniform(0, 6.28), 4, "Z") @ Matrix.Rotation(rng.uniform(-.3, .3), 4, "X") @ Matrix.Scale(s, 4)
        total += 1
    return total


def rocks(ground):
    for a in ("rock_moss_set_01", "rock_moss_set_02", "boulder_01"):
        R.load(a)
    for m in bpy.data.materials:
        if m.name.split(".")[0] in ("rock_moss_set_01", "rock_moss_set_02", "boulder_01"):
            darken_wet(m, moss=.95, wet=.9, dark=.42, level=.16)
    out = []

    def put(aid, pick, x, y, z, rot, s, tilt=(0, 0)):
        out.extend(R.place(aid, (x, y, z), rot, s, pick=pick, tilt=tilt))

    m1, m2 = "rock_moss_set_01", "rock_moss_set_02"
    cx = float(T.creek_x(7.6))
    # the step the water slips over, and its shoulders
    put(m1, "rock02", cx - .02, 8.25, .35, 92, .50, (0, 4))
    put(m2, "rock10", cx + .10, 7.62, .22, 12, .62)
    put(m2, "rock12", cx - .42, 7.42, .02, 70, .60)
    put(m2, "rock09", cx + .48, 7.25, -.12, 160, .62)
    put(m1, "rock04", cx - 1.50, 7.9, .20, 30, .95)
    put(m1, "rock05", cx + 1.62, 8.05, .15, 75, .98)
    put(m1, "rock01", cx - 1.35, 8.7, 1.05, 200, .55)
    put(m1, "rock06", cx + 1.30, 8.8, 1.05, 110, .55)
    put(m2, "rock11", cx - 1.02, 7.35, -.18, 210, .62)
    put(m2, "rock13", cx + 1.12, 7.22, -.18, 20, .62)
    put(m2, "rock07", cx + .02, 6.98, -.32, 40, .42)
    put(m2, "rock08", cx - .75, 6.75, -.30, 130, .55)
    put(m1, "rock03", cx - 2.7, 7.1, .1, 80, .8)
    put(m1, "rock01", cx + 3.1, 7.6, .15, 300, .7)
    # along the creek
    for aid, p, x, y, r, s in [(m2, "rock09", -1.62, 4.6, 40, .8), (m2, "rock12", .95, 4.9, 200, .75), (m1, "rock03", 1.35, 3.6, 10, .55), (m2, "rock08", -1.35, 2.5, 90, .75), (m2, "rock13", -1.75, 1.35, 250, .6),
                               (m2, "rock10", -.65, 4.1, 170, .42), (m2, "rock07", .55, 3.05, 60, .55), (m2, "rock11", -2.3, 3.4, 130, .7), (m2, "rock08", .72, 1.85, 300, .5), (m2, "rock07", -1.05, .35, 20, .45),
                               (m2, "rock12", -1.7, -.9, 80, .6), (m2, "rock09", 1.75, 1.0, 330, .6), (m2, "rock07", .1, 5.6, 100, .5), (m1, "rock06", 3.4, 3.1, 40, .7), (m1, "rock04", -4.2, 4.6, 140, .9)]:
        put(aid, p, x, y, min(ground(x, y), land(x, y)) - .16 * s, r, s)
    for x, y, r, s in [(-1.15, 5.7, 0, .4), (1.1, 5.9, 120, .45), (-.95, 1.55, 200, .22), (.47, 1.25, 80, .16), (-.45, 2.35, 300, .17)]:
        put("boulder_01", None, x, y, land(x, y) - .05, r, s)
    return out


def tree_of(objects):
    """One search tree over several placed objects, to stand water and plants on them."""
    vs, fs = [], []
    for o in objects:
        k = len(vs)
        vs += [o.matrix_world @ v.co for v in o.data.vertices]
        fs += [[k + i for i in p.vertices] for p in o.data.polygons]
    return BVHTree.FromPolygons(vs, fs)


# ---- water ------------------------------------------------------------------------------------------------------------
class Water:
    """The creek's surface: real ripples in the mesh, and the light patterns they throw on the bed."""

    def __init__(self):
        fine = lambda a, b, d: np.arange(a, b, d)
        self.x = np.concatenate([fine(-3.4, -1.3, .05), fine(-1.3, .9, .0095), fine(.9, 2.2, .05)])
        self.y = np.concatenate([fine(-3.6, -.5, .04), fine(-.5, 1.75, .0095), fine(1.75, 3.2, .02), fine(3.2, 7.9, .032)])
        self.X, self.Y = np.meshgrid(self.x, self.y)
        rng = np.random.default_rng(1)
        a, k = rng.uniform(0, 2 * np.pi, 34), 2 * np.pi / np.exp(rng.uniform(np.log(.05), np.log(.55), 34))
        self.kx, self.ky, self.ph = k * np.cos(a), k * np.sin(a), rng.uniform(0, 6.28, 34)
        self.w = np.sqrt(9.81 * k + 7.3e-5 * k ** 3) * .55
        self.amp = .0105 / k ** 1.0 * rng.uniform(.5, 1, 34)
        self.fx, self.fy = float(T.creek_x(7.0)), 7.02
        self.calm = .80 + .25 * T.smooth(1.2, 4.5, self.Y) + 1.1 * T.smooth(5, 7, self.Y)
        # threads of quicker water between the stones
        self.me = grid_mesh("creek", len(self.y), len(self.x))
        o = C.add("creek", self.me)
        for name in ("foam", "caustic"):
            attribute(self.me, name, np.zeros(self.X.size))
        attribute(self.me, "depth", [max(0.0, -land(x, y) - .03) for x, y in zip(self.X.ravel(), self.Y.ravel())])
        n = Nodes("creek")
        geo = n("NewGeometry").outputs["Position"]
        self.shift = n("Mapping", geo)
        no = n("TexNoise", self.shift, noise_dimensions="4D")
        no.inputs["Scale"].default_value, no.inputs["Detail"].default_value = 16, 3
        self.w4 = no.inputs["W"]
        bump = n("Bump")
        bump.inputs["Strength"].default_value, bump.inputs["Distance"].default_value = .22, .006
        n.put(bump.inputs["Height"], no)
        glass = n("BsdfGlass", (.62, .86, .77, 1), .03, 1.333)
        n.put(glass.inputs["Normal"], bump)
        caustic = n("Attribute", attribute_name="caustic").outputs["Fac"]
        tint = n("CombineColor", n.math("MULTIPLY", caustic, .96), n.math("MULTIPLY", caustic, 1.0), n.math("MULTIPLY", caustic, .95))
        # fine silt: the deeper the water and the flatter the view into it, the more its own green shows
        facing = n("NewGeometry")
        slant = n.math("ABSOLUTE", n("VectorMath", facing.outputs["Incoming"], facing.outputs["Normal"], operation="DOT_PRODUCT").outputs["Value"])
        under = n.math("SQRT", n.math("SUBTRACT", 1.0, n.math("DIVIDE", n.math("SUBTRACT", 1.0, n.math("MULTIPLY", slant, slant)), 1.777)))
        cloud = n("TexNoise", self.shift)
        cloud.inputs["Scale"].default_value, cloud.inputs["Detail"].default_value = 2.2, 3
        thick = n.math("MULTIPLY", n.math("DIVIDE", n("Attribute", attribute_name="depth").outputs["Fac"], under), n("MapRange", cloud.outputs[0], .3, .7, .75, 1.45).outputs[0])
        murk = n.math("SUBTRACT", 1.0, n.math("EXPONENT", n.math("MULTIPLY", thick, -.52)))
        glass = n("MixShader", murk, glass, n("BsdfDiffuse", (.105, .150, .095, 1)))
        path = n("LightPath")
        see = n("MixShader", n.math("MAXIMUM", path.outputs["Is Shadow Ray"], path.outputs["Is Diffuse Ray"]), glass, n("BsdfTransparent", tint))
        foam = n("Attribute", attribute_name="foam").outputs["Fac"]
        bub = n("TexVoronoi", self.shift, feature="F1")
        bub.inputs["Scale"].default_value = 60
        fn = n("TexNoise", self.shift, noise_dimensions="4D")
        fn.inputs["Scale"].default_value, fn.inputs["Detail"].default_value = 9, 8
        n.put(fn.inputs["W"], self.w4.node.inputs["W"].default_value)
        self.w5 = fn.inputs["W"]
        k = n.math("MULTIPLY", n.math("SUBTRACT", n.math("ADD", foam, fn), .98), 3.2, clamp=True)
        k = n.math("MULTIPLY", k, n.math("SUBTRACT", 1.1, bub.outputs[0]), clamp=True)
        white = n("BsdfDiffuse", (.86, .90, .90, 1))
        o.data.materials.append(n.out(n("MixShader", k, see, white)))

    def height(self, t):
        X, Y = self.X, self.Y
        h = np.zeros_like(X)
        ya = Y + .22 * t  # carried downstream
        for kx, ky, w, p, a in zip(self.kx, self.ky, self.w, self.ph, self.amp):
            h += a * np.sin(kx * X + ky * ya - w * t + p)
        h *= self.calm * .55
        r = np.hypot(X - self.fx, Y - self.fy)  # rings that spread from the waterfall
        h += .007 * np.exp(-r / 1.3) * (np.sin(21 * r - 13 * t) + .6 * np.sin(34 * r - 19 * t + 1.3 * np.sin(3 * X)))
        for t0, x, y, a, wl in T.RINGS:
            age = t - t0
            if not 0 < age < 6:
                continue
            r = np.hypot(X - x, Y - y + .05 * age)
            c = .30
            front = c * age + .01
            k = 2 * np.pi / wl
            width = .03 + .12 * age ** .8
            h += a * np.exp(-((r - front * .72) / width) ** 2) * np.cos(k * (r - front)) * np.exp(-age * .85) / np.sqrt(1 + r / .05) * 2.0
            if age < .22:  # the hole and the crown's foot
                h += 2.2 * a * np.exp(-(r / .028) ** 2) * math.sin(age / .22 * 2 * np.pi) * -1
        return h

    @staticmethod
    def glade():
        """The bright, misty gaps between the trees, seen only as reflections: they make the ripples visible."""
        n = Nodes("glade")
        no = n("TexNoise", n("Mapping", n("TexCoord").outputs["Object"]))
        no.inputs["Scale"].default_value, no.inputs["Detail"].default_value = .55, 5
        no.inputs[0].links[0].from_node.inputs["Scale"].default_value = (1.6, 1, .35)
        e = n("Emission", (1, .86, .62, 1), n("MapRange", no.outputs[0], .36, .74, 0.0, 1.9).outputs[0])
        o = quad("glade", ((-11, 9.3, 1.9), (6, 9.3, 1.9), (6, 9.3, 14), (-11, 9.3, 14)), n.out(e))
        o.visible_camera, o.visible_glossy = False, True

    def pose(self, t):
        h = self.height(t)
        set_points(self.me, np.dstack([self.X, self.Y, h]))
        gy, gx = np.gradient(h, self.y, self.x)
        lap = np.gradient(gx, self.x, axis=1) + np.gradient(gy, self.y, axis=0)
        attribute(self.me, "caustic", np.clip(1 / np.clip(1 + .062 * lap, .22, 4), .45, 3.4) ** 1.15 * .92)
        r = np.hypot((self.X - self.fx) / 1.15, self.Y - self.fy)
        foam = np.exp(-(r / .55) ** 2) * .95 + .42 * np.exp(-(r / 1.5) ** 2) + .16 * T.smooth(2.6, 5.4, self.Y) + .06 * T.smooth(1.5, 3, self.Y)
        for t0, x, y, *_ in T.SPLASH:
            age = t - t0
            if 0 < age < 1.5:
                foam += .75 * np.exp(-(np.hypot(self.X - x, self.Y - y) / (.03 + .06 * age)) ** 2) * (1 - age / 1.5)
        attribute(self.me, "foam", foam)
        self.shift.inputs["Location"].default_value = (0, .22 * t, 0)
        self.w4.default_value = self.w5.default_value = .55 * t


class Fall:
    """The waterfall: threads of water traced over the actual rocks, so that they hug them, leave them and land again."""

    def __init__(self, solid):
        rng = np.random.default_rng(2)
        cx, N, K, dt = float(T.creek_x(7.6)), 130, 150, .0125
        u = np.linspace(-1, 1, N)
        wob = lambda f, s: np.sin(f * u + s)
        P = np.zeros((K, N, 3))
        x = cx + .60 * u + .03 * wob(9, 1)
        p = np.stack([x, np.full(N, 8.75), np.full(N, 3.0)], 1)
        v = np.stack([.05 * wob(5, 2), np.full(N, -1.0), np.zeros(N)], 1)
        hit = np.zeros((K, N))
        for i in range(N):
            q, vel = Vector(p[i]), Vector(v[i])
            h = solid(q.x, q.y, 3)
            q.z = h + .015
            for k in range(K):
                P[k, i] = q
                vel.z -= 9.81 * dt
                q = q + vel * dt
                h = solid(q.x, q.y, q.z + .35) + .014
                if q.z < h:
                    hit[k, i] = 1
                    rise = min(h - q.z, .06)
                    q.z += rise if q.z > 0 else 0
                    vel.z = max(vel.z * .15, -1.0) if q.z > 0 else vel.z
                    vel.y = max(min(vel.y * .985 - .02, -.55), -1.35)
                q.z = max(q.z, -.10)
        g = np.array([1, 4, 6, 4, 1]) / 16.0
        for _ in range(3):  # water is smoother than rock
            P[:, 2:-2] = sum(w * P[:, 2 + s:N - 2 + s] for s, w in zip((-2, -1, 0, 1, 2), g))
            P[2:-2] = sum(w * P[2 + s:K - 2 + s] for s, w in zip((-2, -1, 0, 1, 2), g))
        self.P, self.u, self.dt = P, u, dt
        self.tt = np.arange(K) * dt
        land = [(P[k, i, 0], P[k, i, 1], P[k, i, 2]) for i in range(2, N - 2) for k in range(1, K) if P[k, i, 2] < .03 <= P[k - 1, i, 2]]
        self.foot = np.array(land) if land else np.array([(cx, 7.1, 0.0)])
        self.meshes = []
        for layer in range(2):
            uv = np.stack(np.meshgrid(u * .5 + .5, self.tt), -1).reshape(-1, 2)
            me = grid_mesh(f"fall{layer}", K, N, uv)
            n = Nodes(f"fall{layer}")
            m = n("Mapping", n("TexCoord").outputs["UV"])
            streak = n("TexNoise", m)
            streak.inputs["Scale"].default_value, streak.inputs["Detail"].default_value, streak.inputs["Roughness"].default_value = 1, 6, .62
            m.inputs["Scale"].default_value = (22 + 14 * layer, 3.4 + 2 * layer, 1)
            wide = n("TexNoise", (m2 := n("Mapping", n("TexCoord").outputs["UV"])))
            wide.inputs["Scale"].default_value = 1
            m2.inputs["Scale"].default_value = (6.5, 1.1, 1)
            sep = n("SeparateXYZ", n("TexCoord").outputs["UV"])
            edge = n("MapRange", n.math("ABSOLUTE", n.math("SUBTRACT", sep.outputs[0], .5)), .30, .5, 0.0, 1.0)
            low = n("MapRange", n("SeparateXYZ", n("NewGeometry").outputs["Position"]).outputs[2], 0.0, 1.5, .16, -.10)
            k = n.math("ADD", n.math("ADD", n.math("MULTIPLY", streak, 1.5), n.math("MULTIPLY", wide, 1.3)), low.outputs[0])
            k = n.math("SUBTRACT", k, n.math("ADD", 1.18 + .12 * layer, n.math("MULTIPLY", edge.outputs[0], .55)))
            k = n.math("MULTIPLY", k, 2.3, clamp=True)
            bump = n("Bump")
            bump.inputs["Strength"].default_value, bump.inputs["Distance"].default_value = .7, .02
            n.put(bump.inputs["Height"], streak)
            body = n("MixShader", .5, n("BsdfDiffuse", (.80, .88, .90, 1)), n("BsdfTranslucent", (.86, .93, .95, 1)))
            shiny = n("BsdfGlossy", (1, 1, 1, 1), .12)
            for x_ in (shiny.inputs["Normal"], body.inputs[1].links[0].from_node.inputs["Normal"]):
                n.put(x_, bump)
            clear = n("MixShader", n("Fresnel", 1.333).outputs[0], n("BsdfTransparent", (.93, .97, .97, 1)), shiny)
            full = n("MixShader", .16, body, shiny)
            gone = n("MixShader", n("MapRange", edge.outputs[0], .75, 1.0, 0.0, 1.0).outputs[0], n("MixShader", k, clear, full), n("BsdfTransparent"))
            me.materials.append(n.out(gone))
            C.add(me.name, me)
            self.meshes.append((me, m, m2, layer))

    def pose(self, t):
        U, V = np.meshgrid(self.u, self.tt)
        for me, m, m2, layer in self.meshes:
            q = V - t  # travels with the water
            d = .5 * np.sin(17 * U + 3 * np.sin(4 * q + layer)) * np.sin(16 * q + 5 * U + layer) + .35 * np.sin(41 * U + 9 * q) * np.sin(31 * q + 2 * layer)
            grow = T.smooth(.1, .9, V)
            P = self.P.copy()
            P[..., 1] -= (.012 + .024 * layer) * grow + d * .020 * grow
            P[..., 2] += .008 * d + .006 * layer
            P[..., 0] += .012 * np.sin(6 * U + 5 * q) * grow
            set_points(me, P)
            m.inputs["Location"].default_value = (layer * 5.3, -t * m.inputs["Scale"].default_value[1], 0)
            m2.inputs["Location"].default_value = (layer * 2.7, -t * 1.1, 0)


class Drops:
    """Every drop in the air: thrown up where the fall lands, and by the fish. Pure ballistics, stretched along their flight."""
    ICO = None

    def __init__(self, foot):
        rng = np.random.default_rng(4)
        n = 1500
        f = foot[rng.integers(0, len(foot), n)]
        a = rng.uniform(0, 2 * np.pi, n)
        s = np.abs(rng.normal(0, .55, n)) + .1
        self.start = np.c_[f[:, 0] + rng.normal(0, .03, n), f[:, 1] + rng.normal(0, .05, n), np.zeros(n)]
        self.vel = np.c_[s * np.cos(a), s * np.sin(a) - .25, rng.gamma(3.2, .48, n) + .35]
        self.life = 2 * self.vel[:, 2] / 9.81
        self.born, self.size = rng.random(n), rng.uniform(.0018, .0058, n)
        self.fish = []
        for t0, x, y, count, power in T.SPLASH:
            a = rng.uniform(0, 2 * np.pi, count)
            out = rng.uniform(.12, .62, count) * power
            ring = rng.uniform(.008, .026, count)
            self.fish.append((t0, np.c_[x + ring * np.cos(a), y + ring * np.sin(a), np.zeros(count)],
                              np.c_[out * np.cos(a), out * np.sin(a), rng.uniform(.35, 1.55, count) * power], t0 + rng.uniform(0, .07, count), rng.uniform(.0, 1, count) ** 2 * .0017 + .0006))
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=1)
        o = bpy.context.object
        self.iv = np.array([v.co for v in o.data.vertices])
        self.ifc = np.array([p.vertices[:] for p in o.data.polygons])
        bpy.data.objects.remove(o)
        m = Nodes("drops")
        path = m("LightPath")
        g = m("MixShader", .28, m("BsdfGlass", (1, 1, 1, 1), 0.0, 1.333), m("MixShader", .5, m("BsdfDiffuse", (.9, .95, .97, 1)), m("BsdfTranslucent", (.95, .98, 1, 1))))
        self.mat = m.out(m("MixShader", path.outputs["Is Shadow Ray"], g, m("BsdfTransparent")))
        m = Nodes("clear_drops")  # seen from close by, the fish's drops are clear water, not foam
        g = m("MixShader", .16, m("BsdfGlass", (1, 1, 1, 1), 0.0, 1.333), m("BsdfTranslucent", (.95, .98, 1, 1)))
        self.clear = m.out(m("MixShader", m("LightPath").outputs["Is Shadow Ray"], g, m("BsdfTransparent")))
        self.o = None

    def pose(self, t):
        age = (t / self.life + self.born) % 1 * self.life
        p = self.start + self.vel * age[:, None]
        p[:, 2] -= .5 * 9.81 * age ** 2
        v = self.vel - np.array([0, 0, 9.81]) * age[:, None]
        P, V, S = [p], [v], [self.size]
        for t0, a, vel, born, size in self.fish:
            g = t - born
            pos = a + vel * g[:, None]
            pos[:, 2] -= .5 * 9.81 * g ** 2
            ok = (g > 0) & (pos[:, 2] > 0)
            P.append(pos[ok]), V.append((vel - np.array([0, 0, 9.81]) * g[:, None])[ok]), S.append(size[ok])
        falls = len(self.size)
        P, V, S = np.concatenate(P), np.concatenate(V), np.concatenate(S)
        # a drop smears over a 1/60 s exposure
        sp = np.linalg.norm(V, axis=1, keepdims=True)
        d = V / (sp + 1e-9)
        proj = np.einsum("ij,kj->ki", self.iv, d)[..., None] * d[:, None]
        pts = P[:, None] + S[:, None, None] * self.iv[None] + proj * np.minimum(sp[:, 0] * .2 / 60, np.where(np.arange(len(P)) < falls, .006, S * .8))[:, None, None]
        k = len(self.iv)
        f = (self.ifc[None] + np.arange(len(P))[:, None, None] * k).reshape(-1, 3)
        me = bpy.data.meshes.new("drops")
        me.from_pydata(pts.reshape(-1, 3), [], f)
        me.polygons.foreach_set("use_smooth", [True] * len(f))
        me.materials.append(self.mat)
        me.materials.append(self.clear)
        me.polygons.foreach_set("material_index", np.repeat((np.arange(len(P)) >= falls).astype(np.int32), len(self.ifc)))
        if self.o is None:
            self.o = C.add("drops", me)
        else:
            old, self.o.data = self.o.data, me
            bpy.data.meshes.remove(old)


# ---- light you can see --------------------------------------------------------------------------------------------------
def quad(name, corners, mat):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(c) for c in corners], [], [(0, 1, 2, 3)])
    me.uv_layers.new().data.foreach_set("uv", [0, 0, 1, 0, 1, 1, 0, 1])
    me.materials.append(mat)
    o = C.add(name, me)
    for k in ("shadow", "diffuse", "glossy", "transmission", "volume_scatter"):
        setattr(o, "visible_" + k, False)
    return o


class Air:
    """Sunbeams, spray and the rainbow: faint glowing sheets that only the camera sees."""

    def __init__(self):
        sun = Vector(T.SUN)
        rng = random.Random(6)
        self.beams, self.spray = [], []
        for i in range(17):
            x, y = rng.uniform(-6.5, 1.8), rng.uniform(3.2, 13)
            foot = Vector((x, y, 0.1 if y < 7.6 else 1.6))
            toward = Vector((1.1, -3.6, 1.6)) - foot
            side = sun.cross(toward).normalized() * rng.uniform(.10, .42)
            far = foot + sun * rng.uniform(11, 15)
            n = Nodes("beam")
            uv = n("SeparateXYZ", n("TexCoord").outputs["UV"])
            m = n("Mapping", n("TexCoord").outputs["UV"])
            m.inputs["Scale"].default_value = (rng.uniform(3, 6), .25, 1)
            no = n("TexNoise", m)
            no.inputs["Scale"].default_value = 1
            across = n.math("MULTIPLY", n.math("MULTIPLY", uv.outputs[0], n.math("SUBTRACT", 1.0, uv.outputs[0])), 4.0)
            along = n.math("MULTIPLY", n("MapRange", uv.outputs[1], 0.0, .30, 0.0, 1.0, interpolation_type="SMOOTHSTEP").outputs[0], n("MapRange", uv.outputs[1], .72, 1.0, 1.0, 0.0, interpolation_type="SMOOTHSTEP").outputs[0])
            k = n.math("MULTIPLY", n.math("MULTIPLY", n.math("POWER", across, 2.0), along), n("MapRange", no.outputs[0], .35, .72, .12, 1.0).outputs[0])
            power = n.math("MULTIPLY", k, 0.0)
            e = n("Emission", (1, .83, .56, 1), power)
            quad("beam", (foot - side, foot + side, far + side, far - side), n.out(n("AddShader", n("BsdfTransparent"), e)))
            self.beams.append((power.node.inputs[1], m, rng.uniform(.35, 1.0), rng.uniform(0, 6.28)))
        cx = float(T.creek_x(7.0))
        for i in range(20):
            n = Nodes("spray")
            uv = n("TexCoord").outputs["UV"]
            m = n("Mapping", uv)
            no = n("TexNoise", m, noise_dimensions="4D")
            no.inputs["Scale"].default_value, no.inputs["Detail"].default_value = 2.6, 6
            d = n("VectorMath", uv, (.5, .5, 0), operation="DISTANCE").outputs["Value"]
            soft = n("MapRange", d, .08, .5, 1.0, 0.0, interpolation_type="SMOOTHSTEP").outputs[0]
            k = n.math("MULTIPLY", n.math("MULTIPLY", soft, n("MapRange", no.outputs[0], .38, .75, 0.0, 1.0).outputs[0]), .17)
            at = Vector((cx + rng.gauss(0, .32), 7.02 - rng.uniform(0, .8), rng.uniform(.05, .55)))
            s = rng.uniform(.35, .85)
            o = quad("spray", ((-s, 0, -s * .8), (s, 0, -s * .8), (s, 0, s * .8), (-s, 0, s * .8)), n.out(n("MixShader", k, n("BsdfTransparent"), n("Emission", (1, .96, .88, 1), SPRAY))))
            o.location = at
            self.spray.append((o, m, no.inputs["W"], at, rng.uniform(0, 6.28)))
        # the rainbow
        n = Nodes("rainbow")
        uv = n("TexCoord").outputs["UV"]
        d = n("VectorMath", uv, (.5, .02, 0), operation="DISTANCE").outputs["Value"]
        ramp = n("ValToRGB", n("MapRange", d, .34, .47, 0.0, 1.0).outputs[0])
        cols = [(0, (0, 0, 0)), (.14, (.20, .04, .42)), (.30, (.05, .15, .75)), (.45, (.03, .55, .45)), (.58, (.25, .75, .08)), (.70, (.95, .75, .05)), (.82, (1, .32, .04)), (.92, (.75, .06, .04)), (1, (0, 0, 0))]
        while len(ramp.color_ramp.elements) < len(cols):
            ramp.color_ramp.elements.new(.5)
        for e, (p, c) in zip(ramp.color_ramp.elements, cols):
            e.position, e.color = p, (*c, 1)
        m = n("Mapping", uv)
        no = n("TexNoise", m, noise_dimensions="4D")
        no.inputs["Scale"].default_value, no.inputs["Detail"].default_value = 3, 4
        up = n("SeparateXYZ", uv)
        feet = n("MapRange", up.outputs[1], .04, .22, 0.0, 1.0, interpolation_type="SMOOTHSTEP").outputs[0]
        k = n.math("MULTIPLY", n.math("MULTIPLY", feet, n("MapRange", no.outputs[0], .3, .7, .35, 1.0).outputs[0]), 0.0)
        self.bow, self.bow_w = k.node.inputs[1], no.inputs["W"]
        quad("rainbow", ((cx - 1.75, 6.55, -.05), (cx + 1.95, 6.55, -.05), (cx + 1.95, 6.55, 3.65), (cx - 1.75, 6.55, 3.65)), n.out(n("AddShader", n("BsdfTransparent"), n("Emission", ramp.outputs[0], k))))

    def pose(self, t, cam):
        for sock, m, power, ph in self.beams:
            sock.default_value = .20 * power * (.72 + .28 * math.sin(.55 * t + ph)) * (1 - .25 * T.smooth(4, 9, t))
            m.inputs["Location"].default_value = (ph + .05 * t, .02 * t, 0)
        for o, m, w, at, ph in self.spray:
            o.location = at + Vector((.05 * math.sin(.6 * t + ph), 0, .05 * math.sin(.8 * t + 2 * ph)))
            d = Vector(cam) - o.location
            o.rotation_euler = (0, 0, math.atan2(d.y, d.x) + math.pi / 2)
            m.inputs["Location"].default_value = (ph + .05 * t, -.32 * t, 0)
            w.default_value = ph + .35 * t
        self.bow.default_value = .05 * float(T.smooth(4.6, 6.4, t) * (1 - T.smooth(8.4, 10, t)))
        self.bow_w.default_value = .3 * t


# ---- plants -------------------------------------------------------------------------------------------------------------
class Plants:
    """Everything that sways. Each plant is an instance that leans with gusts travelling through the clearing."""

    def __init__(self, ground, solid):
        self.obs, self.base, self.phase, self.soft = [], [], [], []
        self.ground, self.solid = ground, solid
        rng = self.rng = random.Random(12)
        cam = np.array([T.camera(t)[0] for t in np.arange(0, T.SECONDS + .1, .25)])
        aim = np.array([T.camera(t)[1] for t in np.arange(0, T.SECONDS + .1, .25)])
        heroes = [T.BEE_FLOWER, T.BUTTERFLY_FLOWER]

        def clear(x, y, tall=.3, room=.36):
            """Keeps plants out of the lens and out of the line between it and what it looks at."""
            if (np.hypot(cam[:, 0] - x, cam[:, 1] - y) - room < 0).any() and self.top(x, y) + tall > .28:
                return False
            if any(math.hypot(x - a, y - b) < .07 for a, b in heroes):
                return False
            for i in range(34, 74):  # 8.5 s to 18.5 s: the close views
                c, a = cam[i], aim[i]
                d = a[:2] - c[:2]
                k = ((x - c[0]) * d[0] + (y - c[1]) * d[1]) / (d @ d)
                if 0 < k < .8 and abs((x - c[0]) * d[1] - (y - c[1]) * d[0]) / math.hypot(*d) < .20 + .10 * k and self.top(x, y) + tall > c[2] + (a[2] - c[2]) * k - .12:
                    return False
            return True

        self.clear = clear
        many = self.scatter
        many("grass_medium_01", 5200, (-5, 5.5, -3.2, 9), (.8, 1.35), lambda x, y: bank(x, y) > .16, 1.1, .2)
        many("grass_medium_01", 900, (-3.2, 3, -2.5, 6.5), (1.4, 2.1), lambda x, y: .10 < bank(x, y) < 1.3, 1.4, .5, pick="tall")
        many("grass_medium_02", 1700, (-4, 4.5, -3, 8), (.7, 1.15), lambda x, y: bank(x, y) > .14 and math.sin(1.9 * x) + math.cos(1.6 * y) > -.4, 1.3, .3)
        many("fern_02", 330, (-6, 6, -2, 11), (.7, 1.35), lambda x, y: bank(x, y) > (.3 if y > 2 or x < 0 else 1.15) and math.sin(1.1 * x + 2) + math.sin(1.4 * y) > -.5, .8, .4)
        many("fern_02", 260, (-14, 12, 8, 22), (1, 1.9), lambda x, y: bank(x, y) > .5, .5, .4)
        many("celandine_01", 420, (-3, 3.4, -2.2, 6), (.7, 1.0), lambda x, y: bank(x, y) > .16 and math.sin(2.1 * x + 1) + math.cos(1.7 * y) > .3, .9, .2)
        many("flower_gazania", 120, (.4, 2.6, -1.0, 4), (.6, .85), lambda x, y: bank(x, y) > .3 and math.sin(2.6 * x) + math.cos(2.3 * y + 2) > .7, .6, .12)
        many("nettle_plant", 200, (-3, 3.5, -1, 7), (1.2, 2.2), lambda x, y: bank(x, y) > .4, .9, .3)
        many("shrub_04", 240, (-7, 7, 3, 14), (1, 2.4), lambda x, y: bank(x, y) > .9, .7, .4)
        many("shrub_02", 46, (-12, 11, 8, 20), (.8, 1.5), lambda x, y: bank(x, y) > 1.6, .5, .5)
        many("fir_sapling", 60, (-13, 12, 5, 24), (.8, 2.2), lambda x, y: bank(x, y) > 2, .35, .5)
        self.hero = {}
        meshes = {k: C.daisy("daisy_" + k, *v) for k, v in C.KINDS.items()}
        for key, kind, (x, y) in (("bee", "white", T.BEE_FLOWER), ("butterfly", "pink", T.BUTTERFLY_FLOWER)):
            me, top, normal = meshes[kind]
            self.hero[key] = (self.add(me, x, y, 0, 1.0, .55), top, normal)
        spots = [(.98, -.62, "white"), (1.02, -.30, "violet"), (.88, .02, "pink"), (1.12, .35, "white"), (.95, .75, "blue"), (1.25, 1.2, "violet"), (-1.85, 1.9, "white"), (-2.1, .6, "violet"),
                 (-1.95, 3.1, "pink"), (1.15, 2.4, "white"), (1.3, 3.1, "blue"), (-2.1, 5.2, "white"), (1.6, 4.8, "pink"), (1.55, -.75, "blue"), (1.45, -1.35, "white"), (1.75, .2, "pink"), (-2.6, 2.4, "blue")]
        for x0, y0, kind in spots:
            for _ in range(rng.randint(11, 19)):
                x, y = rng.gauss(x0, .17), rng.gauss(y0, .20)
                if bank(x, y) > .2 and clear(x, y, .3, .26):
                    self.add(meshes[kind if rng.random() < .82 else rng.choice(list(meshes))][0], x, y, rng.uniform(-40, 40), rng.uniform(.62, 1.12), 1.0)
        self.trees()

    def top(self, x, y):
        return self.ground(x, y)

    def add(self, me, x, y, rot, s, soft, sink=0.0, z=None):
        o = C.add(me.name, me)
        z = self.top(x, y) if z is None else z
        self.obs.append(o)
        self.base.append(Matrix.Translation((x, y, z - sink)) @ Matrix.Rotation(math.radians(rot), 4, "Z") @ Matrix.Scale(s, 4))
        self.phase.append((x * 1.3 + y * .9, self.rng.uniform(0, 6.28), x, y))
        self.soft.append(soft)
        o.matrix_world = self.base[-1]
        return len(self.obs) - 1

    def centred(self, aid, pick=None):
        """An asset's parts, moved so that each stands on its own origin."""
        out = []
        for name, me in R.load(aid).items():
            if pick and pick not in name:
                continue
            if not me.get("centred"):
                v = np.empty(len(me.vertices) * 3, np.float32)
                me.vertices.foreach_get("co", v)
                v = v.reshape(-1, 3)
                h = v[:, 2] < v[:, 2].min() + .06 * np.ptp(v[:, 2])
                v -= (*v[h, :2].mean(0), v[:, 2].min())
                set_points(me, v)
                me["centred"] = 1
            out.append(me)
        return out

    def scatter(self, aid, count, area, scale, keep, soft, tall, pick=None):
        rng, parts, done = self.rng, self.centred(aid, pick), 0
        for _ in range(count * 5):
            x, y = rng.uniform(*area[:2]), rng.uniform(*area[2:])
            if done >= count or not keep(x, y) or self.solid(x, y, 4) > self.ground(x, y) + .04 or not self.clear(x, y, tall):
                continue
            done += 1
            self.add(rng.choice(parts), x, y, rng.uniform(0, 360), rng.uniform(*scale), soft, .012)

    def foot(self, me):
        """The lowest point of the trunk in each of 16 directions."""
        v = np.empty(len(me.vertices) * 3, np.float32)
        me.vertices.foreach_get("co", v)
        v = v.reshape(-1, 3)
        v = v[(v[:, 2] < .35) & (np.hypot(v[:, 0], v[:, 1]) < 1)]
        a = ((np.arctan2(v[:, 1], v[:, 0]) / (2 * np.pi) + .5) * 16).astype(int) % 16
        return np.array([v[a == k][v[a == k][:, 2].argmin()] for k in range(16) if (a == k).any()])

    def tree(self, me, x, y, rot, high, wide, soft):
        """Plant a tree so that no side of its trunk hangs in the air, however steep the ground."""
        if me.name not in self.feet:
            self.feet[me.name] = self.foot(me)
        turn = Matrix.Rotation(math.radians(rot), 4, "Z") @ Matrix.Diagonal((wide, wide, high, 1))
        z = min(self.top(x + q.x, y + q.y) - q.z for q in (turn @ Vector(p) for p in self.feet[me.name])) - .10
        i = self.add(me, x, y, 0, 1, soft, z=z)
        self.base[i] = Matrix.Translation((x, y, z)) @ turn
        self.obs[i].matrix_world = self.base[i]

    def trees(self):
        self.feet = {}
        rng = self.rng
        sun = T.SUN[:2] / np.linalg.norm(T.SUN[:2])
        lit = [(0, .62), (.8, -.6), (-.5, 7.2), (-.4, 6.2), (.9, .8)]  # must stay in the sun
        big = self.centred("fir_tree_01", "_01_a") + self.centred("fir_tree_01", "_01_b")
        light = self.centred("fir_tree_01", "_01_c")
        small = self.centred("tree_small_02")
        placed = []

        def ok(x, y, gap):
            if any(math.hypot(x - a, y - b) < gap for a, b in placed) or abs(x - T.creek_x(min(y, 9))) < 2.3 + .12 * max(0, y - 9) and y < 17:
                return False
            if y < 3 and abs(x) < 5:
                return False
            for a, b in lit:
                k = (x - a) * sun[0] + (y - b) * sun[1]
                if 0 < k < 24 and abs((x - a) * sun[1] - (y - b) * sun[0]) < 1.25:
                    return False
            return True

        # height and girth vary separately: a few old giants, many middling trees, and slim young ones
        for kind, n, area, high, wide, gap in ((big, 7, (-10, 9, 9, 17), (.8, 1.25), (.95, 1.6), 3.0), (light, 14, (-20, 17, 11, 34), (1.35, 1.8), (1.7, 2.5), 3.4),
                                               (light, 55, (-26, 22, 4, 40), (.85, 1.4), (.8, 1.45), 2.1), (light, 30, (-20, 17, 7, 30), (.38, .8), (.35, .7), 1.3),
                                               (small, 11, (-9, 8, 6, 15), (.8, 1.8), (.75, 1.8), 2.2)):
            done = 0
            for _ in range(n * 30):
                x, y = rng.uniform(*area[:2]), rng.uniform(*area[2:])
                if done >= n or not ok(x, y, gap):
                    continue
                done += 1
                placed.append((x, y))
                self.tree(rng.choice(kind), x, y, rng.uniform(0, 360), rng.uniform(*high), rng.uniform(*wide), .035 if kind is not small else .10)
        for x, y, r, s in [(-3.6, 8.2, 20, .8), (2.9, 8.7, 150, .7)]:
            R.place("root_cluster_01", (x, y, self.top(x, y) - .1), r, s)
        R.place("dead_tree_trunk_02", (3.0, 5.6, self.top(3.0, 5.6) - .05), 60, .9)

    def lean(self, i, t):
        a, r, x, y = self.phase[i]
        gust = .55 + .45 * math.sin(.75 * t - .5 * x - .35 * y) * math.sin(.31 * t + 1)
        s = self.soft[i]
        side = s * (.030 + .055 * gust + .028 * math.sin(2.1 * t + r) + .034 * gust * math.sin(3.3 * t - a + r * .35))
        across = s * (.022 * math.sin(1.7 * t + 2 * r) + .015 * math.sin(4.1 * t + r))
        return Quaternion((-.35, .94, 0), side) @ Quaternion((1, .3, 0), across)

    def matrix(self, i, t):
        b = self.base[i]
        at = b.to_translation()
        return Matrix.Translation(at) @ self.lean(i, t).to_matrix().to_4x4() @ Matrix.Translation(-at) @ b

    def pose(self, t):
        for i, o in enumerate(self.obs):
            o.matrix_world = self.matrix(i, t)

    def blossom(self, key, t):
        i, top, normal = self.hero[key]
        m = self.matrix(i, t)
        return m @ top, (m.to_3x3() @ normal).normalized()


# ---- the film -----------------------------------------------------------------------------------------------------------
class Film:
    def __init__(self):
        clock = time.time()
        say = lambda what: print(f"{time.time() - clock:6.1f} s  {what}", flush=True)
        ground = terrain()
        stone = rocks(ground)
        say("ground and rocks")
        hard = tree_of(stone)

        def solid(x, y, z=9.0):
            p = hard.ray_cast((x, y, z), (0, 0, -1))[0]
            return max(ground(x, y), p.z if p else -9)

        say(f"{pebbles(ground)} pebbles")
        self.water, self.fall = Water(), Fall(solid)
        self.water.glade()
        # the still water above the fall
        me = bpy.data.meshes.new("upper")
        cx = float(T.creek_x(7.8))
        me.from_pydata([(cx - .42, 8.75, LIP - .04), (cx + .42, 8.75, LIP - .04), (cx + .42, 13, LIP - .04), (cx - .42, 13, LIP - .04)], [], [(0, 1, 2, 3)])
        me.materials.append(bpy.data.materials["creek"])
        C.add("upper", me)
        self.drops, self.air = Drops(self.fall.foot), Air()
        say("water")
        self.plants = Plants(ground, solid)
        say(f"{len(self.plants.obs)} plants")
        self.fish, self.dragonfly, self.bee, self.butterfly = C.Fish(), C.Dragonfly(), C.Bee(), C.Butterfly()
        self.lights()
        say("ready")

    def lights(self):
        R.world("meadow_2", .75, 150)
        R.light("SUN", (0, 0, 9), 8.5, (1, .80, .55), aim=Vector((0, 0, 9)) - Vector(T.SUN), size=.9)
        c = bpy.data.cameras.new("camera")
        c.lens, c.sensor_width, c.dof.use_dof, c.clip_start = T.LENS, T.SENSOR, True, .02
        self.cam = C.add("camera", c)
        bpy.context.scene.camera = self.cam

    def pose(self, t):
        p, aim, focus, stop = T.camera(t)
        self.cam.matrix_world = Matrix.Translation(p) @ (Vector(aim) - Vector(p)).to_track_quat("-Z", "Y").to_matrix().to_4x4()
        self.cam.data.dof.focus_distance, self.cam.data.dof.aperture_fstop = focus, stop
        self.water.pose(t)
        self.fall.pose(t)
        self.drops.pose(t)
        self.air.pose(t, p)
        self.plants.pose(t)
        self.fish.pose(t, *T.fish(t))
        self.dragonfly.pose(t, T.dragonfly(t))
        at, n = self.plants.blossom("bee", t)
        off, yaw = T.bee(t)
        self.bee.pose(t, at + Vector((off[0], off[1], .0062 + off[2] - (off[0] * n.x + off[1] * n.y) / n.z)), yaw)
        at, n = self.plants.blossom("butterfly", min(t, T.LIFT))
        fly = T.butterfly(t)
        if fly:
            self.butterfly.pose(t, at + Vector(fly[0]) + Vector((0, 0, .0035)), 1.9 + .5 * float(T.smooth(T.LIFT, 13, t)), fly[1])
        else:
            self.butterfly.pose(t, None, 0, 0)


def settings(a):
    s = bpy.context.scene
    s.render.engine = "CYCLES"
    c = s.cycles
    c.device = "CPU"
    c.samples, c.use_adaptive_sampling, c.adaptive_threshold, c.adaptive_min_samples = a.samples, True, a.noise, 8
    c.use_denoising, c.denoiser, c.denoising_input_passes, c.denoising_prefilter = True, "OPENIMAGEDENOISE", "RGB_ALBEDO_NORMAL", "ACCURATE"
    c.max_bounces, c.diffuse_bounces, c.glossy_bounces, c.transmission_bounces, c.transparent_max_bounces = 7, 2, 3, 6, 20
    c.sample_clamp_indirect, c.sample_clamp_direct, c.caustics_reflective, c.caustics_refractive, c.blur_glossy = 4, 24, False, False, .5
    s.render.use_persistent_data = True
    s.render.resolution_x, s.render.resolution_y = a.width, round(a.width * 9 / 16 / 2) * 2
    s.view_layers[0].use_pass_mist = True
    s.world.mist_settings.start, s.world.mist_settings.depth, s.world.mist_settings.falloff = 0, 80, "LINEAR"
    s.view_settings.view_transform = "Raw"
    i = s.render.image_settings
    i.media_type = "MULTI_LAYER_IMAGE"
    i.file_format, i.color_depth, i.exr_codec = "OPEN_EXR_MULTILAYER", "16", "DWAA"
    if a.threads:
        s.render.threads_mode, s.render.threads = "FIXED", a.threads


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--time", type=float, nargs="*", help="seconds to render as stills")
    p.add_argument("--frames", default=f"0:{T.FRAMES}", help="first:last+1[:step]")
    p.add_argument("--part", help="K/N: every N-th frame of the range, starting with the K-th")
    p.add_argument("--width", type=int, default=1920)
    p.add_argument("--samples", type=int, default=96)
    p.add_argument("--noise", type=float, default=.04)
    p.add_argument("--res", default="1k")
    p.add_argument("--threads", type=int, default=0)
    p.add_argument("--out", type=Path, default=Path("frames"))
    a = p.parse_args()
    R.RES = a.res
    j = f"_{a.res}-jpg_"  # ambientCG and one Poly Haven scan name their pictures differently
    for role, name in (("base", "color"), ("rough", "roughness"), ("normal", "normaldx"), ("disp", "displacement")):
        R.SUFFIX[role] += (j + name,)
    R.SUFFIX["base"] += ("_diffuse_",)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    film = Film()
    settings(a)
    a.out.mkdir(parents=True, exist_ok=True)
    frames = [round(t * T.FPS) for t in a.time] if a.time else list(range(*map(int, a.frames.split(":"))))
    if a.part:
        k, n = map(int, a.part.split("/"))
        frames = frames[k - 1::n]
    s = bpy.context.scene
    for f in frames:
        out = (a.out / f"{f:04d}.exr").resolve()
        if out.exists() and not a.time:
            continue
        clock = time.time()
        film.pose(f / T.FPS)
        s.cycles.seed = f
        s.render.filepath = str(out)
        posed = time.time() - clock
        bpy.ops.render.render(write_still=True)
        print(f"frame {f} in {time.time() - clock:.1f} s ({posed:.1f} s to pose)", flush=True)


if __name__ == "__main__":
    main()
