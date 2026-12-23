#!/usr/bin/env python3
"""The Colosseum round the arena: the building, its baked light, and where its people sit. Run after armory.py, people.py and crowd_sound.py.

  python3 scripts/download_assets.py --res 2k $(python3 web/arena/colosseum.py --assets)
  python3 scripts/download_assets.py --res 4k --id kloofendal_48d_partly_cloudy_puresky
  python3 web/arena/colosseum.py           # --quick bakes small and rough; --shapes only draws pictures; --seats only seats the people; --export keeps the baked light; --tunnel bakes only the tunnel

One bay is 18 degrees wide. The page repeats bays round the ring, and each copy has its own tile of baked light.
Writes colosseum.glb, lm_low/lm_high/lm_sand.webp, crowd.bin, sky.webp and stone textures to web/arena/build/.
"""
import json, math, random, sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ASSETS = ["marble_01", "sandstone_blocks_08", "lion_head", "horse_statue_01"]
if "--assets" in sys.argv: print(" ".join(f"--id {a}" for a in ASSETS)); sys.exit()
QUICK, SHAPES, SEATS_ONLY = "--quick" in sys.argv, "--shapes" in sys.argv, "--seats" in sys.argv
EXPORT, TUNNEL_ONLY = "--export" in sys.argv, "--tunnel" in sys.argv
sys.argv = sys.argv[:1]
sys.path[:0] = [str(HERE.parent / "storeroom"), str(HERE)]
import build as room  # noqa: E402
import bpy  # noqa: E402
import numpy as np  # noqa: E402
from mathutils import Matrix, Vector  # noqa: E402
from mathutils.bvhtree import BVHTree  # noqa: E402
from PIL import Image  # noqa: E402

from meshes import export  # noqa: E402
from poses import pose  # noqa: E402

r, OUT = room.r, HERE / "build"
room.OUT, SRC = OUT, HERE.parent.parent / "downloads" / "fighters"
bpy.ops.wm.read_factory_settings(use_empty=True)
rot = lambda deg, axis: Matrix.Rotation(math.radians(deg), 4, axis)
BAYS, DA = 20, math.radians(18)
R = 24.0                       # the arena wall
SUN_AZ, SUN_EL = 38.95, 57.0   # degrees; azimuth from +x towards -y, as the page counts it
SUN = Vector((math.cos(math.radians(SUN_EL)) * math.cos(math.radians(SUN_AZ)), -math.cos(math.radians(SUN_EL)) * math.sin(math.radians(SUN_AZ)), math.sin(math.radians(SUN_EL))))
COLOUR = {"sand": (.40, .29, .18), "stone": (.52, .42, .30), "marble": (.70, .63, .52), "red": (.36, .055, .03), "dark": (.012, .009, .007), "wood": (.16, .09, .045), "gold": (.75, .5, .15), "cloth": (.42, .025, .02), "purple": (.12, .02, .10), "bronze": (.16, .1, .05), "sail": (.75, .66, .5), "iron": (.05, .045, .04)}
MAT = {}
for n, c in COLOUR.items():
    m = MAT[n] = bpy.data.materials.new(n); m.use_nodes = True; b = m.node_tree.nodes["Principled BSDF"]; b.inputs["Base Color"].default_value = (*c, 1); b.inputs["Roughness"].default_value = 1; b.inputs["Specular IOR Level"].default_value = 0
NAMES = list(COLOUR)


