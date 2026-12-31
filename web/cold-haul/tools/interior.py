"""Inside the Second Wind: builds every room, bakes its light, and writes layout.json (where things are) for the game.
  python3 interior.py            --quick: small rough bake   --shapes: no bake"""
import argparse, math
from shape import *
A = argparse.ArgumentParser(); A.add_argument("--quick", action="store_true"); A.add_argument("--shapes", action="store_true"); A.add_argument("--only"); A.add_argument("--build", default="/tmp/cold-haul"); A = A.parse_args(); B = Path(A.build); B.mkdir(exist_ok=True, parents=True)
SG = json.loads((HOME / "signs.json").read_text()); UV = {k: (x / 1024, 1 - (y + h) / 1024, (x + w) / 1024, 1 - y / 1024) for k, (x, y, w, h) in SG.items()}; WQ = np.array([[(UV["white"][0] + UV["white"][2]) / 2, (UV["white"][1] + UV["white"][3]) / 2]] * 4)
CREAM, GREY, DARK, BLACK, ORANGE, STEEL, RED, BLUE = "#b3ad9d", "#6f7476", "#34383b", "#16181a", "#c4551a", "#8d9194", "#8e2a20", "#3b5a70"
PORT, STAR, AFT, BOW = turn(y=math.pi / 2), turn(y=-math.pi / 2), np.eye(3), turn(y=math.pi)
L = dict(solids=[], screens={}, spots={}, slots=dict(port=[], starboard=[], cold=[], intake=[]), props=[], pods={}, doors=[], lamps=[])
solid = lambda x0, x1, z0, z1, h=9: L["solids"].append([round(v, 3) for v in (min(x0, x1), max(x0, x1), min(z0, z1), max(z0, z1), h)])
def spot(name, p, look, label=""): L["spots"][name] = dict(at=list(p), look=list(look), label=label)
def prop(id, p, yaw=0, scale=1): L["props"].append([id, *[round(float(v), 3) for v in p], round(yaw, 3), scale])
def lamp(s, c, size, col, power, r=None): s.box(c, size, rgb(col, 1.0), "sign", r, bevel=0, worn=False, glow=power, uv=WQ)
def beam(s, p, q, w=.09, d=.09, col=DARK, mat="paint", **k):
    p, q = np.asarray(p, float), np.asarray(q, float); y = unit(q - p); x = unit(np.cross(y, [0, 0, 1]) if abs(y[2]) < .9 else np.cross(y, [0, 1, 0])); s.box((p + q) / 2, (w, np.linalg.norm(q - p), d), col, mat, np.stack([x, y, np.cross(x, y)], 1), **k)
def section(hw, h, cl, cu): return [(-hw + cl, 0), (hw - cl, 0), (hw, cl), (hw, h - cu), (hw - cu, h), (-hw + cu, h), (-hw, h - cu), (-hw, cl)]
def shell(s, z0, z1, hw, h, cl=.22, cu=.5, bays=3, wall=CREAM, low=GREY, ceil=GREY, lit=(), strip=("#ffd9a8", 6), gap=(), rows=(.42, .36, .22), floor="tread"):
    """A room: floor, walls and ceiling in panels between ribs. gap: (bay, segment) left open for windows. lit: bays with light strips"""
    pts = section(hw, h, cl, cu); step = (z1 - z0) / bays; rnd = s.rnd
    for b in range(bays):
        za, zb = z0 + b * step, z0 + (b + 1) * step; zm = (za + zb) / 2; bw = step - .15
        for i in range(8):
            p, q = np.array(pts[i]), np.array(pts[(i + 1) % 8]); d = q - p; l = np.linalg.norm(d); d = d / l; n = np.array([-d[1], d[0]]); R = np.stack([[*d, 0], [*n, 0], np.cross([*d, 0], [*n, 0])], 1); at = lambda k, o=0: [*(p + d * l * k + n * o), zm]
            if (b, i) in gap: continue
            s.box(at(.5, -.13), (l + .1, .02, step), BLACK, "soft", R, bevel=0, skip="-y")
            if i == 0:                                                                                # floor: a walkway of tread plate, with plain plates beside it
                m = min(.62, l * .3); s.box(at(.5, -.03), (2 * m - .012, .06, bw + .14), "#5b5f62", floor, R, .006, metal=.75, skip="-y")
                for k in (-1, 1):
                    w = l / 2 - m; n2 = max(1, round(w / 1.1))
                    for j in range(n2): s.box(at(.5 + k * (m + w * (j + .5) / n2) / l, -.03), (w / n2 - .014, .06, bw + .14), "#4a4d50", floor if j % 2 else "paint", R, .008, metal=.5, worn=False, skip="-y")
            elif i in (2, 6):                                                                         # walls: rows of panels, some of them something else
                y = 0
                for r, f in enumerate(rows):
                    hh = f * l; col = [low, wall, wall][r % 3]; cells = [1, 2, 1, 3][int(rnd.integers(4))] if r else 1
                    for c in range(cells):
                        w = bw / cells; dz = (c + .5) * w - bw / 2; cen = p + d * (y + hh / 2); t = rnd.random(); shade = tuple(np.array(rgb(col)) * (.86 + .2 * rnd.random())); inset = .012 if t < .25 else 0
                        s.box([*(cen - n * (.03 + inset)), zm + dz], (hh - .016, .06, w - .016), shade, "paint", R, .012, skip="-y")
                        if t > .8 and hh > .35:                                                         # louvres
                            for v in range(5): s.box([*(p + d * (y + hh * (.25 + v * .125)) + n * .006), zm + dz], (.018, .022, w * .6), DARK, "paint", R, .004, worn=False, skip="-y")
                        elif t > .62: s.box([*(cen + n * .01), zm + dz], (hh * .45, .03, w * .5), tuple(np.array(rgb(GREY)) * .9), "paint", R, .008, skip="-y")
                        elif t > .52: s.box([*(p + d * (y + hh * .8) + n * .02), zm + dz], (.025, .035, w * .3), STEEL, "paint", R, .01, metal=1, worn=False, skip="-y")
                    y += hh
            elif i in (3, 5):                                                                         # upper corners: light strips
                s.box(at(.5, -.03), (l - .02, .06, bw), low, "paint", R, .012, skip="-y")
                if b in lit:
                    for k in (-1, 1): s.box(at(.5 + k * .09 / l, .025), (.02, .05, bw * .8), DARK, "paint", R, .004, skip="-y")
                    lamp(s, at(.5, .012), (.13, .02, bw * .78), strip[0], strip[1], R)
            else: s.box(at(.5, -.03), (l - .02, .06, bw), ceil if i == 4 else low, "paint", R, .012, skip="-y")
        for zz in ([za, zb] if b == bays - 1 else [za]):                                               # ribs
            for i in range(1, 8):
                p, q = np.array(pts[i]), np.array(pts[(i + 1) % 8]); d = q - p; l = np.linalg.norm(d); d = d / l; n = np.array([-d[1], d[0]]); R = np.stack([[*d, 0], [*n, 0], np.cross([*d, 0], [*n, 0])], 1)
                s.box([*((p + q) / 2 + n * .025), min(max(zz, z0 + .07), z1 - .07)], (l + .02, .13, .14), DARK, "paint", R, .018, skip="-y")
