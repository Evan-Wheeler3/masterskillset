"""The station from outside. Measures match the game: bay box x -37..37, y -6..28, z -42..42; the tower stands behind it at z = -18; the big wheel (its own part, index 90) turns at y = 108."""
from kit import *
import random
WH, W2, G1, G2, G3, YEL, BLK, ORG = (.80, .80, .78), (.66, .67, .67), (.42, .44, .46), (.27, .285, .31), (.13, .135, .145), (.86, .60, .07), (.05, .05, .055), (.70, .26, .06)
Z0 = -18
def shade(c, R): q = R.uniform(.9, 1.); return tuple(x * q for x in c)
def axis(d): M = frame(V(*d)); return np.stack([M[:, 0], M[:, 2], -M[:, 1]], 1)  # y of a turned part along d
def module(k, c, d, r, L, R, col=WH, ends=True, seg=28):
    """a pressurised module: cones, ring frames, panels, hand rails, windows, boxes and blankets"""
    M = axis(d); c = np.asarray(c, float); k.use(RIVET, W2, .75, .8); k.lathe([(0, 0), (r * .55, 0), (r * .62, .35), (r * .96, L * .07)] if ends else [(r * .9, L * .05), (r * .96, L * .07)], seg, c, M); k.use(PLATE, col, 0, .95); k.lathe([(r * .96, L * .07), (r, L * .09), (r, L * .91), (r * .96, L * .93)], seg, c, M); k.use(RIVET, W2, .75, .8)
    if ends: k.lathe([(r * .96, L * .93), (r * .62, L - .35), (r * .55, L), (0, L)], seg, c, M)
    for q in (.09, .36, .64, .91): k.use(PLATE, G1, .7, .7); k.lathe([(r, L * q - .25), (r + .22, L * q - .2), (r + .22, L * q + .2), (r, L * q + .25)], seg, c, M)
    at = lambda a, y, o=0.: c + M @ V(cos(a) * (r + o), y, sin(a) * (r + o))
    for i in range(6):  # raised shield panels
        for q0, q1 in ((.115, .335), (.385, .615), (.665, .885)):
            if R.random() < .30: continue
            a = i / 6 * 2 * pi + .06; foil = R.random() < .16; k.use(CRINKLE if foil or R.random() < .25 else PLATE, (.62, .46, .16) if foil else shade(col, R), .8 if foil else 0, .9); h = .10 + .12 * R.random(); k.lathe([(r, L * q0), (r + h, L * q0 + .12), (r + h, L * q1 - .12), (r, L * q1)], 6, c, M, a, a + 2 * pi / 6 - .12)
    k.use(PAINT, YEL, 0, .8)
    for i in range(4): a = (i + .5) / 4 * 2 * pi + .2; k.pipe([at(a, L * .13, .05), at(a, L * .13, .75), at(a, L * .87, .75), at(a, L * .87, .05)], .07, 5, .3); [k.rod(at(a, L * q, 0), at(a, L * q, .75), .05, 5) for q in (.3, .5, .7)]
    for i in range(5):  # equipment boxes and conduits
        a = R.random() * 6.28; y = L * R.uniform(.16, .84); B = np.stack([M @ V(-sin(a), 0, cos(a)), M @ V(cos(a), 0, sin(a)), M @ V(0, 1, 0)], 1); s = R.uniform(.5, 1.2); k.use(R.choice((PLATE, PAINT, RIVET)), R.choice((W2, G1, WH)), .2, .9); k.box(at(a, y, .35), (s, .5, s * R.uniform(.7, 1.6)), .08, B); k.use(PLATE, G2, .6, .8); k.pipe([at(a, y, .3), at(a + .16, y, .22), at(a + .16, L * .1, .22)], .07, 5, .3)
    n = int(r * 1.1)
    if R.random() < .75:  # a row of round windows with rims
        y = L * R.choice((.24, .76))
        for i in range(n):
            a = i / n * 2 * pi; B = np.stack([M @ V(-sin(a), 0, cos(a)), M @ V(cos(a), 0, sin(a)), M @ V(0, 1, 0)], 1); k.use(PLATE, G2, .7, .6); k.lathe([(.62, -.1), (.62, .28), (.42, .28), (.42, .08)], 12, at(a, y), B); lit = R.random() < .6; k.use(PLATE, (1, .84, .60) if lit else (.03, .04, .05), 0, .3, 5. if lit else 0); k.lathe([(.42, .1), (0, .1)], 12, at(a, y), B)
