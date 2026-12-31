"""The Net: labour berths, the bridgeway over the planet, the hub, a home, and the lift down. Bakes its light and writes net.json.
  python3 net.py            --quick: small rough bake   --shapes: no bake"""
from pathlib import Path as _P
_s = (_P(__file__).resolve().parent / "interior.py").read_text(); exec(_s[:_s.index("# ==== Forward")])      # the same panels, walls, pipes and lamps as the ship
from PIL import Image
CLEAN, WOOD, RUST, MOSS = "#d8d5cb", "#7a5236", "#7a4a2c", "#5d6b58"; BK, BR, HU, HO, LI = (2.2, 2.35, .2, .4), (1.5, 2.5, .2, .55), (4.2, 3.2, .3, .7), (3.0, 2.7, .1, .3), (1.3, 2.5, .15, .3)
GLOW = "#a9e6c4"; S = Shape(61); ID = np.eye(3)
def below(c, w, h, power):                                                                            # the planet's light, for the bake alone. Its place on the light map is made tiny
    lampy(S, c, w, h, np.array([1., 0, 0]), np.array([0, 0, -1.]), GLOW, power); S.v[-1][:, 8:10] *= .02; S.charts[-1][:2] = [w * .02, h * .02]

# ==== Berths: three beds high, too many people, one table
shell(S, .1, 9, *BK, bays=4, wall=MOSS, low=DARK, ceil=DARK, lit=(0, 2), strip=("#ffc27a", 15))
for k, R in ((-1, PORT), (1, STAR)):
    for z in (4.0, 6.9):
        S.at((k * 2.2, 0, z), R)
        for j, y in enumerate((.3, .98, 1.66)):
            S.box((0, y, .4), (2.3, .07, .78), RUST, "paint", bevel=.012); S.box((0, y + .09, .4), (2.15, .1, .68), "#4a4a40", "soft", bevel=.04); S.box((.75, y + .17, .4), (.4, .09, .5), "#8b8672", "soft", bevel=.035)
            if (j + int(z)) % 2: S.box((-.3, y + .17, .42), (1.3, .08, .7), ["#5a3a2a", "#3c4a52", "#57513c"][j], "soft", turn(z=.015 * k), .03)
            if j != 1: S.box((-.5 + .4 * j, y - .16, .8), (.55 + .2 * j, .4, .015), ["#6b5a3c", "#39464a"][j // 2], "soft", bevel=.005)       # cloth hung to dry
        for x in (-1.17, 1.17): S.box((x, 1.1, .4), (.05, 2.2, .8), DARK, "paint", bevel=.012)
        for y in (.65, 1.0, 1.35): S.tube([(1.12, y, .84), (.78, y, .84)], .013, STEEL, metal=1, seg=6)
        S.at()
S.box((1.45, .72, 1.75), (1.0, .05, .8), "#6d6a62", "paint", bevel=.015, metal=.4); S.box((1.45, .36, 1.75), (.12, .7, .5), DARK, "paint", bevel=.01); lamp(S, (1.45, 1.76, 1.75), (.2, .012, .2), "#ffcf96", 26); S.lathe([(.17, 0), (.15, .1), (.04, .16), (.02, .55)], (1.45, 1.77, 1.75), col=RUST)
S.box((.72, .42, 1.75), (.34, .06, .9), RUST, "paint", bevel=.012); S.box((.72, .2, 1.75), (.08, .4, .5), DARK, "paint", bevel=.01); L["sit"] = [.76, 0, 1.75, math.pi / 2]
S.at((-2.2, 0, 1.6), PORT); S.box((0, .8, .22), (1.1, .16, .42), STEEL, "paint", bevel=.03, metal=.7); S.box((0, 1.45, .03), (.9, .6, .03), "#9aa3a2", "paint", bevel=.01, metal=1, worn=False); S.tube([(.2, .9, .05), (.2, 1.12, .08), (.2, 1.12, .24), (.2, 1.06, .26)], .014, STEEL, metal=1); S.tube([(0, .72, .2), (0, .2, .2), (0, .1, 0)], .04, BLACK); S.at()
for z in (.9, 2.6): S.box((-1.95, 1.0, z), (.4, 1.9, .5), MOSS if z < 1 else DARK, "paint", bevel=.02)
pipes(S, .15, 8.9, [(-1.4, 2.24, .06, RUST, 0), (-1.22, 2.26, .03, STEEL, 1), (1.2, 2.24, .045, STEEL, 1), (.1, 2.29, .02, BLACK, 0)]); S.box((0, 1.18, 9.02), (4.5, 2.4, .12), MOSS, "paint", bevel=.01); S.box((0, 1.0, 8.95), (1.3, 1.7, .05), DARK, "paint", bevel=.02); S.sign((0, 2.05, 8.955), .84, .136, (-1, 0, 0), (0, 1, 0), UV["bunks"]); S.sign((-2.12, 1.5, 3.0 - .1), .2, .24, (0, 0, -1), (0, 1, 0), UV["note1"])
for z in (3.15, 5.45, 8.3): lamp(S, (0, .012, z), (.5, .01, .03), GLOW, 6)                                 # the planet, through the gaps in the floor
bulkhead(S, 0, BR, BK, "bunks", "deck")

# ==== The bridgeway: a cage of ribs and glass, with bars for a floor
N = 16; step = 40 / N; hw, h, cl, cu = BR; pts = section(*BR)
for x in np.arange(-.56, .57, .08): S.box((x, -.03, -20), (.014, .06, 39.8), "#4b4f52", "tread", bevel=0, metal=.9, worn=False)
for z in np.arange(-39.9, 0, .5): S.box((0, -.045, z), (1.2, .03, .03), "#4b4f52", "tread", bevel=0, metal=.9, worn=False)
for i in range(N):
    zm = -(i + .5) * step; shut = i in (5, 10, 11)                                                      # a few bays are plated over: here things need mending
    for k in (-1, 1):
        S.box((k * .93, -.03, zm), (.68, .06, step - .02), "#565a5c", "tread", bevel=.008, metal=.7, skip="-y"); S.box((k * .6, .015, zm), (.05, .09, step), DARK, "paint", bevel=.012)
        if shut:
            for y0, y1 in ((.2, .95), (.97, 1.93)): S.box((k * 1.5, (y0 + y1) / 2, zm), (.06, y1 - y0, step - .16), [GREY, CREAM][y0 > .5], "paint", bevel=.015)
            S.box((k * 1.53, 1.05, zm), (.02, 2.0, step), BLACK, "soft", bevel=0)
    if shut: S.box((0, h, zm), (2 * hw - 2 * cu + .1, .06, step - .16), GREY, "paint", bevel=.015)
for i in range(N + 1):
    z = min(-.1, max(-39.9, -i * step))
    for j in range(8):
        a, b = np.array(pts[j]), np.array(pts[(j + 1) % 8]); d = b - a; l = np.linalg.norm(d); d = d / l; n = np.array([-d[1], d[0]]); R = np.stack([[*d, 0], [*n, 0], np.cross([*d, 0], [*n, 0])], 1); S.box([*((a + b) / 2 - n * (.05 if j else .14)), z], (l + .05, .13, .11), DARK if i % 4 else ORANGE, "paint", R, .02)
    if i % 2 and 0 < i < N: lamp(S, (0, h - .03, z), (.5, .03, .06), "#dfeeff", 24)
for x, y in ((-hw, 1.0), (hw, 1.0), (-hw + .02, h - cu), (hw - .02, h - cu), (-hw + cu, h), (hw - cu, h)): S.box((x, y, -20), (.05, .07, 39.8), GREY, "paint", bevel=.012)
for k in (-1, 1): S.tube([(k * 1.36, 1.02, -.3), (k * 1.36, 1.02, -39.7)], .022, ORANGE, seg=8)
for k, y, r, c in ((-1, .36, .13, "#6f8a78"), (-1, .62, .05, STEEL), (1, .3, .06, RUST), (1, .45, .04, BLACK)):
    S.tube([(k * 1.33, y, -.15), (k * 1.33, y, -39.85)], r, c, seg=12)
    for z in np.arange(-1.25, -39, -2.5): S.box((k * 1.36, y, z), (r * 2.8, r * 2.8, .07), DARK, "paint", bevel=.012, worn=False)
for z in (-6, -22, -34): S.sign((-1.19, .36, z), .8, .13, (0, 0, -1), (0, 1, 0), UV["rain"])
# the coupling that leaks, port, and the relay box, starboard
z = -5.5 * step; L["leak"] = [-1.33, .36, z]; S.lathe([(.16, -.2), (.2, -.18), (.2, -.05), (.15, -.04), (.15, .04), (.2, .05), (.2, .18), (.16, .2)], (-1.33, .36, z), turn(x=math.pi / 2), STEEL, metal=1, seg=16); S.tube([(-1.33, .5, z), (-1.4, .9, z), (-1.44, 1.1, z)], .03, STEEL, metal=1); S.box((-1.42, 1.32, z), (.1, .5, .6), DARK, "paint", bevel=.02); S.sign((-1.365, 1.36, z), .34, .34, (0, 0, -1), (0, 1, 0), UV["gauge"]); L["dial"] = [-1.36, 1.36, z]
spot("leak", (-.72, 0, z), (-1.33, 1.0, z)); L["wheel"] = [-1.2, .92, z + .0]
z = -10.5 * step; S.at((1.47, 0, z), STAR); S.box((0, 1.25, .1), (.9, 1.0, .2), GREY, "paint", bevel=.02); S.box((0, 1.25, .2), (.76, .84, .02), BLACK, "soft", bevel=.005); S.sign((0, 1.53, .213), .5, .22, (1, 0, 0), (0, 1, 0), UV["scr2"], (1, 1, 1, .35)); S.sign((.0, .62, .06), .2, .2, (1, 0, 0), (0, 1, 0), UV["volt"]); S.at(); spot("relay", (.62, 0, z), (1.4, 1.2, z)); L["levers"] = [[1.25, 1.08, round(z + (i - 1.5) * .15, 3)] for i in range(4)]
below((0, -7, -20), 26, 60, .55); bulkhead(S, -40, HU, BR, None, "deck")

# ==== The hub: water going up, a warden's post, a door for people who live here
shell(S, -51.9, -40.1, *HU, bays=4, wall=GREY, low=DARK, ceil=DARK, lit=(0, 3), strip=("#ffd9a8", 16), gap=((1, 1), (1, 2), (2, 1), (2, 2), (1, 6), (2, 6)))
b0, b1 = -51.9 + 2.95, -51.9 + 8.85; zm = (b0 + b1) / 2
for z in (b0, zm, b1): S.box((-4.2, 1.45, z), (.16, 2.4, .16), DARK, "paint", bevel=.02)                   # the window
for y0, y1 in ((.28, .7), (2.35, 2.55)): S.box((-4.22, (y0 + y1) / 2, zm), (.16, y1 - y0, b1 - b0), GREY, "paint", bevel=.02)
S.lathe([(.75, 0), (.75, .1), (.62, .14), (.62, .5), (.5, .55)], (0, 0, zm), col=DARK, seg=28); S.lathe([(.5, 2.7), (.62, 2.75), (.62, 3.05), (.75, 3.1), (.75, 3.2)], (0, 0, zm), col=DARK, seg=28); L["column"] = [0, zm, .75]
for i in range(4): a = i * math.pi / 2 + .785; S.tube([(math.cos(a) * .55, .5, zm + math.sin(a) * .55), (math.cos(a) * .55, 2.8, zm + math.sin(a) * .55)], .03, STEEL, metal=1, seg=8)
for sg, R in ((1, ID), (-1, turn(y=math.pi))): S.sign((0, .32, zm + sg * .64), .8, .13, (sg, 0, 0), (0, 1, 0), UV["rain"])
lampy(S, np.array([0, 1.6, zm + .44]), .7, 2.0, np.array([1., 0, 0]), np.array([0, 1., 0]), GLOW, 9); lampy(S, np.array([0, 1.6, zm - .44]), .7, 2.0, np.array([-1., 0, 0]), np.array([0, 1., 0]), GLOW, 9); lampy(S, np.array([-.44, 1.6, zm]), .7, 2.0, np.array([0, 0, 1.]), np.array([0, 1., 0]), GLOW, 9); lampy(S, np.array([.44, 1.6, zm]), .7, 2.0, np.array([0, 0, -1.]), np.array([0, 1., 0]), GLOW, 9)
S.at((-3.0, 0, -50.6), ID); S.box((0, .5, 0), (1.7, .95, .6), DARK, "paint", bevel=.03); S.box((0, 1.0, 0), (1.8, .06, .75), "#6d6a62", "paint", bevel=.015, metal=.5); S.box((-.4, 1.25, -.1), (.6, .42, .05), DARK, "paint", turn(x=-.15), .015); S.sign((-.4, 1.25, -.068), .52, .33, (1, 0, 0), (0, 1, .15), UV["scr1"], (1, 1, 1, .4), 1.2); lamp(S, (.55, 1.5, -.1), (.22, .015, .1), "#ffcf96", 26); S.tube([(.55, 1.03, -.2), (.55, 1.4, -.24), (.55, 1.52, -.12)], .012, STEEL, metal=1); S.at(); spot("card", (-3.0, 0, -49.75), (-2.85, 1.05, -50.5)); L["card"] = [-2.7, 1.045, -50.45]
for x, z in ((3.3, -51.2), (3.35, -41.0), (-3.4, -41.1)): S.box((x, .45, z), (1.1, .9, .9), [RUST, "#3b5a70", MOSS][int(abs(z)) % 3], "paint", turn(y=.1), .04)
pipes(S, -51.8, -40.2, [(-2.6, 3.05, .09, "#6f8a78", 0), (2.6, 3.06, .06, STEEL, 1), (2.4, 3.1, .03, ORANGE, 0)]); below((-7, -4, zm), 5, 16, .9)
bulkhead(S, -52, LI, HU, None, "lift")
shell(S, -54.8, -52.1, *LI, bays=1, wall=ORANGE, low=DARK, ceil=DARK, lit=(), rows=(.5, .5)); lamp(S, (0, 2.46, -53.4), (.7, .02, .7), "#ffb45a", 14)
S.box((0, 1.2, -54.75), (2.3, 2.3, .08), DARK, "paint", bevel=.03); S.box((.9, 1.2, -52.35), (.16, .34, .08), GREY, "paint", bevel=.02); lamp(S, (.9, 1.28, -52.4), (.05, .05, .01), "#ff5a30", 8); spot("ride", (.35, 0, -52.95), (1.1, 1.2, -52.4)); spot("lift", (0, 0, -51.2), (0, 1.2, -52.2))

# ==== A home. The only clean room in the game
o = np.array([4.32, 0, zm]); S.at(o, turn(y=math.pi / 2)); shell(S, .1, 6.2, *HO, bays=3, wall=CLEAN, low=WOOD, ceil=CLEAN, lit=(0, 1, 2), strip=("#fff0da", 13), floor="paint", rows=(.36, .64)); n0 = len(L["solids"]); bulkhead(S, 0, HO[:1] + (3.2,) + HO[2:], HO, None, None, col=GREY); del L["solids"][n0:]
S.box((0, .012, 3.1), (3.0, .02, 3.6), "#7d4a36", "soft", bevel=.004); S.box((-1.9, .42, 3.4), (1.0, .4, 2.4), "#c9bfa8", "soft", bevel=.08); S.box((-2.5, .8, 3.4), (.3, .7, 2.4), "#c9bfa8", "soft", bevel=.08); S.box((-.3, .34, 3.4), (.7, .06, 1.2), WOOD, "paint", bevel=.02); S.box((-.3, .17, 3.4), (.4, .3, .8), DARK, "paint", bevel=.02)
for x, c in ((2.4, "#4f7a48"), (2.55, "#6a8f4a")): S.box((x, .3, 1.0 + (x - 2.4) * 8), (.5, .6, .5), CLEAN, "paint", bevel=.04)
rnd = np.random.default_rng(4)
for zz in (1.0, 2.2):                                                                                       # something green. Nothing else in the game is
    for i in range(26): a, t = rnd.random() * 6.28, rnd.random() * .5; c = np.array([2.42, .62, zz]); d = np.array([math.cos(a) * t, .35 + rnd.random() * .75, math.sin(a) * t]); S.tube([c, c + d * [.4, .7, .4], c + d], [.018, .03, .004], ["#3f6b38", "#5c8a3f", "#2f5a3a"][i % 3], "soft", seg=5)
for x, y, a, b in ((0, .3, 6.1, .62), (0, 2.5, 6.1, .5), (-2.6, 1.43, .9, 1.7), (2.6, 1.43, .9, 1.7)): S.box((x, y, 6.16), (a, b, .12), CLEAN, "paint", bevel=.015)
for x in (-.72, .72): S.box((x, 1.43, 6.18), (.06, 1.66, .08), WOOD, "paint", bevel=.01)
S.box((0, .63, 6.05), (4.4, .05, .3), WOOD, "paint", bevel=.015)
S.box((2.7, .5, 4.6), (.55, 1.0, 1.7), WOOD, "paint", bevel=.02); S.box((2.66, 1.02, 4.6), (.65, .05, 1.8), CLEAN, "paint", bevel=.015); S.box((2.85, 1.5, 4.6), (.28, .9, .8), STEEL, "paint", bevel=.03, metal=.8); S.tube([(2.7, 1.2, 4.6), (2.55, 1.2, 4.6), (2.52, 1.12, 4.6)], .02, STEEL, metal=1)
S.lathe([(.05, 0), (.06, .13), (.052, .13), (.045, .01)], (2.5, 1.045, 4.6), col=CLEAN, seg=16); S.at(); Q = turn(y=math.pi / 2); w = lambda *p: (Q @ np.array(p, float) + o).round(3).tolist(); spot("filter", w(1.95, 0, 4.6), w(2.85, 1.45, 4.6)); L["cup"] = w(2.5, 1.045, 4.6); L["host"] = [*w(-1.25, 0, 3.0), 0]; L["homeDoor"] = o.tolist()

L["doors"] = [[0, 0, 0, 0], [0, 0, -40, 0], [round(float(o[0]), 3), 0, round(float(zm), 3), 1], [0, 0, -52, 0]]
r = .3; L["floor"] = [[-1.35, 1.2, .35, 3.15], [-1.0, 1.0, 2.8, 8.6], [-.32, .32, -.6, .6], [-1.02, 1.02, -39.6, -.4], [-.32, .32, -40.6, -39.4], [-3.75, 3.7, -51.55, -40.45], [3.4, 4.9, zm - .32, zm + .32], [4.75, 10.1, zm - 2.6, zm + 2.6], [-.32, .32, -52.6, -51.4], [-.95, .95, -54.3, -52.4]]
L["solids"] = [[-4, -1.9, -51.2, -50.0], [2.6, 4.2, -52, -50.6], [2.7, 4.2, -41.6, -40.2], [-4.2, -2.7, -41.7, -40.3], [.5, 2.2, 1.1, 2.4], [6.4, 9.0, zm + .75, zm + 2.8], [7.0, 8.5, zm - .2, zm + .9], [8.0, 10, zm - 3, zm - 2.38], [4.9, 7.0, zm - 3, zm - 1.95], [-2.2, -1.45, .5, 3]]; L["solids"] = [[round(float(v), 3) for v in q] for q in L["solids"]]; L["floor"] = [[round(float(v), 3) for v in q] for q in L["floor"]]
spot("bunk", (.72, 0, 6.9), (1.7, .55, 6.9)); L["bunk"] = [1.72, .5, 6.9]
L["props"] = [["modified-thermos", 1.6, .745, 1.55, .6, 1], ["long-life-food", 1.35, .745, 1.98, 2.2, 1], ["plastic-crate-03", -1.75, 0, 8.55, .3, 1], ["plastic-crate-03", 3.3, .9, -51.2, .4, 1], ["plastic-crate-03", 2.4, 0, -51.3, 1.3, 1], ["metal-tool-chest", 3.35, .9, -41.0, -1.4, 1]]

if __name__ == "__main__":
    bpy, s = blender(); dead = hidden(bpy, S); S.drop(dead); print("hidden", len(dead)); size = 512 if A.quick else 2048; T = S.arrays()[1]; print(len(T), "triangles", round(pack([S], size), 1), "texels/m", flush=True)
    G = part = Shape(3); G.box((0, .03, .09), (.032, .045, .2), BLACK, "paint", bevel=.006, metal=.7); G.box((0, -.035, .01), (.028, .1, .045), "#2a2622", "soft", turn(x=-.2), .008); G.box((0, .058, .12), (.012, .012, .14), STEEL, "paint", bevel=.003, metal=1); lamp(G, (0, .03, .192), (.012, .012, .004), "#ff5a30", 1); ship_out(G, "sidearm", B, "prop", lm=False)
    if not A.shapes:
        import math as _m, pyoidn
        spec = (HOME.parent / "storeroom/build.py").read_text(); ns = dict(np=np, pyoidn=pyoidn, math=_m, Image=Image, OUT=HOME / "tex"); i = spec.index("def denoise"); exec(spec[i:spec.index("def textures")], ns)
        w_ = s.world.node_tree.nodes["Background"]; w_.inputs[0].default_value = (.45, .6, .8, 1); w_.inputs[1].default_value = .12; m = mesh(bpy, S, "net"); sun = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN")); sun.data.energy = 9; sun.data.angle = .02; sun.data.color = (1, .82, .6); d = L["sun"] = [-.72, .42, -.55]
        from mathutils import Vector; sun.rotation_euler = Vector((d[0], -d[2], d[1])).to_track_quat("Z", "Y").to_euler(); s.collection.objects.link(sun)
        px = bake(bpy, s, m, size, 24 if A.quick else 64); L["light"] = ns["encode"](ns["denoise"](px), "net"); print("baked", L["light"], flush=True)
    S.drop(FAKE.get(id(S), ())); V, T = S.arrays(); zc, xc = V[T[:, 0], 2], V[T[:, 0], 0]; where = np.where(xc > 4.3, 3, np.where(zc > -.05, 0, np.where(zc > -40.05, 1, 2)))
    for k in range(4): q = Shape(1); q.v, q.t, q.lm = [V], [T[where == k]], S.lm; print(k, (where == k).sum()); ship_out(q, f"net{k + 1}", B, "hero")
    f = HOME / "net.json"; old = json.loads(f.read_text()) if f.exists() else {}; L["light"] = L.get("light") or old.get("light"); L["sun"] = [-.72, .42, -.55]; f.write_text(json.dumps({k: v for k, v in L.items() if v or k == "solids"}))