def bulkhead(s, z, a, b, name=None, name2=None, door=(.6, 2.05), col=GREY, th=.2):
    """The wall between two rooms. a, b: the sections before and behind it"""
    big = a if a[0] >= b[0] else b; hw, h, cl, cu = big; h = max(a[1], b[1]); dw, dh = door
    side = [(-dw, 0), (-dw, h), (-hw + cu, h), (-hw, h - cu), (-hw, cl), (-hw + cl, 0)]
    for face, sg in ((z + th / 2, 1), (z - th / 2, -1)):
        for poly in (side, [(-x, y) for x, y in side][::-1], [(-dw, dh), (dw, dh), (dw, h), (-dw, h)]):
            P = [(x, y, face) for x, y in poly]; n = np.cross(np.subtract(P[1], P[0]), np.subtract(P[2], P[0]))[2]; s.face(P if n * sg > 0 else P[::-1], "paint", rgb(col))
        R = AFT if sg > 0 else BOW; me = b if sg > 0 else a; w = me[0] - dw - .45
        for k in (-1, 1):
            if w > .3:
                for j, (y0, y1) in enumerate(((.25, 1.0), (1.03, min(me[1] - me[3], 2.2)))): s.box((k * (dw + .3 + w / 2), (y0 + y1) / 2, face + sg * .015), (w, y1 - y0, .04), [GREY, CREAM][j], "paint", R, .012, skip="-z")
        for x, w2, y, hh in ((-dw - .08, .2, dh / 2, dh), (dw + .08, .2, dh / 2, dh), (0, 2 * dw + .36, dh + .09, .2)): s.box((x, y, face + sg * .03), (w2, hh, .1), ORANGE if y > dh else DARK, "paint", R, .02, skip="-z")
        nm = name if sg < 0 else name2
        if nm: s.sign((0, dh + .09, face + sg * .083), .62, .125, (sg, 0, 0), (0, 1, 0), UV[nm], glow=0)
    for x, r in ((-dw, 1), (dw, -1)): s.box((x - r * .01, dh / 2, z), (.03, dh, th + .1), DARK, "paint", bevel=.006, worn=False)
    s.box((0, dh + .01, z), (2 * dw, .03, th + .1), DARK, "paint", bevel=.006, worn=False); s.box((0, .006, z), (2 * dw, .02, th + .16), STEEL, "tread", bevel=.004, metal=1)
    w = max(a[0], b[0]) + .1; solid(-w, -dw, z - th / 2, z + th / 2); solid(dw, w, z - th / 2, z + th / 2)
def screen(name, s, c, w, h, r, up, frame=DARK):
    x, y = unit(r), unit(up); n = np.cross(x, y); R = np.stack([x, y, n], 1); c = np.asarray(c, float); s.box(c - n * .02, (w + .05, h + .05, .04), frame, "paint", R, .01, worn=False, skip="-z"); L["screens"][name] = dict(at=(c + n * .004).round(4).tolist(), w=w, h=h, x=x.round(5).tolist(), y=y.round(5).tolist()); s.face([c - x * w / 2 - y * h / 2 + n * .002, c + x * w / 2 - y * h / 2 + n * .002, c + x * w / 2 + y * h / 2 + n * .002, c - x * w / 2 + y * h / 2 + n * .002], "soft", rgb(BLACK))
    lampy(s, c + n * .012, w * .9, h * .85, x, y)
def lampy(s, c, w, h, x, y, col="#7fc8c0", power=1.3):                                                # light that only the bake sees: thrown away afterwards
    c = np.asarray(c); s.face([c - x * w / 2 - y * h / 2, c + x * w / 2 - y * h / 2, c + x * w / 2 + y * h / 2, c - x * w / 2 + y * h / 2], "sign", rgb(col, 1), power); FAKE.setdefault(id(s), set()).add(len(s.charts) - 1)
FAKE = {}
def seat(s, o, R=AFT, col="#5a3a28"):
    s.at(o, R); s.box((0, .47, .02), (.5, .13, .5), col, "soft", bevel=.045); s.box((0, .54, .02), (.4, .05, .42), col, "soft", bevel=.02); s.box((0, .92, .3), (.48, .78, .12), col, "soft", turn(x=.16), .045)
    for y in (.72, .92, 1.12): s.box((0, y, .235 + (y - .92) * .16), (.38, .16, .05), col, "soft", turn(x=.16), .022)
    s.box((0, 1.44, .37), (.28, .2, .1), col, "soft", turn(x=.1), .04); s.box((0, .9, .385), (.36, .9, .05), DARK, "paint", turn(x=.16), .015); s.box((0, .36, .02), (.42, .1, .44), DARK, "paint", bevel=.015); s.lathe([(.2, 0), (.2, .03), (.07, .05), (.07, .32)], col=STEEL, metal=1)
    for x in (-.31, .31): s.box((x, .7, .02), (.08, .05, .36), DARK, "soft", bevel=.018); s.box((x, .56, .16), (.04, .25, .06), STEEL, "paint", metal=1, bevel=.01)
    s.at()
def pipes(s, z0, z1, lines, col=STEEL):
    for x, y, r, c, m in lines:
        s.tube([(x, y, z0), (x, y, z1)], r, c, metal=m, seg=10)
        for z in np.arange(z0 + .5, z1, 1.35): s.box((x, y, z), (r * 2.7, r * 2.7, .05), DARK, "paint", bevel=.01, worn=False)
def rail(s, p, q, r=.018, off=.07, n=(1, 0, 0), col=ORANGE):
    p, q, n = map(lambda v: np.asarray(v, float), (p, q, n)); s.tube([p, p + n * off * .8, p + n * off + (q - p) * .04, q + n * off - (q - p) * .04, q + n * off * .8, q], r, col, seg=8)
def station(s, o, R, name, sign_, body):
    """A thing to look after: a cabinet on the wall with its own shape, a dial and a lamp"""
    s.at(o, R); body(); s.sign((0, 1.93, .1), .54, .12, (1, 0, 0), (0, 1, 0), UV[sign_]); s.box((0, 1.93, .05), (.6, .16, .09), DARK, "paint", bevel=.01, skip="-z"); p = R @ np.array([0, 0, .95]) + o; spot(name, (p[0], 0, p[2]), (R @ np.array([0, 1.25, .1]) + o).round(3).tolist()); s.at()

