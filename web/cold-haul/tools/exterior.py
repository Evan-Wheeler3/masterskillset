"""The Second Wind from outside, and Kestrel Depot. Soft shade only is baked: the sun moves.
  python3 exterior.py [--quick]"""
import argparse, math
from shape import *
A = argparse.ArgumentParser(); A.add_argument("--quick", action="store_true"); A.add_argument("--build", default="/tmp/cold-haul"); A = A.parse_args(); B = Path(A.build); B.mkdir(exist_ok=True, parents=True)
SG = json.loads((HERE / "signs.json").read_text()); UV = {k: (x / 1024, 1 - (y + h) / 1024, (x + w) / 1024, 1 - y / 1024) for k, (x, y, w, h) in SG.items()}; WQ = np.array([[16 / 1024, 1 - 16 / 1024]] * 4)
CREAM, GREY, DARK, BLACK, ORANGE, STEEL = "#aba594", "#666b6d", "#34383b", "#141618", "#b84c17", "#8d9194"
def lamp(s, c, size, col, p, r=None): s.box(c, size, rgb(col, 1.0), "sign", r, bevel=0, worn=False, glow=p, uv=WQ)
def beam(s, p, q, w=.2, d=.2, col=DARK, **k):
    p, q = np.asarray(p, float), np.asarray(q, float); y = unit(q - p); x = unit(np.cross(y, [0, 0, 1]) if abs(y[2]) < .9 else np.cross(y, [0, 1, 0])); s.box((p + q) / 2, (w, np.linalg.norm(q - p), d), col, "paint", np.stack([x, y, np.cross(x, y)], 1), **k)
