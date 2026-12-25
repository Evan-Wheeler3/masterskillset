#!/usr/bin/env python3
"""Build the smithy: fetch free models, sculpt the anvil, tongs and brick forge, bake two sets of light, export for three.js.

  pip install bpy pillow pyoidn scikit-image scipy       # plus Node.js
  python3 web/forge/build.py                             # --draft for a quick, noisy bake, --reuse to keep baked light
  python3 -m http.server -d web/forge

Writes web/forge/build/. Downloads go to web/forge/src_assets/. Git ignores both. Sounds and three.js: see media.sh.
"""
import importlib.util
import json
import math
import random
import sys
import urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent.parent / "demo"))
spec = importlib.util.spec_from_file_location("storeroom", HERE.parent / "storeroom/build.py")
S = importlib.util.module_from_spec(spec)
spec.loader.exec_module(S)
r = S.r
import bpy  # noqa: E402
import numpy as np  # noqa: E402
from mathutils import Matrix, Vector  # noqa: E402
from PIL import Image  # noqa: E402
from scipy.ndimage import gaussian_filter, map_coordinates  # noqa: E402
from skimage.measure import marching_cubes  # noqa: E402

OUT, SRC = HERE / "build", HERE / "src_assets"
S.OUT, r.DL = OUT, SRC
DRAFT, REUSE = "--draft" in sys.argv, "--reuse" in sys.argv
SURFACES = ["medieval_blocks_03", "cobblestone_floor_08", "weathered_brown_planks", "rusty_metal_02", "concrete_wall_008", "bark_brown_02"]
MODELS = ["cross_pein_hammer", "bench_vice_01", "wooden_bucket_01", "sledgehammer_01", "hatchet", "wooden_barrels_01", "Lantern_01",
          "antique_katana_01", "antique_estoc", "kite_shield", "WoodenTable_01", "wooden_crate_02", "ornate_medieval_dagger"]
X0, X1, Y0, Y1, H = -2.7, 2.9, -2.6, 2.75, 3.2
TOP, STUMP = .75, .50           # height of the anvil's face and of the stump
FIRE = (.1, 2.0, .80)           # middle of the coals


def fetch():
    ua = {"User-Agent": "asset-downloader/1.0"}
    for aid in SURFACES + MODELS:
        d = SRC / ("models" if aid in MODELS else "surfaces") / aid / "2k"
        if (d / "ok").exists():
            continue
        f = json.load(urllib.request.urlopen(urllib.request.Request(f"https://api.polyhaven.com/files/{aid}", headers=ua), timeout=60))
        want = {}
        if aid in MODELS:
            x = f["fbx"]["2k"]["fbx"]
            want = {Path(x["url"]).name: x["url"], **{Path(k).name: v["url"] for k, v in x.get("include", {}).items()}}
        for k, v in f.items():
            if any(w in k.lower() for w in ("diffuse", "nor_dx", "arm", "displacement")) and "2k" in v:
                u = (v["2k"].get("jpg") or v["2k"].get("png") or next(iter(v["2k"].values())))["url"]
                want[Path(u).name] = u
        d.mkdir(parents=True, exist_ok=True)
        for n, u in want.items():
            (d / n).write_bytes(urllib.request.urlopen(urllib.request.Request(u, headers=ua), timeout=120).read())
        (d / "ok").touch()
        print("fetched", aid, len(want), flush=True)


# ---------- Shapes from distance fields: smooth, forged-looking, with exact normals ----------
def box(x, y, z, c, b, rad):
    q = [np.abs(v - m) - (h - rad) for v, m, h in zip((x, y, z), c, b)]
    return np.sqrt(sum(np.maximum(v, 0) ** 2 for v in q)) + np.minimum(np.maximum(np.maximum(q[0], q[1]), q[2]), 0) - rad


def rod(x, y, z, a, b, ra, rb, flat=1):
    a, b = np.array(a, float), np.array(b, float)
    ab = b - a
    t = np.clip(((x - a[0]) * ab[0] + (y - a[1]) * ab[1] + (z - a[2]) * ab[2]) / (ab @ ab), 0, 1)
    return np.sqrt((x - a[0] - t * ab[0]) ** 2 + (y - a[1] - t * ab[1]) ** 2 + ((z - a[2] - t * ab[2]) * flat) ** 2) - (ra + (rb - ra) * t)


def join(a, b, k):
    h = np.clip(.5 + .5 * (b - a) / k, 0, 1)
    return b + (a - b) * h - k * h * (1 - h)