# ==== Forward: cockpit, living quarters, cryo
F = Shape(11); CK, HB, CR, CG, EN = (1.9, 2.5, .2, .7), (2.3, 2.5, .2, .5), (2.3, 2.5, .2, .5), (4.0, 4.2, .3, .9), (2.8, 3.2, .3, .7)
shell(F, -11.0, -8.4, *CK, bays=2, wall=GREY, low=DARK, ceil=DARK, lit=(0, 1), strip=("#ffb066", 9))
bk = [(-1.9, .95), (-1.9, 1.8), (-1.2, 2.5), (1.2, 2.5), (1.9, 1.8), (1.9, .95)]; fr = [(-1.05, .7), (-1.05, 1.52), (-.66, 1.98), (.66, 1.98), (1.05, 1.52), (1.05, .7)]; zb, zf = -11.0, -13.3; P = lambda q, z: np.array([*q, z])
for i in range(6):
    beam(F, P(bk[i], zb), P(fr[i], zf), .11, .11, DARK, bevel=.02); j = (i + 1) % 6
    if i < 5: beam(F, P(bk[i], zb), P(bk[j], zb), .13, .16, DARK, bevel=.02); beam(F, P(fr[i], zf), P(fr[j], zf), .09, .09, DARK, bevel=.02); m = lambda a, b, k: P(a, zb) * (1 - k) + P(b, zf) * k; beam(F, m(bk[i], fr[i], .52), m(bk[j], fr[j], .52), .07, .09, DARK, bevel=.015)
beam(F, P(fr[5], zf), P(fr[0], zf), .1, .12, DARK, bevel=.02)
for x in (-.42, .42): beam(F, (x, .7, zf), (x * .95, 1.98, zf), .05, .07, DARK, bevel=.012)
for k in (-1, 1):
    q = [(k * 1.9, 0, zb), (k * 1.05, 0, zf), (k * 1.05, .7, zf), (k * 1.9, .95, zb)]; F.face(q if k > 0 else q[::-1], "paint", rgb(DARK)); beam(F, (k * 1.83, .5, zb - .1), (k * 1.07, .4, zf + .1), .05, .3, GREY, bevel=.02)
F.face([(-1.05, 0, zf), (1.05, 0, zf), (1.05, .7, zf), (-1.05, .7, zf)], "paint", rgb(DARK)); F.face([(-1.9, 0, zb), (1.9, 0, zb), (1.05, 0, zf), (-1.05, 0, zf)], "tread", rgb("#4a4d50", .6))
# dashboard: three tilted screens, panels of switches, side consoles
F.box((0, .84, -12.55), (1.9, .1, .95), DARK, "soft", bevel=.03); F.box((0, .4, -12.5), (1.7, .8, .5), DARK, "paint", bevel=.02)
for x, yaw, w, nm in ((-.66, .42, .5, "sys"), (0, 0, .62, "scan"), (.66, -.42, .5, "mine")):
    R = turn(y=yaw) @ turn(x=-.55); c = np.array([x, .8, -11.98 + abs(x) * .3]); F.box(c - R[:, 2] * .05, (w + .12, .46, .08), GREY, "paint", R, .02); screen(nm, F, c + R[:, 1] * .04 + R[:, 2] * .012, w, .32, R[:, 0], R[:, 1]); F.sign(c - R[:, 1] * .175 + R[:, 2] * .006, w, .06, R[:, 0], R[:, 1], UV["keys3"][:1] + (UV["keys3"][1] + .06,) + UV["keys3"][2:], (1, 1, 1, .25))
for k in (-1, 1):
    F.box((k * .72, .34, -11.15), (.36, .68, 1.0), GREY, "paint", bevel=.02); R = turn(x=-math.pi / 2); F.box((k * .72, .695, -11.15), (.38, .04, 1.04), DARK, "soft", bevel=.012); F.sign((k * .72, .718, -11.3), .3, .5, (1, 0, 0), (0, 0, -1), UV["keys1" if k < 0 else "keys2"], (1, 1, 1, .3)); solid(k * .5, k * .92, -11.7, -10.62)
