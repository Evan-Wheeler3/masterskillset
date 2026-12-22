"""Skin, eyes and hair for the gladiators, painted from the shape of the body. Used by gladiators.py.

Every pixel of a picture is first given its place on the body, and the paint is worked out from that place,
so nothing breaks at the edges of the picture. Lengths are in metres, colours in sRGB from 0 to 1.
"""
import math
from pathlib import Path

import bpy
import bmesh  # only loads after bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from PIL import Image, ImageDraw

RNG = np.random.default_rng(7)
EYE, EYE_R = np.array([.0299, -.0538, 1.6338]), .0146
CROWN, SKULL = np.array([0, .42, .91]), np.array([0, .025, 1.655])  # where the hair whorls out from
LATTICE = RNG.random((64, 64, 64), dtype=np.float32)


def noise(p, size, seed=0):
    """Smooth random values from 0 to 1; size is a length, or one for each axis."""
    q = p / np.asarray(size, np.float32) + np.array([seed * 7.31, seed * 3.17, seed * 5.73], np.float32)
    i = np.floor(q).astype(np.int32); f = q - i; f = f * f * (3 - 2 * f); out = 0
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1):
                w = (f[:, 0] if a else 1 - f[:, 0]) * (f[:, 1] if b else 1 - f[:, 1]) * (f[:, 2] if c else 1 - f[:, 2])
                out = out + w * LATTICE[(i[:, 0] + a) & 63, (i[:, 1] + b) & 63, (i[:, 2] + c) & 63]
    return out


def dots(p, size, seed=0):
    """Round spots, one to a cell: 1 at the middle, 0 at the rim. Also a random value for each cell."""
    q = p / size + seed * 11.7; i = np.floor(q).astype(np.int32); f = q - i
    r = lambda k: LATTICE[(i[:, 0] + k * 5) & 63, (i[:, 1] + k * 9) & 63, (i[:, 2] + k * 3) & 63]
    c = np.stack([.3 + .4 * r(k) for k in (1, 2, 3)], 1); d = np.linalg.norm(f - c, axis=1)
    return np.clip(1 - d / (.14 + .16 * r(4)), 0, 1), r(5)


step = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
mix = lambda a, b, k: a + (np.asarray(b, np.float32) - a) * k[:, None]


def blob(p, at, size):
    """A soft spot on both sides of the face."""
    q = np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], 1)
    return np.exp(-(((q - np.asarray(at, np.float32)) / np.asarray(size, np.float32)) ** 2).sum(1))


def reshape(me):
    """Bring the drawn-out face closer to a real one."""
    # centre, reach, shift (outward x, y, z), and width scaling about the centre line
    MOVES = [((0, -.095, 1.579), (.017, .018, .013), (0, .0045, .0035), .86),   # nose tip shorter and narrower
             ((.036, -.068, 1.545), (.014, .02, .011), (-.002, 0, .0042), 1),   # corners of the mouth up
             ((0, -.079, 1.537), (.026, .015, .007), (0, -.0015, .0005), 1),    # fuller lower lip
             ((0, -.074, 1.508), (.03, .025, .014), (0, -.0045, 0), 1.06),      # stronger chin
             ((.05, .0, 1.535), (.022, .04, .022), (.0035, 0, 0), 1),           # wider jaw
             ((.034, -.075, 1.651), (.024, .016, .008), (0, .0035, .0022), 1),  # brow less heavy over the eyes
             ((.05, -.055, 1.6), (.016, .022, .014), (.0025, -.0015, .001), 1)] # cheekbones
    for v in me.vertices:
        if v.co.z < 1.46: continue
        p = np.array(v.co); s = 1 if p[0] >= 0 else -1; d = np.zeros(3); k = 1
        for c, r, m, w in MOVES:
            g = math.exp(-sum(((abs(p[0]) if i == 0 else p[i]) - c[i]) ** 2 / r[i] ** 2 for i in range(3))); d += np.array(m) * g; k *= 1 + (w - 1) * g
        ear = step(.066, .078, np.array([abs(p[0])]))[0] * (1 if -.01 < p[1] < .07 and 1.565 < p[2] < 1.66 else 0)
        if ear:  # smaller ears, closer to the head
            d += (np.array([.071, .03, 1.612]) - np.array([abs(p[0]), p[1], p[2]])) * np.array([.3, .12, .12]) * ear
        v.co = Vector((p[0] * k + s * d[0], p[1] + d[1], p[2] + d[2]))


