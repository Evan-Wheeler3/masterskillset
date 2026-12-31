"""The four animals and the tall wildflowers, modelled from scratch: the catalogue has no realistic ones."""
import math

import bpy
import numpy as np
from mathutils import Euler, Matrix, Vector


def image(name, px, colour=True):
    h, w = px.shape[:2]
    if px.shape[2] == 3:
        px = np.dstack([px, np.ones((h, w))])
    im = bpy.data.images.new(name, w, h, alpha=True)
    im.colorspace_settings.name = "sRGB" if colour else "Non-Color"
    im.pixels.foreach_set(np.clip(px, 0, 1)[::-1].astype(np.float32).ravel())
    im.pack()
    return im


def material(name, tex=None, colour=(.8, .8, .8), rough=.5, metal=0.0, coat=0.0, translucent=0.0, alpha=1.0, attr=None, sss=0.0, spec=.5):
    """Principled surface; the picture's alpha channel cuts it out. translucent lets light glow through."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    b = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    out = next(n for n in nt.nodes if n.type == "OUTPUT_MATERIAL")
    b.inputs["Base Color"].default_value = (*colour, 1)
    b.inputs["Roughness"].default_value, b.inputs["Metallic"].default_value = rough, metal
    b.inputs["Coat Weight"].default_value, b.inputs["Coat Roughness"].default_value = coat, .12
    b.inputs["Specular IOR Level"].default_value = spec
    if sss:
        b.inputs["Subsurface Weight"].default_value, b.inputs["Subsurface Scale"].default_value = sss, .004
    src = a = None
    if tex:
        n = nt.nodes.new("ShaderNodeTexImage")
        n.image = tex
        src, a = n.outputs[0], n.outputs[1]
    if attr:
        n = nt.nodes.new("ShaderNodeAttribute")
        n.attribute_name = attr
        src = n.outputs[0]
    if src:
        nt.links.new(src, b.inputs["Base Color"])
    surf = b.outputs[0]
    if translucent:
        t, mix = nt.nodes.new("ShaderNodeBsdfTranslucent"), nt.nodes.new("ShaderNodeMixShader")
        t.inputs[0].default_value = (*colour, 1)
        if src:
            nt.links.new(src, t.inputs[0])
        mix.inputs[0].default_value = translucent
        nt.links.new(surf, mix.inputs[1])
        nt.links.new(t.outputs[0], mix.inputs[2])
        surf = mix.outputs[0]
    if a or alpha < 1:
        tr, mix = nt.nodes.new("ShaderNodeBsdfTransparent"), nt.nodes.new("ShaderNodeMixShader")
        k = nt.nodes.new("ShaderNodeMath")
        k.operation = "MULTIPLY"
        k.inputs[0].default_value, k.inputs[1].default_value = 1, alpha
        if a:
            nt.links.new(a, k.inputs[0])
        nt.links.new(k.outputs[0], mix.inputs[0])
        nt.links.new(tr.outputs[0], mix.inputs[1])
        nt.links.new(surf, mix.inputs[2])
        surf = mix.outputs[0]
    nt.links.new(surf, out.inputs[0])
    return m


class Build:
    """Collects vertices, faces, UVs and materials of one mesh."""

    def __init__(self):
        self.v, self.f, self.uv, self.m, self.c = [], [], [], [], []

    def grid(self, pts, mat=0, uv=None, close=False, col=(1, 1, 1)):
        """pts[row][column] -> quads."""
        pts = np.asarray(pts, float)
        r, c = pts.shape[:2]
        o = len(self.v)
        self.v += [tuple(p) for p in pts.reshape(-1, 3)]
        col = np.broadcast_to(np.asarray(col, float), (r, c, 3)).reshape(-1, 3)
        self.c += [tuple(x) for x in col]
        for i in range(r - 1):
            for j in range(c if close else c - 1):
                k = (j + 1) % c
                self.f.append((o + i * c + j, o + i * c + k, o + (i + 1) * c + k, o + (i + 1) * c + j))
                u = lambda a, b: (a / (c if close else c - 1), b / (r - 1)) if uv is None else uv(a / (c if close else c - 1), b / (r - 1))
                self.uv += [u(j, i), u(j + 1, i), u(j + 1, i + 1), u(j, i + 1)]
                self.m.append(mat)
        return self

    def tube(self, path, radius, mat=0, n=8, col=(1, 1, 1)):
        path = np.asarray(path, float)
        radius = np.broadcast_to(radius, len(path))
        d = np.gradient(path, axis=0)
        d /= np.linalg.norm(d, axis=1)[:, None] + 1e-12
        rows = []
        for p, t, r in zip(path, d, radius):
            a = np.cross(t, (0, 0, 1) if abs(t[2]) < .9 else (1, 0, 0))
            a /= np.linalg.norm(a)
            b = np.cross(t, a)
            rows.append([p + r * (math.cos(q) * a + math.sin(q) * b) for q in np.linspace(0, 2 * math.pi, n, endpoint=False)])
        return self.grid(rows, mat, close=True, col=col)

    def ball(self, at, size, mat=0, n=14, col=(1, 1, 1)):
        th, ph = np.linspace(.02, math.pi - .02, n), np.linspace(0, 2 * math.pi, 2 * n, endpoint=False)
        rows = [[(at[0] + size[0] * math.cos(a), at[1] + size[1] * math.sin(a) * math.cos(b), at[2] + size[2] * math.sin(a) * math.sin(b)) for b in ph] for a in th]
        return self.grid(rows, mat, close=True, col=col)

    def fur(self, at, size, length, count, rng, mat=0, col=(1, 1, 1), lean=(0, 0, 0)):
        """Hairs as thin three-sided spikes standing on an ellipsoid."""
        for _ in range(count):
            n = rng.normal(size=3)
            n /= np.linalg.norm(n)
            p = np.asarray(at) + n * size
            d = n / np.asarray(size)
            d = d / np.linalg.norm(d) + rng.normal(size=3) * .25 + lean
            d /= np.linalg.norm(d)
            a = np.cross(d, rng.normal(size=3))
            a /= np.linalg.norm(a)
            b, w, L = np.cross(d, a), length * .045, length * rng.uniform(.6, 1.1)
            shade = np.asarray(col) * rng.uniform(.7, 1.15)
            ring = [p + w * (math.cos(q) * a + math.sin(q) * b) for q in (0, 2.1, 4.2)]
            self.grid([ring, [p + d * L + w * .1 * (r - p) / w for r in ring]], mat, close=True, col=shade)
        return self

    def mesh(self, name, mats, smooth=True):
        me = bpy.data.meshes.new(name)
        me.from_pydata(self.v, [], self.f)
        me.uv_layers.new().data.foreach_set("uv", np.asarray(self.uv, np.float32).ravel())
        me.color_attributes.new("col", "FLOAT_COLOR", "POINT").data.foreach_set("color", np.c_[np.asarray(self.c), np.ones(len(self.c))].astype(np.float32).ravel())
        for m in mats:
            me.materials.append(m)
        me.polygons.foreach_set("material_index", self.m)
        me.polygons.foreach_set("use_smooth", [smooth] * len(self.f))
        me.update()
        return me


def add(name, me, parent=None):
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    if parent:
        o.parent = parent
    return o


def frame(p, yaw, pitch=0.0, roll=0.0, scale=1.0):
    """Things are modelled nose towards +x."""
    return Matrix.Translation(Vector(p)) @ Euler((0, 0, yaw)).to_matrix().to_4x4() @ Euler((0, -pitch, 0)).to_matrix().to_4x4() @ Euler((roll, 0, 0)).to_matrix().to_4x4() @ Matrix.Scale(scale, 4)


def noise2(h, w, cells, rng):
    """Smooth tileable value noise, 0..1."""
    g = rng.random((cells, cells * w // h + 1))
    y, x = np.linspace(0, cells, h, endpoint=False), np.linspace(0, g.shape[1], w, endpoint=False)
    yi, xi = y.astype(int), x.astype(int)
    fy, fx = (y - yi)[:, None], (x - xi)[None]
    fy, fx = fy * fy * (3 - 2 * fy), fx * fx * (3 - 2 * fx)
    a = lambda i, j: g[(yi + i) % g.shape[0]][:, (xi + j) % g.shape[1]]
    return (a(0, 0) * (1 - fx) + a(0, 1) * fx) * (1 - fy) + (a(1, 0) * (1 - fx) + a(1, 1) * fx) * fy


# ---- trout ----------------------------------------------------------------------------------------------------------
class Fish:
    LENGTH = .27

    def __init__(self):
        rng = np.random.default_rng(3)
        h, w = 512, 1024  # u: nose to tail, v: 0 belly .. 1 back
        u, v = np.meshgrid(np.linspace(0, 1, w), np.linspace(1, 0, h))
        mix = lambda a, b, k: a[None, None] * (1 - k[..., None]) + b[None, None] * k[..., None]
        belly, side, back = np.array([.93, .88, .74]), np.array([.80, .62, .30]), np.array([.30, .27, .13])
        s = lambda a, b, x: np.clip((x - a) / (b - a), 0, 1) ** 2 * (3 - 2 * np.clip((x - a) / (b - a), 0, 1))
        px = mix(belly, side, s(.12, .42, v))
        px = px * (1 - s(.5, .92, v))[..., None] + back * s(.5, .92, v)[..., None]
        px += .10 * np.exp(-((v - .5) / .06) ** 2)[..., None] * np.array([1.2, .25, .2])
        px *= (.88 + .2 * noise2(h, w, 64, rng))[..., None] * (.9 + .2 * noise2(h, w, 9, rng))[..., None]
        for k in range(150):
            red = k % 5 == 0
            cu, cv = rng.uniform(.1, .97), rng.uniform(.42, .66) if red else rng.uniform(.48, 1)
            r = rng.uniform(.006, .011)
            d = np.hypot((u - cu), (v - cv) * .55)
            halo, dot = np.exp(-(d / (r * 1.9)) ** 4)[..., None] * .5, np.exp(-(d / r) ** 4)[..., None]
            px = px * (1 - halo) + np.array([.86, .74, .50]) * halo
            px = px * (1 - dot) + (np.array([.72, .16, .07]) if red else np.array([.07, .06, .04])) * dot
        px *= (1 - .55 * np.exp(-(np.abs(np.hypot((u - .205) * 1.0, (v - .5) * .30) - .115) / .006) ** 2) * (u > .2) * (v < .75))[..., None]  # gill cover
        skin = material("trout", image("trout", px), rough=.28, coat=.6, sss=.1)
        fin = self.fin_image(rng)
        fins = material("trout_fin", fin, rough=.4, translucent=.5)
        eye, pupil = material("trout_iris", colour=(.75, .55, .18), rough=.15, metal=.5, coat=1), material("trout_pupil", colour=(.005, .005, .005), rough=.05, coat=1)
        b = Build()
        S = np.linspace(0, 1, 56)
        top = np.interp(S, [0, .03, .08, .2, .38, .6, .8, .9, 1], [.004, .022, .042, .076, .098, .080, .045, .036, .040])
        bot = np.interp(S, [0, .03, .08, .2, .38, .6, .8, .9, 1], [.006, .022, .040, .078, .102, .080, .038, .032, .038])
        wid = np.interp(S, [0, .03, .08, .2, .38, .6, .8, .9, 1], [.004, .020, .036, .054, .060, .046, .022, .012, .004])
        for a in (top, bot, wid):  # soften the profile's corners
            a[1:-1] = np.convolve(np.pad(a, 2, "edge"), np.ones(5) / 5, "valid")[1:-1]
        q = np.linspace(0, 2 * math.pi, 28, endpoint=False)
        rows = [[(.5 - s, w * math.sin(a), (t if math.cos(a) > 0 else bt) * math.cos(a)) for a in q] for s, t, bt, w in zip(S, top, bot, wid)]
        b.grid(rows, 0, close=True, uv=lambda a, r: (r, .5 + .5 * math.cos(a * 2 * math.pi)))
        plate = lambda quad, m=1: b.grid([[np.asarray(quad[0]) * (1 - i) * (1 - j) + np.asarray(quad[1]) * i * (1 - j) + np.asarray(quad[2]) * i * j + np.asarray(quad[3]) * (1 - i) * j
                                           for i in np.linspace(0, 1, 9)] for j in np.linspace(0, 1, 7)], m)
        plate([(-.47, 0, .036), (-.47, 0, -.034), (-.66, 0, -.115), (-.66, 0, .115)])  # tail
        plate([(.07, 0, .085), (-.10, 0, .078), (-.17, 0, .125), (-.03, 0, .185)])  # back
        plate([(-.27, 0, .048), (-.31, 0, .042), (-.345, 0, .062), (-.32, 0, .078)])
        plate([(-.20, 0, -.052), (-.31, 0, -.036), (-.36, 0, -.075), (-.27, 0, -.125)])
        for y in (-1, 1):
            plate([(.235, y * .044, -.045), (.205, y * .046, -.062), (.095, y * .125, -.105), (.145, y * .135, -.075)])  # chest
            plate([(-.02, y * .025, -.090), (-.06, y * .025, -.088), (-.13, y * .065, -.135), (-.08, y * .07, -.140)])
            b.ball((.405, y * .0365, .016), (.0165, .007, .0165), 2, 10)
            b.ball((.407, y * .0405, .016), (.0088, .0052, .0088), 3, 10)
        self.me = b.mesh("fish", [skin, fins, eye, pupil])
        self.rest = np.array(b.v)
        self.o = add("fish", self.me)

    @staticmethod
    def fin_image(rng):
        u, v = np.meshgrid(np.linspace(0, 1, 256), np.linspace(1, 0, 256))
        rays = .5 + .5 * np.cos(u * 2 * math.pi * 15)
        a = (.42 + .45 * rays) * np.clip((1 - v + .04 * np.cos(u * 94)) * 14, 0, 1)
        a *= np.clip(np.minimum(u, 1 - u) * 30, 0, 1)
        c = np.array([.62, .42, .18])[None, None] * (.75 + .35 * rays)[..., None]
        return image("fin", np.dstack([c, a]))

    def pose(self, t, p, yaw, pitch, effort):
        v = self.rest.copy()
        s = .5 - v[:, 0]
        amp = (.010 + .062 * np.clip(s, 0, 1.2) ** 2) * (.55 + .45 * effort)
        self.phase = 2 * math.pi * (2.1 * t + (0 if effort <= 1 else 3.2 * (t - 16.75)))
        v[:, 1] += amp * np.sin(2 * math.pi * .95 * s - self.phase)
        self.me.vertices.foreach_set("co", v.astype(np.float32).ravel())
        self.me.update()
        self.o.matrix_world = frame(p, yaw, pitch, .06 * math.sin(t * 1.3), self.LENGTH)


# ---- insects --------------------------------------------------------------------------------------------------------
def wing_image(name, rng, cells=170, tint=(.75, .85, .9), base=.10, spot=True):
    """Clear membrane with dark veins: the edges of random cells."""
    h, w = 192, 640
    v, u = np.meshgrid(np.linspace(0, 1, h), np.linspace(0, 1, w), indexing="ij")
    pts = np.c_[rng.random(cells), rng.random(cells)]
    d = np.sqrt(((u[..., None] - pts[:, 0]) * 3.6) ** 2 + (v[..., None] - pts[:, 1]) ** 2)
    d.sort(axis=-1)
    vein = np.exp(-((d[..., 1] - d[..., 0]) / .012) ** 2) * .55
    half = .5 * np.clip(np.sin(math.pi * np.clip(u, 0, 1) ** .55) ** .55, 0, 1) * (.55 + .45 * u ** .3)
    edge = half - np.abs(v - .5)
    main = np.exp(-((v - .5 + .8 * half) / .02) ** 2) + np.exp(-((v - .5 + .35 * half * u) / .012) ** 2)
    a = np.maximum(np.clip(vein + .8 * main, 0, 1), base)
    if spot:
        a = np.maximum(a, .85 * (np.hypot((u - .86) * 3.6, v - .5 + half * .75) < .07))
    a *= np.clip(edge * 60, 0, 1)
    dark = np.clip((a - base) / .4, 0, 1)[..., None]
    return image(name, np.dstack([np.array(tint) * (1 - dark) + np.array([.06, .05, .04]) * dark, a]))


def fan(b, root, length, width, sweep, side, copies, mat):
    """Several faint copies of one wing across its stroke: what a camera sees of 30 beats a second."""
    for k in np.linspace(-1, 1, copies):
        a = .62 * k + .12
        ax = np.array([math.sin(sweep), side * math.cos(sweep) * math.cos(a), math.cos(sweep) * math.sin(a)])
        ch = np.array([math.cos(sweep), -side * math.sin(sweep), 0]) * width
        b.grid([[np.asarray(root) + ax * length * i + ch * (j - .5) for i in np.linspace(0, 1, 9)] for j in (0, 1)], mat, uv=lambda u, v: (u, 1 - v))


class Dragonfly:
    def __init__(self):
        rng = np.random.default_rng(5)
        blue = material("df_body", attr="col", rough=.22, metal=.35, coat=.8)
        eye = material("df_eye", colour=(.02, .16, .20), rough=.08, metal=.4, coat=1)
        wing = material("df_wing", wing_image("df_wing", rng), rough=.1, translucent=.35, alpha=.5)
        still = material("df_wing2", wing_image("df_wing2", rng), rough=.1, translucent=.35, alpha=.85)
        b = Build()
        b.ball((.0, 0, .000), (.0085, .0052, .0062), 0, 12, col=(.02, .22, .30))
        b.fur((.0, 0, .0), (.0082, .005, .006), .0016, 220, rng, 0, col=(.12, .20, .16))
        xs = np.linspace(-.006, -.054, 41)
        r = np.interp(-xs, [.006, .012, .022, .044, .052, .054], [.0036, .0026, .0019, .0021, .0023, .0008])
        cols = np.array([[(.01, .03, .05) if (i % 5) == 0 else (.03, .25, .45)] * 8 for i in range(41)], float)
        b.tube(np.c_[xs, 0 * xs, .0012 * np.sin(np.linspace(0, 2.4, 41))], r * (1 - .12 * (np.arange(41) % 5 == 0)), 0, 8, col=cols)
        b.ball((.0118, 0, .0004), (.0028, .0034, .0030), 0, 8, col=(.02, .20, .24))
        for y in (-1, 1):
            b.ball((.0122, y * .0026, .0014), (.0029, .0028, .0029), 1, 10)
            for x, k in ((.004, .5), (.001, 0), (-.002, -.5)):
                b.tube([(x, y * .003, -.004), (x + .002 * k + .002, y * .0055, -.0075), (x - .001 + .003 * k, y * .0048, -.0125)], .00028, 0, 5, col=(.01, .01, .01))
        self.body = add("dragonfly", b.mesh("dragonfly", [blue, eye]))
        w = Build()
        for y in (-1, 1):
            fan(w, (.0035, y * .002, .0045), .043, .0105, .10, y, 5, 0)
            fan(w, (-.002, y * .002, .0045), .041, .0128, -.13, y, 5, 0)
            fan(w, (.0035, y * .002, .0045), .043, .0105, .10, y, 1, 1)
            fan(w, (-.002, y * .002, .0045), .041, .0128, -.13, y, 1, 1)
        self.wings = add("dragonfly_wings", w.mesh("dragonfly_wings", [wing, still]), self.body)
        self.wings.visible_shadow = False

    def pose(self, t, at):
        for o in (self.body, self.wings):
            o.hide_render = at is None
        if at:
            self.body.matrix_world = frame(at[0], at[1], at[2] * .5, .08 * math.sin(t * 5), 1.7)
            self.wings.matrix_local = Matrix.Rotation(.10 * math.sin(t * 61), 4, "X")


class Bee:
    def __init__(self):
        rng = np.random.default_rng(7)
        body = material("bee", attr="col", rough=.55, spec=.3)
        shine = material("bee_eye", colour=(.012, .008, .006), rough=.12, coat=1)
        wing = material("bee_wing", wing_image("bee_wing", rng, 26, (.9, .82, .65), .14, False), rough=.15, translucent=.4, alpha=.8)
        b = Build()
        x = np.linspace(.0045, -.0085, 40)
        k = (x - .0045) / -.013
        r = .0040 * np.sqrt(np.clip(np.sin(math.pi * np.clip(k * .97 + .02, 0, 1) ** .8), .0, 1))
        cols = np.array([[(.75, .42, .06) if (q * 5) % 1 < .55 else (.05, .03, .02)] * 14 for q in k], float)
        b.tube(np.c_[x - .003, 0 * x, -.0016 * k ** 2], r, 0, 14, col=cols)
        b.fur((.0035, 0, .0005), (.0034, .0032, .0032), .0022, 900, rng, 0, col=(.78, .52, .18))
        b.fur((-.0035, 0, -.0002), (.0045, .0036, .0034), .0010, 500, rng, 0, col=(.70, .45, .14), lean=(-.6, 0, 0))
        b.ball((.0035, 0, .0005), (.0034, .0032, .0032), 0, 10, col=(.12, .08, .04))
        b.ball((.0082, 0, -.0006), (.0020, .0026, .0024), 0, 10, col=(.06, .04, .02))
        b.fur((.0082, 0, .0002), (.0018, .0022, .0020), .0009, 160, rng, 0, col=(.7, .5, .22))
        for y in (-1, 1):
            b.ball((.0085, y * .0020, -.0002), (.0014, .0010, .0019), 1, 8)
            b.tube([(.0098, y * .0008, .0006), (.0118, y * .0018, .0022), (.0138, y * .0026, .0008)], .00022, 0, 5, col=(.03, .02, .01))
            for x0, x1 in ((.006, .0105), (.0035, .0045), (.001, -.0055)):
                b.tube([(x0, y * .0022, -.002), ((x0 + x1) / 2, y * .0055, -.0010), (x1, y * .0062, -.0046), (x1 * 1.12, y * .0066, -.0056)], [.0005, .0005, .0004, .0002], 0, 6, col=(.07, .04, .02))
            b.ball((-.0035, y * .0062, -.0032), (.0014, .0008, .0012), 0, 7, col=(.95, .62, .08))  # pollen
        self.body = add("bee", b.mesh("bee", [body, shine]))
        w = Build()
        for y in (-1, 1):
            fan(w, (.003, y * .002, .0032), .0105, .0040, -.95, y, 1, 0)
            fan(w, (.001, y * .002, .0030), .0078, .0030, -1.05, y, 1, 0)
        self.wings = add("bee_wings", w.mesh("bee_wings", [wing]), self.body)

    def pose(self, t, at, yaw):
        self.body.matrix_world = frame(at, yaw, -.12 + .10 * math.sin(6 * t), .05 * math.sin(4 * t), 1.6)
        flick = max(0, math.sin(2.3 * t) - .55) * 1.6
        self.wings.matrix_local = Matrix.Rotation(.12 * math.sin(t * 73) * (flick > 0), 4, "X")


class Butterfly:
    def __init__(self):
        rng = np.random.default_rng(9)
        pic = material("butterfly", self.picture(rng), rough=.6, translucent=.45)
        body = material("bf_body", attr="col", rough=.8)
        self.body = add("butterfly", Build().ball((0, 0, 0), (.0045, .0021, .0022), 0, 10, col=(.05, .035, .02)).ball((.0062, 0, .0006), (.0018, .0017, .0017), 0, 8, col=(.05, .035, .02))
                        .tube(np.c_[np.linspace(-.002, -.015, 9), np.zeros(9), -.001 * np.linspace(0, 1, 9)], np.interp(np.linspace(0, 1, 9), [0, .4, 1], [.0015, .0018, .0005]), 0, 8, col=(.07, .045, .025))
                        .fur((0, 0, 0), (.0045, .0021, .0022), .0014, 260, rng, 0, col=(.30, .20, .09))
                        .tube([(.007, .0005, .001), (.012, .003, .005), (.0165, .0055, .0075)], [.00014, .00014, .0004], 0, 5, col=(.02, .02, .02))
                        .tube([(.007, -.0005, .001), (.012, -.003, .005), (.0165, -.0055, .0075)], [.00014, .00014, .0004], 0, 5, col=(.02, .02, .02))
                        .mesh("bf_body", [body]))
        self.w = []
        for y in (-1, 1):  # both wings of one side on a slightly cupped plate
            b = Build()
            b.grid([[(.034 * (j - .5) + .001, y * .036 * i, .0035 * math.sin(i * 2.4)) for i in np.linspace(0, 1, 13)] for j in np.linspace(0, 1, 13)], 0, uv=lambda u, v: (u, v))
            self.w.append(add("bf_wing", b.mesh("bf_wing", [pic]), self.body))

    @staticmethod
    def picture(rng):
        n = 512  # u from the body outwards, v from tail to head
        u, v = np.meshgrid(np.linspace(0, 1, n), np.linspace(1, 0, n))
        ang, rad = np.arctan2(v - .52, u + .02), np.hypot(v - .52, u + .02)
        fore = np.interp(ang, [.02, .12, .35, .62, .80, 1.0], [.45, .74, .93, 1.05, .82, .0]) * (1 + .012 * np.cos(ang * 46))
        hind = np.interp(ang, [-1.45, -1.25, -.8, -.4, -.05, .10], [.0, .50, .66, .70, .62, .0]) * (1 + .03 * np.cos(ang * 34))
        lim = np.maximum(fore, hind)
        r = rad / np.maximum(lim, 1e-3)
        a = np.clip((1 - r) * 60, 0, 1) * (lim > .05)
        c = np.array([.93, .42, .06])[None, None] * (1.05 - .35 * r[..., None]) + np.array([.10, .10, .0])[None, None] * (1 - r[..., None])
        black = np.clip((r - .80 - .02 * np.cos(ang * 23)) * 22, 0, 1)
        for q in (-1.15, -.85, -.55, -.25, .12, .32, .50, .66, .80):
            black = np.maximum(black, np.exp(-((ang - q) * rad / .0075) ** 2) * (rad > .10))
        for cu, cv, s in ((.42, .80, .035), (.55, .88, .03), (.30, .72, .025), (.62, .76, .028)):
            black = np.maximum(black, np.exp(-(np.hypot(u - cu, v - cv) / s) ** 4))
        c = c * (1 - black[..., None]) + .018 * black[..., None]
        for k in np.linspace(-1.2, .9, 19):
            q = np.interp(k, ang[:, 200][::-1], lim[:, 200][::-1])
            if q > .1:
                dot = np.exp(-(np.hypot(u + .02 - .91 * q * math.cos(k), v - .52 - .91 * q * math.sin(k)) / .012) ** 4)[..., None]
                c = c * (1 - dot) + np.array([.95, .92, .85]) * dot
        return image("butterfly", np.dstack([c * (.92 + .12 * noise2(n, n, 90, rng))[..., None], a]))

    def pose(self, t, at, yaw, angle, pitch=.15):
        for o in (self.body, *self.w):
            o.hide_render = at is None
        if at is not None:
            self.body.matrix_world = frame(at, yaw, pitch, .15 * math.sin(3 * t), 1.15)
            for o, y in zip(self.w, (-1, 1)):
                o.matrix_local = Matrix.Translation((.001, 0, .0012)) @ Matrix.Rotation(y * angle, 4, "X")


# ---- tall wildflowers -------------------------------------------------------------------------------------------------
def daisy(name, petals, inner, outer, eye, height, seed, radius=.021, rows=1):
    """One flower on a leafy, slightly bent stem. Returns its mesh and the centre and normal of the blossom."""
    rng = np.random.default_rng(seed)
    b = Build()
    bend = rng.uniform(-.03, .03, 2)
    s = np.linspace(0, 1, 12)
    stem = np.c_[bend[0] * s ** 2, bend[1] * s ** 2, height * s]
    b.tube(stem, np.linspace(.0017, .0011, 12), 1, 6, col=(.16, .27, .07))
    top = stem[-1]
    n = np.array([bend[0] * 5, bend[1] * 5 - .22, 1.0])  # blossoms lean towards the clearing
    n /= np.linalg.norm(n)
    e1 = np.cross(n, (0, 1, 0))
    e1 /= np.linalg.norm(e1)
    e2 = np.cross(n, e1)
    inner, outer = np.asarray(inner), np.asarray(outer)
    for ring in range(rows):
        for k in range(petals):
            a = 2 * math.pi * (k + .5 * ring + rng.uniform(-.18, .18)) / petals
            L, W, lift, droop = radius * rng.uniform(.88, 1.08) * (1 - .2 * ring), radius * 3.4 / petals * rng.uniform(.9, 1.1), rng.uniform(.10, .3) + .3 * ring, rng.uniform(.2, .55)
            out, side = math.cos(a) * e1 + math.sin(a) * e2, -math.sin(a) * e1 + math.cos(a) * e2
            pts, cols = [], []
            for i in np.linspace(0, 1, 8):
                w = W * math.sin(math.pi * min(.97, .12 + .80 * i)) ** .6
                c = top + out * (L * (.16 + .84 * i)) + n * (L * (lift * i - droop * i * i))
                pts.append([c + side * w * j + n * (.0016 * abs(j)) for j in (-1, -.5, 0, .5, 1)])
                cols.append([(inner * (1 - i) + outer * i) * rng.uniform(.93, 1.05)] * 5)
            b.grid(pts, 0, col=np.array(cols))
    g = math.pi * (3 - 5 ** .5)
    for k in range(150):  # disc florets in a sunflower spiral
        r = radius * .27 * math.sqrt(k / 150)
        c = top + e1 * r * math.cos(k * g) + e2 * r * math.sin(k * g) + n * (.0036 - .0028 * (k / 150) ** 2)
        b.ball(c, (.00055,) * 3, 1, 4, col=np.asarray(eye) * rng.uniform(.75, 1.15))
    b.ball(top - n * .0008, (radius * .26, radius * .26, .0035), 1, 8, col=(.2, .28, .07))
    for h in np.linspace(.12, .62, 5):
        a, L = rng.uniform(0, 6.28), rng.uniform(.028, .05) * (1.1 - h)
        o, d, p = np.array([math.cos(a), math.sin(a), 0]), np.array([-math.sin(a), math.cos(a), 0]), np.array([bend[0] * h * h, bend[1] * h * h, height * h])
        b.grid([[p + o * L * i + np.array([0, 0, L * (.9 * i - .7 * i * i)]) + d * j * .006 * math.sin(math.pi * min(1, .05 + i * .95)) for j in (-1, 0, 1)] for i in np.linspace(0, 1, 6)], 2, col=(.13, .24, .06))
    petal = bpy.data.materials.get("petal") or material("petal", attr="col", rough=.6, translucent=.45)
    green = bpy.data.materials.get("stem") or material("stem", attr="col", rough=.55)
    leaf = bpy.data.materials.get("stemleaf") or material("stemleaf", attr="col", rough=.5, translucent=.4)
    return b.mesh(name, [petal, green, leaf]), Vector(top + n * .0042), Vector(n)


KINDS = {  # petals, inner and outer colour, eye, height, seed, radius, rows
    "white": (19, (.92, .90, .80), (.95, .94, .92), (.85, .52, .03), .30, 1, .023, 1),
    "violet": (26, (.42, .20, .72), (.50, .33, .85), (.80, .50, .05), .26, 2, .019, 2),
    "pink": (17, (.90, .48, .62), (.85, .25, .48), (.75, .45, .05), .33, 3, .024, 1),
    "blue": (15, (.12, .18, .70), (.22, .36, .88), (.20, .10, .40), .28, 4, .018, 2),
}