class Mesh:
    """Quads in polar space: a = angle from the middle of the bay, d = distance from the middle of the arena, z = height."""
    def __init__(self): self.v, self.f, self.uv, self.m = [], [], [], []

    def at(self, a, d, z): return (d * math.sin(a), d * math.cos(a), z)

    def quad(self, pts, uvs, mat, polar=True):
        i = len(self.v); self.v += [self.at(*p) if polar else tuple(p) for p in pts]; self.f.append(tuple(range(i, i + len(pts)))); self.uv += uvs; self.m.append(NAMES.index(mat))

    def front(self, a0, a1, d, z0, z1, mat, n=1, back=False):
        """A wall that faces the middle of the arena."""
        for i in range(n):
            p, q = a0 + (a1 - a0) * i / n, a0 + (a1 - a0) * (i + 1) / n; c = [(p, d, z0), (q, d, z0), (q, d, z1), (p, d, z1)]; u = [(p * d, z0), (q * d, z0), (q * d, z1), (p * d, z1)]
            if back: c, u = c[::-1], u[::-1]
            self.quad(c, u, mat)

    def top(self, a0, a1, d0, d1, z, mat, n=1, under=False):
        for i in range(n):
            p, q = a0 + (a1 - a0) * i / n, a0 + (a1 - a0) * (i + 1) / n; c = [(p, d0, z), (q, d0, z), (q, d1, z), (p, d1, z)]; u = [(p * d0, d0), (q * d0, d0), (q * d1, d1), (p * d1, d1)]
            if under: c, u = c[::-1], u[::-1]
            self.quad(c, u, mat)

    def side(self, a, d0, d1, z0, z1, mat, left=True):
        c, u = [(a, d1, z0), (a, d0, z0), (a, d0, z1), (a, d1, z1)], [(d1, z0), (d0, z0), (d0, z1), (d1, z1)]
        if not left: c, u = c[::-1], u[::-1]
        self.quad(c, u, mat)

    def box(self, a0, a1, d0, d1, z0, z1, mat, n=1, sides=True, under=False, back=False, top=True):
        self.front(a0, a1, d0, z0, z1, mat, n)
        if top: self.top(a0, a1, d0, d1, z1, mat, n)
        if under: self.top(a0, a1, d0, d1, z0, mat, n, True)
        if back: self.front(a0, a1, d1, z0, z1, mat, n, True)
        if sides: self.side(a0, d0, d1, z0, z1, mat); self.side(a1, d0, d1, z0, z1, mat, False)

    def arch(self, a0, a1, d, z0, z1, mid, width, spring, deep, mat, inside, band=.0, n=10):
        """A wall with a round-headed opening, `deep` metres thick, and a raised band round the opening."""
        w = width / 2 / d; top = [(mid - w * math.cos(math.pi * i / n), spring + width / 2 * math.sin(math.pi * i / n)) for i in range(n + 1)]
        U = lambda p: (p[0] * d, p[1])
        self.front(a0, mid - w, d, z0, z1, mat); self.front(mid + w, a1, d, z0, z1, mat)
        for p, q in zip(top, top[1:]): self.quad([(p[0], d, p[1]), (q[0], d, q[1]), (q[0], d, z1), (p[0], d, z1)], [U(p), U(q), (q[0] * d, z1), (p[0] * d, z1)], mat)
        line = [(mid - w, z0), *top, (mid + w, z0)]; s = 0
        for p, q in zip(line, line[1:]):
            l = math.hypot((q[0] - p[0]) * d, q[1] - p[1]); self.quad([(p[0], d + deep, p[1]), (q[0], d + deep, q[1]), (q[0], d, q[1]), (p[0], d, p[1])], [(s, deep), (s + l, deep), (s + l, 0), (s, 0)], inside); s += l
        if band:
            big = [(mid + (p[0] - mid) * (1 + 2 * band / width), spring + (p[1] - spring) * (1 + 2 * band / width) if p[1] > spring else p[1]) for p in line]; e = d - .09
            for p, q, P, Q in zip(line, line[1:], big, big[1:]):
                self.quad([(p[0], e, p[1]), (q[0], e, q[1]), (Q[0], e, Q[1]), (P[0], e, P[1])], [U(p), U(q), U(Q), U(P)], "marble")
                self.quad([(P[0], e, P[1]), (Q[0], e, Q[1]), (Q[0], d, Q[1]), (P[0], d, P[1])], [(0, 0), (.3, 0), (.3, .1), (0, .1)], "marble")
                self.quad([(p[0], d, p[1]), (q[0], d, q[1]), (q[0], e, q[1]), (p[0], e, p[1])], [(0, 0), (.3, 0), (.3, .1), (0, .1)], "marble")

    def column(self, a, d, z0, z1, rad, mat="marble", sides=10, head="marble"):
        x, y, _ = self.at(a, d, 0)
        def drum(za, zb, ra, rb, m):
            for i in range(sides):
                p, q = 2 * math.pi * i / sides, 2 * math.pi * (i + 1) / sides
                self.quad([(x + ra * math.cos(p), y + ra * math.sin(p), za), (x + ra * math.cos(q), y + ra * math.sin(q), za), (x + rb * math.cos(q), y + rb * math.sin(q), zb), (x + rb * math.cos(p), y + rb * math.sin(p), zb)], [(p * rad, za), (q * rad, za), (q * rad, zb), (p * rad, zb)], m, False)
        h = rad * 1.25; w = h / d
        self.box(a - w, a + w, d - h, d + h, z0, z0 + .22, mat, back=True); drum(z0 + .22, z0 + .4, rad * 1.22, rad, mat)
        drum(z0 + .4, z1 - .62, rad, rad * .86, mat); drum(z1 - .62, z1 - .2, rad * .86, rad * 1.35, head); self.box(a - w * 1.1, a + w * 1.1, d - h * 1.1, d + h * 1.1, z1 - .2, z1, mat, under=True, back=True)

    def steps(self, a0, a1, d, z, rows, run, rise, mat, stairs=None, gap=()):
        """Rows of seats. Each has a lip that throws a line of shadow, as worn stone benches do."""
        for i in range(rows):
            for p, q in [(a0, a1)]:
                self.front(p, q, d + .06, z, z + rise - .1, mat, 4); self.front(p, q, d, z + rise - .1, z + rise, mat, 4); self.top(p, q, d, d + .06, z + rise - .1, mat, 4, True); self.top(p, q, d, d + run + .06, z + rise, mat, 4)
            for s in stairs or ():
                w = .55 / d; self.box(s - w, s + w, d - run * .5, d + .06, z, z + rise * .5, "marble", 1)
            z += rise; d += run
        return d, z

    def object(self, name):
        me = bpy.data.meshes.new(name); me.from_pydata(self.v, [], self.f); me.uv_layers.new(name="UVMap").data.foreach_set("uv", [c for t in self.uv for c in t])
        for n in NAMES: me.materials.append(MAT[n])
        me.polygons.foreach_set("material_index", self.m); me.validate(); o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o)
        import bmesh
        bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=.0005); bm.to_mesh(me); bm.free()
        for p in me.polygons: p.use_smooth = False
        print(name, "triangles", sum(len(p.vertices) - 2 for p in me.polygons)); return o


H = DA / 2; T = DA / 3           # half a bay; a third of one
P0, IMA_D, IMA_Z = 6.1, R + 3.3, 7.0  # podium height (20 feet); where the first tier starts
RUN = .70                      # depth of a row of seats; each tier is steeper than the one below


def podium(g, a0, a1, lots=3):
    g.box(a0, a1, R - .3, R + .2, 0, .3, "marble", 6, sides=False); g.box(a0, a1, R - .16, R + .2, .3, 1.15, "marble", 6, sides=False); g.box(a0, a1, R - .22, R + .2, 1.15, 1.3, "marble", 6, sides=False, under=True)
    g.front(a0, a1, R + .1, 1.3, P0 - .7, "red", 6)
    w = (a1 - a0) / lots
    for i in range(lots + 1):
        c = a0 + w * i; k = .3 / R; p, q = max(a0, c - k), min(a1, c + k); g.box(p, q, R - .07, R + .1, 1.3, P0 - .7, "marble", top=False); g.box(p, q, R - .14, R + .1, P0 - 1.1, P0 - .7, "marble", under=True); g.box(p, q, R - .14, R + .1, 1.3, 1.55, "marble")
    for i in range(lots):  # a raised frame inside each panel
        p, q = a0 + w * i + .5 / R, a0 + w * (i + 1) - .5 / R
        for x0, x1, z0, z1 in ((p, q, 1.6, 1.7), (p, q, P0 - 1.1, P0 - 1.0), (p, p + .1 / R, 1.7, P0 - 1.1), (q - .1 / R, q, 1.7, P0 - 1.1)): g.box(x0, x1, R + .04, R + .1, z0, z1, "gold")
    g.box(a0, a1, R - .36, R + .5, P0 - .7, P0 - .3, "marble", 6, sides=False, under=True); g.box(a0, a1, R - .2, R + .34, P0 - .3, P0 + .5, "marble", 6, sides=False, back=True)
    g.box(a0, a1, R - .26, R + .4, P0 + .5, P0 + .62, "marble", 6, sides=False, under=True, back=True)


def low_tier(g, a0, a1, stairs):
    g.top(a0, a1, R + .34, IMA_D, P0, "marble", 6); g.box(a0, a1, R + 1.9, R + 2.45, P0, P0 + .42, "marble", 6); g.box(a0, a1, R + 2.45, R + 2.55, P0, P0 + .85, "marble", 6, back=True)
    g.front(a0, a1, IMA_D, P0, IMA_Z, "marble", 6)
    return g.steps(a0, a1, IMA_D, IMA_Z, 8, RUN, .5, "stone", stairs)


# ---- Lower part of a bay: plain, with a gate, and with the emperor's box over the great gate
plain = Mesh(); podium(plain, -H, H); D1, Z1 = low_tier(plain, -H, H, [-H + .56 / IMA_D])

gate = Mesh(); GW, OPEN = 7.0, (4.4, 4.0)  # width of a gatehouse; width of its archway, and the height where the arch springs
W = GW / 2 / R
podium(gate, -H, -W, 1); podium(gate, W, H, 1); low_tier(gate, -H, H, [-H + .56 / IMA_D])