def anvil(x, y, z):
    """London pattern: hardened face, step, horn, undercut heel, narrow waist and spread feet. z is measured from the stump."""
    f = box(x, y, z, (-.03, 0, .215), (.19, .056, .035), .0035)
    under = (z - (.135 + np.clip((-.09 - x) / .13, 0, 1) * .075)) * .82          # the heel gets thinner toward its end
    f = np.maximum(f, -under)
    t = np.clip(z / .2, 0, 1)
    pinch = np.sin(np.clip((t - .1) / .9, 0, 1) * math.pi) ** .8
    hx, hy = .150 - .062 * pinch - .02 * t, .082 - .036 * pinch - .024 * t
    arch = .030 * np.exp(-(x / .055) ** 2) * np.exp(-(z / .03) ** 2)
    qx, qy, rad = np.abs(x + .005) - (hx - .02), np.abs(y) - (hy + arch * -.6 - .02), .02
    body = (np.sqrt(np.maximum(qx, 0) ** 2 + np.maximum(qy, 0) ** 2) + np.minimum(np.maximum(qx, qy), 0) - rad) * .8
    body = np.maximum(body, np.maximum(-z, z - .205))
    f = join(f, body, .022)
    f = join(f, box(x, y, z, (.182, 0, .2), (.03, .05, .034), .005), .006)          # the step
    u = np.clip((x - .19) / .245, 0, 1)
    rh = .046 * np.sqrt(np.clip(1 - u ** 1.7, 0, 1)) + .004
    cz = .232 - rh * .98 + .012 * u ** 2
    horn = (np.sqrt(y ** 2 + ((z - cz) * 1.02) ** 2) - rh) * .8
    horn = np.maximum(horn, np.maximum(.185 - x, x - .438))
    f = join(f, horn, .014)
    f = np.maximum(f, -box(x, y, z, (-.165, 0, .25), (.0125, .0125, .3), .001))     # hardy hole
    return np.maximum(f, -(np.hypot(x + .198, y - .028) - .0075))                   # pritchel hole


def tongs(side):
    """One half of flat-jaw tongs. The bar lies along x with its end at x = 0; the handles run to x = -0.5."""
    def f(x, y, z):
        s = side
        g = box(x, y, z, (.004, 0, s * .0085), (.026, .0105, .0035), .002)
        g = join(g, rod(x, y, z, (-.02, 0, s * .0085), (-.058, s * -.002, s * .003), .0065, .010, 1.2), .008)
        g = join(g, np.maximum(np.hypot(x + .064, z * 1) - .0165, np.abs(y - s * -.0055) - .0052), .004)
        g = join(g, rod(x, y, z, (-.072, s * -.004, s * -.004), (-.15, 0, s * -.017), .0085, .0062), .008)
        g = join(g, rod(x, y, z, (-.15, 0, s * -.017), (-.50, 0, s * -.026), .0062, .0045), .008)
        if s > 0:
            g = np.minimum(g, rod(x, y, z, (-.064, -.0135, 0), (-.064, .0135, 0), .0062, .0062))
        return g
    return f


def solid(name, f, lo, hi, step, faces, dents=0):
    """Surface of a distance field: positions, normals, shade in corners and wear on edges, one set per vertex."""
    ax = [np.arange(a, b + step, step) for a, b in zip(lo, hi)]
    g = np.meshgrid(*ax, indexing="ij")
    d = f(*g).astype(np.float32)
    if dents:
        n = np.random.default_rng(4).normal(size=d.shape).astype(np.float32)
        n = gaussian_filter(n, 5)
        d += n / n.std() * dents * np.clip(1 - np.exp(-(g[2] - .25) ** 2 / .0002), .12, 1)   # the working face stays nearly flat
    v, t, _, _ = marching_cubes(d, 0, spacing=(step,) * 3)
    me = bpy.data.meshes.new(name)
    me.from_pydata(v + np.array(lo), [], t[:, ::-1])
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    o.modifiers.new("d", "DECIMATE").ratio = min(1, faces / len(t))
    m2 = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(o)
    p = np.array([q.co[:] for q in m2.vertices], np.float32)
    m2.calc_loop_triangles()
    tri = np.array([q.vertices[:] for q in m2.loop_triangles], np.uint16)
    at = lambda F, q: map_coordinates(F, ((q - np.array(lo)) / step).T, order=1, mode="nearest")  # noqa: E731
    n = np.stack([at(c, p) for c in np.gradient(gaussian_filter(d, .7), step)], 1)
    n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9
    fn = np.cross(p[tri[:, 1]] - p[tri[:, 0]], p[tri[:, 2]] - p[tri[:, 0]])
    if (fn * n[tri[:, 0]]).sum() < 0:
        tri = tri[:, ::-1]
    size = max(np.array(hi) - lo)
    ao = 1 - sum(np.clip(h - at(d, p + n * h), 0, None) / h * w for h, w in ((size * .012, .5), (size * .035, .7), (size * .08, .8)))
    b = gaussian_filter(d, .003 / step if size > .5 else 1.5)
    wear = np.clip(at(b, p) / (.0011 if size > .55 else .0007), 0, 1)
    return dict(name=name, p=p, n=n, c=np.stack([np.clip(ao, .08, 1), wear], 1), t=tri)