def wing(k, root, sx, z, L, w, cells=16):
    """one solar wing: a lattice mast with a blanket of cells on each side, in a tension frame"""
    M = V(0, 0, 0); a = V(*root); d = V(0, 0, z); u = V(sx, 0, 0); b = a + d * L; k.use(PAINT, W2, .3, .8); k.truss(a, b, .55, int(L / 3), .07, .035); k.use(PLATE, G1, .7, .7); k.box(a, (w * .52, .5, .8), .1); k.box(b, (w * .52, .22, .4), .06)
    for s in (-1, 1):
        x0, x1 = s * .95, s * w * .5
        for i in range(cells):
            p, q = a + d * (1.6 + (L - 2.8) * i / cells), a + d * (1.6 + (L - 2.8) * (i + .965) / cells); A, B, C, D = p + V(x0, 0, 0), p + V(x1, 0, 0), q + V(x1, 0, 0), q + V(x0, 0, 0); T = lambda P: [(P[0], P[2])]; Q = [A, B, C, D] if (x1 - x0) * z < 0 else [D, C, B, A]; uv = np.array([(v[0], v[2]) for v in Q]); k.use(SOLAR, (.80, .72, .74), .35, .8); k.quad(*[v + V(0, .05, 0) for v in Q], uv=uv); k.use(CRINKLE, (.62, .40, .20), .3, .9); k.quad(*[v - V(0, .05, 0) for v in Q[::-1]]); k.use(PLATE, W2, .7, .7); k.rod(p + V(x0, .06, 0), p + V(x1, .06, 0), .05, 4)
        k.use(PLATE, W2, .7, .7); [k.rod(a + V(x, .05, 0), b + V(x, .05, 0), .05, 4) for x in (x0, x1)]
def dish(k, p, d, r):
    M = axis(d); k.use(PLATE, WH, 0, .8); q = [(r * i / 7, r * .28 * (i / 7) ** 2) for i in range(8)]; k.lathe(q[::-1], 28, p, M); k.lathe([(a, b - .08) for a, b in q], 28, p, M); k.use(PLATE, G2, .6, .7); c = np.asarray(p, float); f = c + M @ V(0, r * .75, 0); [k.rod(c + M @ V(cos(a) * r * .8, r * .18, sin(a) * r * .8), f, .05, 5) for a in (0, 2.1, 4.2)]; k.lathe([(0, -.4), (.3, -.4), (.3, .3), (0, .3)], 10, f, M); k.lathe([(.3, -1.6), (.5, 0)], 10, p, M)