def gatehouse(g, front, wide, high, top):
    w = wide / 2 / front; g.arch(-w, w, front, 0, top, 0, high[0], high[1], 3.2, "marble", "stone", .34)
    g.front(-w, w, front + 3.2, 0, top, "dark"); g.top(-w, w, front, front + 3.2, .012, "dark")
    for s in (-1, 1): g.side(s * w, front, R + 3.5, 0, top, "marble", s < 0)
    g.top(-w, w, front, R + 3.5, top, "marble", 2); g.front(-w, w, R + 3.5, P0, top, "marble", 2, True)
    g.box(-w * 1.05, w * 1.05, front - .28, front + .3, top, top + .36, "marble", 2, under=True, back=True)
    ow = high[0] / 2 / front; zt = high[1] + high[0] / 2
    for i in range(-5, 6):  # portcullis
        x = ow * i / 5.6; e = high[1] + math.sqrt(max(0, 1 - (i / 5.6) ** 2)) * high[0] / 2; g.box(x - .045 / front, x + .045 / front, front + .9, front + 1.0, .05, e, "wood", back=True)
    for i in range(int(zt / .55)):
        z = .3 + i * .55; k = math.sqrt(max(0, 1 - ((z - high[1]) / (high[0] / 2)) ** 2)) if z > high[1] else 1; g.box(-ow * k, ow * k, front + .87, front + 1.03, z, z + .09, "wood", under=True, back=True)


GT = 7.4; gatehouse(gate, R - .5, GW, OPEN, GT)
w = GW / 2 / (R - .5)
for s in (-1, 1): gate.box(s * (w - .55 / R) - .62 / R, s * (w - .55 / R) + .62 / R, R - 1.62, R - .5, 0, .9, "marble"); gate.column(s * (w - .55 / R), R - 1.05, .9, GT, .42, sides=12)
for s in (-1, 1): gate.box(min(s * w * .66, s * w * 1.05), max(s * w * .66, s * w * 1.05), R - 1.7, R - .5, GT, GT + .5, "marble", under=True)
for s in (-1, 1):
    for k, d, z0, z1, m in ((1.05, R - .8, GT + .36, GT + 2.0, "marble"), (.78, R - .84, GT + .56, GT + 1.6, "red")): gate.quad([(0, d, z0), (s * w * k, d, z0), (0, d, z1)][::s], [(0, 0), (3, 0), (0, 1.6)][::s], m)
for s in (-1, 1): gate.quad([(0, R - 1.0, GT + 2.16), (s * w * 1.1, R - 1.0, GT + .36), (s * w * 1.1, R + .4, GT + .36), (0, R + .4, GT + 2.16)][::-s], [(0, 0), (4, 0), (4, 1.4), (0, 1.4)], "marble")

imp = Mesh(); W2 = 3.72; F = R - 1.3  # front of the emperor's gatehouse
low_tier(imp, -H, H, [-H + .56 / IMA_D])
IT, FL, UPTO = 8.1, 8.5, 15.6  # top of the gatehouse; floor of the box; its ceiling
gatehouse(imp, F, 7.2, (4.4, 4.2), IT)
w = 3.6 / F
imp.top(-w, w, F, IMA_D + 3.4, FL, "marble", 2); imp.box(-w, w, F - .1, F + .12, FL, FL + .22, "marble", 2, back=True); imp.box(-w * 1.02, w * 1.02, F - .16, F + .2, FL + .74, FL + .86, "gold", 2, under=True, back=True)
for i in range(15): a = w * .97 * (i - 7) / 7; imp.box(a - .07 / F, a + .07 / F, F - .05, F + .08, FL + .22, FL + .74, "marble", top=False, back=True)
for s in (-1, 1):
    imp.box(min(s * w, s * w * .97), max(s * w, s * w * .97), F, R + 3.4, FL, FL + .85, "marble", back=True)
    imp.box(s * (w - .5 / F) - .55 / F, s * (w - .5 / F) + .55 / F, F - 1.25, F, 0, .9, "marble"); imp.column(s * (w - .5 / F), F - .68, .9, IT, .42, sides=12, head="gold")
    for d in (F + .5, F + 4.6): imp.column(s * (w - .5 / F) * F / d, d, FL, UPTO, .38, sides=12, head="gold")
for i in range(7):  # a red cloth hangs from the rail in deep folds
    a0, a1 = -w * .55 + w * 1.1 * i / 7, -w * .55 + w * 1.1 * (i + 1) / 7; am = (a0 + a1) / 2; e = FL - 1.5 - .5 * (1 - abs(i - 3) / 3)
    for p, q, dp, dq in ((a0, am, .2, .38), (am, a1, .38, .2)): imp.quad([(p, F - dp, e), (q, F - dq, e), (q, F - .2, FL + .87), (p, F - .2, FL + .87)], [(p * F, 0), (q * F, 0), (q * F, 2.4), (p * F, 2.4)], "cloth")
rw = w * 1.1; B = F + 5.2
imp.box(-rw, rw, F - .05, B, UPTO, UPTO + .8, "marble", 2, under=True, back=True); imp.box(-rw * 1.04, rw * 1.04, F - .25, B + .1, UPTO + .8, UPTO + 1.0, "gold", 2, under=True, back=True)
for s in (-1, 1):
    for k, d, z0, z1, m in ((1, F - .1, UPTO + 1.0, UPTO + 3.0, "marble"), (.8, F - .14, UPTO + 1.2, UPTO + 2.6, "red")): imp.quad([(0, d, z0), (s * rw * k, d, z0), (0, d, z1)][::s], [(0, 0), (4, 0), (0, 2)][::s], m)
for s in (-1, 1):
    imp.quad([(0, F - .35, UPTO + 3.2), (s * rw * 1.07, F - .35, UPTO + 1.0), (s * rw * 1.07 * F / B, B, UPTO + 1.0), (0, B, UPTO + 3.2)][::-s], [(0, 0), (4.4, 0), (4.4, 5.4), (0, 5.4)], "red")
    for x0, x1, dd in ((.98, .74, .75), (.74, .8, 1.5)): imp.quad([(s * w * x0, F + .75, FL), (s * w * x1, F + dd + .6, FL), (s * w * (x1 * .9 + .1), F + dd + .3, UPTO), (s * w * x0, F + .6, UPTO)][::-s], [(0, 0), (1, 0), (1, 7), (0, 7)], "cloth")
for i in range(10):  # the wall behind the throne: a hanging in folds
    a0, a1 = (-w + 2 * w * i / 10) * F / (F + 4.9), (-w + 2 * w * (i + 1) / 10) * F / (F + 4.9); dd = (F + 4.7, F + 4.95)[:: 1 if i % 2 else -1]; imp.quad([(a0, dd[0], FL), (a1, dd[1], FL), (a1, dd[1], UPTO), (a0, dd[0], UPTO)], [(0, 0), (.7, 0), (.7, 7), (0, 7)], "cloth")