F.lathe([(.05, 0), (.045, .03), (.018, .05), (.018, .13), (.03, .15), (.032, .24), (.02, .27)], (.72, .71, -10.86), col=BLACK, mat="soft", seg=12); F.box((-.72, .78, -10.86), (.05, .14, .05), STEEL, "paint", turn(x=.4), .01, metal=1); F.box((-.72, .86, -10.83), (.11, .06, .07), ORANGE, "paint", turn(x=.4), .015)
F.box((0, 2.34, -10.55), (1.3, .16, .7), DARK, "paint", bevel=.02); F.sign((0, 2.255, -10.55), 1.1, .5, (1, 0, 0), (0, 0, 1), UV["keys3"], (1, 1, 1, .3)); seat(F, (0, 0, -10.75)); solid(-.34, .34, -11.1, -10.3); solid(-2, 2, -14, -11.7)
# navigation, port; the co-worker's seat, starboard
F.at((-1.9, 0, -9.35), PORT); F.box((0, .4, .3), (1.3, .8, .5), GREY, "paint", bevel=.02); F.box((0, .83, .32), (1.36, .05, .58), DARK, "soft", bevel=.012); F.box((0, 1.3, .1), (1.3, .72, .2), GREY, "paint", bevel=.02); F.at(); screen("nav", F, (-1.68, 1.33, -9.5), .72, .46, (0, 0, -1), (0, 1, 0)); F.sign((-1.675, 1.33, -8.93), .26, .4, (0, 0, -1), (0, 1, 0), UV["keys2"], (1, 1, 1, .25)); F.sign((-1.56, .858, -9.35), .9, .34, (0, 0, -1), (-1, 0, 0), UV["keys3"], (1, 1, 1, .2)); solid(-1.9, -1.3, -10.02, -8.68); spot("nav", (-1.0, 0, -9.4), (-1.65, 1.3, -9.4))
F.at((1.9, 0, -9.5), STAR); F.box((0, .4, .28), (1.1, .74, .4), GREY, "paint", bevel=.02); F.box((0, .8, .3), (1.16, .05, .5), DARK, "soft", bevel=.012); F.box((0, 1.25, .08), (1.1, .6, .16), DARK, "paint", bevel=.02); F.sign((-.27, 1.28, .163), .46, .3, (1, 0, 0), (0, 1, 0), UV["scr1"], (1, 1, 1, .35), 1.0); F.sign((.27, 1.28, .163), .46, .3, (1, 0, 0), (0, 1, 0), UV["scr2"], (1, 1, 1, .35), 1.0); F.sign((0, .828, .32), .9, .3, (1, 0, 0), (0, 0, -1), UV["keys1"], (1, 1, 1, .2)); F.at(); solid(1.42, 1.9, -10.1, -8.9); seat(F, (.98, 0, -9.5), turn(y=-math.pi / 2)); L["mateSeat"] = [.93, 0, -9.5, math.pi / 2]; solid(.72, 1.42, -9.78, -9.22)
spot("pilot", (0, 0, -9.95), (0, 1.0, -10.6)); L["eye"] = [0, 1.3, -10.86]; pipes(F, -10.95, -8.45, [(-1.05, 2.4, .035, STEEL, 1), (-.94, 2.42, .022, ORANGE, 0), (1.0, 2.4, .03, STEEL, 1), (1.12, 2.38, .03, BLACK, 0)]); lamp(F, (-1.35, .62, -11.9), (.02, .03, .5), "#ff7a30", 5); lamp(F, (1.35, .62, -11.9), (.02, .03, .5), "#ff7a30", 5); lamp(F, (-1.62, 1.72, -9.35), (.03, .03, 1.0), "#ffe0b0", 26)
bulkhead(F, -8.3, CK, HB, "hab", "cockpit")
# living quarters
shell(F, -8.2, -1.7, *HB, bays=3, lit=(0, 1, 2), strip=("#ffc98f", 22), gap=((1, 2),), wall=CREAM)
wz0, wz1 = -8.2 + 6.5 / 3, -8.2 + 13 / 3; zm = (wz0 + wz1) / 2; wl = wz1 - wz0
for y0, y1, z0, z1 in ((.2, 1.02, wz0, wz1), (1.72, 2.0, wz0, wz1), (1.02, 1.72, wz0, wz0 + .3), (1.02, 1.72, wz1 - .3, wz1)): F.box((2.36, (y0 + y1) / 2, (z0 + z1) / 2), (.12, y1 - y0 - .01, z1 - z0 - .02), CREAM, "paint", bevel=.012, skip="+x")
for a, b in (((1.02), (1.02)), ((1.72), (1.72))): F.box((2.34, a, zm), (.2, .07, wl - .55), DARK, "paint", bevel=.02)
for z in (wz0 + .32, wz1 - .32): F.box((2.34, 1.37, z), (.2, .76, .07), DARK, "paint", bevel=.02)
F.box((2.4, 1.37, zm), (.05, .7, .05), DARK, "paint", bevel=.01); solid(2.25, 2.5, wz0, wz1)
F.box((1.6, .74, zm), (.95, .05, 1.5), "#9a958a", "paint", bevel=.02); F.lathe([(.22, 0), (.22, .03), (.05, .06), (.05, .72)], (1.6, 0, zm), col=STEEL, metal=1)                     # table
for k in (-1, 1): F.box((1.62, .44, zm + k * 1.12), (.85, .09, .42), "#5a3a28", "soft", bevel=.03); F.box((1.62, .2, zm + k * 1.12), (.8, .4, .36), GREY, "paint", bevel=.02); solid(1.15, 2.3, zm + k * 1.12 - .24, zm + k * 1.12 + .24)
solid(1.1, 2.3, zm - .8, zm + .8); L["mateTable"] = [1.55, 0, zm + 1.1, math.pi]; F.lathe([(.16, 0), (.15, .1), (.05, .16), (.02, .3)], (1.55, 1.86, zm), col=ORANGE); lamp(F, (1.55, 1.865, zm), (.17, .012, .17), "#ffcf96", 40); F.tube([(1.55, 2.1, zm), (1.55, 2.5, zm)], .008, BLACK)
prop("modified-thermos", (1.75, .765, zm - .35), .6); prop("long-life-food", (1.42, .765, zm + .45), 2.2); prop("vintage-spacecraft-instrument", (-1.95, .955, -5.62), math.pi / 2 - .15)
F.at((-2.3, 0, -6.55), PORT)                                                                          # galley
F.box((0, .45, .3), (2.5, .86, .56), GREY, "paint", bevel=.015); F.box((0, .92, .32), (2.56, .05, .62), "#a9a497", "paint", bevel=.012, metal=.6)
for x in (-.94, -.31, .31, .94): F.box((x, .47, .59), (.58, .7, .03), CREAM, "paint", bevel=.012, skip="-z"); F.box((x + .2, .72, .615), (.14, .025, .03), STEEL, "paint", metal=1, bevel=.008, worn=False)
F.box((0, 1.78, .2), (2.5, .42, .36), CREAM, "paint", bevel=.015); lamp(F, (0, 1.56, .28), (2.0, .012, .05), "#ffd9a8", 34)
for x in (-.84, 0, .84): F.box((x, 1.78, .39), (.78, .36, .03), CREAM if x else ORANGE, "paint", bevel=.012, skip="-z")
F.box((-.75, 1.17, .28), (.36, .46, .36), DARK, "paint", bevel=.03); F.box((-.75, 1.3, .47), (.28, .14, .02), STEEL, "paint", metal=1, bevel=.006); F.box((-.75, .96, .5), (.3, .03, .14), STEEL, "tread", metal=1, bevel=.006); lamp(F, (-.64, 1.3, .484), (.03, .03, .01), "#ff5a30", 9); F.sign((-.78, 1.3, .483), .16, .08, (1, 0, 0), (0, 1, 0), UV["scr3"], (1, 1, 1, .4)); F.lathe([(.035, 0), (.04, .09), (.036, .09), (.032, .01)], (-.75, .975, .5), col="#d8d2c4", worn=False) if False else F.lathe([(.035, 0), (.04, .09)], (-.75, .975, .5), col="#d8d2c4", seg=14)
F.sign((.5, 1.25, .012), .17, .24, (1, 0, 0), (0, 1, 0), UV["note1"]); F.sign((.72, 1.28, .012), .15, .19, (1, 0, 0), (0, 1, 0), UV["note2"]); F.at(); solid(-2.3, -1.66, -7.85, -5.27); spot("coffee", (-1.15, 0, -5.8), (-1.95, 1.2, -5.8))
F.at((-2.3, 0, -3.45), PORT)                                                                          # bunks
for y in (.32, 1.32): F.box((0, y, .42), (2.1, .1, .84), DARK, "paint", bevel=.02); F.box((0, y + .12, .42), (2.0, .15, .76), "#4c5a60", "soft", bevel=.05); F.box((-.8, y + .24, .42), (.36, .12, .6), "#b8b2a2", "soft", bevel=.05); F.box((.35, y + .21, .42), (1.2, .07, .78), "#6b4a34", "soft", turn(z=.01), .03); F.box((0, y + .02, .85), (2.1, .16, .03), GREY, "paint", bevel=.012); lamp(F, (-.85, y + .86, .06), (.2, .03, .03), "#ffb36a", 14)
for x in (-1.09, 1.09): F.box((x, 1.2, .42), (.06, 2.4, .86), GREY, "paint", bevel=.015)
F.sign((.3, 1.86, .012), .2, .2, (1, 0, 0), (0, 1, 0), UV["photo1"]); F.sign((-.05, .98, .012), .2, .2, (1, 0, 0), (0, 1, 0), UV["photo2"]); F.at(); solid(-2.3, -1.42, -4.57, -2.33)
for z in (-3.55, -2.95, -2.35): F.box((1.98, 1.05, z), (.6, 1.95, .56), CREAM if z != -2.95 else BLUE, "paint", bevel=.02); F.box((1.67, 1.3, z - .16), (.03, .16, .03), STEEL, "paint", metal=1, bevel=.008); [F.box((1.675, 1.7 + v * .04, z), (.012, .015, .3), DARK, "paint", bevel=0) for v in range(4)]
F.sign((1.665, 1.28, -2.95), .2, .275, (0, 0, 1), (0, 1, 0), UV["poster"]); solid(1.68, 2.3, -3.85, -2.05); pipes(F, -8.1, -1.8, [(-1.35, 2.4, .045, STEEL, 1), (-1.22, 2.42, .025, ORANGE, 0), (1.3, 2.4, .05, GREY, 0), (.2, 2.44, .03, BLACK, 0), (.12, 2.44, .025, BLACK, 0)])
bulkhead(F, -1.6, HB, CR, "cryo", "hab")
# cryo
shell(F, -1.5, 2.3, *CR, bays=2, wall="#8f979a", low=DARK, ceil=DARK, lit=(0,), strip=("#9fd0ff", 13))
for nm, k, R in (("me", -1, PORT), ("mate", 1, STAR)):
    o = np.array([k * 2.25, 0, .75]); tilt = turn(x=-.14); F.at(o, R @ tilt); W, D = .47, .58
    F.box((0, 1.12, .1), (2 * W, 2.1, .12), "#a8adaf", "paint", bevel=.03); F.box((0, 1.12, .175), (.7, 1.9, .05), "#3a4348", "soft", bevel=.02)
    for y in np.arange(.4, 2.0, .2): F.box((0, y, .21), (.6, .16, .05), "#3a4348", "soft", bevel=.02)
    F.box((0, 1.86, .24), (.36, .18, .08), "#55606a", "soft", bevel=.03)
    for x in (-1, 1): F.box((x * (W + .03), 1.12, .34), (.1, 2.16, .6), "#a8adaf", "paint", bevel=.03); lamp(F, (x * (W - .035), 1.12, .5), (.012, 1.7, .025), "#8fd2ff", 7); F.box((x * (W + .1), 1.3, .3), (.06, .5, .2), DARK, "paint", bevel=.015)
    F.box((0, 2.2, .34), (2 * W + .16, .14, .62), "#a8adaf", "paint", bevel=.03); F.box((0, .08, .36), (2 * W + .2, .22, .66), DARK, "paint", bevel=.03); F.sign((0, 2.2, .653), .5, .1, (1, 0, 0), (0, 1, 0), UV["cryo"]); lamp(F, (0, 2.115, .34), (.5, .012, .12), "#bfe4ff", 9)
    F.at(); base = R @ tilt; L["pods"][nm] = dict(at=o.tolist(), yaw=float(math.pi / 2 * -k), tilt=-.14); solid(o[0], o[0] - k * .86, o[2] - .62, o[2] + .62); spot("pod-" + nm, (o[0] - k * 1.45, 0, o[2]), (o[0] - k * .35, 1.35, o[2]))
    F.at((k * 2.3, 0, -.6), R); F.box((0, .55, .16), (.62, 1.1, .3), GREY, "paint", bevel=.02); F.box((0, 1.12, .2), (.62, .06, .36), DARK, "paint", turn(x=.35), .015); F.sign((0, 1.45, .012), .5, .32, (1, 0, 0), (0, 1, 0), UV["scr4"], (1, 1, 1, .4), 1.2); F.sign((0, 1.158, .205), .46, .2, (1, 0, 0), (0, .34, -.94), UV["keys1"], (1, 1, 1, .25)); F.at(); solid(k * 1.96, k * 2.3, -.95, -.25)
    for j in range(3): x = k * (1.62 + j * .11); F.tube([(x, 2.2, .1 + j * .05), (x, 2.38, .02), (x, 2.42, -.4), (x, 2.42, -1.4)], .035, ["#c9d3d8", STEEL, BLACK][j], metal=[0, 1, 0][j])