def lamp(k, p, c, g=18., s=.18): k.use(PLATE, c, 0, 1, g); k.box(p, (s, s, s), .05)
def build():
    k = Kit(); R = random.Random(11)
    # ---- outside of the bay: armoured box with stepped panels
    k.use(PLATE, G2, .2, 1.)
    # shell, open to +z
    k.box((0, -3.2, 0), (36.4, 2.9, 41.6), .4); k.box((0, 25.3, 0), (36.4, 3.0, 41.6), .4); [k.box((s * 34, 11, 0), (2.4, 11.6, 41.6), .3) for s in (-1, 1)]; k.box((0, 11, -40.6), (34, 11.6, 1.6), .3)
    def skin(o, u, v, n, nu, nv, su, sv):
        B = np.stack([u, n, v], 1); B = B if np.linalg.det(B) > 0 else np.stack([-u, n, v], 1)
        for i in range(nu):
            for j in range(nv):
                t = R.random()
                if t < .06: continue
                h = .22 + .4 * R.random() ** 2; col = WH if t < .66 else W2 if t < .9 else G1; k.use(PLATE if t < .82 else CRINKLE, shade(col, R), 0, .95); k.box(o + u * (i + .5 - nu / 2) * su + v * (j + .5 - nv / 2) * sv + n * h / 2, (su / 2 - .10, h / 2 + .1, sv / 2 - .10), .09, B)
                if R.random() < .4: k.use(R.choice((PLATE, RIVET)), R.choice((G1, W2, G2)), .4, .8); w = R.uniform(.6, 2.); k.box(o + u * ((i + R.uniform(.3, .7)) - nu / 2) * su + v * ((j + R.uniform(.3, .7)) - nv / 2) * sv + n * (h + .35), (w, .4, R.uniform(.5, 1.6)), .08, B)
    X, Y, Z = V(1, 0, 0), V(0, 1, 0), V(0, 0, 1)
    for s in (-1, 1): skin(V(s * 36.4, 11, 0), Z, Y, X * s, 9, 4, 9.1, 7.6)
    skin(V(0, 28.3, 0), X, Z, Y, 8, 9, 9., 9.1); skin(V(0, -6.1, 0), X, Z, -Y, 8, 9, 9., 9.1); skin(V(0, 11, -42.2), X, Y, -Z, 8, 4, 9., 7.6)
    for s in (-1, 1):  # corner beams, tanks and pipes along the sides
        for y in (-5.6, 27.6): k.use(PAINT, G1, .4, .8); k.box((s * 36.4, y, 0), (.9, .9, 42.2), .15)
        for i in range(5): z = -30 + i * 14; k.use(CRINKLE, (.76, .76, .74) if i % 2 else (.60, .44, .16), .0 if i % 2 else .8, .9); k.lathe([(0, -4.6), (1.3, -4.3), (1.9, -3.4), (1.9, 3.4), (1.3, 4.3), (0, 4.6)], 20, (s * 39.4, 2.2, z), axis((0, 0, 1))); k.use(PLATE, G2, .6, .8); [k.box((s * 38, 2.2, z + e), (1.6, .3, .25), .05) for e in (-2.4, 2.4)]
        k.use(PLATE, W2, .8, .6); [k.pipe([(s * 37.7, y, -40), (s * 37.7, y, -8 + y), (s * 37.7, y + 1.2, -6 + y), (s * 37.7, y + 1.2, 40)], .22, 8, 1.) for y in (17.6, 18.3)]
    # the mouth: a thick frame with numbers, stripes and lamps
    k.use(PAINT, WH, 0, .85); k.box((0, 24.6, 43), (37.4, 3.0, 2.2), .35); k.box((0, -2.6, 43), (37.4, 2.4, 2.2), .35); [k.box((s * 34.4, 11, 43), (3.0, 11.4, 2.2), .35) for s in (-1, 1)]
    # its face: plates with gaps between them, bolts, hatches, grab rails, scuffed stripes
    R2 = random.Random(8); k.use(PAINT, G3, .2, .9); k.box((0, 24.6, 45.2), (37.0, 2.7, .03), .01); k.box((0, -2.6, 45.2), (37.0, 2.1, .03), .01); [k.box((s * 34.4, 11, 45.2), (2.7, 11.1, .03), .01) for s in (-1, 1)]
    def plate(x, y, w, h, lay=CRINKLE, col=WH, m=0.):
        k.use(lay, shade(col, R2), m, .9); k.box((x, y, 45.27), (w - .07, h - .07, .07), .035); k.use(PLATE, G1, .8, .5)
        if min(w, h) > .8: [k.box((x + a * (w - .3), y + b * (h - .3), 45.35), (.07, .07, .03), .015) for a in (-1, 1) for b in (-1, 1)]
    for i in range(12):
        x = -33.92 + i * 6.167; plate(x, 25.15, 3.08, 2.1, PAINT); plate(x, 22.53, 3.08, .5, PLATE, G1, .6)
        for j in (0, 1): plate(x - 1.54 + j * 3.08, -1.55, 1.54, 1.0, PLATE if (i + j) % 5 == 2 else PAINT, W2 if (i + j) % 5 == 2 else WH, .5 if (i + j) % 5 == 2 else 0.)
        for j in range(6): k.use(PAINT, YEL if j % 2 else BLK, 0, .9); k.box((x - 2.57 + j * 1.028, -3.7, 45.28), (.49, .75, .07), .02)
    for s in (-1, 1):
        for i in range(6): y = 1.55 + i * 3.6; plate(s * 35.4, y, 1.6, 1.75, PAINT, W2 if i == 2 else WH); plate(s * 32.85, y, .85, 1.75, PLATE, G1 if i % 2 else W2, .6)
        k.use(PLATE, G2, .5, .8); [k.box((s * 35.4, 8.75 + e * .5, 45.42), (1.1, .12, .1), .03) for e in range(-2, 3)]; k.use(PAINT, YEL, .1, .8); [k.rod((s * 36.6, 1 + i * .8, 45.65), (s * 37.3, 1 + i * .8, 45.65), .05) for i in range(27)]; [k.rod((s * x, .6, 45.65), (s * x, 22.4, 45.65), .06) for x in (36.6, 37.3)]
        k.use(PLATE, G2, .8, .7); k.pipe([(s * 34.0, -.4, 45.5), (s * 34.0, 21.9, 45.5)], .13, 8, .3)
    k.use(PAINT, G3, 0, .8); k.text('BAY 01', 3.0, (-22, 25.15, 45.36), I3, 'ExtraBold'); k.text('LOW PASS STATION', 2.0, (15, 25.15, 45.36), I3); k.use(PAINT, ORG, 0, .8); k.box((0, 21.9, 44.6), (31.4, .22, .7), .05); [k.box((s * 31.6, 11, 44.6), (.22, 10.8, .7), .05) for s in (-1, 1)]
    for s in (-1, 1):
        for i in range(6): lamp(k, (s * 34.0, 1.5 + i * 3.8, 45.65), (1, .55, .15), 12.)
        lamp(k, (s * 36.6, 28.2, 44.4), (1, .1, .06) if s < 0 else (.1, 1, .3), 40., .4)
    for i in range(9): z = 49 + i * 5; k.use(PLATE, G2, .7, .7); [k.box((s * 13, -3.4, z), (.35, .3, 1.), .06) for s in (-1, 1)]; [lamp(k, (s * 13, -3.0, z), (.45, .85, 1.), 25., .16) for s in (-1, 1)]
    k.use(PAINT, W2, .3, .8); [k.truss((s * 13, -4.6, 44), (s * 13, -4.6, 92), .9, 16, .12, .06) for s in (-1, 1)]
    # ---- the tower: modules stacked between nodes
    k.use(PLATE, G1, .3, .9); k.lathe([(17, 28), (15, 33), (9, 36)], 28, (0, 0, Z0)); y = 36
    for r, L, col in ((11.5, 26, WH), (12.5, 24, W2), (9.5, 9, WH), (9.5, 9, WH), (11.5, 28, WH), (13, 26, WH), (10.5, 24, W2), (11.5, 22, WH)):
        if y > 90 and y < 118: k.use(RIVET, W2, .8, .7); k.lathe([(8.6, y), (8.6, y + L)], 28, (0, 0, Z0)); [k.lathe([(8.6, y + e), (9.4, y + e), (9.4, y + e + .7), (8.6, y + e + .7)], 28, (0, 0, Z0)) for e in (.6, 4., 7.4)]
        else: module(k, (0, y, Z0), (0, 1, 0), r, L, R, col)
        y += L; k.use(PLATE, G2, .7, .7); k.lathe([(6.5, y - .4), (7.4, y - .2), (7.4, y + .9), (6.5, y + 1.1)], 24, (0, 0, Z0)); y += .7
    top = y
    # side modules with docking ports, at two heights
    for h, ds in ((84, ((1, 0, 0), (-1, 0, 0), (0, 0, -1))), (152, ((1, 0, 0), (-1, 0, 0), (0, 0, 1), (0, 0, -1)))):
        for d in ds: D = V(*d); c = V(0, h, Z0) + D * 9; module(k, c, d, 5.2, 22, R, R.choice((WH, W2)), seg=22); e = c + D * 22; A = axis(d); k.use(PLATE, G2, .7, .6); k.lathe([(2.9, 0), (2.9, 1.2), (3.4, 1.3), (3.4, 2.0), (2.5, 2.0), (2.5, .6), (0, .6)], 22, e, A); k.use(PLATE, W2, .9, .5); [k.lathe([(.16, 1.9), (.16, 2.6), (0, 2.7)], 6, e + A @ V(cos(a) * 3., 0, sin(a) * 3.), A) for a in np.arange(6) * pi / 3]; lamp(k, e + V(0, 3.6, 0) + D * 1.6, (1, 1, .9), 20., .22)
    # cupola: a ring of slanted windows looking down at the Earth, on the front
    for i in range(12): a0, a1 = i / 12 * 2 * pi, (i + 1) / 12 * 2 * pi; A = axis((0, 0, 1)); c = V(0, 58, Z0 + 12.2); g = lambda r, y, a: c + A @ V(cos(a) * r, y, sin(a) * r); k.use(PLATE, (.9, .75, .5), 0, .2, 1.1); k.quad(g(4.6, 1.2, a0 + .05), g(3.1, 3.4, a0 + .06), g(3.1, 3.4, a1 - .06), g(4.6, 1.2, a1 - .05)); k.use(PLATE, G2, .5, .6); k.rod(g(4.8, 1.1, a0), g(3.1, 3.6, a0), .2, 6)
    A = axis((0, 0, 1)); k.use(PLATE, W2, .2, .7); k.lathe([(4.9, -1.5), (4.9, 1.2)], 24, (0, 58, Z0 + 12.2), A); k.lathe([(3.2, 3.4), (3.2, 3.75), (2.7, 3.75), (2.7, 3.5)], 24, (0, 58, Z0 + 12.2), A); k.use(PLATE, (.9, .75, .5), 0, .2, 1.1); k.lathe([(2.7, 3.5), (0, 3.6)], 24, (0, 58, Z0 + 12.2), A)
    # mast with dishes and whips
    k.use(PAINT, W2, .3, .8); k.truss((0, top, Z0), (0, top + 46, Z0), 1.2, 15, .14, .07); [k.rod((x, top + 20, Z0 + z), (x * 3, top + 62, Z0 + z * 3), .06, 5) for x, z in ((1.2, 1.2), (-1.2, 1.2), (1.2, -1.2), (-1.2, -1.2))]; dish(k, (9, top + 6, Z0 + 4), (.7, .5, .6), 6.5); dish(k, (-8, top + 12, Z0 - 3), (-.8, .5, -.3), 4.8); dish(k, (3, top + 30, Z0 + 3), (.2, .4, 1), 3.2); k.use(PLATE, G2, .6, .8); k.rod((1, top + 4, Z0), (9, top + 5, Z0 + 4), .3, 8); k.rod((-1, top + 9, Z0), (-8, top + 11, Z0 - 3), .3, 8); lamp(k, (0, top + 47, Z0), (1, .12, .06), 60., .5)
    # ---- the long truss with solar wings and radiators
    ty = 206; k.use(PAINT, W2, .3, .8)
    for s in (-1, 1):
        k.lv = 0; k.use(PAINT, W2, .3, .8); k.truss((s * 10, ty, Z0), (s * 104, ty, Z0), 2.1, 26, .20, .10); k.use(PLATE, G1, .6, .7); [k.lathe([(0, -1.6), (3.1, -1.6), (3.4, -1.), (3.4, 1.), (3.1, 1.6), (0, 1.6)], 24, (s * x, ty, Z0), axis((1, 0, 0))) for x in (44, 98)]
        for i in range(7): k.use(R.choice((CRINKLE, PLATE)), R.choice((WH, W2, (.60, .44, .16))), 0, .9); k.box((s * (17 + i * 5.2 + (i > 4) * 14), ty + R.choice((-2.9, 2.9)), Z0 + R.uniform(-1, 1)), (1.7, .9, 1.5), .12)
        for j, x in enumerate((58, 86, 114, 142)):
            k.lv = max(0, j - 1) * 2
            if j == 2: k.use(PAINT, W2, .3, .8); k.truss((s * 104, ty, Z0), (s * 132, ty, Z0), 2.1, 8, .20, .10)
            if j == 3: k.use(PAINT, W2, .3, .8); k.truss((s * 132, ty, Z0), (s * 160, ty, Z0), 2.1, 8, .20, .10)
            for z in (-1, 1): wing(k, (s * x, ty, Z0 + z * 3), 1, z, 54, 22)
        k.lv = 0
        for j, x in enumerate((22, 33)):  # radiators: white folded panels hanging from the truss
            for i in range(7): y0 = ty - 3.4 - i * 4.3; o = .5 * (1 if i % 2 else -1); k.use(CORR, (.84, .85, .85), 0, .8); k.beam((s * x, y0, Z0 + o), (s * x, y0 - 4.1, Z0 - o), .09, 4.6, .03, V(0, 0, 1)) if False else k.box((s * x, y0 - 2.05, Z0), (4.6, 2.0, .07), .03, pitch(o * .42)); k.use(PLATE, W2, .7, .6); k.rod((s * x - 4.7, y0, Z0 + o * .9), (s * x + 4.7, y0, Z0 + o * .9), .13, 6)
    # ---- the gun that looks down on the city
    g = -4; k.use(PLATE, G2, .4, .8); k.lathe([(0, -6.2), (15, -6.2), (17, -9), (17, -15), (13, -21), (13, -44), (9, -48)][::-1], 28, (0, 0, g)); k.use(PLATE, W2, 0, .9); [k.lathe([(13, y - 5), (13.6, y - 4.7), (13.6, y + 4.7), (13, y + 5)], 5, (0, 0, g), I3, a + .05, a + pi / 3 - .05) for y in (-27.5, -38.5) for a in np.arange(6) * pi / 3]
    k.use(RIVET, W2, .8, .7); k.lathe([(5.2, -206), (5.2, -46)], 24, (0, 0, g)); k.use(PAINT, G1, .4, .8); [k.truss((cos(a) * 8.2, -48, g + sin(a) * 8.2), (cos(a) * 8.2, -206, g + sin(a) * 8.2), .5, 40, .10, .05) for a in np.arange(4) * pi / 2 + pi / 4]
    for i in range(9):
        y = -58 - i * 16.5; k.lv = 0 if i < 3 else min(6, (i - 3)); k.use(PLATE, G2, .6, .7); k.lathe([(5.2, y - 2.4), (10.6, y - 2.4), (11, y - 2), (11, y + 2), (10.6, y + 2.4), (5.2, y + 2.4)], 28, (0, 0, g)); k.use(FOIL, (.735, .60, .42), 1, .8); [k.lathe([(11.02, y + e - .3), (11.5, y + e - .3), (11.5, y + e + .3), (11.02, y + e + .3)], 28, (0, 0, g)) for e in (-1.2, 1.2)]; k.use(PLATE, (.40, .80, 1.), 0, 1, 6.); k.lathe([(11.1, y - .28), (11.25, y - .28), (11.25, y + .28), (11.1, y + .28)], 28, (0, 0, g))
    k.lv = 0; k.use(PLATE, G2, .5, .7); k.lathe([(5.2, -204), (12, -210), (14, -228), (12.6, -228), (10.6, -211), (4.6, -207)][::-1], 28, (0, 0, g)); k.use(PLATE, (.40, .80, 1.), 0, 1, 7.); k.lathe([(4.6, -208), (0, -208)], 24, (0, 0, g))
    for i in range(6):
        k.lv = i + 1; s = 1 if i % 2 else -1; q = i // 2; x, z = s * (22 + (q == 1) * 8), 24 - q * 22; k.use(PLATE, W2, .1, .9); k.lathe([(0, -6.2), (6.4, -6.2), (6.8, -7), (6.8, -11), (5.4, -12.5)][::-1], 24, (x, 0, z)); k.use(PLATE, G2, .6, .7); k.lathe([(5.4, -12.5), (3.2, -20), (2.6, -20), (2.4, -13), (0, -13)][::-1], 24, (x, 0, z)); k.use(PLATE, (.40, .80, 1.), 0, 1, 7.); k.lathe([(2.45, -16), (0, -16)][::1], 18, (x, 0, z))
    k.lv = 90; wheel(k, R); return k