# The throne stands high on steps, so that it is seen from the sand
TH = FL + 1.9
for i in range(5): g = .26 * i; imp.box(-(1.95 - g * .7) / F, (1.95 - g * .7) / F, F + .55 + g, F + 4.4, FL + .38 * i, FL + .38 * (i + 1), "marble", 2, back=True)
imp.box(-.42 / F, .42 / F, F + 1.62, F + 1.66, TH + .005, TH + .02, "cloth")
t0 = F + 2.25; SEAT = [F, FL, TH, t0]
imp.box(-.62 / F, .62 / F, t0, t0 + .95, TH, TH + .12, "gold", back=True); imp.box(-.5 / F, .5 / F, t0 + .08, t0 + .8, TH + .12, TH + .46, "purple"); imp.box(-.56 / F, .56 / F, t0 + .8, t0 + .95, TH + .12, TH + 2.0, "gold", back=True); imp.box(-.44 / F, .44 / F, t0 + .76, t0 + .8, TH + .55, TH + 1.75, "purple")
for s in (-1, 1): imp.box((s * .56 - .08) / F, (s * .56 + .08) / F, t0, t0 + .9, TH + .12, TH + .74, "gold", back=True); imp.column(s * .56 / F, t0 + .88, TH, TH + 2.35, .085, "gold", 8, "gold")
for i in range(12):  # a sun behind his head
    a, b = math.pi * i / 12, math.pi * (i + 1) / 12; P = lambda t, q: (q * math.cos(t) / F, t0 + .84, TH + 2.0 + q * math.sin(t)); m_ = (a + b) / 2
    imp.quad([P(a, 0), P(a, .56), P(b, .56)][::-1], [(0, 0), (1, 0), (1, 1)], "gold"); imp.quad([P(a, .56), P(m_, .56 + (.42 if i % 2 else .28)), P(b, .56)][::-1], [(0, 0), (1, 0), (1, 1)], "gold")

# ---- Upper part: a wall with doors, the great tier, the colonnade, the attic, masts and awnings
def landing(g, d, z, tall):
    """The wall between two tiers, with the doors that the crowd comes in by. Returns where the next tier starts."""
    g.top(-H, H, d, d + 1.05, z, "stone", 6); d += 1.05; wide = 1.6
    for i in range(3): g.arch(-H + T * i, -H + T * (i + 1), d, z, z + tall - .3, -H + T * (i + .5), wide, z + tall - 1.65, 1.1, "stone", "stone", .2, 8); a = -H + T * (i + .5); g.front(a - .85 / d, a + .85 / d, d + 1.1, z, z + tall - .6, "dark")
    for i in range(3): a = -H + T * i; g.box(a - .26 / d, a + .26 / d, d - .14, d, z, z + tall - .32, "marble", top=False)
    g.box(-H, H, d - .28, d + .5, z + tall - .32, z + tall, "marble", 6, sides=False, under=True); z += tall; g.top(-H, H, d + .5, d + .55, z, "marble", 6); return d, d + .5, z


up, top = Mesh(), Mesh()
WALL, D2, Z2 = landing(up, D1, Z1, 3.3); D3, Z3 = up.steps(-H, H, D2, Z2, 13, RUN, .68, "stone", [-H + .56 / D2, .56 / D2])
WALL2, D4, Z4 = landing(top, D3, Z3, 3.6); D5, Z5 = top.steps(-H, H, D4, Z4, 13, RUN, .84, "stone", [-H + .56 / D4, .56 / D4])
d, z, tier, up = D5, Z5, up, top
up.top(-H, H, d, d + .7, z, "stone", 6); d += .7
up.box(-H, H, d, d + 3.6, z, z + 1.05, "marble", 6, sides=False); CZ, CD = z + 1.05, d
for i in range(3): p, q = -H + T * i + .5 / d, -H + T * (i + 1) - .5 / d; up.box(p, q, d - .03, d, z + .2, z + .85, "red")
up.front(-H, H, CD + 2.6, CZ, CZ + 7, "red", 6)
for i in range(6): up.column(-H + T / 2 * (i + .5), CD + .5, CZ, CZ + 6.2, .42)
E1 = CZ + 6.2
up.top(-H, H, CD + .05, CD + 3.5, E1, "stone", 6, True); up.front(-H, H, CD + .05, E1, E1 + .55, "marble", 6); up.box(-H, H, CD - .12, CD + .5, E1 + .55, E1 + .9, "red", 6, sides=False, under=True); up.box(-H, H, CD - .5, CD + 1.3, E1 + .9, E1 + 1.25, "marble", 6, sides=False, under=True)
AZ, AD = E1 + 1.25, CD + 1.3
for i in range(3): up.arch(-H + T * i, -H + T * (i + 1), AD, AZ, AZ + 3.8, -H + T * i + T / 2, 1.5, AZ + 1.9, .6, "stone", "stone", .18, 6); a = -H + T * (i + .5); up.front(a - .8 / AD, a + .8 / AD, AD + .6, AZ, AZ + 2.8, "dark")
for i in range(3): a = -H + T * i; up.box(a - .4 / AD, a + .4 / AD, AD - .18, AD, AZ, AZ + 3.6, "marble", top=False)
up.box(-H, H, AD - .4, AD + 1.2, AZ + 3.6, AZ + 4.2, "marble", 6, sides=False, under=True, back=True)
TZ = AZ + 4.2; up.front(-H, H, AD + 1.2, AZ, TZ, "stone", 6, True)
for i in range(3):  # masts and the ropes of the awning
    a = -H + T * i; up.box(a - .14 / AD, a + .14 / AD, AD + .1, AD + .38, TZ, TZ + 4.6, "wood", back=True)
SAIL = dict(out=[AD + .1, TZ + 4.1], into=[46.5, TZ + .8])


# ---- The tunnel behind the west gate, and its door. x runs across, y away from the arena.
HALL, WEST, RIB = dict(w=2.9, spring=4.1, start=R + 3.55, end=R + 21.6), 15, 3.6
TORCHES = [(s * 2.56, HALL["start"] + RIB * (i + .5) + .25, 2.5) for i in range(5) for s in (-1, 1)] + [(0, HALL["start"] + 2.2, 4.9)]  # the last one hangs from the roof and lights the door
tun, door = Mesh(), Mesh()


def profile(w, spring, n=10): return [(-w, 0), (-w, 1.0), (-w, spring), *((-w * math.cos(math.pi * i / n), spring + w * math.sin(math.pi * i / n)) for i in range(1, n)), (w, spring), (w, 1.0), (w, 0)]


def vault(p, y0, y1, mat, low=None, parts=1):
    """The walls and roof between two depths, seen from inside. The lowest metre can have its own look."""
    for k in range(parts):
        a, b, s = y0 + (y1 - y0) * k / parts, y0 + (y1 - y0) * (k + 1) / parts, 0
        for i, (u, v) in enumerate(zip(p, p[1:])):
            l = math.dist(u, v); tun.quad([(u[0], a, u[1]), (u[0], b, u[1]), (v[0], b, v[1]), (v[0], a, v[1])], [(a, s), (b, s), (b, s + l), (a, s + l)], low if low and i in (0, len(p) - 2) else mat, False); s += l


