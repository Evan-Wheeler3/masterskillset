"""The inside of the bay: 60 m wide, 80 m deep, 22 m high. The jet stands on the turntable at the origin."""
from kit import *
import random
W1, W2, G1, G2, G3, YEL, BLK, RED = (.70, .72, .73), (.55, .57, .59), (.36, .38, .41), (.23, .245, .27), (.12, .125, .135), (.86, .60, .07), (.055, .055, .06), (.55, .09, .06)
LIGHTS = []  # position, size, direction, colour, watts
def light(p, size, d, c, w): LIGHTS.append((p, size, d, c, w))
def chevrons(k, a, b, width, n, normal, along=None):
    """hazard stripes on a strip from a to b"""
    a, b = map(lambda q: np.asarray(q, float), (a, b)); d = (b - a) / n; w = np.cross(normal, unit(d)) * width / 2; o = np.asarray(normal) * .004; sl = unit(d) * width
    k.use(PAINT, YEL, 0, .8); k.quad(a - w + o, b - w + o, b + w + o, a + w + o); k.use(PAINT, BLK, 0, .9)
    for i in range(n): p = a + d * i + o * 2; q = p + d * .5; k.quad(p - w, q - w, q + w + (sl if i < n - 1 else 0), p + w + (sl if i < n - 1 else d * .5))