def wheel(k, R):
    """a ring of forty-eight cabins on six spokes, centred on its own axis; the game turns it"""
    N = 48; r0, h, w = 128., 6.2, 7.2
    prof = [(r0 - w, -h * .55), (r0 - w * .7, -h), (r0 + w * .55, -h), (r0 + w, -h * .5), (r0 + w, h * .5), (r0 + w * .55, h), (r0 - w * .7, h), (r0 - w, h * .55), (r0 - w, -h * .55)]
    k.use(PLATE, W2, 0, .95); k.lathe(prof[::-1] if False else prof, 96)
    for i in range(N):
        a = i / N * 2 * pi; B = np.stack([V(-sin(a), 0, cos(a)), V(0, 1, 0), V(cos(a), 0, sin(a))], 1); B = B if np.linalg.det(B) > 0 else np.stack([-B[:, 0], B[:, 1], B[:, 2]], 1); at = lambda r, y=0., t=0.: V(cos(a) * r - sin(a) * t, y, sin(a) * r + cos(a) * t)
        k.use(PLATE, G1, .5, .7); k.box(at(r0, 0), (.45, h + .5, w + .5), .2, B); m = a + pi / N; C = np.stack([V(-sin(m), 0, cos(m)), V(0, 1, 0), V(cos(m), 0, sin(m))], 1); C = C if np.linalg.det(C) > 0 else np.stack([-C[:, 0], C[:, 1], C[:, 2]], 1); q = lambda r, y=0., t=0.: V(cos(m) * r - sin(m) * t, y, sin(m) * r + cos(m) * t)
        t = R.random(); k.use(CRINKLE if t < .2 else PLATE, (.60, .44, .16) if t < .08 else shade(WH, R), .8 if t < .08 else 0, .95)
        for s in (-1, 1): k.box(q(r0 - .6, s * (h + .12)), (6.9, .22, 3.7), .12, C)
        k.use(PLATE, shade(WH, R), 0, .95); [k.box(q(r0 + w + .12, y), (6.9, .85, .24), .12, C) for y in (-2.1, 2.1)]
        k.use(PLATE, G2, .6, .6); k.box(q(r0 + w + .02, 0), (6.9, 1.05, .1), .03, C)
        for j in range(5): lit = R.random() < .62; k.use(PLATE, (1, .83, .58) if lit else (.03, .04, .055), 0, .25, R.uniform(3, 6) if lit else 0); k.box(q(r0 + w + .12, 0, -5.4 + j * 2.7), (1.05, .62, .04), .02, C)
        k.use(R.choice((PLATE, RIVET)), R.choice((W2, G1)), .3, .8); k.box(q(r0 - w - .3, R.uniform(-1.5, 1.5), R.uniform(-3, 3)), (R.uniform(1, 3), R.uniform(.7, 1.6), .5), .1, C)
        if i % 4 == 0: k.use(PLATE, G2, .5, .7); lamp(k, q(r0 + .5, h + .6), (1, .85, .6), 14., .16)
    for i in range(6):
        a = i / 6 * 2 * pi; d = V(cos(a), 0, sin(a)); k.use(PAINT, W2, .3, .8); k.truss(d * 13, d * 121, 2.6, 26, .22, .11); k.use(PLATE, WH, 0, .9); k.rod(d * 12, d * 121, 1.45, 14); k.use(PLATE, G1, .6, .7); [k.lathe([(1.45, -.35), (1.8, -.3), (1.8, .3), (1.45, .35)], 14, d * r, axis(d)) for r in range(22, 120, 14)]
    k.use(PLATE, W2, .2, .8); k.lathe([(9.6, -4.4), (13, -4.4), (14, -3.4), (14, 3.4), (13, 4.4), (9.6, 4.4), (9.6, -4.4)][::1], 40)
    return k