def closing(small, big):
    """The mouth and the hall have a different number of points: walk round both at once."""
    P = lambda p, t: (lambda i, f: tuple(p[i][k] + (p[i + 1][k] - p[i][k]) * f for k in (0, 1)))(*(lambda x: (min(int(x), len(p) - 2), x - min(int(x), len(p) - 2)))(t * (len(p) - 1)))
    n = 24; return [P(small, i / n) for i in range(n + 1)], [P(big, i / n) for i in range(n + 1)]


def step(big, small, y, mat, away):
    """The flat face where the tunnel narrows. away: seen from deep in the tunnel."""
    for u, v, U, V in zip(small, small[1:], big, big[1:]): q = [(u[0], y, u[1]), (v[0], y, v[1]), (V[0], y, V[1]), (U[0], y, U[1])]; t = [(a[0], a[2]) for a in q]; tun.quad(q[::-1] if away else q, t[::-1] if away else t, mat, False)


def block(g, x0, x1, y0, y1, z0, z1, mat):
    for q, f in (([(x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1)], (0, 2)), ([(x1, y1, z0), (x0, y1, z0), (x0, y1, z1), (x1, y1, z1)], (0, 2)), ([(x1, y0, z0), (x1, y1, z0), (x1, y1, z1), (x1, y0, z1)], (1, 2)), ([(x0, y1, z0), (x0, y0, z0), (x0, y0, z1), (x0, y1, z1)], (1, 2)), ([(x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)], (0, 1)), ([(x0, y1, z0), (x1, y1, z0), (x1, y0, z0), (x0, y0, z0)], (0, 1))): g.quad(q, [(c[f[0]], c[f[1]]) for c in q], mat, False)


mouth, hall, rib = profile(OPEN[0] / 2, OPEN[1]), profile(HALL["w"], HALL["spring"], 14), profile(HALL["w"] - .3, HALL["spring"], 14)
y0, y1 = HALL["start"], HALL["end"]
vault(mouth, R - .56, y0, "stone", parts=2); small, big = closing(mouth, hall); step(big, small, y0, "marble", True)
vault(hall, y0, y1, "stone", "red", 10)
for i in range(6):
    a = y0 + RIB * i + (0 if i else .001); b = min(a + .7, y1)
    if a < y1: vault(rib, a, b, "marble"); step(hall, rib, a, "marble", False) if i else None; step(hall, rib, b, "marble", True)
for s in (-1, 1):
    for i in range(5): a = y0 + RIB * i + .7; b = min(a + RIB - .7, y1); x = s * HALL["w"]; block(tun, min(x, x - s * .07), max(x, x - s * .07), a, b, 1.0, 1.14, "marble"); block(tun, min(x, x - s * .05), max(x, x - s * .05), a, b, 0, .22, "marble")
for k in range(12): a, b = R - .56 + (y1 - R + .56) * k / 12, R - .56 + (y1 - R + .56) * (k + 1) / 12; x = HALL["w"]; tun.quad([(-x, a, .014), (x, a, .014), (x, b, .014), (-x, b, .014)], [(-x, a), (x, a), (x, b), (-x, b)], "sand", False)
x, z = HALL["w"], HALL["w"] + HALL["spring"] + .1; tun.quad([(-x, y1, 0), (x, y1, 0), (x, y1, z), (-x, y1, z)], [(0, 0), (2 * x, 0), (2 * x, z), (0, z)], "stone", False)
for x, y, z in TORCHES[:-1]: s = 1 if x > 0 else -1; block(tun, min(x, s * HALL["w"]), max(x, s * HALL["w"]), y - .02, y + .02, z - .34, z - .29, "iron"); block(tun, x - .035, x + .035, y - .035, y + .035, z - .42, z - .06, "wood"); block(tun, x - .06, x + .06, y - .06, y + .06, z - .12, z - .02, "iron")
x, y, z = TORCHES[-1]
for i in range(3): a = 2.1 * i + .5; block(tun, x + .19 * math.cos(a) - .006, x + .19 * math.cos(a) + .006, y + .19 * math.sin(a) - .006, y + .19 * math.sin(a) + .006, z - .02, 6.95, "iron")
for i in range(12):
    p, q = math.pi * i / 6, math.pi * (i + 1) / 6
    for ra, za, rb, zb in ((.04, z - .2, .14, z - .16), (.14, z - .16, .2, z - .05), (.2, z - .05, .22, z), (.22, z, .1, z - .06)): tun.quad([(x + ra * math.cos(p), y + ra * math.sin(p), za), (x + ra * math.cos(q), y + ra * math.sin(q), za), (x + rb * math.cos(q), y + rb * math.sin(q), zb), (x + rb * math.cos(p), y + rb * math.sin(p), zb)], [(0, 0), (.1, 0), (.1, .1), (0, .1)], "iron", False)
Y, DW, DT = R + .4, OPEN[0] / 2 + .12, OPEN[0] / 2 + OPEN[1] + .12  # the door: oak planks with gaps that let slivers of day through, and iron bands
for i in range(13): x = -DW + 2 * DW * i / 13; block(door, x + .008, x + 2 * DW / 13 - .008, Y, Y + .12, .015, DT, "wood")
for z in (.45, 1.75, 3.05, 4.35, 5.5):
    block(door, -DW, DW, Y + .12, Y + .15, z, z + .2, "iron")
    for i in range(13): x = -DW + 2 * DW * (i + .5) / 13; block(door, x - .035, x + .035, Y + .14, Y + .19, z + .065, z + .135, "iron")
    block(door, -DW, DW, Y - .04, Y, z, z + .2, "iron")
OBJ = {n: g.object(n) for n, g in (("plain", plain), ("gate", gate), ("imperial", imp), ("high", tier), ("top", top), ("tunnel", tun), ("door", door))}
LOW = ["imperial"] + ["gate" if i % 5 == 0 else "plain" for i in range(1, BAYS)]
print("arena wall", R, "tiers", round(D1, 2), round(Z1, 2), "|", round(D2, 2), round(Z2, 2), "->", round(D3, 2), round(Z3, 2), "|", round(D4, 2), round(Z4, 2), "->", round(D5, 2), round(Z5, 2), "| colonnade", round(CD, 2), round(CZ, 2), "| top", round(TZ, 2))
TURN = lambda i: rot(-18 * i, "Z")

# ---- Statues, all of them cut from figures already in the project
FIG, SPOTS = {}, {}