def build():
    k = Kit(); R = random.Random(7)
    # ---- floor: slabs, trenches with grating, the turntable
    k.use(FLOOR, (.47, .48, .49), 0, .36)
    for x0, x1 in ((-31, -20.6), (-19.4, 19.4), (20.6, 31)):
        n = 3 if x1 - x0 > 30 else 1
        for i in range(n):
            for j in range(8): a, b, z0, z1 = x0 + (x1 - x0) * i / n, x0 + (x1 - x0) * (i + 1) / n, -40 + j * 10.5, -29.5 + j * 10.5; g = .012; k.quad((a + g, 0, z1 - g), (b - g, 0, z1 - g), (b - g, 0, z0 + g), (a + g, 0, z0 + g))
    k.use(PLATE, BLK, 0, 1); k.quad((-31, -.03, 44), (31, -.03, 44), (31, -.03, -40), (-31, -.03, -40))
    for sx in (-1, 1):
        k.use(PLATE, G2, .8, .8); [k.box((sx * 20 + e * .58, -.05, 2), (.03, .06, 42), .01) for e in (-1, 1)]
        for i in range(168): k.box((sx * 20, -.03, -40 + i * .5 + .1), (.55, .03, .035), 0, skip=((1, -1), (0, 1), (0, -1)))
        for e in (-.28, .28): k.box((sx * 20 + e, -.03, 2), (.02, .028, 42), 0, skip=((1, -1),))
    k.use(DECK, (.44, .45, .47), .85, .85); k.lathe([(0, .05), (12.7, .05)][::-1], 72); k.use(PLATE, G2, .9, .6); k.lathe([(13.5, 0), (13.5, .07), (12.75, .07), (12.75, .02)][::1], 72)
    k.use(PAINT, YEL, 0, .7)
    for i in range(36): a, b = i / 36 * 2 * pi, (i + .55) / 36 * 2 * pi; k.lathe([(12.3, .058), (11.9, .058)], 3, a0=a, a1=b)
    for i in range(24): a = i / 24 * 2 * pi; k.use(PLATE, G1, .9, .6); k.lathe([(.09, .07), (.09, .10), (0, .10)], 6, (cos(a) * 13.12, 0, sin(a) * 13.12))
    # painted lines
    k.use(PAINT, (.80, .81, .80), 0, .7); [k.quad((x - .1, .006, 40), (x + .1, .006, 40), (x + .1, .006, 14.4), (x - .1, .006, 14.4)) for x in (-9, 9)]; k.use(PAINT, YEL, 0, .7)
    for i in range(9): z = 39 - i * 2.8; k.quad((-.16, .006, z), (.16, .006, z), (.16, .006, z - 1.7), (-.16, .006, z - 1.7))
    for sx in (-1, 1): chevrons(k, (sx * 18.6, .004, 40), (sx * 18.6, .004, -30), .42, 50, V(0, 1, 0))
    fl = np.stack([V(1, 0, 0), V(0, 0, -1), V(0, 1, 0)], 1); k.use(PAINT, (.82, .83, .82), 0, .7); k.text('01', 7, (0, .008, 24.5), fl, 'ExtraBold'); k.text('KEEP CLEAR', 1.15, (-13.8, .008, 19), fl); k.text('KEEP CLEAR', 1.15, (13.8, .008, 19), fl); k.text('FUEL', 1.1, (-24.6, .008, 8), fl); k.text('ARMAMENT', 1.1, (24.6, .008, -4.6), fl)
    for sx in (-1, 1):
        for i in range(12): k.use(PLATE, G3, .8, .7); z = 38 - i * 6.6; k.lathe([(.24, 0), (.22, .035), (.15, .035)], 12, (sx * 17.4, 0, z)); k.use(PLATE, (1, .86, .6), 0, 1, 5.); k.lathe([(.15, .03), (0, .03)], 12, (sx * 17.4, 0, z))
    # ---- the cradle that holds the jet: a scissor lift and three padded arms
    k.use(PAINT, YEL, 0, .8); k.box((0, .24, .6), (1.15, .13, 1.9), .04); k.box((0, 1.42, .6), (.95, .08, 1.7), .03)
    for x in (-.8, .8):
        for a, b in (((x, .36, -.9), (x, 1.36, 2.1)), ((x * .86, .36, 2.1), (x * .86, 1.36, -.9))): k.beam(a, b, .05, .10)
    k.use(PLATE, W1, 1, .35); [k.rod((x, .4, -.3), (x, 1.3, 1.0), .07, 10) for x in (-.4, .4)]; k.use(PLATE, G3, .5, .8); [k.rod((-.95, y, z), (.95, y, z), .05, 8, True) for y, z in ((.38, -.9), (.38, 2.1), (1.34, -.9), (1.34, 2.1), (.86, .6))]
    k.use(PAINT, BLK, 0, 1.2); [k.box((x, 1.60, z), (.34, .1, .42), .05) for x in (-.5, .5) for z in (-.6, 1.8)]
    # ---- side walls
    for sx in (-1, 1):
        X = lambda d: sx * (31 - d)
        k.use(PLATE, G3, 0, 1); k.quad(*[(X(-.4), y, z) for y, z in ((0, -40), (22, -40), (22, 44), (0, 44))][::-sx])
        for i in range(9):  # bays of nine metres between the ribs
            z0 = -39 + i * 9.1; zc = z0 + 4.55; far = i == 0
            # heavy kick panels
            for j in range(3): k.use(PAINT, G1, .1, .8); k.box((X(.14), .95, z0 + .95 + 1.35 + j * 2.62), (.16, .93, 1.24), .05); k.use(PLATE, G2, .8, .7); [k.lathe([(.05, 0), (.05, .03), (0, .03)], 6, (X(.30), y, z0 + 2.3 + j * 2.62 + e), np.stack([V(0, 1, 0), V(-sx, 0, 0), V(0, 0, 1)], 1)) for y in (.2, 1.7) for e in (-1.1, 1.1)]
            # wall panels in two rows, some set forward, some with vents
            for r, (y0, h) in enumerate(((2.05, 2.35), (4.55, 2.35), (9.3, 2.5), (11.95, 2.5))):
                for j in range(3):
                    z = z0 + 2.3 + j * 2.62; t = R.random(); d = .06 + .16 * (t > .7); col = W1 if r < 2 else W2; q = .93 + .1 * R.random(); col = tuple(c * q for c in col) if t > .05 else G1; k.use(PAINT, col, 0, .85); k.box((X(d / 2), y0 + h / 2, z), (d / 2 + .05, h / 2 - .035, 1.275), .035)
                    if t < .16: k.use(PLATE, G3, .4, .8); [k.box((X(d + .06), y0 + .5 + q * .2, z), (.05, .05, .8), .01, np.stack([V(cos(.5), sin(.5) , 0), V(-sin(.5), cos(.5), 0), V(0, 0, 1)], 1) if sx > 0 else np.stack([V(cos(.5), -sin(.5), 0), V(sin(.5), cos(.5), 0), V(0, 0, 1)], 1)) for q in range(8)]
                    elif .16 < t < .24: k.use(PLATE, G2, .3, .8); k.box((X(d + .14), y0 + 1.1, z), (.14, .5, .4), .03); k.use(PLATE, (.35, .9, .5) if t < .2 else (1, .6, .2), 0, 1, 4.); k.box((X(d + .29), y0 + 1.42, z - .2), (.01, .03, .06), 0); k.pipe([(X(d + .14), y0 + 1.6, z), (X(d + .14), y0 + h + .3, z)], .035, 6)
            k.use(CORR, (.50, .52, .54), .3, .9); k.quad(*[(X(.0), y, z) for y, z in ((14.5, z0), (21.6, z0), (21.6, z0 + 9.1), (14.5, z0 + 9.1))][::-sx])
        for i in range(10):  # ribs: columns with a knee into the roof
            z = -39 + i * 9.1; k.use(PAINT, G2, .15, .85); U = V(0, 0, 1); k.ibeam((X(.75), 0, z), (X(.75), 19.4, z), .42, .72, .06, V(sx, 0, 0)); k.ibeam((X(.95), 17.6, z), (X(5.2), 21.3, z), .36, .5, .05, V(0, 1, 0)); k.use(PLATE, G2, .5, .8); k.box((X(.75), .09, z), (.95, .09, .62), .03); k.box((X(.75), 7.05, z), (.80, .12, .50), .02); k.use(PLATE, G1, .9, .6); [k.lathe([(.07, .18), (.07, .25), (0, .25)], 6, (X(.75 + a), 0, z + b)) for a in (-.75, .75) for b in (-.48, .48)]
            chevrons(k, (X(1.47), .3, z), (X(1.47), 2.3, z), .8, 5, V(-sx, 0, 0))
            k.use(PLATE, G3, .5, .8); k.box((X(1.56), 3.6, z), (.07, .55, .14), .02); k.use(PLATE, (1, .80, .52), 0, 1, 9.); k.box((X(1.64), 3.6, z), (.02, .46, .07), .01); light((X(1.72), 3.6, z), (.15, .9), (-sx, 0, 0), (1, .74, .45), 90)
        # services: a tray of cables, three pipes, a conduit
        k.use(PLATE, G2, .7, .8); k.box((X(.55), 14.2, 2), (.35, .02, 41), 0); [k.box((X(.55 + e), 14.3, 2), (.015, .1, 41), 0) for e in (-.35, .35)]
        for c in range(6): k.use(PAINT, [(.05, .05, .055), (.06, .06, .07), (.45, .16, .05), (.05, .05, .055), (.07, .10, .22), (.05, .05, .05)][c], 0, 1.); y = lambda z, c=c: 14.27 + .02 * sin(z * .7 + c); k.pipe([(X(.28 + c * .1), y(z), z) for z in np.linspace(-38, 42, 24)], .045, 5, .4)
        for y, r, col, m in ((8.72, .16, W2, .8), (8.32, .10, RED, 0), (8.05, .07, YEL, 0)): k.use(PLATE if m else PAINT, col, m, .7); k.pipe([(X(.42), y, -39), (X(.42), y, 16.4), (X(.42), y - .0, 18), (X(.42), y, 43)], r, 10); k.use(PLATE, G3, .6, .8); [k.box((X(.36), y, -36 + q * 4.55), (.30, r + .035, .05), .01) for q in range(18)]
        # catwalk with grating, brackets and rails
        k.use(DECK, (.36, .37, .39), .8, 1.); k.box((X(2.45), 7.3, 1), (1.05, .035, 38), .01); k.use(PAINT, G2, .2, .8); [k.beam((X(q), 7.2, -37), (X(q), 7.2, 39), .05, .13) for q in (1.5, 3.45)]
        for i in range(9): z = -34.4 + i * 9.1; k.beam((X(.3), 5.6, z), (X(3.3), 7.1, z), .05, .07); k.box((X(1.9), 7.12, z), (1.6, .06, .05), .01)
        k.use(PAINT, YEL, 0, .8); k.rail([(X(3.42), 7.33, -37), (X(3.42), 7.33, 39)], 1.1, 1.52, .028)
        for i in range(8): z = -29.9 + i * 9.1; k.use(PLATE, G3, .5, .8); k.box((X(2.3), 7.06, z), (.09, .05, 1.3), .01); k.use(PLATE, (1, .90, .74), 0, 1, 10.); k.box((X(2.3), 7.0, z), (.06, .015, 1.24), 0); light((X(2.3), 6.95, z), (.2, 2.6), (0, -1, 0), (1, .84, .62), 170)
        # rails for the crane, and a round air duct with outlets
        k.use(PAINT, G2, .3, .8); k.ibeam((X(1.75), 16.7, -38), (X(1.75), 16.7, 40), .22, .38, .05); [k.box((X(1.2), 16.6, -39 + i * 9.1), (.7, .16, .2), .02) for i in range(10)]
        D = np.stack([V(1, 0, 0), V(0, 0, 1), V(0, -1, 0)], 1); k.use(RIVET, (.66, .67, .68), .9, .8); k.lathe([(.85, 0), (.85, 78)], 20, (X(8.3), 19.2, -37), D)
        for i in range(14): k.use(RIVET, (.60, .61, .62), .9, .7); k.lathe([(.85, 0), (.90, .0), (.90, .12), (.85, .12)], 20, (X(8.3), 19.2, -36 + i * 5.7), D); k.use(PLATE, G2, .6, .8); [k.rod((X(8.3 + e), 19.4, -35.94 + i * 5.7), (X(8.3 + e), 21.9, -35.94 + i * 5.7), .02, 5) for e in (-.88, .88)]
        for i in range(6): k.use(RIVET, (.60, .61, .62), .9, .8); k.box((X(8.3), 18.25, -29 + i * 13), (.4, .28, .7), .03); k.use(PLATE, BLK, 0, 1); [k.box((X(8.3) + e * .11, 17.96, -29 + i * 13), (.012, .03, .64), 0) for e in range(-3, 4)]
    # ---- roof: ribbed deck, lattice girders, rows of flat lamps
    k.use(CORR, (.40, .42, .44), .3, 1.); [k.quad((-31, 21.95, -40 + j * 14), (31, 21.95, -40 + j * 14), (31, 21.95, -26 + j * 14), (-31, 21.95, -26 + j * 14)) for j in range(6)]
    for i in range(10): z = -39 + i * 9.1; k.use(PAINT, G2, .2, .85); k.truss((-26.5, 20.6, z), (26.5, 20.6, z), .62, 18, .085, .04)
    k.use(PAINT, G2, .2, .85); [k.ibeam((x, 21.55, -39), (x, 21.55, 43), .16, .26, .035) for x in (-24, -18, -12, -6, 0, 6, 12, 18, 24)]
    for i in range(8):
        for x in (-16.5, -5.5, 5.5, 16.5):
            z = -34.4 + i * 9.1; k.use(PLATE, G3, .4, .8); k.box((x, 19.72, z), (.62, .10, 1.9), .03); [k.box((x, 19.90, z + e), (.5, .10, .04), .01) for e in np.linspace(-1.6, 1.6, 9)]; k.use(PLATE, (.93, .97, 1.), 0, 1, 14.); [k.box((x + e, 19.61, z), (.24, .02, 1.78), .005) for e in (-.29, .29)]; k.use(PLATE, G2, .6, .8); [k.rod((x, 19.9, z + e), (x, 21.6, z + e), .018, 5) for e in (-1.5, 1.5)]; light((x, 19.55, z), (1.1, 3.6), (0, -1, 0), (.90, .95, 1.), 1150 if abs(x) < 10 and 2 <= i <= 5 else 330)
    # ---- travelling crane
    zc = -22; k.use(PAINT, YEL, 0, .8); [k.box((0, 17.55, zc + e), (28.6, .55, .26), .04) for e in (-1.2, 1.2)]; [k.box((s * 28.6, 17.35, zc), (.55, .34, 2.0), .05) for s in (-1, 1)]; k.use(PAINT, G2, .2, .8); k.box((-9, 18.45, zc), (1.5, .4, 1.5), .06); k.use(PLATE, G1, .7, .7); k.lathe([(0, -1.1), (.42, -1.1), (.42, 1.1), (0, 1.1)], 18, (-9, 19.2, zc), np.stack([V(0, 1, 0), V(1, 0, 0), V(0, 0, -1)], 1)); [k.rod((-9 + e, 18.4, zc), (-9 + e * .5, 13.2, zc), .025, 5) for e in (-.3, .3)]; k.use(PAINT, YEL, 0, .8); k.box((-9, 12.9, zc), (.35, .38, .22), .06); k.use(PLATE, G2, .9, .6); k.pipe([(-9, 12.6, zc), (-9, 12.2, zc), (-8.72, 11.92, zc), (-9, 11.66, zc), (-9.26, 11.9, zc)], .07, 8, .2)
    k.use(PAINT, BLK, 0, .9); k.text('SWL 40 T', .62, (6, 17.55, zc + 1.47), I3)
    # ---- back wall: blast door, control room, screens
    zb = -37.6; k.use(PLATE, G3, 0, 1); k.quad((-31, 0, zb - .5), (31, 0, zb - .5), (31, 22, zb - .5), (-31, 22, zb - .5))
    for i in range(-1, 2, 2):
        for a in range(5):
            for r, (y0, h) in enumerate(((0, 2.9), (2.9, 2.9), (5.8, 3.4), (9.2, 3.0), (12.2, 3.2), (15.4, 3.2), (18.6, 3.3))):
                x = i * (10.6 + a * 4.05); t = R.random()
                if r in (4, 5) and a < 2: continue
                k.use(PAINT, G1 if r == 0 else W2 if r > 3 else tuple(c * (.94 + .08 * t) for c in W1), 0, .85); k.box((x, y0 + h / 2, zb - .1 + .08 * (t > .6)), (1.98, h / 2 - .04, .2), .04)
    k.use(PAINT, G2, .2, .8); [k.box((s * 8.4, 5.6, zb + .35), (.55, 5.6, .7), .08) for s in (-1, 1)]; k.box((0, 11.5, zb + .35), (8.95, .55, .7), .08)
    for s in (-1, 1): chevrons(k, (s * 8.4, .2, zb + 1.06), (s * 8.4, 10.8, zb + 1.06), .7, 16, V(0, 0, 1))
    for s in (-1, 1):  # the two leaves, with raised ribs and locking bars
        k.use(PLATE, G1, .4, .75); k.box((s * 3.93, 5.45, zb - .1), (3.9, 5.45, .25), .05)
        for y in (1.3, 4.0, 6.7, 9.4): k.use(PLATE, W2, .4, .7); k.box((s * 3.95, y, zb + .24), (3.4, .95, .14), .10)
        k.use(PLATE, G2, .9, .6); [k.box((s * .75, y, zb + .30), (.65, .16, .16), .04) for y in (2.65, 5.35, 8.05)]
    k.use(PAINT, (.82, .83, .82), 0, .7); k.text('BAY 01', 1.5, (0, 6.7, zb + .39), I3, 'ExtraBold'); k.use(PAINT, RED, 0, .7); k.text('PRESSURE DOOR', .5, (0, 4.0, zb + .39), I3)
    for s in (-1, 1): k.use(PLATE, (1, .25, .12), 0, 1, 6.); k.lathe([(.16, 0), (.16, .22), (.08, .3), (0, .3)], 12, (s * 8.4, 11.2, zb + 1.1)); light((s * 8.4, 11.6, zb + 1.5), (.3, .3), (0, 0, 1), (1, .2, .1), 40)
    # control room behind slanted windows
    y0, y1 = 12.35, 16.3; k.use(PAINT, G2, .2, .8); k.box((0, y0 - .25, zb + .7), (16.6, .25, 1.4), .06); k.box((0, y1 + .2, zb + .9), (16.6, .22, 1.6), .06); [k.box((s * 16.4, 14.3, zb + .6), (.2, 2., 1.2), .05) for s in (-1, 1)]
    k.use(PAINT, (.52, .45, .36), 0, 1); k.quad((-16.2, y0, zb - .4), (16.2, y0, zb - .4), (16.2, y1, zb - .4), (-16.2, y1, zb - .4)); k.use(PLATE, (1, .84, .62), 0, 1, 7.); [k.box((x, y1 - .08, zb + .1), (1.4, .03, .12), 0) for x in range(-14, 15, 4)]; light((0, y1 - .2, zb + .3), (31, .5), (0, -.8, .6), (1, .82, .58), 900)
    for i in range(9): x = -14.4 + i * 3.6; k.use(PAINT, G3, .2, .8); k.beam((x + 1.8, y0, zb + 2.0), (x + 1.8, y1, zb + 1.3), .09, .09); k.use(PLATE, G2, 0, .8); k.box((x, y0 + .55, zb + .2), (1.3, .5, .35), .04); k.use(PLATE, [(.25, .65, 1.), (.3, .9, .7), (1, .62, .25)][i % 3], 0, 1, 2.6); k.box((x + R.uniform(-.4, .4), y0 + 1.35, zb + .1), (.62, .34, .02), .01)
    for s in (-1, 1):  # big status boards
        k.use(PLATE, G3, .3, .7); k.box((s * 22.5, 14.9, zb + .22), (3.9, 2.3, .14), .05); k.use(PLATE, (.05, .16, .24), 0, 1, 1.2); k.box((s * 22.5, 14.9, zb + .37), (3.7, 2.1, .01), 0); k.use(PLATE, (.35, .8, 1.), 0, 1, 3.); k.text('BAY 01' if s < 0 else 'ORBIT', .62, (s * 22.5 - 1.8, 16.2, zb + .39), I3)
        for r in range(6): k.use(PLATE, [(.35, .8, 1.), (.4, 1., .7), (1., .7, .3)][r % 3], 0, 1, 2.4); w = R.uniform(.8, 2.6); k.box((s * 22.5 - 3.3 + w, 15.4 - r * .42, zb + .385), (w, .08, .005), 0)
        light((s * 22.5, 14.9, zb + .8), (7, 4), (0, 0, 1), (.4, .75, 1.), 120)
        # door for people, with a lamp
        k.use(PAINT, G2, .2, .8); k.box((s * 13, 1.35, zb + .2), (.85, 1.4, .16), .04); k.use(PLATE, W1, .1, .7); k.box((s * 13, 1.3, zb + .3), (.68, 1.24, .1), .06); k.use(PLATE, (1, .82, .56), 0, 1, 8.); k.box((s * 13, 3.05, zb + .4), (.6, .05, .08), .01); light((s * 13, 2.95, zb + .7), (1.2, .2), (0, -1, .3), (1, .8, .5), 80)
    # ---- the open side: a deep steel gate with a band of light that holds the air in
    for s in (-1, 1): k.use(PLATE, G2, .5, .75); k.box((s * 30.1, 11, 42.4), (1.3, 11, 1.5), .15); k.use(PLATE, (.42, .80, 1.), 0, 1, 9.); k.box((s * 28.77, 10.7, 42.4), (.03, 10.3, .12), .01); chevrons(k, (s * 30.1, .3, 40.88), (s * 30.1, 21, 40.88), 1.5, 22, V(0, 0, -1)); light((s * 28.6, 10.7, 42.4), (.4, 20), (-s, 0, 0), (.40, .78, 1.), 420)
    k.use(PLATE, G2, .5, .75); k.box((0, 21, 42.4), (31, 1., 1.5), .15); k.use(PLATE, (.42, .80, 1.), 0, 1, 9.); k.box((0, 19.97, 42.4), (28.6, .03, .12), .01); chevrons(k, (-28, 20.9, 40.88), (28, 20.9, 40.88), 1.1, 60, V(0, 0, -1)); k.use(PLATE, G2, .7, .7); k.box((0, .03, 42.4), (29, .06, 1.2), .02); k.use(PLATE, (.42, .80, 1.), 0, 1, 9.); k.box((0, .1, 42.4), (28.6, .02, .08), 0); light((0, 19.9, 42.4), (57, .4), (0, -1, 0), (.40, .78, 1.), 700)
    # ---- fuel: two lying tanks with straps, valves and hoses on the left
    A = np.stack([V(1, 0, 0), V(0, 0, 1), V(0, -1, 0)], 1)
    for i, z in enumerate((1.5, 9.5)):
        k.use(PAINT, (.74, .75, .74), 0, .7); k.lathe([(0, -.55), (.7, -.45), (1.15, -.15), (1.3, .3), (1.3, 6.2), (1.15, 6.65), (.7, 6.95), (0, 7.05)], 28, (-26.8, 1.95, z), A); k.use(PLATE, G2, .5, .8)
        for e in (1.2, 5.2): k.lathe([(1.31, e), (1.35, e), (1.35, e + .16), (1.31, e + .16)], 28, (-26.8, 1.95, z), A); k.box((-26.8, .5, z + e), (1.2, .5, .16), .03)
        k.use(PAINT, RED, 0, .8); k.lathe([(1.312, 3.0), (1.312, 3.35)], 28, (-26.8, 1.95, z), A); k.use(PLATE, W2, .9, .5); k.pipe([(-25.5, .9, z + 6), (-24.9, .9, z + 6), (-24.9, .35, z + 6), (-24.9, .35, z + 8)], .09, 8); k.use(PAINT, RED, 0, .8); k.lathe([(.05, 0), (.24, .02), (.24, .06), (.05, .08)], 14, (-24.9, 1.1, z + 6)); k.rod((-24.9, .9, z + 6), (-24.9, 1.12, z + 6), .03, 6)
    k.use(PAINT, BLK, 0, 1.1); k.pipe([(-24.9, .35, 10), (-23.6, .12, 11), (-22.6, .1, 9), (-23.4, .1, 7), (-22.0, .1, 5.2), (-20.9, .1, 6.8)], .075, 8, .9)
    # ---- missiles on racks on the right
    for i, z in enumerate((-10, -5.2)):
        k.use(PAINT, G1, .2, .8)
        for e in (-1.6, 1.6): [k.beam((26.4 + a, .1, z + e), (26.4 + a, 2.7, z + e), .05) for a in (-.9, .9)]; [k.beam((25.4, y, z + e), (27.4, y, z + e), .05) for y in (.5, 1.3, 2.1)]
        for y in (.72, 1.52, 2.32):
            for x in (25.85, 26.4, 26.95): k.use(PAINT, (.78, .79, .78), 0, .6); k.lathe([(0, -2.15), (.05, -2.05), (.12, -1.75), (.15, -1.4), (.15, 1.75), (.11, 1.85), (0, 1.85)], 12, (x, y, z), A); k.use(PAINT, YEL, 0, .7); k.lathe([(.153, -1.0), (.153, -.9)], 12, (x, y, z), A); k.use(PAINT, G2, 0, .8); [k.box((x + cos(q) * .24, y + sin(q) * .24, z + 1.45), (.12, .008, .2), 0, np.stack([V(cos(q), sin(q), 0), V(-sin(q), cos(q), 0), V(0, 0, 1)], 1)) for q in (pi / 4, 3 * pi / 4, 5 * pi / 4, 7 * pi / 4)]
    # ---- shipping containers and cases at the back
    for x, y, z, col, a in ((-24.6, 0, -29.5, (.62, .16, .08), 0), (-24.6, 2.62, -29.8, (.20, .30, .42), .05), (24.6, 0, -30, (.24, .33, .28), 0), (15.6, 0, -34.4, (.52, .54, .56), pi / 2)):
        M = yaw(a); k.use(CORR, col, .1, .9); c = V(x, y + 1.3, z); k.box(c, (1.2, 1.2, 3.0), .02, M); k.use(PAINT, tuple(q * .8 for q in col), .1, .9); [k.box(c + M @ V(p * 1.2, q * 1.24, 0), (.08, .08, 3.05), .02, M) for p in (-1, 1) for q in (-1, 1)]; [k.box(c + M @ V(p * 1.2, 0, q * 3.0), (.09, 1.3, .09), .02, M) for p in (-1, 1) for q in (-1, 1)]; [k.box(c + M @ V(0, p * 1.24, q * 3.0), (1.2, .08, .08), .02, M) for p in (-1, 1) for q in (-1, 1)]; k.use(PLATE, G2, .9, .7); [k.rod(c + M @ V(p, -1.1, 3.07), c + M @ V(p, 1.1, 3.07), .025, 6) for p in (-.7, -.25, .25, .7)]
    # stair to the catwalk, back left
    k.use(PAINT, G2, .2, .8); [k.beam((-26.4 + e, .1, -14), (-26.4 + e, 7.3, -23.4), .04, .16) for e in (-.55, .55)]; k.use(DECK, (.36, .37, .39), .8, 1.); [k.box((-26.4, .35 + i * .30, -14.35 - i * .392), (.52, .02, .15), 0) for i in range(24)]; k.use(PAINT, YEL, 0, .8)
    for e in (-.58, .58): k.rod((-26.4 + e, 1.2, -14), (-26.4 + e, 8.4, -23.4), .028, 6); [k.rod((-26.4 + e, .1 + 7.2 * q, -14 - 9.4 * q), (-26.4 + e, 1.2 + 7.2 * q, -14 - 9.4 * q), .024, 5) for q in np.linspace(0, 1, 8)]
    # light from the Earth below, through the open side
    light((0, 6, 47), (58, 14), (0, .35, -1), (.35, .58, 1.), 2600)
    for x, z in ((-12, 9), (12, 9), (-12, -12), (12, -12)): light((x, 18.5, z), (.6, .6), (-x, -17, -z), (1, .95, .86), 1500)
    return k