F.sign((0, .012, .75), .9, .3, (1, 0, 0), (0, 0, -1), UV["stripe"]); F.sign((-2.225, 1.9, 1.85), .22, .24, (0, 0, -1), (0, 1, 0), UV["cryoh"])

# ==== Aft: cargo bay, engine room
G = Shape(23); bulkhead(G, 2.4, CR, CG, "cargo", "cryo"); shell(G, 2.5, 13.3, *CG, bays=5, wall="#8d8a80", low=DARK, ceil=DARK, rows=(.3, .36, .34))
for z in (4.4, 7.9, 11.4):                                                                            # hanging lamps
    for x in (-1.7, 1.7): G.lathe([(.34, 0), (.3, .12), (.12, .22), (.06, .34)], (x, 3.35, z), col=ORANGE, seg=18); lamp(G, (x, 3.36, z), (.34, .012, .34), "#ffc27d", 120); G.tube([(x, 3.68, z), (x, 4.2, z)], .012, BLACK); L["lamps"].append([x, 3.34, z])
for x in (-2.5, 2.5): G.box((x, 3.86, 7.9), (.14, .24, 10.6), ORANGE, "paint", bevel=.02); G.box((x, 3.73, 7.9), (.26, .03, 10.6), STEEL, "paint", bevel=.006, metal=1)
G.box((0, 3.74, 9.2), (5.3, .3, .24), ORANGE, "paint", bevel=.02); G.box((.6, 3.5, 9.2), (.5, .34, .4), DARK, "paint", bevel=.03); G.tube([(.6, 3.35, 9.2), (.6, 2.75, 9.2)], .012, BLACK); G.lathe([(.05, 0), (.07, .06), (.05, .16)], (.6, 2.6, 9.2), col=RED); G.tube([(.6, 2.62, 9.2), (.66, 2.52, 9.2), (.6, 2.44, 9.2), (.54, 2.5, 9.2)], .018, STEEL, metal=1); G.sign((0, 3.74, 9.325), 3.0, .16, (1, 0, 0), (0, 1, 0), UV["hazard"])
def rack(k, z0, n, nm, sg):
    x0, x1 = k * 2.95, k * 3.92; w = .9; z1 = z0 + n * w
    for i in range(n + 1):
        for x in (x0, x1): G.box((x, 1.25, z0 + i * w), (.07, 2.5, .07), ORANGE, "paint", bevel=.01)
        G.box(((x0 + x1) / 2, 2.46, z0 + i * w), (abs(x1 - x0), .06, .06), ORANGE, "paint", bevel=.01); beam(G, (x0, .3, z0 + i * w), (x1, 1.2, z0 + i * w), .03, .03, STEEL, metal=1, bevel=.006)
    for t, y in enumerate((.28, 1.36)):
        G.box(((x0 + x1) / 2, y - .05, (z0 + z1) / 2), (abs(x1 - x0) + .04, .06, z1 - z0), "#6a6d70", "tread", bevel=.01, metal=.8); G.box((x0 - k * .02, y - .05, (z0 + z1) / 2), (.05, .12, z1 - z0 + .06), ORANGE, "paint", bevel=.01); G.box((x0, y + .5, (z0 + z1) / 2), (.025, .035, z1 - z0), STEEL, "paint", bevel=.008, metal=1)
        for i in range(n): L["slots"][nm].append([round((x0 + x1) / 2, 3), round(y - .02, 3), round(z0 + (i + .5) * w, 3)])
    G.sign((x0 - k * .04, 2.4, (z0 + z1) / 2), .9, .18, (0, 0, k), (0, 1, 0), UV[sg]); G.box((x0 - k * .015, 2.4, (z0 + z1) / 2), (.04, .22, .96), DARK, "paint", bevel=.01); solid(x0 - k * .1, k * 4, z0 - .1, z1 + .1); spot(nm, (k * 2.2, 0, (z0 + z1) / 2), (k * 3.3, 1.1, (z0 + z1) / 2))
    for i, (h, c) in enumerate(((.42, GREY), (.36, BLUE), (.5, "#5d6148"))): G.box(((x0 + x1) / 2, 2.49 + h / 2, z0 + .6 + i * 1.15), (.8, h, .95), c, "paint", turn(y=.04 * (i - 1)), .025)