def cut(name, me, tall, count, mat):
    o = bpy.data.objects.new(name, me.copy()); bpy.context.collection.objects.link(o); n = sum(len(p.vertices) - 2 for p in me.polygons)
    if n > count: o.modifiers.new("d", "DECIMATE").ratio = count / n; o.data = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); o.modifiers.clear()
    P = np.array([v.co for v in o.data.vertices]); lo, hi = P.min(0), P.max(0); o.data.transform(Matrix.Scale(tall / (hi[2] - lo[2]), 4) @ Matrix.Translation((-(lo[0] + hi[0]) / 2, -(lo[1] + hi[1]) / 2, -lo[2])))
    o.data.materials.clear(); o.data.materials.append(MAT[mat]); [setattr(p, "material_index", 0) for p in o.data.polygons]; [setattr(p, "use_smooth", True) for p in o.data.polygons]
    FIG[name] = o; SPOTS[name] = []; print(name, "triangles", sum(len(p.vertices) - 2 for p in o.data.polygons)); return o


def join(meshes):
    obs = [bpy.data.objects.new("j", m) for m in meshes]; bpy.ops.object.select_all(action="DESELECT")
    for o in obs: bpy.context.collection.objects.link(o); o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]
    if len(obs) > 1: bpy.ops.object.join()
    me = obs[0].data; bpy.data.objects.remove(obs[0]); return me


def person(f, clip=None):
    """A downloaded figure, its limbs pointed along the given directions."""
    old = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=str(SRC / f"{f}.glb")); now = [o for o in bpy.data.objects if o not in old]; bpy.context.view_layer.update()
    for o in now:
        if o.type == "ARMATURE": pose(o, clip)
    dg = bpy.context.evaluated_depsgraph_get(); got = []
    for o in now:
        if o.type == "MESH" and len(o.data.vertices) > 50: me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), depsgraph=dg); me.transform(o.matrix_world); got.append(me)
    for o in now: bpy.data.objects.remove(o)
    return join(got)


R_, L_ = r"upperarm_r_\d+", r"upperarm_l_\d+"; r_, l_ = r"lowerarm_r_\d+", r"lowerarm_l_\d+"
STANCE = {"roman": {R_: (-.55, -.35, .55), r_: (-.15, -.25, .95), L_: (.35, 0, -.9), l_: (.2, -.75, -.4)}, "murmillo": {R_: (-.4, .05, -.9), r_: (-.25, -.5, -.8), L_: (.4, -.1, -.9), l_: (-.1, -.9, .1)}, "celt": {R_: (-.8, -.1, .5), r_: (-.1, -.2, 1), L_: (.4, .1, -.9), l_: (.3, -.4, -.85)}}
for n, f in (("roman", "roman_andywoodhead"), ("murmillo", "gladiator_andywoodhead"), ("celt", "celt_andywoodhead")): cut(n, person(f, STANCE[n]), 3.3, 2800, "marble")
cut("lion", join(list(r.load("lion_head").values())), 1.5, 1500, "bronze"); cut("horse", join(list(r.load("horse_statue_01").values())), 2.9, 2600, "gold")


def stand(name, a, d, z, turn=0): SPOTS[name].append(Matrix.Translation((d * math.sin(a), d * math.cos(a), z)) @ rot(-math.degrees(a), "Z") @ rot(turn, "Z"))


for i in range(BAYS):
    b = DA * i
    for k in range(3): stand(("roman", "murmillo", "celt")[(i + k) % 3], b - H + T * (k + .0), CD + .3, AZ)
    if LOW[i] == "plain":
        for k in range(3): stand("lion", b - H + T * (k + .5), R - .04, 2.55)
    elif LOW[i] == "gate":
        for s in (-1, 1): stand(("roman", "murmillo")[s > 0], b + s * (H + .3 / R), R - .95, 0)
for s in (-1, 1): stand("horse", s * (w - .35 / F), F + .3, UPTO + 1.0, 0)

# ---- Lay out the light: every bay has one tile in a 5 x 4 sheet
COLS, ROWS, S = 5, 4, bpy.context.scene
for o in OBJ.values(): room.unwrap(o)
OBJ["open"] = o = bpy.data.objects.new("open", OBJ["gate"].data.copy()); bpy.context.collection.objects.link(o)  # the same gate and light, with nothing in the way
import bmesh  # noqa: E402
bm = bmesh.new(); bm.from_mesh(o.data)

def inside(f):
    c = f.calc_center_median(); return NAMES[f.material_index] in ("dark", "wood") or R - .45 < c.y < R + 3.7 and abs(c.x) < 2.95 and c.z < 7.05


bmesh.ops.delete(bm, geom=[f for f in bm.faces if inside(f)], context="FACES"); bm.to_mesh(o.data); bm.free()
sails = Mesh()
for k in range(3):
    a0, a1 = -H + T * k + .004, -H + T * (k + 1) - .004
    for j in range(4):
        f = lambda t, a: (a, SAIL["out"][0] + (SAIL["into"][0] - SAIL["out"][0]) * t, SAIL["out"][1] + (SAIL["into"][1] - SAIL["out"][1]) * t - 1.1 * math.sin(math.pi * t)); t0, t1 = j / 4, (j + 1) / 4
        sails.quad([f(t0, a0), f(t0, a1), f(t1, a1), f(t1, a0)], [(0, t0), (1, t0), (1, t1), (0, t1)], "sail")
sail = sails.object("sail")