def bake(o, uv, size, image=None, normal=None, old="UVMap", ao=.05):
    """Pictures of the place, shade, old colour and old relief of the surface, laid out by the UV map `uv`."""
    s = bpy.context.scene; s.render.engine = "CYCLES"; s.render.bake.margin = 0; s.cycles.use_denoising = False
    w = s.world or bpy.data.worlds.new("w"); s.world = w; w.light_settings.distance = ao
    m = bpy.data.materials.new("bake"); m.use_nodes = True; t = m.node_tree; N, L = t.nodes, t.links; N.clear()
    o.data.materials.clear(); o.data.materials.append(m)
    for p in o.data.polygons: p.material_index = 0
    for l in o.data.uv_layers: l.active = l.active_render = l.name == uv
    end, target = N.new("ShaderNodeOutputMaterial"), N.new("ShaderNodeTexImage")
    uvn = N.new("ShaderNodeUVMap"); uvn.uv_map = old
    bpy.ops.object.select_all(action="DESELECT"); o.select_set(True); bpy.context.view_layer.objects.active = o
    def run(kind, samples, size=size, **k):
        im = bpy.data.images.new("b", size, size, float_buffer=True, alpha=True, is_data=True); im.generated_color = (0, 0, 0, 0); target.image = im; N.active = target
        s.cycles.samples = samples; bpy.ops.object.bake(type=kind, use_clear=True, **k)
        a = np.empty(size * size * 4, np.float32); im.pixels.foreach_get(a); bpy.data.images.remove(im); return a.reshape(size, size, 4)[::-1]
    em = N.new("ShaderNodeEmission"); L.new(em.outputs[0], end.inputs[0])
    geo, sh = N.new("ShaderNodeNewGeometry"), N.new("ShaderNodeVectorMath"); sh.operation = "ADD"; sh.inputs[1].default_value = (4, 4, 4)
    L.new(geo.outputs["Position"], sh.inputs[0]); L.new(sh.outputs[0], em.inputs[0])
    pos = run("EMIT", 1); out = {"mask": pos[..., 0] > 1, "pos": pos[..., :3] - 4}
    if image:
        tx = N.new("ShaderNodeTexImage"); tx.image = image; L.new(uvn.outputs[0], tx.inputs[0]); L.new(tx.outputs[0], em.inputs[0])
        c = np.clip(run("EMIT", 1)[..., :3], 0, 1); out["old"] = np.where(c <= .0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - .055)
    bs = N.new("ShaderNodeBsdfPrincipled"); L.new(bs.outputs[0], end.inputs[0])
    half = run("AO", 32, size // 2); shade = spread(half[..., :1], half[..., 3] > .5, 6)[..., 0]  # soft, so half the size is enough
    out["ao"] = np.asarray(Image.fromarray(shade).resize((size, size), Image.BILINEAR))
    if normal:
        nx, nm = N.new("ShaderNodeTexImage"), N.new("ShaderNodeNormalMap"); nx.image = normal; normal.colorspace_settings.name = "Non-Color"; nm.uv_map = old
        L.new(uvn.outputs[0], nx.inputs[0]); L.new(nx.outputs[0], nm.inputs["Color"]); L.new(nm.outputs[0], bs.inputs["Normal"])
        out["nor"] = run("NORMAL", 1, normal_space="TANGENT")[..., :3] * 2 - 1
    else:
        out["nor"] = np.dstack([np.zeros((size, size)), np.zeros((size, size)), np.ones((size, size))]).astype(np.float32)
    return out


def spread(a, mask, n=12):
    """Carry the paint past the edges of each island, so that small copies of the picture show no seams."""
    a, m = a.copy(), mask.copy()
    for _ in range(n):
        t, c = np.zeros_like(a), np.zeros(m.shape, np.float32)
        for d, x in ((1, 0), (-1, 0), (1, 1), (-1, 1)):
            r = np.roll(m, d, x); t += np.roll(a, d, x) * r[..., None]; c += r
        new = ~m & (c > 0); a[new] = t[new] / c[new][:, None]; m |= new
    return a


def emboss(b, h):
    """Add a height, in metres, to the baked relief."""
    m, P = b["mask"], b["pos"]; H = np.zeros(m.shape, np.float32); H[m] = h
    def slope(ax):
        n = np.roll(m, -1, ax) & np.roll(m, 1, ax) & m; d = (np.roll(H, -1, ax) - np.roll(H, 1, ax)); l = np.linalg.norm(np.roll(P, -1, ax) - np.roll(P, 1, ax), axis=-1)
        return np.where(n & (l < .02), d / np.maximum(l, 1e-4), 0)
    n = b["nor"].copy(); n[..., 0] -= slope(1); n[..., 1] += slope(0); n /= np.maximum(np.linalg.norm(n, axis=-1, keepdims=True), 1e-4)
    return n


def save(out, name, b, colour, normal, rough, small=2):
    m, S = b["mask"], b["mask"].shape[0]
    img = np.full((S, S, 3), np.median(colour, 0), np.float32); img[m] = colour; img = spread(img, m)
    Image.fromarray((img.clip(0, 1) * 255 + .5).astype(np.uint8)).save(out / f"{name}_b.webp", quality=86, method=6)
    normal[~m] = (0, 0, 1); normal = spread(normal, m)
    Image.fromarray(((normal * .5 + .5).clip(0, 1) * 255 + .5).astype(np.uint8)).save(out / f"{name}_n.webp", quality=84, method=6)
    a = np.zeros((S, S, 3), np.float32); a[..., 0] = 1; a[..., 1] = np.median(rough); q = a[m]; q[:, 1] = rough; q[:, 0] = b["ao"][m] * .6 + .4; a[m] = q; a = spread(a, m)
    Image.fromarray((a.clip(0, 1) * 255 + .5).astype(np.uint8)).resize((S // small, S // small), Image.LANCZOS).save(out / f"{name}_a.webp", quality=80, method=6)
    return {k: f"{name}_{k}.webp" for k in "bna"}


def flesh(p, ao, tone):
    """Colour, height and roughness of bare skin anywhere on the body."""
    c = np.tile(np.asarray(tone, np.float32), (len(p), 1))
    a, b, d = noise(p, .045, 1), noise(p, .016, 2), noise(p, .005, 3)
    c = mix(c, [.69, .42, .32], np.clip((a - .45) * 1.1, 0, .5) + np.clip((b - .5) * .5, 0, .25))
    c = mix(c, [.80, .63, .47], np.clip((.45 - a) * .8, 0, .35)); c *= (1 + (d - .5) * .1 + (noise(p, .0016, 4) - .5) * .09)[:, None]
    # Freckles where the sun reaches: shoulders, upper back and arms
    sun = step(1.15, 1.42, p[:, 2]) * .8 + step(.25, .4, np.abs(p[:, 0])) * .6
    for size, k, seed in ((.0075, .5, 1), (.0045, .42, 2)):
        s, r = dots(p, size, seed); c = mix(c, [.50, .27, .16], np.minimum(1, s * 2.2) * (r > .62) * np.clip(sun, 0, 1) * k)
    # Sand and dirt on the feet and shins, and some everywhere
    dirt = step(.42, .0, p[:, 2]) * .55 + np.clip(noise(p, .09, 5) * noise(p, .02, 6) - .3, 0, 1) * .7; c = mix(c, [.55, .41, .28], np.clip(dirt, 0, .6))
    c *= np.stack([ao ** .55, ao ** .85, ao ** .95], 1)
    s, r = dots(p, .0021, 3); pores = (noise(p, .0022, 7) - .5) * 1.0 + (noise(p, .0045, 8) - .5) * 1.3 - s * .5
    return c, pores * .00011, .5 + (noise(p, .03, 9) - .5) * .22 + dirt * .3


def scars(c, old, plain):
    """Keep the scars and folds that the artist drew."""
    k = np.clip(old / np.maximum(np.asarray(plain, np.float32), .01), .6, 1.12); return c * (1 + (k - 1) * .85)


def body(out, name, o, uv, size, image, normal, tone, plain, only=None):
    b = bake(o, uv, size, image, normal, uv); m = b["mask"]; p, old = b["pos"][m], b["old"][m]
    c, h, r = flesh(p, np.clip(b["ao"][m], .4, 1), tone); c = scars(c, old, plain)
    if only is not None:  # straps and sandals keep their own paint
        k = only(old); ao = np.clip(b["ao"][m], .2, 1)[:, None]; c = c * k[:, None] + old * ao ** .6 * (1 - k)[:, None]; h = h * k; r = r * k + .68 * (1 - k)
    return save(out, name, b, c, emboss(b, h), r)


def hairs(p, along, across, seed, thin=.0005, long=.009):
    """Fine hairs lying in a direction: `along` and `across` are unit vectors."""
    q = np.stack([p @ np.asarray(across, np.float32), p @ np.asarray(along, np.float32), p[:, 1] * .2], 1)
    return noise(q, (thin, long, .004), seed) * .6 + noise(q, (thin * 1.9, long * 1.4, .004), seed + 1) * .4


def face(out, o, uv, size, image, normal, tone, plain):
    b = bake(o, uv, size, image, normal, ao=.035); m = b["mask"]; p = b["pos"][m]; ao = np.clip(b["ao"][m], .05, 1)
    c, h, r = flesh(p, ao, tone); c = scars(c, b["old"][m], plain); x, y, z = np.abs(p[:, 0]), p[:, 1], p[:, 2]; front = step(-.02, -.045, y)
    red = blob(p, (0, -.092, 1.585), (.016, .02, .017)) * .55 + blob(p, (.047, -.06, 1.597), (.019, .03, .016)) * .5 + blob(p, (.082, .03, 1.61), (.018, .035, .045)) * .5 + blob(p, (0, -.076, 1.512), (.018, .02, .01)) * .2
    c = mix(c, [.66, .34, .26], np.clip(red, 0, .45)); c = mix(c, [.80, .61, .46], blob(p, (0, -.075, 1.69), (.05, .04, .025)) * .3)
    for s_, k, seed in ((.0052, .55, 4), (.0034, .5, 5)):  # freckles over the nose and cheeks
        s, q = dots(p, s_, seed); c = mix(c, [.50, .26, .15], np.minimum(1, s * 2) * (q > .5) * k * np.clip(blob(p, (.03, -.07, 1.6), (.035, .04, .022)) * 1.4 + blob(p, (0, -.08, 1.68), (.05, .05, .03)) * .5, 0, 1))
    c = mix(c, [.47, .27, .25], blob(p, (.031, -.066, 1.6205), (.016, .02, .0055)) * .42)  # tired eyes
    # Lips
    mid = 1.5445 - .0015 * (x / .036) ** 2; edge = np.sqrt(np.clip(1 - (x / .0385) ** 2, 0, 1)); up = step(.0072, .0055, (z - mid) / np.maximum(edge, .05)) * (z >= mid); dn = step(.0095, .0075, (mid - z) / np.maximum(edge, .05)) * (z < mid)
    lips = (up + dn) * step(.0385, .035, x) * step(-.055, -.062, y); cr = noise(np.stack([p[:, 0], z * .15, y * .2], 1), .0011, 12)
    c = mix(c, [.56, .285, .245], lips * .72); c *= (1 - lips * (cr - .4) * .22)[:, None]; h -= lips * cr * .00016; r = r * (1 - lips) + .4 * lips
    # Short beard: it follows the jaw, and thins towards the cheeks
    top = 1.553 + .046 * step(.04, .07, x) + .018 * step(.012, .04, x); beard = step(top + .012, top - .006, z) * step(.045, .02, y) * (1 - np.clip(lips * 1.6, 0, 1)) * step(1.478, 1.502, z)
    beard *= 1 - .75 * blob(p, (0, -.078, 1.5315), (.012, .02, .0035)) ; beard *= .55 + .45 * step(.3, .55, noise(p, .012, 13))
    b1 = hairs(p, (0, 0, 1), (1, 0, 0), 20, .00042, .0022); b2 = hairs(p, (.45, 0, .9), (.9, 0, -.45), 23, .00042, .0024); b3 = hairs(p, (0, .5, .87), (0, .87, -.5), 26, .00042, .0024)
    side = step(.03, .055, x); bh = np.maximum(b1 * (1 - side) + b3 * side, b2 * .97); st = step(.56, .72, bh)
    c = mix(c, [.40, .235, .16], beard * .45); c = mix(c, [.27, .125, .06], beard * st * .7); h += beard * st * .00012; r += beard * .12
    # Eyebrows
    t = (x - .0125) / .043; arch = 1.6480 + .0075 * np.sin(np.clip(t, 0, 1) * 2.3) - .0045 * np.clip(t, 0, 1); wide = .0056 * (1 - .62 * np.clip(t, 0, 1) ** 1.6)
    brow = step(1, .45, np.abs(z - arch) / np.maximum(wide, .0008)) * step(-.03, .07, t) * step(1.06, .88, t) * front
    lean = np.stack([x, y, z], 1); w1 = hairs(lean, (.86, 0, .5), (-.5, 0, .86), 30, .0006, .006); c = mix(c, [.34, .17, .09], brow * .55); c = mix(c, [.20, .09, .045], brow * step(.45, .62, w1) * .9); h += brow * step(.45, .62, w1) * .0002
    # Lashes and the wet rim around the eyes
    e = np.linalg.norm(np.stack([x, y, z], 1) - EYE, axis=1); rim = step(EYE_R + .0032, EYE_R + .0004, e) * step(-.05, -.056, y); above = step(EYE[2] - .001, EYE[2] + .003, z)
    c = mix(c, [.13, .06, .04], rim * above * .9); c = mix(c, [.55, .27, .23], rim * (1 - above) * .75); r = r * (1 - rim) + .3 * rim
    # Forehead lines, and shine on the nose and brow
    fl = np.exp(-(((z - 1.676 - .002 * np.sin(x * 90)) % .0115 - .005) / .0011) ** 2) * blob(p, (0, -.08, 1.69), (.042, .05, .016)); h -= fl * .00035; c *= (1 - fl * .1)[:, None]
    r -= (blob(p, (0, -.09, 1.59), (.015, .03, .02)) + blob(p, (0, -.075, 1.69), (.045, .04, .02)) * .7) * .13
    scalp = step(1.7, 1.735, z) + step(.0, .035, y) * step(1.6, 1.64, z) * step(.082, .07, x); c = mix(c, [.24, .12, .065], np.clip(scalp, 0, 1) * .8)  # nothing pale shows between the hairs
    return save(out, "rufus_face", b, c, emboss(b, h), r)


def eye(out, S=512):
    y, x = np.mgrid[0:S, 0:S].astype(np.float32); x, y = (x + .5) / S * 2 - 1, 1 - (y + .5) / S * 2
    p = np.stack([x.ravel(), y.ravel(), 0 * x.ravel()], 1); u, v = p[:, 0], p[:, 1] - .05; r = np.hypot(u, v); a = np.arctan2(v, u)
    c = np.tile(np.array([.80, .76, .71], np.float32), (S * S, 1)); c = mix(c, [.72, .42, .36], step(.45, 1, np.abs(u)) * .55)
    warp = noise(p, .12, 40) * .25; ve = np.abs(noise(np.stack([u * .4 + warp, v + warp, u * 0], 1), .09, 41) - .5); c = mix(c, [.62, .20, .17], step(.03, .0, ve) * step(.5, .95, r) * .22)
    R, P = .425, .155
    ray = noise(np.stack([np.cos(a) * 9, np.sin(a) * 9, r * 2.5], 1), .55, 42) * .6 + noise(np.stack([np.cos(a) * 20, np.sin(a) * 20, r * 3], 1), .6, 43) * .4
    iris = mix(np.tile(np.array([.20, .27, .28], np.float32), (S * S, 1)), [.47, .55, .52], np.clip((ray - .35) * 1.9, 0, 1)); iris = mix(iris, [.52, .36, .16], step(.27, .17, r) * .75)
    iris *= (1 - step(.33, .425, r) * .72)[:, None]; k = step(R + .025, R - .02, r); c = c * (1 - k)[:, None] + iris * k[:, None]; c *= (1 - step(P + .015, P - .015, r) * .97)[:, None]
    c *= (1 - step(.05, .5, p[:, 1]) * .6 - step(-.3, -.6, p[:, 1]) * .25)[:, None]  # the lids shade the ball
    Image.fromarray((c.reshape(S, S, 3).clip(0, 1) * 255).astype(np.uint8)).save(out / "rufus_eye_b.webp", quality=90, method=6)
    Image.new("RGB", (8, 8), (255, 22, 0)).save(out / "rufus_eye_a.webp", quality=100)
    return {"b": "rufus_eye_b.webp", "a": "rufus_eye_a.webp"}


def strands(out, S=512, K=2):
    """Four clumps of hair side by side, roots at the top."""
    im = Image.new("RGBA", (S * K, S * K), (118, 58, 26, 0)); W = S * K // 4; col = Image.new("RGB", im.size, (104, 50, 22)); al = Image.new("L", im.size, 0); dc, da = ImageDraw.Draw(col), ImageDraw.Draw(al)
    for v in range(4):
        n = (46, 38, 30, 9)[v]
        for i in range(n):
            x0 = W * (v + .5) + (RNG.random() - .5) * W * .8; lean = (RNG.random() - .5) * W * .26; pull = (W * (v + .5) - x0) * (.25 + .5 * RNG.random()); L = S * K * (.62 + .37 * RNG.random()); b = RNG.random()
            shade = tuple(int(q) for q in (np.array([64, 28, 12]) * (1 - b) + np.array([196, 108, 52]) * b)); pts = [(x0 + lean * t * t + pull * t ** 1.5 + math.sin(t * 5 + i) * W * .008, L * t) for t in np.linspace(0, 1, 22)]
            for q in range(21):
                w = max(1, round(K * 3.6 * (1 - (q / 21) ** 2.2) + .4)); dc.line((pts[q], pts[q + 1]), fill=shade, width=w + 3 * K); da.line((pts[q], pts[q + 1]), fill=255, width=w)
    a = np.asarray(col).astype(np.float32); g = np.linspace(.42, 1.08, S * K)[:, None, None]; col = Image.fromarray((a * g).clip(0, 255).astype(np.uint8))
    col = col.resize((S, S), Image.LANCZOS); al = al.resize((S, S), Image.LANCZOS); col.putalpha(al); col.save(out / "rufus_strand_b.webp", quality=88, method=6, exact=True, alpha_quality=90)
    Image.new("RGB", (8, 8), (255, 128, 0)).save(out / "rufus_strand_a.webp", quality=100)
    return {"b": "rufus_strand_b.webp", "a": "rufus_strand_a.webp"}


def flow(p, n):
    """Which way the hair lies: out from the crown, along the skin, and forward over the brow."""
    r = p - SKULL; d = r - CROWN * (r @ CROWN); d = d / (np.linalg.norm(d) + 1e-6) + np.array([0, -.35, -.15]); d = d - n * (d @ n); return d / (np.linalg.norm(d) + 1e-6)


def comb(hair, skin, count=1500):
    """Lay small ribbons of hair over the head, and a few on the brows. Returns points, normals, UVs and triangles."""
    dg = bpy.context.evaluated_depsgraph_get(); bm = bmesh.new()
    for o in (hair, skin): bm.from_mesh(o.data)
    tree = BVHTree.FromBMesh(bm); bm.free(); st = BVHTree.FromObject(skin, dg)
    me = hair.data; me.calc_loop_triangles(); T = [(np.array([me.vertices[i].co for i in t.vertices]), np.array(t.normal)) for t in me.loop_triangles]
    T = [(q, n) for q, n in T if n @ (q.mean(0) - SKULL) > .25 * np.linalg.norm(q.mean(0) - SKULL)]
    A = np.array([np.linalg.norm(np.cross(q[1] - q[0], q[2] - q[0])) for q, _ in T]); pos, nor, uv, tri = [], [], [], []
    def ribbon(root, n0, d, length, width, lift, col, near, segs=3):
        base = len(pos); p, n = root.copy(), n0
        for k in range(segs + 1):
            t = k / segs
            if k:
                p = p + d * length / segs; hit, hn, *_ = near.find_nearest(Vector(p))
                if hn is not None:
                    hn = np.array(hn); hn = hn if hn @ (p - SKULL) > 0 else -hn; n = n * .5 + hn * .5; n /= np.linalg.norm(n); p = np.array(hit); d = d - n * (d @ n); d /= np.linalg.norm(d) + 1e-6
            side = np.cross(n, d); q = p + n * (lift * (.35 + 1.5 * t - 1.05 * t * t)); w = width * (1 - .3 * t) / 2
            out = (q - SKULL) / np.linalg.norm(q - SKULL) if near is tree else n; m = n * .55 + out * .45; m /= np.linalg.norm(m)
            for s in (-1, 1): pos.append(q + side * s * w - n * abs(w) * .12); x = m + side * s * .35; nor.append(x / np.linalg.norm(x)); uv.append(((col + .5 + s * .48) / 4, 1 - t * .98))
            if k:
                a = base + k * 2; q = [(a - 2, a - 1, a), (a - 1, a + 1, a)]; tri.extend(q); tri.extend([(i, l, j) for i, j, l in q])
    M = np.array([q.mean(0) for q, _ in T]); A = A * (1 + 2.5 * step(-.01, -.04, M[:, 1]) * step(1.69, 1.71, M[:, 2]))  # thicker at the hairline
    for i in RNG.choice(len(T), count, p=A / A.sum()):
        q, n = T[i]; a, b = RNG.random(2); a, b = (1 - a, 1 - b) if a + b > 1 else (a, b); p = q[0] + (q[1] - q[0]) * a + (q[2] - q[0]) * b
        out = (p - SKULL) / np.linalg.norm(p - SKULL); n = n * .4 + out * .6; n /= np.linalg.norm(n); d = flow(p, n) + np.cross(n, flow(p, n)) * RNG.normal(0, .19); d /= np.linalg.norm(d)
        high = step(1.62, 1.73, np.array([p[2]]))[0]; L = (.017 + .019 * high) * (.8 + .5 * RNG.random()); ribbon(p - d * L * .3, n, d, L, .011 + .005 * RNG.random(), .0022 + .0035 * high * RNG.random(), RNG.integers(0, 3), tree)
    for s in (-1, 1):  # brows
        for i in range(60):
            t = RNG.random() ** .9; x = .0135 + .039 * t; z = 1.6480 + .0075 * math.sin(t * 2.3) - .0045 * t + RNG.normal(0, .0013) * (1 - t * .6) - .0012
            hit = st.ray_cast(Vector((s * x, -.2, z)), Vector((0, 1, 0)))
            if hit[0] is None: continue
            n = np.array(hit[1]); n = n if n[1] < 0 else -n; d = np.array([s * (.55 + .5 * t), 0, .75 - .85 * t + RNG.normal(0, .15)]); d = d - n * (d @ n); d /= np.linalg.norm(d); ribbon(np.array(hit[0]), n, d, .0085 * (.8 + .4 * RNG.random()), .0042, .0008, 3, st, 2)
    print("  hair ribbons", count, "triangles", len(tri)); return np.array(pos), np.array(nor), np.array(uv), np.array(tri)


def cap(out, o, uv, size=1024):
    """The hair under the ribbons."""
    b = bake(o, uv, size, ao=.02); m = b["mask"]; p = b["pos"][m]; r = p - SKULL; up = r @ CROWN; l = np.linalg.norm(r, axis=1); s1 = np.cross(CROWN, [1, 0, 0]); s2 = np.cross(CROWN, s1)
    a = np.arctan2(r @ s1, r @ s2); q = np.stack([np.cos(a), np.sin(a), up / l * .22], 1); st = noise(q, .035, 50) * .5 + noise(q, .016, 51) * .5
    c = mix(np.tile(np.array([.15, .07, .035], np.float32), (len(p), 1)), [.50, .26, .125], np.clip((st - .3) * 1.7, 0, 1)); c *= (np.clip(b["ao"][m], .1, 1) ** .8)[:, None]
    return save(out, "rufus_hair", b, c, emboss(b, st * .0007), np.full(len(p), .6))