# scanned props: name, how many triangles to keep, places (x, y, z, turn)
PROPS = [('tool_cart', 2600, [(9.5, 0, 6.5, .6), (-9.8, 0, -7.2, 2.4), (22.6, 0, 12, -1.5)]), ('metal_tool_chest', 1500, [(22.2, 0, 14.4, -1.57), (22.2, .66, 14.4, -1.57), (22.2, 0, 15.2, -1.57), (22.2, 0, 16.0, -1.57)]), ('steel_frame_shelves_01', 1400, [(28.6, 0, 20 + i * 1.2, -1.57) for i in range(6)] + [(-28.6, 0, -8 + i * 1.2, 1.57) for i in range(5)]), ('portable_welding_cart', 2400, [(-22.8, 0, -4, .9), (11.4, 0, -13.6, -2.4)]),
         ('barrel_03', 420, [(-22.6 - (i % 3) * .7, 0, 21 + (i // 3) * .72, i * 1.3) for i in range(8)] + [(21.9, 0, -22.4, .3), (22.7, 0, -22.7, 2)]), ('ladder_sectioned_01', 1500, [(10.8, 0, -6.4, 1.1)]), ('industrial_storage_cart', 2200, [(-13.6, 0, 6.0, .4), (22.8, 0, 3.5, 1.57), (-16.2, 0, -33.6, .1)]), ('utility_box_02', 900, [(29.3, 0, 9.1, -1.57), (-29.3, 0, 27.4, 1.57), (18.6, 0, -36.6, 0)]),
         ('hand_truck', 1300, [(21.6, 0, -18.6, 1.9), (-21.8, 0, -25, -.7)]), ('metal_office_desk', 1200, [(27.9, 0, 30.6, -1.57), (-28.0, 0, 33, 1.57)]), ('industrial_pastic_container', 700, [(28.5, .55 + .72 * (i // 3 % 2), 20.2 + i * .83, 1.6 + i % 3 * .1) for i in range(6)] + [(-22.6, 0, -29 + i * .7, .2 * i) for i in range(3)]), ('power_box_01', 900, [(-30.6, 2.6, 5.2, 1.57), (30.6, 2.6, -14, -1.57), (-30.6, 2.6, -22, 1.57)])]