rack(-1, 3.3, 4, "port", "port"); rack(1, 3.3, 4, "starboard", "star")
G.at((-4, 0, 9.9), PORT)                                                                              # cold locker: a cabinet open to the front, lit blue
G.box((0, 1.2, .1), (2.3, 2.4, .2), "#aeb6b9", "paint", bevel=.03); G.box((0, 2.33, .56), (2.3, .16, 1.0), "#aeb6b9", "paint", bevel=.03); G.box((0, .12, .56), (2.3, .24, 1.0), "#aeb6b9", "paint", bevel=.03); G.box((0, 1.3, .56), (2.2, .06, .9), "#7d868a", "tread", bevel=.01, metal=.7)
for x in (-1.12, 0, 1.12): G.box((x, 1.2, .56), (.1, 2.3, 1.0), "#aeb6b9", "paint", bevel=.02)
for y in (1.2, 2.24): lamp(G, (-.56, y, .86), (.8, .015, .04), "#7cc4ff", 26); lamp(G, (.56, y, .86), (.8, .015, .04), "#7cc4ff", 26)
G.sign((0, 2.33, 1.063), .8, .15, (1, 0, 0), (0, 1, 0), UV["cold"]); G.tube([(.9, 2.4, .5), (.9, 2.9, .5), (.9, 3.1, .3), (.9, 3.1, .02)], .07, "#c9d3d8"); G.tube([(.7, 2.4, .5), (.7, 3.2, .4), (.7, 3.3, .02)], .05, STEEL, metal=1); G.at()
for y in (.24, 1.33):
    for z in (10.46, 9.34): L["slots"]["cold"].append([-3.42, round(y, 3), z])