def hullbox(s, x0, x1, y0, y1, z0, z1, col, cell=2.2, gap=.03, cham=.5, seed=0):
    """A block of the ship, plated: every plate its own shade, some raised, small machinery here and there"""
    rnd = np.random.default_rng(seed + 100); c = np.array([(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2]); e = np.array([x1 - x0, y1 - y0, z1 - z0]); s.box(c, e - .3, BLACK, "soft", bevel=0, worn=False)
    for ax in range(3):
        for sg in (1, -1):
            j, k = [i for i in range(3) if i != ax]; n = np.zeros(3); n[ax] = sg; u = np.zeros(3); u[j] = 1; v = np.cross(n, u); R = np.stack([u, n, np.cross(u, n)], 1); W, H = e[j] - 2 * cham * .5, e[k] - 2 * cham * .5; a, b = max(1, round(W / cell)), max(1, round(H / (cell * (.7 + .6 * rnd.random()))))
            for p in range(a):
                for q in range(b):
                    w, h = W / a, H / b; o = c.copy(); o[ax] += sg * (e[ax] / 2 - .12); o[j] += (p + .5) * w - W / 2; o[k] += (q + .5) * h - H / 2; t = rnd.random(); sh = np.array(rgb(col)) * (.8 + .32 * rnd.random()); sh = np.array(rgb(ORANGE)) * .9 if t > .965 else np.array(rgb(GREY)) if t > .86 else sh; s.box(o, (w - gap, .22 + (.08 if t < .2 else 0), h - gap), tuple(sh), "paint", R, .04, skip="-y")
                    if rnd.random() < .34:
                        for _ in range(int(rnd.integers(1, 4))): d = rnd.random(3) * [.7, .22, .7] + [.15, .08, .15]; f = (rnd.random(2) - .5) * np.maximum([w, h] - d[[0, 2]] - .2, 0); m = o + n * (.11 + d[1] / 2); m[j] += f[0]; m[k] += f[1]; s.box(m, d, [DARK, GREY, STEEL][int(rnd.integers(3))], "paint", R, .025, skip="-y")
    for a in (-1, 1):                                                                                  # corner beams
        for b in (-1, 1): s.box((c[0] + a * (e[0] / 2 - .16), c[1] + b * (e[1] / 2 - .16), c[2]), (.34, .34, e[2] + .06), DARK, "paint", bevel=.09)

H = Shape(31)
# cockpit: the same window frame as inside, plated over. The panes are the page's own glass
bk = [(-2.05, .9), (-2.05, 1.9), (-1.3, 2.68), (1.3, 2.68), (2.05, 1.9), (2.05, .9)]; fr = [(-1.12, .62), (-1.12, 1.56), (-.7, 2.06), (.7, 2.06), (1.12, 1.56), (1.12, .62)]; zb, zf = -11.0, -13.45; P = lambda q, z: np.array([*q, z])
for i in range(6):
    j = (i + 1) % 6; beam(H, P(bk[i], zb), P(fr[i], zf), .16, .16, CREAM, bevel=.03)
    if i < 5: beam(H, P(fr[i], zf), P(fr[j], zf), .13, .13, CREAM, bevel=.03); m = lambda a, b, k: P(a, zb) * (1 - k) + P(b, zf) * k; beam(H, m(bk[i], fr[i], .52), m(bk[j], fr[j], .52), .1, .12, DARK, bevel=.02)
for x in (-.42, .42): beam(H, (x, .62, zf), (x * .95, 2.06, zf), .08, .1, DARK, bevel=.02)
for i in range(5): j = i + 1; q = [P(bk[i], zb), P(bk[j], zb), P(fr[j], zf), P(fr[i], zf)]; c = sum(q) / 4; q = [c + (p - c) * .97 for p in q]; H.face(q if np.cross(q[1] - q[0], q[2] - q[0]) @ (c - [0, 1.4, -12]) > 0 else q[::-1], "soft", rgb("#0b0f12"))
q = [P(f, zf) for f in fr]; H.face(q[::-1] if np.cross(q[1] - q[0], q[2] - q[0])[2] > 0 else q, "soft", rgb("#0b0f12"))
for x in (-.5, 0, .5): lamp(H, (x, .5, -13.52), (.12, .05, .04), "#ffb066", 1)
hullbox(H, -1.15, 1.15, -.55, .62, -13.5, -10.9, CREAM, 1.1, seed=1); hullbox(H, -2.2, 2.2, -.5, .9, -11.6, -8.2, CREAM, 1.5, seed=2); hullbox(H, -2.2, 2.2, .7, 2.75, -11.0, -8.2, CREAM, 1.5, seed=3)
hullbox(H, -2.75, 2.75, -.6, 2.95, -8.3, 2.3, CREAM, 1.9, seed=4); H.box((2.78, 1.37, -4.95), (.12, .9, 1.9), DARK, "paint", bevel=.03); lamp(H, (2.85, 1.37, -4.95), (.02, .62, 1.5), "#ffc98f", 1)
hullbox(H, -4.5, 4.5, -.9, 4.7, 2.2, 13.6, GREY, 2.6, seed=5); hullbox(H, -3.3, 3.3, -.8, 3.8, 13.4, 19.4, CREAM, 2.0, seed=6)
for k in (-1, 1):
    H.sign((k * 2.9, 2.35, -5.2), 6.2, 1.22, (0, 0, -k), (0, 1, 0), UV["msv"]); H.sign((k * 4.68, 3.75, 7.9), 6.8, 1.33, (0, 0, -k), (0, 1, 0), UV["msv"]); H.sign((k * 4.68, .1, 7.9), 9.5, .3, (0, 0, -k), (0, 1, 0), UV["hazard"])
    hullbox(H, min(k * 4.4, k * 6.6), max(k * 4.4, k * 6.6), .2, 3.4, 4.2, 12.2, ORANGE, 2.0, seed=8 + k)                                              # ore tanks
    for z in (5.2, 8.2, 11.2): H.box((k * 5.5, 1.8, z), (2.5, 3.5, .3), DARK, "paint", bevel=.07)
    H.tube([(k * 2.9, .1, -7.8), (k * 3.0, .1, -2), (k * 3.0, .1, 2), (k * 3.6, -.2, 3), (k * 3.6, -.9, 5)], .16, STEEL, metal=1, seg=10); H.tube([(k * 2.95, .5, -7.8), (k * 2.95, .5, 2.2)], .09, ORANGE, seg=8)
    # radiators: big thin sails, ribbed
    beam(H, (k * 3.2, 3.4, 15.6), (k * 5.0, 5.2, 15.6), .3, .5, DARK); R = turn(z=-k * .5)
    for i in range(4): H.box(np.array([k * 7.4, 6.35, 14.2 + i * 1.35]), (5.4, .09, 1.22), "#c9c4b6", "paint", turn(z=k * .5), .02); [H.box(np.array([k * 7.4, 6.35, 14.2 + i * 1.35]) + turn(z=k * .5) @ np.array([a * .8 - 2.4, .06, 0]), (.05, .05, 1.2), GREY, "paint", turn(z=k * .5), .01) for a in range(7)]
    # engines
    hullbox(H, min(k * 3.1, k * 6.0), max(k * 3.1, k * 6.0), -.4, 2.6, 13.8, 20.2, GREY, 1.7, seed=20 + k); o = np.array([k * 4.55, 1.1, 20.2]); R = turn(x=math.pi / 2)
    H.lathe([(.95, 0), (1.05, .3), (.85, .6), (.7, .9), (.95, 1.6), (1.3, 2.7), (1.42, 3.6)], o, R, "#6a5f57", metal=.9, seg=28); H.lathe([(1.38, 3.6), (1.26, 2.7), (.9, 1.6), (.62, .9)], o, R, "#2a2522", metal=.6, seg=28); lamp(H, o + [0, 0, .95], (.8, .8, .02), "#ffb070", 1)
    for i in range(8): a = i * math.pi / 4; H.tube([o + [math.cos(a) * 1.05, math.sin(a) * 1.05, .2], o + [math.cos(a) * 1.15, math.sin(a) * 1.15, 1.4], o + [math.cos(a) * 1.32, math.sin(a) * 1.32, 2.6]], .05, STEEL, metal=1, seg=6)
    for z in (-7.4, 1.4, 18.6): H.box((k * (2.95 if z < 5 else 3.45), 3.0 if z < 5 else 3.9, z), (.5, .4, .7), DARK, "paint", bevel=.05); [H.lathe([(.05, 0), (.13, .22)], (k * (3.2 if z < 5 else 3.7), 3.0 if z < 5 else 3.9, z + a), turn(z=-k * math.pi / 2), STEEL, metal=1, seg=10) for a in (-.18, .18)]
    # landing legs
    for z in (-3.5, 11.5): x = 2.2 if z < 0 else 3.6; beam(H, (k * x, -.4, z), (k * (x + 1.5), -2.1, z + .3), .34, .34, DARK); beam(H, (k * x, -.4, z + 1.2), (k * (x + 1.5), -2.0, z + .4), .16, .16, STEEL, metal=1); H.box((k * (x + 1.55), -2.35, z + .3), (.9, .16, 1.3), GREY, "paint", bevel=.05); H.box((k * (x + 1.5), -2.18, z + .3), (.4, .3, .5), DARK, "paint", bevel=.05)
# mining head under the nose: two beam emitters and the scoop
hullbox(H, -.9, .9, -1.5, -.5, -10.4, -7.4, ORANGE, 1.2, seed=9)
for k in (-1, 1): R = turn(x=-math.pi / 2); H.lathe([(.3, 0), (.34, .4), (.22, .6), (.22, 1.7), (.27, 1.75), (.27, 2.1), (.12, 2.25)], (k * .55, -1.0, -10.2), R, DARK, seg=18); H.lathe([(.12, 2.24), (.0, 2.2)], (k * .55, -1.0, -10.2), R, rgb("#9fe6ff", 1), "sign", seg=14)
H.lathe([(.5, 0), (.62, .5), (1.1, 1.3), (1.16, 1.3), (.7, .5)], (0, -1.6, 3.4), turn(x=-math.pi / 2), GREY, seg=24); H.tube([(0, -1.6, 3.4), (0, -1.5, 5.5), (0, -.7, 7)], .5, DARK, seg=16)
for z in (3.4, 6.0, 8.6, 11.2): H.box((0, 4.85, z), (5.2, .3, .5), DARK, "paint", bevel=.05)
H.lathe([(.12, 0), (.1, .8), (.05, .9), (.05, 1.6)], (-1.2, 2.9, -3), col=STEEL, metal=1, seg=10); H.lathe([(.1, .0), (.5, .12), (.95, .42), (.93, .42), (.48, .15), (0, .06)], (-1.2, 4.4, -3), turn(x=.6, z=.4), CREAM, seg=24); [H.tube([(1.0 + i * .3, 2.9, -6 + i), (1.0 + i * .3, 4.4 + i * .7, -6 + i)], .025, STEEL, metal=1, seg=6) for i in range(3)]
hullbox(H, -1.2, 1.2, 4.6, 5.8, 9, 13, CREAM, 1.3, seed=12)

# ==== Kestrel Depot: a landing pad, a hangar cut into the hill, silos, a tower. The pad's middle is 0,0,0
D = Shape(47); a = np.linspace(0, 2 * np.pi, 33)[:-1]; ring = lambda r, y: [(math.cos(t) * r, y, -math.sin(t) * r) for t in a]
D.lathe([(30, -4), (29, -.4), (28.4, 0)], col=GREY, seg=32); D.face(ring(28.4, 0), "tread", rgb("#55585a", .3))
for i in range(32): t = i * math.pi / 16; R = turn(y=t); D.box(R @ np.array([27.6, .1, 0]), (.7, .3, 3.6), ORANGE if i % 2 else "#c9c4b6", "paint", R, .06); lamp(D, R @ np.array([27.6, .32, 0]), (.4, .14, .4), "#ffb45a" if i % 4 else "#ff4a30", 1, R)
for r in (9, 9.5, 18): D.lathe([(r, .02), (r + .3, .02)], col="#c9921e", seg=48)
for k in range(4): R = turn(y=k * math.pi / 2); D.box(R @ np.array([14, .02, 0]), (7, .03, .5), "#c9921e", "paint", R, .005, worn=False)
def block(x, y, z, w, h, d, col, cell, seed): hullbox(D, x - w / 2, x + w / 2, y, y + h, z - d / 2, z + d / 2, col, cell, .08, seed=seed)
block(0, -2, -62, 46, 19, 30, CREAM, 5, 41); block(-31, -2, -58, 14, 12, 22, GREY, 4, 42); block(32, -2, -60, 16, 14, 24, GREY, 4, 43); D.box((0, 6, -46.6), (28, 12, .6), BLACK, "soft", bevel=.05); lamp(D, (0, 12.4, -46.1), (26, .3, .2), "#ffd9a0", 1)
for i in range(5): D.box((-11.2 + i * 5.6, 5.8, -46.2), (5.3, 11.4, .5), "#8b8778", "paint", bevel=.08); lamp(D, (-11.2 + i * 5.6, 9, -45.9), (3.6, .5, .1), "#ffc98f", 1)
D.sign((0, 15.3, -46.75), 17, 3.3, (1, 0, 0), (0, 1, 0), UV["plate"]); D.box((0, -.5, -37), (16, .8, 20), GREY, "tread", bevel=.05, metal=.3)
for i in range(4):
    c = np.array([46 + (i % 2) * 13, -2, -32 + (i // 2) * 14]); D.lathe([(5.4, 0), (5.4, 13), (4.6, 15), (2, 16.4), (0, 16.6)], c, col=CREAM, seg=28); [D.lathe([(5.4, y), (5.6, y + .1), (5.6, y + .5), (5.4, y + .6)], c, col=GREY, seg=28) for y in (1, 4.5, 8, 11.5)]; D.box(c + [0, 7, 5.6], (1.2, 14, .5), DARK, "paint", bevel=.05); lamp(D, c + [0, 17, 0], (.5, .5, .5), "#ff3a28", 1)
D.tube([(46, 12, -32), (30, 12, -36), (20, 12, -47)], .7, STEEL, metal=.8, seg=12); D.tube([(46, 9, -18), (32, 9, -30), (20, 9, -47)], .5, ORANGE, seg=12)
for x, z, h in ((-48, -30, 34), (22, -78, 26)):
    for i in range(int(h / 4)):
        y = i * 4 - 2; w = 2.4 - i * .16
        for sx in (-1, 1):
            for sz in (-1, 1): beam(D, (x + sx * w, y, z + sz * w), (x + sx * (w - .16), y + 4, z + sz * (w - .16)), .22, .22, GREY, bevel=.02)
        for q in range(4): r = turn(y=q * math.pi / 2); beam(D, np.array([x, y, z]) + r @ np.array([-w, 0, w]), np.array([x, y + 4, z]) + r @ np.array([w - .16, 0, w - .16]), .12, .12, GREY, bevel=.01)
    D.box((x, h - 2, z), (5, 2.6, 5), CREAM, "paint", bevel=.2); lamp(D, (x, h - 1.6, z + 2.52), (4.2, .9, .05), "#ffd9a0", 1); lamp(D, (x, h + .2, z), (.6, .8, .6), "#ff3a28", 1)
rnd = np.random.default_rng(9)
for i in range(18): x, z = (-24 - rnd.random() * 24, -34 + rnd.random() * 34); D.box((x, -.6 + (i % 3 == 0) * 2.6, z), (2.5, 2.5, 6), [ORANGE, "#3b5a70", CREAM, "#5d6148"][i % 4], "paint", turn(y=(i % 5) * .08 + (i % 2) * 1.57), .08)
for k in (-1, 1): beam(D, (k * 33, -2, 6), (k * 33, 16, 6), .7, .7, GREY); D.box((k * 32, 16, 6), (3, .8, 3.4), DARK, "paint", bevel=.05); lamp(D, (k * 30.4, 15.7, 6), (.2, 1.4, 3), "#fff0d8", 1, turn(z=k * -.5))

if __name__ == "__main__":
    bpy, s = blender(); w = s.world.node_tree.nodes["Background"]; w.inputs[1].default_value = 1; w.inputs[0].default_value = (1, 1, 1, 1); from PIL import Image; import pyoidn
    spec = (HOME.parent / "storeroom/build.py").read_text(); ns = dict(np=np, pyoidn=pyoidn); i = spec.index("def denoise"); exec(spec[i:spec.index("def encode")], ns)
    for S, nm in ((H, "hull"), (D, "depot")):
        S.drop(hidden(bpy, S)); size = 512 if A.quick else 1024; print(nm, len(S.arrays()[1]), round(pack([S], size), 2), "texels/m", flush=True); s.world.light_settings.distance = 4 if nm == "hull" else 14
        for o in list(bpy.data.objects): bpy.data.objects.remove(o)
        px = ns["denoise"](bake(bpy, s, mesh(bpy, S, nm), size, 24 if A.quick else 96, "AO")); Image.fromarray((np.clip(px[::-1, :, 0], 0, 1) ** .7 * 255).astype(np.uint8)).save(HOME / "tex" / f"ao_{nm}.webp", quality=86, method=6); ship_out(S, nm, B, "hero")