def as_mesh(s, at, mat):
    me = bpy.data.meshes.new(s["name"])
    me.from_pydata(s["p"] + np.array(at), [], s["t"].tolist())
    me.materials.append(mat)
    o = bpy.data.objects.new(s["name"], me)
    bpy.context.collection.objects.link(o)
    return o


def pack_shapes(shapes):
    blob, info = bytearray(), {}

    def add(a):
        while len(blob) % 4:
            blob.append(0)
        at = len(blob)
        blob.extend(a.tobytes())
        return at
    for s in shapes:
        lo, hi = s["p"].min(0), s["p"].max(0)
        p = np.round((s["p"] - lo) / (hi - lo) * 65535).astype(np.uint16)
        info[s["name"]] = dict(lo=lo.round(5).tolist(), hi=hi.round(5).tolist(), verts=len(p), index=int(s["t"].size),
                               p=add(np.pad(p, ((0, 0), (0, 1)))), n=add(np.pad((s["n"] * 127).round().astype(np.int8), ((0, 0), (0, 1)))),
                               c=add(np.pad((s["c"] * 255).round().astype(np.uint8), ((0, 0), (0, 2)))), t=add(s["t"].astype(np.uint16)))
    (OUT / "shapes.bin").write_bytes(blob)
    return info


# ---------- The room ----------
def brick_texture():
    """32 fired-clay faces in one picture: every brick takes a patch of its own colour."""
    d = SRC / "surfaces/brick_faces/2k"
    d.mkdir(parents=True, exist_ok=True)
    src = r.maps(r.folder("concrete_wall_008"), "concrete_wall_008")
    rng = np.random.default_rng(7)
    out = {k: np.zeros((1024, 1024, 3), np.float32) for k in ("diff", "nor_dx", "arm")}
    im = {k: np.asarray(Image.open(src[a]).convert("RGB"), np.float32) for k, a in (("diff", "base"), ("nor_dx", "normal"), ("arm", "arm"))}
    clay = np.array([[150, 74, 48], [132, 62, 42], [166, 92, 60], [112, 56, 42], [140, 84, 62], [92, 50, 40]], np.float32)
    for i in range(32):
        x, y = i % 4 * 256, i // 4 * 128
        a, b = rng.integers(0, 2048 - 520), rng.integers(0, 2048 - 270)
        for k in out:
            out[k][y:y + 128, x:x + 256] = im[k][b:b + 256, a:a + 512].reshape(128, 2, 256, 2, 3).mean((1, 3))
        g = out["diff"][y:y + 128, x:x + 256].mean(-1, keepdims=True)
        g = 1 + (g / g.mean() - 1) * 1.7
        spots = gaussian_filter(rng.normal(size=(128, 256)), 3)[..., None]
        out["diff"][y:y + 128, x:x + 256] = clay[rng.integers(6)] * g * (1 + spots * 1.6) * rng.uniform(.75, 1.1)
    out["arm"][..., 1], out["arm"][..., 2] = 225, 0
    for k, v in out.items():
        Image.fromarray(np.clip(v, 0, 255).astype(np.uint8)).save(d / f"brick_faces_{k}_2k.png")