solid(-4, -2.85, 8.7, 11.1); spot("cold", (-2.2, 0, 9.9), (-3.3, 1.2, 9.9))
G.at((4, 0, 10.7), STAR)                                                                              # intake: the ore comes in here, already in canisters
G.box((0, 1.1, .35), (2.6, 2.2, .7), GREY, "paint", bevel=.03); G.box((0, 2.35, .4), (2.2, .34, .7), DARK, "paint", bevel=.03); G.tube([(-.6, 2.4, .4), (-.6, 3.4, .4), (-.6, 3.9, .1)], .26, "#8a8f91", metal=.6, seg=18); G.tube([(.6, 2.4, .4), (.6, 3.3, .4), (.6, 3.7, .1)], .2, ORANGE, seg=16); G.box((0, 1.25, .69), (2.3, .86, .05), BLACK, "soft", bevel=.01); G.sign((0, 1.77, .708), 2.3, .12, (1, 0, 0), (0, 1, 0), UV["hazard"]); G.sign((0, 2.36, .758), .8, .16, (1, 0, 0), (0, 1, 0), UV["intake"]); lamp(G, (0, 1.64, .74), (1.9, .015, .03), "#ffd2a0", 22)
G.box((0, .66, 1.16), (2.5, .1, .9), DARK, "paint", bevel=.015)
for i in range(21): G.tube([(-1.2 + i * .12, .74, .76), (-1.2 + i * .12, .74, 1.56)], .032, STEEL, metal=1, seg=8, caps=False)
for y in (.72,): G.box((0, y, 1.6), (2.5, .16, .05), ORANGE, "paint", bevel=.012); G.box((-1.27, y, 1.16), (.05, .16, .9), ORANGE, "paint", bevel=.012); G.box((1.27, y, 1.16), (.05, .16, .9), ORANGE, "paint", bevel=.012)
for x in (-1.1, 1.1): G.box((x, .3, 1.45), (.1, .62, .1), DARK, "paint", bevel=.01)
G.at(); L["slots"]["intake"] = [[2.84, .78, z] for z in (9.85, 10.42, 10.99, 11.56)]; solid(2.3, 4, 9.35, 12.05); spot("intake", (1.75, 0, 10.7), (2.84, 1.05, 10.7)); screen("intake", G, (3.24, 1.98, 11.62), .5, .3, (0, 0, 1), (0, 1, 0)); G.box((3.27, 1.98, 11.62), (.04, .4, .6), DARK, "paint", bevel=.01)
G.at((-4, 0, 12.35), PORT); G.box((0, .45, .35), (1.3, .9, .6), GREY, "paint", bevel=.02); G.box((0, .93, .36), (1.36, .05, .68), "#8c8778", "paint", bevel=.012, metal=.4); G.at(); prop("metal-tool-chest", (-3.65, .955, 12.35), math.pi / 2); solid(-4, -3.3, 11.65, 13.05)
prop("industrial-storage-cart", (3.45, 0, 7.75), -.2 - math.pi / 2); solid(3.0, 3.95, 7.25, 8.3); prop("plastic-crate-03", (-3.4, 0, 7.55), .3); prop("plastic-crate-03", (-3.42, .3, 7.5), .9); prop("plastic-crate-03", (-3.35, 0, 8.05), 1.5); solid(-3.9, -3.0, 7.2, 8.4)
for k in (-1, 1): G.sign((k * .95, .008, 7.9), .1, 10.4, (1, 0, 0), (0, 0, -1), (UV["hazard"][0], UV["hazard"][1], UV["hazard"][0] + .002, UV["hazard"][3]), rgb("#c9921e")); pipes(G, 2.6, 13.2, [(k * 3.2, 3.45, .08, STEEL, 1), (k * 3.45, 3.2, .05, ORANGE, 0), (k * 3.0, 3.66, .04, BLACK, 0)])
G.sign((3.985, 2.55, 12.75), .34, .34, (0, 0, 1), (0, 1, 0), UV["press"]); G.sign((0, 2.75, 13.18), 2.0, .39, (-1, 0, 0), (0, 1, 0), UV["msv"]); screen("trim", G, (1.75, 1.55, 13.16), .9, .52, (-1, 0, 0), (0, 1, 0))
bulkhead(G, 13.4, CG, EN, "engine", "cargo")
shell(G, 13.5, 19.0, *EN, bays=3, wall="#77736a", low=DARK, ceil=DARK, lit=(0, 1, 2), strip=("#ffc593", 13), rows=(.34, .36, .3)); end = section(*EN); G.face([(x, y, 19.0) for x, y in end][::-1], "paint", rgb(DARK))
G.lathe([(.95, 0), (.95, .16), (.8, .2), (.8, .5), (.62, .56), (.62, .9)], (0, 0, 17.75), col=GREY, seg=28); G.lathe([(.5, .9), (.5, 2.2)], (0, 0, 17.75), col=rgb("#ff9a52", 1.0), mat="sign", glow=0, seg=28) if False else None
for i in range(5): G.lathe([(.5, .92 + i * .26), (.62, .94 + i * .26), (.62, 1.06 + i * .26), (.5, 1.08 + i * .26)], (0, 0, 17.75), col=STEEL, metal=1, seg=28)
for i in range(12): a = i / 12 * 2 * math.pi; r = turn(y=-a); lamp(G, np.array([math.cos(a) * .47, 1.55, 17.75 + math.sin(a) * .47]), (.012, 1.25, .2), "#ff8a3c", 34, r); G.box((math.cos(a + .26) * .56, 1.55, 17.75 + math.sin(a + .26) * .56), (.1, 1.3, .06), DARK, "paint", turn(y=-a - .26), .01)
G.lathe([(.62, 2.22), (.62, 2.5), (.8, 2.56), (.8, 2.8), (.4, 2.9), (.4, 3.2)], (0, 0, 17.75), col=GREY, seg=28); solid(-1.05, 1.05, 16.7, 19)
for k in (-1, 1): G.tube([(k * .75, .35, 17.75), (k * 1.3, .35, 17.75), (k * 1.6, .35, 18.0), (k * 1.6, .35, 18.9)], .13, STEEL, metal=1, seg=14); G.tube([(k * .7, 2.68, 17.75), (k * 1.5, 2.68, 17.75), (k * 1.8, 2.6, 17.4), (k * 1.8, 2.6, 13.6)], .1, "#8a8f91", metal=.7, seg=14); G.tube([(k * 2.0, 2.35, 13.6), (k * 2.0, 2.35, 18.9)], .06, ORANGE, seg=10); G.sign((k * .3, .52, 16.93), .26, .26, (1, 0, 0), (0, 1, 0), UV["rad"]) if k > 0 else None; solid(k * 1.0, k * 2.8, 18.0, 19)
def cool():
    G.box((0, 1.0, .05), (1.1, 1.5, .1), DARK, "paint", bevel=.02)
    for x in (-.32, .32): G.tube([(x, .05, .22), (x, 1.7, .22)], .075, "#5e7d8c" if x < 0 else "#8d5a45", seg=12); [G.lathe([(.12, 0), (.12, .05)], (x, y, .22), col=STEEL, metal=1, seg=12) for y in (.5, 1.45)]
    G.tube([(-.32, 1.15, .22), (0, 1.15, .22), (.32, 1.15, .22)], .06, STEEL, metal=1, seg=12); G.lathe([(.09, 0), (.09, .16)], (0, 1.15, .22), turn(x=math.pi / 2), STEEL, metal=1, seg=12); G.sign((0, 1.52, .115), .24, .24, (1, 0, 0), (0, 1, 0), UV["gauge"])
def brk():
    G.box((0, 1.25, .12), (.86, 1.1, .24), GREY, "paint", bevel=.02); G.box((0, 1.25, .235), (.74, .98, .02), BLACK, "soft", bevel=.005); G.sign((0, 1.58, .248), .5, .22, (1, 0, 0), (0, 1, 0), UV["scr2"], (1, 1, 1, .35)); G.tube([(-.3, 1.8, .1), (-.3, 2.2, .08), (-.3, 2.6, -.2)], .03, BLACK); G.tube([(.3, .7, .1), (.3, .1, .1)], .03, BLACK); G.sign((.0, .6, .012), .18, .18, (1, 0, 0), (0, 1, 0), UV["volt"])
def scrub():
    G.box((0, .95, .2), (1.0, 1.7, .4), "#7e8a80", "paint", bevel=.03)
    for i in range(7): G.box((0, .45 + i * .07, .41), (.8, .025, .03), DARK, "paint", turn(x=.4), .006, worn=False)
    G.box((0, 1.25, .4), (.8, .46, .03), DARK, "paint", bevel=.01); G.tube([(-.3, 1.8, .2), (-.3, 2.3, .2), (-.3, 2.5, 0)], .1, "#8a8f91", metal=.6, seg=14); G.tube([(.3, 1.8, .2), (.3, 2.35, .2), (.3, 2.55, 0)], .1, "#8a8f91", metal=.6, seg=14)
def drill():
    G.box((0, .42, .36), (1.4, .84, .68), GREY, "paint", bevel=.02); G.box((0, .87, .38), (1.46, .06, .76), "#6d6a62", "paint", bevel=.012, metal=.5); G.box((0, 1.35, .04), (1.4, .7, .06), DARK, "paint", bevel=.012); lamp(G, (0, 1.75, .28), (1.0, .02, .05), "#ffe2bd", 50); G.box((0, 1.78, .16), (1.1, .05, .32), DARK, "paint", bevel=.01)
    for i, (x, h) in enumerate(((-.5, .3), (-.38, .24), (-.28, .34), (.3, .28), (.42, .2), (.54, .32))): G.box((x, 1.4, .085), (.03, h, .02), [STEEL, ORANGE][i % 2], "paint", bevel=.006, metal=1 - i % 2)
    G.lathe([(.15, 0), (.13, .1), (.06, .34), (.01, .38)], (.2, .98, .4), turn(z=-math.pi / 2), STEEL, metal=1, seg=16)