def ring(which, name):
    """All twenty bays as one mesh, each with its own tile."""
    obs = []
    for i, n in enumerate(which):
        o = bpy.data.objects.new(f"{name}{i}", OBJ[n].data.copy()); bpy.context.collection.objects.link(o); o.data.transform(TURN(i)); lm = o.data.uv_layers["LM"].data; q = np.empty(len(lm) * 2, np.float32); lm.foreach_get("uv", q); q = q.reshape(-1, 2)
        q[:] = (q * .992 + .004 + [i % COLS, i // COLS]) / [COLS, ROWS]; lm.foreach_set("uv", q.ravel()); obs.append(o)
    bpy.ops.object.select_all(action="DESELECT")
    for o in obs: o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]; bpy.ops.object.join(); obs[0].name = name; return obs[0]


low, high, crown = ring(LOW, "low"), ring(["high"] * BAYS, "high_all"), ring(["top"] * BAYS, "top_all")
bpy.ops.mesh.primitive_circle_add(vertices=64, radius=R + .3, fill_type="NGON"); sand = bpy.context.object; sand.name = "sand"; m = bpy.data.materials.new("sandy"); m.use_nodes = True; m.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (.45, .32, .2, 1); m.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = 1; sand.data.materials.append(m)
sand.data.uv_layers[0].name = "UVMap"; room.planar(sand.data, "LM", lambda c: (c.x / (2 * R + .8) + .5, c.y / (2 * R + .8) + .5))
extra = []
for n, ms in SPOTS.items():
    for m in ms: o = bpy.data.objects.new("cast", FIG[n].data); S.collection.objects.link(o); o.matrix_world = m; extra.append(o)
for i in range(BAYS): o = bpy.data.objects.new("cast", sail.data); S.collection.objects.link(o); o.matrix_world = TURN(i); extra.append(o)
nt = MAT["sail"].node_tree; tr, mix = nt.nodes.new("ShaderNodeBsdfTranslucent"), nt.nodes.new("ShaderNodeMixShader"); tr.inputs[0].default_value = (.8, .66, .45, 1); nt.links.new(nt.nodes["Principled BSDF"].outputs[0], mix.inputs[1]); nt.links.new(tr.outputs[0], mix.inputs[2]); mix.inputs[0].default_value = .45; nt.links.new(mix.outputs[0], nt.nodes["Material Output"].inputs[0])
for o in [*OBJ.values(), *FIG.values(), sail]: o.hide_render = True; o.hide_set(True)

# ---- Sky and sun
im = bpy.data.images.load(str(next((HERE.parent.parent / "assets" / "downloads" / "hdri" / "kloofendal_48d_partly_cloudy_puresky" / "4k").glob("*.exr")))); wide, tall = im.size; px = np.empty(wide * tall * im.channels, np.float32); im.pixels.foreach_get(px); px = px.reshape(tall, wide, im.channels)[::-1, :, :3]
y, x = divmod(int(px[: tall // 2].sum(-1).argmax()), wide); want = (SUN_AZ / 360 + .5) * wide; px = np.roll(px, int(want - x), 1); print("sky sun at", x / wide, y / tall)
v = px * [.95, .95, .95]; v = v / (1 + v * .12); v = np.where(v <= .0031308, v * 12.92, 1.055 * np.clip(v, 1e-6, None) ** (1 / 2.4) - .055)
Image.fromarray((v.clip(0, 1) * 255 + .5).astype(np.uint8)).resize((4096, 2048), Image.LANCZOS).save(OUT / "sky.webp", quality=84, method=6)
S.render.engine = "CYCLES"; S.cycles.max_bounces = S.cycles.diffuse_bounces = 5; S.cycles.sample_clamp_indirect = 8; S.world = bpy.data.worlds.new("w"); S.world.use_nodes = True; S.world.node_tree.nodes["Background"].inputs[0].default_value = (.42, .62, 1, 1); S.world.node_tree.nodes["Background"].inputs[1].default_value = .85
L = bpy.data.lights.new("sun", "SUN"); L.energy, L.angle, L.color = 4.6, math.radians(.7), (1, .86, .66); lo = bpy.data.objects.new("sun", L); S.collection.objects.link(lo); lo.rotation_euler = SUN.to_track_quat("Z", "Y").to_euler()
if __name__ == "__main__" and SHAPES:
    cam = bpy.data.objects.new("c", bpy.data.cameras.new("c")); S.collection.objects.link(cam); S.camera = cam; S.cycles.samples = 12; S.cycles.use_denoising = True; S.view_settings.view_transform = "AgX"; S.view_settings.exposure = -.3
    for i, (at, to, fov, wh) in enumerate((((0, -9, 1.65), (0, 24, 9), 78, (420, 860)), ((12, 14, 12), (-20, 16, 12), 80, (900, 560)), ((-4, 8, 1.7), (0, 24, 10), 62, (800, 760)), ((0, -44, 42), (0, 14, 0), 80, (900, 620)), ((0, 26, 1.7), (0, 47, 3.6), 80, (420, 760)), ((-2, 6, 1.7), (0, 25, 11), 22, (600, 700)))):
        cam.location = at; cam.rotation_euler = (Vector(to) - Vector(at)).to_track_quat("-Z", "Y").to_euler(); cam.data.angle = math.radians(fov); S.render.resolution_x, S.render.resolution_y = wh; S.render.filepath = str(OUT / f"shape_{i}.png"); bpy.ops.render.render(write_still=True)
    sys.exit()



def seat_people():
    # ---- Where people sit, and whether the sun reaches them
    dg = bpy.context.evaluated_depsgraph_get(); trees = []
    for o in [low, high, crown, *extra]:
        t = BVHTree.FromObject(o, dg); trees.append((t, o.matrix_world.inverted()))
    rng = random.Random(7); people = []


    def sunny(p):
        for t, m in trees:
            if t.ray_cast(m @ p, (m.to_3x3() @ SUN).normalized())[0]: return False
        return True


    def row(d, z, stand, fill, low_row, shade=1.0, step=.56, stairs=None):
        n = int(2 * math.pi * d / step)
        for k in range(n):
            a = 2 * math.pi * (k + rng.uniform(-.18, .18)) / n; bay = round(a / DA) % BAYS; b = (a + H) % DA - H
            if rng.random() > fill: continue
            stairs = stairs or IMA_D; s = abs(b + H - .56 / stairs) * d
            if s < .75 or (not low_row and not stand and abs(b - .56 / stairs) * d < .75): continue  # the stairs stay clear
            if low_row and LOW[bay] != "plain" and abs(b) * d < (4.6 if LOW[bay] == "imperial" else 4.2) and (z < 16 if LOW[bay] == "imperial" else z < 8.6): continue
            x, y = d * math.sin(a), d * math.cos(a); people.append((x, z, -y, 1 if sunny(Vector((x, y, z + 1.0))) else 0, stand, shade))


    row(R + 2.05, P0 + .42, 0, .8, True)
    for i in range(8): row(IMA_D + i * RUN + .3, IMA_Z + (i + 1) * .5, 0, .95, True, .95)
    for i in range(13): row(D2 + i * RUN + .3, Z2 + (i + 1) * .68, 0, .95, False, .95, stairs=D2)
    for i in range(13): row(D4 + i * RUN + .3, Z4 + (i + 1) * .84, 0, .93, False, .95, stairs=D4)
    row(CD + 1.05, CZ, 1, .8, False, .5); row(CD + 1.9, CZ, 1, .75, False, .35)
    q = np.array(people, np.float32); print("people", len(q), "in the sun", round(float(q[:, 3].mean()), 2))
    raw = np.empty(len(q), [("p", "<i2", 3), ("s", "u1"), ("k", "u1")]); raw["p"] = (q[:, :3] * 500).round(); raw["s"] = q[:, 3] * 255; raw["k"] = q[:, 4] * 128 + q[:, 5] * 100; raw.tofile(OUT / "crowd.bin")


def bake_light():
    # ---- Bake
    light = {}
    for o, a, b, name in ((low, 4096, 2048, "low"), (high, 4096, 2048, "high"), (crown, 4096, 2048, "top")):
        if QUICK: a, b = a // 4, b // 4
        p = room.bake(o, a, b, 12 if QUICK else 40); (OUT / f"{o.name}.npy").unlink(missing_ok=True); light[name] = room.encode(room.denoise(p), name); print("baked", name, light[name], flush=True)
    lo.hide_render = True; a = 256 if QUICK else 1024; sky_part = None
    S.cycles.samples = 64
    # The sand keeps its live sun, so fighters can throw shadows: bake the sun's reach and the rest apart
    lo.hide_render = False; bpy.context.view_layer.update()
    allp = room.bake(sand, a, a, 64)
    img = np.zeros((a, a, 3), np.float32)
    bpy.data.objects["sand"].data.materials[0].node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (.45, .32, .2, 1)
    S.cycles.max_bounces = 0; w0 = S.world.node_tree.nodes["Background"].inputs[1]; keep, w0.default_value = w0.default_value, 0
    direct = room.bake(sand, a, a, 64); S.cycles.max_bounces = 5; w0.default_value = keep; (OUT / "sand.npy").unlink(missing_ok=True)
    full = float(np.percentile(direct[..., 0], 90)); reach = np.clip(direct[..., 0] / full, 0, 1); rest = room.denoise(np.maximum(allp - direct, 0)); top = float(np.percentile(rest, 99.9))
    Image.fromarray((np.clip(np.dstack([np.sqrt(np.clip(rest[..., 0] / top, 0, 1)), np.sqrt(np.clip(rest[..., 2] / top, 0, 1)), reach])[::-1], 0, 1) * 255 + .5).astype(np.uint8)).save(OUT / "lm_sand.webp", quality=92, method=6); light["sand"] = [round(top, 4), round(full, 4)]; print("baked sand", light["sand"], flush=True)
    return light


def bake_tunnel():
    """Three kinds of light, kept apart: the torches; the day once the door is up; and the sun itself, which the page works out as the door moves."""
    T, w0 = OBJ["tunnel"], S.world.node_tree.nodes["Background"].inputs[1]; n, res, keep = 16 if QUICK else 128, (512 if QUICK else 1024), w0.default_value
    for o in (T, OBJ["door"]): o.hide_render = False; o.hide_set(False); o.matrix_world = TURN(WEST); bpy.context.view_layer.update()
    low.hide_render = True; around = ring([*LOW[:WEST], "open", *LOW[WEST + 1:]], "around")
    grab = lambda o, w, h: (room.bake(o, w, h, n), (OUT / f"{o.name}.npy").unlink(missing_ok=True))[0]
    def twice(o, w, h):  # all light but the first touch of the sun
        a = grab(o, w, h); S.cycles.max_bounces, w0.default_value, k = 0, 0, w0.default_value; d = grab(o, w, h); S.cycles.max_bounces, w0.default_value = 5, k; return np.maximum(a - d, 0)
    lights = []
    for x, y, z in TORCHES: q = bpy.data.lights.new("torch", "POINT"); q.energy, q.color, q.shadow_soft_size = 85, (1, .5, .2), .07; o = bpy.data.objects.new("torch", q); S.collection.objects.link(o); o.location = TURN(WEST) @ Vector((x, y, z + .14)); lights.append(o)
    w0.default_value = 0; lo.hide_render = True; out = {}
    out["tunnel_fire"] = room.encode(room.denoise(grab(T, res, res)), "tunnel_fire"); out["door"] = room.encode(room.denoise(grab(OBJ["door"], 512, 512)), "door"); print("baked torches", out, flush=True)
    for o in lights: o.hide_render = True
    OBJ["door"].hide_render = True; w0.default_value = keep; lo.hide_render = False; bpy.context.view_layer.update(); day = twice(T, res, res)
    # A lower sun than outside, so that it reaches far in. The stands must not block it.
    for o in (around, high, crown, *extra): o.hide_render = True
    wall = bpy.data.objects.new("wall", OBJ["open"].data); S.collection.objects.link(wall); wall.matrix_world = TURN(WEST)
    w0.default_value = 0; lo.rotation_euler = (TURN(WEST).to_3x3() @ Vector(BEAM)).to_track_quat("Z", "Y").to_euler(); bpy.context.view_layer.update(); day += twice(T, res, res) * .8
    out["tunnel_day"] = room.encode(room.denoise(day), "tunnel_day"); print("baked day", out, flush=True); T.matrix_world = OBJ["door"].matrix_world = Matrix(); return out


BEAM = [.22, -.88, .42]; BEAM = [v / math.hypot(*BEAM) for v in BEAM]  # from the tunnel towards its sun
old = json.loads((OUT / "arena.json").read_text())
if TUNNEL_ONLY: EXPORT = True
if not EXPORT: seat_people()
if SEATS_ONLY: sys.exit()
light = old["ring"]["light"] if EXPORT else bake_light()
if TUNNEL_ONLY or not EXPORT: light = {**light, **bake_tunnel()}

# ---- Write the page's files
tex = {}
for aid in ("marble_01", "sandstone_blocks_08"): room.MAPS[aid] = r.maps(r.folder(aid), aid); tex[aid] = room.textures(aid, False)
shown = [*OBJ.values(), *FIG.values()]
for o in shown: o.hide_set(False); o.location = (0, 0, 0)
for o in FIG.values():
    while o.data.uv_layers: o.data.uv_layers.remove(o.data.uv_layers[0])
export(shown, "colosseum.glb")
Y_UP = Matrix(((1, 0, 0, 0), (0, 0, 1, 0), (0, -1, 0, 0), (0, 0, 0, 1)))
flat = lambda m: [round(v, 4) for col in (Y_UP @ m @ Y_UP.inverted()).transposed() for v in col]
old["ring"] = {"bays": BAYS, "low": LOW, "sheet": [COLS, ROWS], "light": light, "tex": tex, "figures": {n: [flat(m) for m in ms] for n, ms in SPOTS.items()}, "sail": SAIL, "R": R, "sandSpan": 2 * R + .8, "sun": [SUN.x, SUN.z, -SUN.y], "colonnade": [CD, CZ, E1], "top": [AD, TZ], "wall": [[WALL, Z1, 3.3], [WALL2, Z3, 3.6]], "podium": P0, "box": SEAT, "tunnel": {"bay": WEST, "across": (WEST + 10) % BAYS, "beam": [BEAM[0], BEAM[2], -BEAM[1]], "torches": [[x, z, -y] for x, y, z in TORCHES], "door": -Y, "mouth": -(R - .5), "end": -HALL["end"], "arch": [OPEN[0] / 2, OPEN[1]], "hall": [HALL["w"], HALL["spring"]], "rib": RIB}, "people": (OUT / "crowd.bin").stat().st_size // 8}
names = [*(f for f in ("people_c.webp", "people_n.webp", "crowd_hum.mp3", "crowd_roar.mp3", "crowd_gasp.mp3", "horns.mp3") if (OUT / f).exists()), "colosseum.glb", "crowd.bin", "lm_low.webp", "lm_high.webp", "lm_top.webp", "lm_sand.webp", "lm_tunnel_fire.webp", "lm_tunnel_day.webp", "lm_door.webp", *(f for t in tex.values() for f in t.values())]
old["files"] = list(dict.fromkeys(old["files"] + names)); old["bytes"] = sum((OUT / f).stat().st_size for f in old["files"]); (OUT / "arena.json").write_text(json.dumps(old))
print("done", {f: (OUT / f).stat().st_size // 1000 for f in names}, round(old["bytes"] / 1e6, 1), "MB")