def end_grain():
    d = SRC / "surfaces/end_grain/2k"
    d.mkdir(parents=True, exist_ok=True)
    y, x = np.mgrid[-1:1:1024j, -1:1:1024j]
    rng = np.random.default_rng(2)
    wob = gaussian_filter(rng.normal(size=x.shape), 60) * 60
    rad, ang = np.hypot(x + .08, y - .05) + wob * .05, np.arctan2(y, x)
    ring = .5 + .5 * np.sin(rad * 150 + wob * 3)
    fibre = gaussian_filter(rng.normal(size=x.shape), 1.2) * 3
    crack = sum(np.exp(-((np.angle(np.exp(1j * (ang - a - wob * .06)))) * rad * 90) ** 2) * np.clip((rad - s) * 5, 0, 1) for a, s in ((.4, .05), (2.1, .3), (3.4, .2), (4.6, .45), (5.5, .35)))
    burn = np.clip(gaussian_filter(rng.normal(size=x.shape), 26) * 40 - .5, 0, 1)
    h = ring * .35 + fibre * .12 - crack * 1.6
    c = np.array([122, 88, 58]) * (.72 + .3 * ring + .1 * fibre)[..., None] * (1 - .75 * np.clip(crack, 0, 1))[..., None] * (1 - .6 * burn)[..., None] * np.clip(1.25 - rad * .55, .4, 1)[..., None]
    gy, gx = np.gradient(gaussian_filter(h, 1))
    n = np.stack([-gx * 2.4, -gy * 2.4, np.ones_like(gx)], -1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    Image.fromarray(np.clip(c, 0, 255).astype(np.uint8)).save(d / "end_grain_diff_2k.png")
    Image.fromarray(((n * .5 + .5) * 255).astype(np.uint8)).save(d / "end_grain_nor_dx_2k.png")
    a = np.full((1024, 1024, 3), (255, 205, 0), np.uint8)
    Image.fromarray(a).save(d / "end_grain_arm_2k.png")


def material(aid):
    m = bpy.data.materials.get(aid) or bpy.data.materials.new(aid)
    if aid not in S.MAPS:
        r.pbr(m, r.maps(r.folder(aid), aid))
    return m


def mesh(name, vs, fs, uvs, mat, smooth=False):
    me = bpy.data.meshes.new(name)
    me.from_pydata(vs, [], fs)
    me.uv_layers.new(name="UVMap").data.foreach_set("uv", [c for uv in uvs for c in uv])
    me.materials.append(material(mat))
    if smooth:
        me.shade_smooth()
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    S.PROPS.append(o)
    return o


class Bricks:
    """Real bricks, one by one, each a little crooked and with worn corners. Only faces that can be seen are kept."""
    def __init__(self, seed=1):
        self.v, self.f, self.uv, self.rng = [], [], [], random.Random(seed)

    def add(self, c, size, turn=0, hide=()):
        g, b, base = self.rng, .006, len(self.v)
        jit = [g.uniform(-.002, .002) for _ in range(3)]
        rot = Matrix.Rotation(turn + g.uniform(-.012, .012), 3, "Z") @ Matrix.Rotation(g.uniform(-.01, .01), 3, "X")
        h = [s / 2 for s in size]
        idx = {}
        for sx in (-1, 1):
            for sy in (-1, 1):
                for sz in (-1, 1):
                    chip = b * g.choice((1, 1, 1.3, 2.4))
                    for a in range(3):
                        q = [s * (e - (chip if k != a else 0)) for k, (s, e) in enumerate(zip((sx, sy, sz), h))]
                        idx[sx, sy, sz, a] = base + len(idx)
                        self.v.append(tuple(rot @ Vector(q) + Vector(c) + Vector(jit)))
        cell = g.randrange(32)
        u0, v0 = cell % 4 * .25 + .008, cell // 4 * .125 + .008

        def face(keys, a):
            i, j = [k for k in range(3) if k != a]
            if size[i] < size[j]:
                i, j = j, i
            n = Vector((0, 0, 0))
            p = [Vector(self.v[idx[k]]) - Vector(c) for k in keys]
            n = (p[1] - p[0]).cross(p[2] - p[0])
            if n.dot(sum(p, Vector())) < 0:
                keys, p = keys[::-1], p[::-1]
            loc = [rot.transposed() @ (q - Vector(jit)) for q in p]
            self.f.append([idx[k] for k in keys])
            self.uv.extend((u0 + (q[i] / size[i] + .5) * .234, v0 + (q[j] / size[j] + .5) * .109) for q in loc)
        for a in range(3):
            for s in (-1, 1):
                if (a, s) in hide:
                    continue
                o = [k for k in range(3) if k != a]
                ks = []
                for p, q in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                    k = [0, 0, 0]
                    k[a], k[o[0]], k[o[1]] = s, p, q
                    ks.append((*k, a))
                face(ks, a)
        for a in range(3):                         # bevels along the edges
            i, j = [k for k in range(3) if k != a]
            for si in (-1, 1):
                for sj in (-1, 1):
                    if (i, si) in hide or (j, sj) in hide:
                        continue
                    ks = []
                    for sa, ax in ((-1, i), (1, i), (1, j), (-1, j)):
                        k = [0, 0, 0]
                        k[a], k[i], k[j] = sa, si, sj
                        ks.append((*k, ax))
                    face(ks, i)
        for sx in (-1, 1):                         # corners
            for sy in (-1, 1):
                for sz in (-1, 1):
                    if not {(0, sx), (1, sy), (2, sz)} & set(hide):
                        face([(sx, sy, sz, a) for a in range(3)], 2)

    def wall(self, a, b, z0, z1, out, course=.075, long=.225, deep=.1, skip=None):
        """A running-bond wall from a to b (seen from above), facing `out`."""
        a, b = Vector((*a, 0)), Vector((*b, 0))
        n, d = (b - a).length, (b - a).normalized()
        turn = math.atan2(d.y, d.x)
        side = Vector((-d.y, d.x, 0))
        o = Vector((*out, 0))
        hid = (1, -1 if side.dot(o) > 0 else 1)
        rows = round((z1 - z0) / course)
        for k in range(rows):
            x = -long / 2 if k % 2 else 0
            while x < n - .01:
                l, e = max(x, 0), min(x + long, n)
                if e - l > .04:
                    c = a + d * ((l + e) / 2) - o * (deep / 2)
                    z = z0 + (k + .5) * course
                    if not (skip and skip(c.x, c.y, z)):
                        self.add((c.x, c.y, z), (e - l - .009, deep, course - .009), turn, hide=(hid,))
                x += long

    def build(self, name):
        return mesh(name, self.v, self.f, self.uv, "brick_faces")


def block(name, lo, hi, mat, tile=.7):
    vs = [(x, y, z) for x in (lo[0], hi[0]) for y in (lo[1], hi[1]) for z in (lo[2], hi[2])]
    fs = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    ax = [(1, 2), (1, 2), (0, 2), (0, 2), (0, 1), (0, 1)]
    return mesh(name, vs, fs, [(vs[i][a] / tile, vs[i][b] / tile) for f, (a, b) in zip(fs, ax) for i in f], mat)


def beam(a, b, w, h, seed=0):
    """A timber with softened corners, grain along its length."""
    a, b = Vector(a), Vector(b)
    L, q = (b - a).length, (b - a).to_track_quat("X", "Z")
    prof = [(-w / 2 + .012, -h / 2), (w / 2 - .012, -h / 2), (w / 2, -h / 2 + .012), (w / 2, h / 2 - .012), (w / 2 - .012, h / 2), (-w / 2 + .012, h / 2), (-w / 2, h / 2 - .012), (-w / 2, -h / 2 + .012)]
    vs, fs, uv = [], [], []
    for e in (0, L):
        vs += [tuple(a + q @ Vector((e, y, z))) for y, z in prof]
    run = 0
    for i in range(8):
        j = (i + 1) % 8
        d = math.dist(prof[i], prof[j])
        fs.append((i, i + 8, j + 8, j))
        uv += [(run / 1.6 + seed * .37, 0), (run / 1.6 + seed * .37, L / 1.6), ((run + d) / 1.6 + seed * .37, L / 1.6), ((run + d) / 1.6 + seed * .37, 0)]
        run += d
    for f in (list(range(8)), list(range(15, 7, -1))):
        fs.append(f)
        uv += [(prof[i % 8][0] / 1.6 + .2, prof[i % 8][1] / 1.6 + .3) for i in f]
    return mesh("beam", vs, fs, uv, "weathered_brown_planks")


def tube(rings, mat, tile=.6, cap=False, name="tube", smooth=True):
    """Skin over closed rings of points."""
    n = len(rings[0])
    vs = [p for ring in rings for p in ring]
    fs, uv, along = [], [], 0
    for k in range(len(rings) - 1):
        d = (Vector(rings[k + 1][0]) - Vector(rings[k][0])).length
        around = 0
        for i in range(n):
            j = (i + 1) % n
            w = (Vector(rings[k][j]) - Vector(rings[k][i])).length
            fs.append((k * n + i, k * n + j, (k + 1) * n + j, (k + 1) * n + i))
            uv += [(around / tile, along / tile), ((around + w) / tile, along / tile), ((around + w) / tile, (along + d) / tile), (around / tile, (along + d) / tile)]
            around += w
        along += d
    return mesh(name, vs, fs, uv, mat, smooth)


def rect(cx, cy, w, d, z, n=6):
    e = [(-1 + 2 * i / n, -1) for i in range(n)] + [(1, -1 + 2 * i / n) for i in range(n)] + [(1 - 2 * i / n, 1) for i in range(n)] + [(-1, 1 - 2 * i / n) for i in range(n)]
    return [(cx + x * w / 2, cy + y * d / 2, z) for x, y in e]


def room(shapes):
    w, d, cx, cy = X1 - X0, Y1 - Y0, (X0 + X1) / 2, (Y0 + Y1) / 2
    shell, up = {}, Matrix.Rotation(math.pi / 2, 4, "X")
    r.surface("cobblestone_floor_08", (w, d), 2.4, 110, .035, matrix=Matrix.Translation((cx, cy, 0)))
    f = bpy.context.scene.objects["cobblestone_floor_08"]
    f.data.uv_layers[0].name = "UVMap"
    S.planar(f.data, "LM", lambda c: (c.x / w + .5, c.y / d + .5))
    shell["floor"] = (f, 1024, 1024)
    for name, at, turn, size, px in (("north", (cx, Y1, H / 2), 0, w, 1024), ("west", (X0, cy, H / 2), 90, d, 1024), ("east", (X1, cy, H / 2), -90, d, 1024), ("south", (cx, Y0, H / 2), 180, w, 256)):
        shell[name] = (S.slab(name, "medieval_blocks_03", size, H, 2.6, Matrix.Translation(at) @ Matrix.Rotation(math.radians(turn), 4, "Z") @ up), px, px // 2)
    shell["ceiling"] = (S.slab("ceiling", "weathered_brown_planks", w, d, 2, Matrix.Translation((cx, cy, H)) @ Matrix.Rotation(math.pi, 4, "X")), 512, 512)
    for i, y in enumerate((-1.7, -.35, 1.0)):
        beam((X0, y, H - .1), (X1, y, H - .1), .17, .2, i)
    beam((X1 - .1, Y1 - .1, 0), (X1 - .1, Y1 - .1, H - .1), .18, .18, 5)

    # Stump under the anvil, with bark, end grain and two iron bands
    rng = np.random.default_rng(5)
    n = 72
    ang = np.linspace(0, 2 * math.pi, n, endpoint=False)
    wob = sum(rng.uniform(.002, .008) * np.sin(k * ang + rng.uniform(0, 6)) for k in range(2, 11))
    ring = lambda z, e: [((.255 + e + b) * math.cos(a), (.235 + e + b) * math.sin(a), z) for a, b in zip(ang, wob)]  # noqa: E731
    tube([ring(z, e) for z, e in ((0, .03), (.05, .016), (.14, .004), (.3, 0), (.44, 0), (STUMP - .012, -.002), (STUMP, -.012))], "bark_brown_02", .5, name="stump")
    top = ring(STUMP, -.012)
    mesh("stump_top", top, [list(range(n))], [(p[0] / .56 + .5, p[1] / .56 + .5) for p in top], "end_grain")
    for z in (.12, .38):
        tube([ring(z - .02, .004), ring(z - .019, .011), ring(z + .019, .011), ring(z + .02, .004)], "rusty_metal_02", .5, name="band")

    # Brick forge
    fx, fy, fz = FIRE
    hw, y0, y1 = .82, 1.42, Y1
    b = Bricks(3)
    gap = lambda x, y, z: abs(x - fx) < .16 and z > .75 and y < 1.6  # noqa: E731  (the notch where the steel goes in)
    b.wall((fx - hw, y0), (fx + hw, y0), 0, .825, (0, -1), skip=gap)
    b.wall((fx - hw, y1), (fx - hw, y0), 0, .825, (-1, 0))
    b.wall((fx + hw, y0), (fx + hw, y1), 0, .825, (1, 0))
    for k in range(3):                              # hearth top around the coals
        for s in (-1, 1):
            for j in range(12):
                b.add((fx + s * (.62 + k * .1 - .0), y0 + .1 + (j + .5) * .1, .775), (.094, .094, .06), hide=((2, -1),))
    b.wall((fx - .57, 1.63), (fx + .57, 1.63), .6, .75, (0, 1))
    b.wall((fx + .57, 2.42), (fx - .57, 2.42), .6, .9, (0, -1))
    b.wall((fx - .57, 2.42), (fx - .57, 1.55), .6, .825, (1, 0))
    b.wall((fx + .57, 1.55), (fx + .57, 2.42), .6, .825, (-1, 0))
    for j in range(15):                             # front ledge
        x = fx - hw + (j + .5) * hw * 2 / 15
        if abs(x - fx) < .16:
            b.add((x, y0 + .11, .72), (.104, .2, .06), hide=((2, -1),))
    b.wall((fx - .62, Y1 - .16), (fx + .62, Y1 - .16), .825, H, (0, -1))          # chimney breast
    b.build("forge")
    block("mortar", (fx - hw + .012, y0 + .012, 0), (fx + hw - .012, 1.63 - .012, .69), "concrete_wall_008")
    block("mortar", (fx - hw + .012, 1.6, 0), (fx - .585, y1, .77), "concrete_wall_008")
    block("mortar", (fx + .585, 1.6, 0), (fx + hw - .012, y1, .77), "concrete_wall_008")
    block("mortar", (fx - .61, Y1 - .147, .5), (fx + .61, y1, H), "concrete_wall_008")
    block("mortar", (fx - .6, 2.434, .5), (fx + .6, Y1 - .14, .888), "concrete_wall_008")
    block("mortar", (fx - .6, 1.6, .5), (fx + .6, 2.45, .62), "concrete_wall_008")
    hy = 2.02
    tube([rect(fx, hy, 1.60, 1.16, 1.70), rect(fx, hy, 1.62, 1.18, 1.70), rect(fx, hy, 1.62, 1.18, 1.79), rect(fx, hy, 1.60, 1.16, 1.79), rect(fx, hy + .2, .62, .52, 2.62), rect(fx, hy + .24, .48, .44, H)], "rusty_metal_02", .9, name="hood", smooth=False)
    tube([rect(fx, hy, 1.59, 1.15, 1.70), rect(fx, hy + .2, .61, .51, 2.62)][::-1], "rusty_metal_02", .9, name="hood_in", smooth=False)
    for i in range(14):                             # rivets
        bpy.ops.mesh.primitive_uv_sphere_add(segments=8, ring_count=5, radius=.012, location=(fx - .75 + i * 1.5 / 13, hy - .592, 1.745))
        o = bpy.context.object
        o.data.uv_layers[0].name = "UVMap"
        o.data.shade_smooth()
        o.data.materials.append(material("rusty_metal_02"))
        S.PROPS.append(o)

    # Things a smith keeps around
    put = S.put
    put("wooden_bucket_01", (-.78, .62, .01), 30, 1.15)
    put("wooden_barrels_01", (-2.2, 2.2, 0), 20, pick="barrel01", keep=.6)
    put("wooden_barrels_01", (-1.55, 2.35, 0), 110, pick="barrel02", keep=.6)
    put("wooden_crate_02", (-2.25, 1.35, .02), 78)
    put("sledgehammer_01", (-1.02, 1.62, .02), 100, tilt=(-14, 0))
    table = put("WoodenTable_01", (2.15, 1.55, .01), 90)
    hi = r.box([o.data for o in table])
    hi = hi[1].z - hi[0].z + .01
    put("bench_vice_01", (1.95, 1.15, hi), -90)
    put("hatchet", (2.2, 1.75, hi + .02), 30, tilt=(90, 0))
    put("ornate_medieval_dagger", (2.05, 2.05, hi + .02), 70, tilt=(90, 0))
    lamp((2.3, 2.25, hi), 200)
    put("kite_shield", (1.72, Y1 - .1, 1.45), 0)
    put("antique_estoc", (1.18, Y1 - .07, 1.35), 0, tilt=(180, 0), keep=.7)
    put("antique_katana_01", (X1 - .07, .3, 1.7), 90, tilt=(0, 90))
    put("Lantern_01", (-1.95, 1.3, .52), 20, 1.3, keep=.4)

    # Window: the daylight, high on the left
    wx, wy, wz, ws = X0 + .02, .15, 2.05, .5
    for k in range(-1, 2):
        beam((wx, wy + k * ws, wz - ws - .04), (wx, wy + k * ws, wz + ws + .04), .05, .07, k + 9)
        beam((wx, wy - ws - .04, wz + k * ws), (wx, wy + ws + .04, wz + k * ws), .05, .07, k + 12)
    return shell, dict(window=[wx - .01, wy, wz, ws], fire=list(FIRE))


LAMPS = []


def lamp(at, rot):
    S.put("Lantern_01", at, rot, 1.3, keep=.4)
    LAMPS.append((at[0], at[1], at[2] + .145))


def lights(kind, info):
    for o in [o for o in bpy.context.scene.objects if o.type == "LIGHT"]:
        bpy.data.objects.remove(o)
    if kind == "day":
        x, y, z, s = info["window"]
        r.light("AREA", (x + .08, y, z), 210, (.80, .90, 1), aim=(-.1, .0, .75), size=s * 2)
        r.light("AREA", (1.2, -1.6, 3.0), 26, (1, .86, .7), aim=(.4, .6, .6), size=1.2)
        for p in LAMPS:
            r.light("POINT", p, 7, (1, .5, .17), size=.014)
    else:
        x, y, z = FIRE
        r.light("AREA", (x, y, z + .06), 85, (1, .36, .09), aim=(x, y, 3), size=.8)
        r.light("POINT", (x, y - .1, z + .22), 38, (1, .42, .12), size=.13)


def main():
    OUT.mkdir(exist_ok=True)
    fetch()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = "CYCLES"
    s.cycles.max_bounces, s.cycles.diffuse_bounces, s.cycles.sample_clamp_indirect = 5, 4, 6
    s.world = bpy.data.worlds.new("w")
    brick_texture()
    end_grain()
    shapes = [solid("anvil", anvil, (-.26, -.1, -.006), (.46, .1, .262), .002, 26000, .00022),
              solid("tongs_a", tongs(1), (-.52, -.022, -.045), (.04, .022, .03), .0011, 5000),
              solid("tongs_b", tongs(-1), (-.52, -.022, -.03), (.04, .022, .045), .0011, 5000)]
    info = dict(shapes=pack_shapes(shapes), top=TOP)
    print({k: (v["verts"], v["index"] // 3) for k, v in info["shapes"].items()}, flush=True)
    if "--shapes" in sys.argv:
        old = json.loads((OUT / "scene.json").read_text())
        old["shapes"] = info["shapes"]
        (OUT / "scene.json").write_text(json.dumps(old))
        return
    shell, more = room(shapes)
    info.update(more)
    hammer = r.place("cross_pein_hammer", centre=False)
    for o in hammer:
        o.name = "hammer"
        o.hide_render = True
    if "--still" in sys.argv:                       # a quick look at the room, by Cycles
        a = as_mesh(shapes[0], (0, 0, STUMP), material("rusty_metal_02"))
        a.data.shade_smooth()
        lights("day", info)
        bpy.context.view_layer.update()
        day = [o for o in s.objects if o.type == "LIGHT"]
        keep = [(o.data.copy(), o.matrix_world.copy()) for o in day]
        lights("fire", info)
        for d, m in keep:
            o = bpy.data.objects.new("l", d)
            o.matrix_world = m
            bpy.context.collection.objects.link(o)
        for i, (at, to, lens) in enumerate((((.05, -1.05, 1.55), (.05, .3, .72), 24), ((.1, .55, 1.65), (.1, 2.0, .85), 24), ((-1.2, -2.2, 1.7), (.5, 1.5, .9), 20))):
            c = bpy.data.objects.new("c", bpy.data.cameras.new("c"))
            c.data.lens = lens
            c.data.clip_start = .02
            c.matrix_world = Matrix.Translation(at) @ (Vector(to) - Vector(at)).to_track_quat("-Z", "Y").to_matrix().to_4x4()
            bpy.context.collection.objects.link(c)
            s.camera = c
            s.render.resolution_x, s.render.resolution_y, s.cycles.samples = 640, 800, 40
            s.cycles.use_denoising = True
            s.view_settings.view_transform = "AgX"
            s.render.filepath = str(OUT / f"still{i}.png")
            bpy.ops.render.render(write_still=True)
        return
    glass = S.merge([o for o in S.PROPS if "glass" in o.data.materials[0].name], "glass")
    props = S.merge([o for o in s.objects if o.type == "MESH" and o not in hammer and o.name != "glass" and o.name not in shell and o != shell["floor"][0]], "props")
    shell["floor"][0].name = "floor"
    S.unwrap(props)
    shell["props"] = (props, 1536, 1536)
    grey = bpy.data.materials.new("anvil_stand_in")
    grey.use_nodes = True
    stand = as_mesh(shapes[0], (0, 0, STUMP), grey)
    glass.hide_render = True
    for m in bpy.data.materials:
        for n in m.node_tree.nodes if m.node_tree else ():
            if n.type == "BSDF_PRINCIPLED":
                for l in list(n.inputs["Metallic"].links):
                    m.node_tree.links.remove(l)
                n.inputs["Metallic"].default_value = 0
    light = {}
    for kind in ("day", "fire"):
        lights(kind, info)
        for name, (o, w, h) in shell.items():
            q, key = 4 if DRAFT else 1, f"{kind}_{name}"
            old = OUT / f"{key}.npy"
            if REUSE and old.exists():
                px = np.load(old)
            else:
                px = S.bake(o, w // q, h // q, 24 if DRAFT else 28 if name == "props" else 72)
                (OUT / f"{o.name}.npy").rename(old)
            light[key] = S.encode(S.denoise(px), key)
            print("baked", key, light[key], flush=True)
    bpy.data.objects.remove(stand)
    used = {sl.material for o, *_ in shell.values() for sl in o.material_slots} | {m for o in hammer for m in o.data.materials}
    mats = {m.name: S.textures(m.name, False) for m in used if m.name in S.MAPS}
    small = ("vice", "dagger", "kite", "hatchet", "sledge", "katana", "Table", "crate", "barrel", "bucket", "Lantern", "concrete")
    for name, m in mats.items():                    # the room's shader needs no roughness maps, and small props no large ones
        if name not in ("cross_pein_hammer", "rusty_metal_02"):
            (OUT / m.pop("a")).unlink()
        for f in m.values() if any(w in name for w in small) else ():
            Image.open(OUT / f).resize((512, 512), Image.LANCZOS).save(OUT / f, quality=88, method=6)
    for m in used:
        m.node_tree.nodes.clear()
        a, b = m.node_tree.nodes.new("ShaderNodeOutputMaterial"), m.node_tree.nodes.new("ShaderNodeBsdfPrincipled")
        m.node_tree.links.new(b.outputs[0], a.inputs[0])
    bpy.ops.object.select_all(action="DESELECT")
    tris = 0
    for o in [glass, *hammer] + [v[0] for v in shell.values()]:
        o.hide_render = False
        o.select_set(True)
        o.data.calc_loop_triangles()
        tris += len(o.data.loop_triangles)
        o.data.uv_layers.active_index = 0
    bpy.ops.export_scene.gltf(filepath=str(OUT / "raw.glb"), use_selection=True, export_materials="EXPORT", export_animations=False, export_yup=True)
    S.pack()
    files = ["scene.glb", "shapes.bin", *(f"lm_{n}.webp" for n in light), *(f for m in mats.values() for f in m.values())]
    info.update(light=light, materials=mats, lamps=LAMPS, bytes={f: (OUT / f).stat().st_size for f in files})
    (OUT / "scene.json").write_text(json.dumps(info))
    print("done", tris, "triangles", round(sum(info["bytes"].values()) / 1e6, 1), "MB")


if __name__ == "__main__":
    main()