for o, R, nm, sg, f in (((-2.8, 0, 14.8), PORT, "coolant", "cool", cool), ((2.8, 0, 14.7), STAR, "breakers", "brk", brk), ((-2.8, 0, 16.9), PORT, "scrubber", "scrub", scrub), ((2.8, 0, 16.7), STAR, "drill", "drill", drill)): o = np.array(o); station(G, o, R, nm, sg, f); k = np.sign(o[0]); solid(o[0], o[0] - k * dict(coolant=.4, breakers=.3, scrubber=.5, drill=.8)[nm], o[2] - .72, o[2] + .72)
prop("bench-vice-01", (2.3, .9, 17.15), -math.pi / 2 - .3); prop("vintage-spacecraft-instrument", (3.4, 2.72, 5.9), -math.pi / 2)

# ==== Loose parts
def part(seed=5): return Shape(seed)
D = part()                                                                                            # a sliding door, bottom middle at 0
for k in (-1, 1): D.box((k * .3, 1.02, 0), (.59, 2.03, .07), "#8e8b80", "paint", bevel=.012); D.box((k * .3, 1.45, 0), (.44, .7, .1), GREY, "paint", bevel=.015); D.box((k * .3, .5, 0), (.44, .6, .1), GREY, "paint", bevel=.015)
for sg in (1, -1): D.sign((0, 1.0, sg * .037), 1.16, .09, (sg, 0, 0), (0, 1, 0), UV["hazard"]); D.box((.12, 1.05, sg * .07), (.05, .26, .05), STEEL, "paint", bevel=.012, metal=1)
L["doors"] = [2.4, 13.4]
K = part(6); w, h = .44, 2.0; K.at((0, 1.12, 0))                                                        # the pod's lid: a frame for the glass
for x in (-w, w): K.box((x, 0, 0), (.09, h + .06, .07), "#a8adaf", "paint", bevel=.018)
for y in (-h / 2, h / 2, -.35): K.box((0, y, 0), (2 * w, .09, .07), "#a8adaf", "paint", bevel=.018)
K.box((0, -.68, 0), (2 * w - .06, .58, .05), "#8b9194", "paint", bevel=.012); K.box((.36, .1, .05), (.04, .3, .04), ORANGE, "paint", bevel=.012); K.sign((0, -.68, .027), .5, .1, (1, 0, 0), (0, 1, 0), UV["cryo"])
C = part(7); C.lathe([(.2, 0), (.235, .03), (.235, .1), (.215, .11), (.215, .46), (.235, .47), (.235, .55), (.2, .58), (.09, .58), (.09, .62), (.0, .62)], col="#d9d6cc", seg=22)      # an ore canister. White parts take the colour of what is inside
for a in range(3): r = turn(y=a * 2 * math.pi / 3 + .5); C.box(r @ np.array([0, .285, .228]), (.05, .42, .035), "#3a3d3f", "paint", r, .008)
for k in (-1, 1): C.tube([(k * .235, .5, -.08), (k * .29, .5, -.06), (k * .29, .5, .06), (k * .235, .5, .08)], .014, "#3a3d3f", seg=8)
W = part(8); W.lathe([(.16, -.02), (.18, 0), (.16, .02), (.14, 0), (.16, -.02)], r=turn(x=math.pi / 2), col=RED, seg=24)                                                                    # valve wheel, facing +z
for a in range(3): W.box((0, 0, 0), (.3, .03, .02), RED, "paint", turn(z=a * math.pi / 3), .006)
W.lathe([(.04, -.03), (.04, .03), (0, .03)], r=turn(x=math.pi / 2), col=STEEL, metal=1, seg=12)
V = part(9); V.box((0, .06, .03), (.035, .16, .03), BLACK, "soft", bevel=.008); V.box((0, .14, .04), (.07, .05, .05), ORANGE, "paint", bevel=.012); V.box((0, 0, 0), (.09, .1, .02), STEEL, "paint", bevel=.006, metal=1)            # breaker lever
L["valve"] = [-2.42, 1.15, 14.8]; L["levers"] = [[2.545, 1.12, 14.7 + (i - 1.5) * .15] for i in range(4)]

if __name__ == "__main__":
    ALL = [F, G]; bpy, s = blender()
    for S, o in ((F, G), (G, F)): dead = hidden(bpy, S, [o]); S.drop(dead); print("hidden charts", len(dead), flush=True)
    size = 512 if A.quick else 2048; info = {}
    for S, nm in ((F, "fore"), (G, "aft")): info[nm] = round(pack([S], size), 1); T = S.arrays()[1]; print(nm, len(T), "triangles", info[nm], "texels/m", flush=True)
    for S, nm in ((D, "door"), (K, "lid"), (C, "canister"), (W, "wheel"), (V, "lever")): ship_out(S, nm, B, "prop", lm=False)
    if not A.shapes:
        import math as _m; from PIL import Image; import pyoidn
        spec = (HOME.parent / "storeroom/build.py").read_text(); ns = dict(np=np, pyoidn=pyoidn, math=_m, Image=Image, OUT=HOME / "tex"); i = spec.index("def denoise"); exec(spec[i:spec.index("def textures")], ns)      # the denoiser and the log picture are shared with Castle storeroom
        w = s.world.node_tree.nodes["Background"]; w.inputs[0].default_value = (.5, .62, .8, 1); w.inputs[1].default_value = .05; objs = [mesh(bpy, F, "fore"), mesh(bpy, G, "aft")]
        # what stands in the rooms throws soft shadows too
        for pid, x, y, z, yaw, sc in L["props"]:
            src = json.loads((HERE / "props.json").read_text())[pid]; bb = np.array(src); q = Shape(1); c, e = (bb[0] + bb[1]) / 2, bb[1] - bb[0]; R = turn(y=yaw); q.box(R @ c + [x, y + .01, z], e * [.8, .95, .8], "#666666", r=R, bevel=0, worn=False); mesh(bpy, q, pid)
        L["light"] = {}
        for o, nm in zip(objs, ("fore", "aft")):
            if A.only and nm != A.only: continue
            px = bake(bpy, s, o, size, 24 if A.quick else 72); np.save(B / f"{nm}.npy", px); L["light"][nm] = ns["encode"](ns["denoise"](px), nm); print("baked", nm, L["light"][nm], flush=True)
    for S in ALL: S.drop(FAKE.get(id(S), ()))
    # one file for each room, so that rooms behind a wall need not be drawn. A model may have 60,000 triangles
    for S, nm, cuts in ((F, "fore", (-8.3, -1.6)), (G, "aft", (13.4,))):
        VV, TT = S.arrays(); zc = VV[TT[:, 0], 2]; e = [-99, *cuts, 99]
        for k in range(len(e) - 1): q = Shape(1); t = TT[(zc >= e[k]) & (zc < e[k + 1])]; q.v, q.t, q.lm = [VV], [t], S.lm; ship_out(q, f"{nm}{k + 1}", B, "hero")
    f = HOME / "layout.json"; old = json.loads(f.read_text()) if f.exists() else {}; L["light"] = {**old.get("light", {}), **L.get("light", {})}; f.write_text(json.dumps(L))
