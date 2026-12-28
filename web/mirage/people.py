#!/usr/bin/env python3
"""Soldiers: dress MakeHuman's free body, put the free animations on it, and pose both hands on a rifle. Writes build/people.bin/.json.

Everyone shares one skeleton and one set of parts; the game picks which parts each person wears.
`people.py preview` also renders a line-up to /tmp/people.png.
"""
import gzip, struct, sys
from pack import *
import bmesh  # only importable once pack has loaded bpy
from mathutils import Quaternion
from mathutils.bvhtree import BVHTree

MH = SRC / "anny/anny/data/mpfb2"; rng = np.random.RandomState(3)
nz = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)
# ---------------------------------------------------------------- body
V, groups, g = [], {}, None
for l in open(MH / "3dobjs/base.obj"):
    if l.startswith("v "): V.append([float(x) for x in l.split()[1:4]])
    elif l.startswith("g "): g = l.split()[1]; groups.setdefault(g, [])
    elif l.startswith("f "): groups[g].append([int(x.split("/")[0]) - 1 for x in l.split()[1:]])
V = np.array(V)
def target(path, w):
    for l in gzip.open(MH / "targets" / (path + ".target.gz"), "rt"):
        p = l.split()
        if len(p) == 4 and p[0].isdigit(): V[int(p[0])] += w * np.array([float(x) for x in p[1:]])
target("macrodetails/caucasian-male-young", 1); target("macrodetails/universal-male-young-averagemuscle-averageweight", .55); target("macrodetails/universal-male-young-maxmuscle-averageweight", .45)
bv = np.unique(np.concatenate([np.ravel(f) for f in groups["body"]])); s = 1.80 / (V[bv, 1].max() - V[bv, 1].min()); V *= s; V[:, 1] -= V[bv, 1].min()
rig = json.load(open(MH / "rigs/standard/rig.game_engine.json")); W0 = json.load(open(MH / "rigs/standard/weights.game_engine.json"))["weights"]
def joint(e): return V[np.unique(np.ravel(groups[e["cube_name"]]))].mean(0) if e["strategy"] == "CUBE" else V[e["vertex_indices"]].mean(0) if "vertex_indices" in e else V[e["vertex_index"]]
HEAD = {k: joint(b["head"]) for k, b in rig.items()}; TAIL = {k: joint(b["tail"]) for k, b in rig.items()}
BONES = ["pelvis", "spine_01", "spine_02", "spine_03", "neck_01", "head"] + [f"{b}_{x}" for x in "lr" for b in ("clavicle", "upperarm", "lowerarm", "hand", "thigh", "calf", "foot", "ball")]
PAR = {b: rig[b]["parent"] for b in BONES}; PAR["pelvis"] = None; BI = {b: i for i, b in enumerate(BONES)}
# close the fingers round a grip, then let the hand bone carry them
w_all = {k: np.zeros(len(V)) for k in rig}
for k, v in W0.items():
    a = np.array(v)
    if len(a): w_all[k][a[:, 0].astype(int)] = a[:, 1]
def rot(axis, a): return np.array(Quaternion(Vector(axis), a).to_matrix())
PALM = {}
for x, sg in (("l", 1), ("r", -1)):
    wr = HEAD["hand_" + x]; n = nz(np.cross(HEAD["index_01_" + x] - wr, HEAD["pinky_01_" + x] - wr)); n = n if n @ np.array([-sg, -.6, 0]) > 0 else -n; PALM[x] = n
    for f, curl in (("index", (.75, .8, .5)), ("middle", (.9, .9, .6)), ("ring", (1., .95, .6)), ("pinky", (1.05, .95, .6)), ("thumb", (.15, .35, .3))):
        M = np.eye(4); d = nz(HEAD[f"middle_01_{x}"] - wr); ax = nz(np.cross(d, n))
        if f == "thumb": ax = nz(np.cross(nz(TAIL[f"thumb_03_{x}"] - HEAD[f"thumb_01_{x}"]), nz(n * .4 + d * .1 - nz(HEAD["index_01_" + x] - HEAD["pinky_01_" + x]) * .8)))
        acc = np.zeros_like(V); tot = np.zeros(len(V))
        for i in range(3):
            b = f"{f}_0{i + 1}_{x}"; R = np.eye(4); R[:3, :3] = rot(ax, curl[i]); p = HEAD[b]; R[:3, 3] = p - R[:3, :3] @ p; M = M @ R; w = w_all[b]
            acc += w[:, None] * (V @ M[:3, :3].T + M[:3, 3]); tot += w
        V = V * (1 - tot)[:, None] + acc
WT = np.zeros((len(V), len(BONES)))
for k, w in w_all.items():
    b = k
    while b not in BI: b = rig[b]["parent"] or "pelvis"
    WT[:, BI[b]] += w
WT /= np.maximum(WT.sum(1, keepdims=True), 1e-6)
H = np.array([HEAD[b] for b in BONES])
# ---------------------------------------------------------------- dressing: every piece is (positions, faces, weights, colour, camo)
def dom(*names): return WT[:, [BI[n] for n in names]].sum(1)
def noise3(p, f, seed):
    r = np.random.RandomState(seed); o = np.zeros(len(p))
    for _ in range(7): d = nz(r.normal(size=3)); o += np.sin(p @ d * f * r.uniform(.7, 1.5) + r.rand() * 7)
    return o / 3.2
def shell(mask, offset, tri, smooth=6, crease=0., seed=0, drape=None, sub=1):
    """Cloth: the skin under `mask`, moved outward, evened out and creased round the joints."""
    F = [f for f in groups["body"] if all(mask[i] for i in f)]; ids = np.unique(np.ravel(F)); m = -np.ones(len(V), int); m[ids] = np.arange(len(ids))
    me = bpy.data.meshes.new("s"); me.from_pydata(V[ids].tolist(), [], [[int(m[i]) for i in f] for f in F]); me.update(); o = bpy.data.objects.new("s", me); bpy.context.collection.objects.link(o)
    for j, b in enumerate(BONES):
        w = WT[ids, j]; k = np.flatnonzero(w > .004)
        if len(k):
            vg = o.vertex_groups.new(name=b)
            for i in k: vg.add([int(i)], float(w[i]), "REPLACE")
    if sub: q = o.modifiers.new("a", "SUBSURF"); q.levels = sub
    if smooth: q = o.modifiers.new("b", "SMOOTH"); q.factor = .5; q.iterations = smooth
    o, me = bake(o); p = co(me); n = vn(me); d = offset(p) if callable(offset) else offset
    if crease:
        k = np.zeros(len(p))
        for b, r in (("lowerarm_l", .15), ("lowerarm_r", .15), ("calf_l", .17), ("calf_r", .17), ("foot_l", .16), ("foot_r", .16), ("upperarm_l", .13), ("upperarm_r", .13), ("thigh_l", .15), ("thigh_r", .15), ("spine_01", .13)): k = np.maximum(k, np.exp(-((np.linalg.norm(p - HEAD[b], axis=1) / r) ** 2)))
        ax = np.array([.15, 1, .1]); fold = np.sin(p @ ax * 150 + noise3(p, 24, seed) * 3.2) * (.35 + .65 * k); fold = np.sign(fold) * np.abs(fold) ** .8; d = d + crease * (fold + .7 * noise3(p, 34, seed + 1))
    p = p + n * np.reshape(d, (-1, 1))
    if drape: p = drape(p)
    me.vertices.foreach_set("co", p.astype("f").ravel()); me.update()
    if tris(o) > tri: q = o.modifiers.new("d", "DECIMATE"); q.ratio = tri / tris(o); o, me = bake(o)
    return grab(o, me)
def bake(o):
    me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); n = [g.name for g in o.vertex_groups]; c = bpy.data.objects.new("b", me); bpy.context.collection.objects.link(c)
    for k in n:
        if k not in c.vertex_groups: c.vertex_groups.new(name=k)
    bpy.data.objects.remove(o); bpy.context.view_layer.update(); return c, me
def co(me): a = np.empty(len(me.vertices) * 3, "f"); me.vertices.foreach_get("co", a); return a.reshape(-1, 3).astype(float)
def vn(me): a = np.empty(len(me.vertices) * 3, "f"); me.vertices.foreach_get("normal", a); return a.reshape(-1, 3).astype(float)
def grab(o, me):
    n = [g.name for g in o.vertex_groups]; w = np.zeros((len(me.vertices), len(BONES)))
    for i, v in enumerate(me.vertices):
        for e in v.groups: w[i, BI[n[e.group]]] = e.weight
    me.calc_loop_triangles(); return co(me), np.array([t.vertices[:] for t in me.loop_triangles]), w / np.maximum(w.sum(1, keepdims=True), 1e-6)
def solid(kind, c, size, bone, bevel=.012, turn=None, warp=0, seed=0, seg=12, tri=None, near=False):
    """A hard piece (box, tube, ball or ring) fixed to one bone, or, with `near`, following the nearest skin."""
    b = bmesh.new()
    if kind == "box": bmesh.ops.create_cube(b, size=1)
    elif kind == "tube": bmesh.ops.create_cone(b, cap_ends=True, segments=seg, radius1=.5, radius2=.5, depth=1)
    elif kind == "ball": bmesh.ops.create_uvsphere(b, u_segments=seg + 4, v_segments=seg, radius=.5)
    elif kind == "ring":
        R, r = 1, size[3]; vs = []
        for i in range(seg * 2):
            a = i / seg * math.pi; vs.append([b.verts.new((math.cos(a) * (.5 + r * math.cos(t)), math.sin(t) * size[4], math.sin(a) * (.5 + r * math.cos(t)))) for t in np.arange(8) / 8 * 2 * math.pi])
        for i in range(seg * 2):
            for j in range(8): b.faces.new([vs[i][j], vs[i][(j + 1) % 8], vs[(i + 1) % (seg * 2)][(j + 1) % 8], vs[(i + 1) % (seg * 2)][j]])
    for v in b.verts: v.co = Vector([v.co[k] * size[k] for k in range(3)])
    if bevel and kind in ("box", "tube"): bmesh.ops.bevel(b, geom=[e for e in b.edges if kind == "box" or e.calc_face_angle(0) > .8], offset=bevel, segments=2, affect="EDGES", profile=.6)
    bmesh.ops.triangulate(b, faces=b.faces[:]); bmesh.ops.recalc_face_normals(b, faces=b.faces[:]); p = np.array([v.co[:] for v in b.verts]); b.verts.index_update(); f = np.array([[v.index for v in t.verts] for t in b.faces]); b.free()
    if turn is not None: p = p @ np.asarray(turn).T
    p = p + np.asarray(c)
    if warp: p = p + nz(p - np.asarray(c)) * (noise3(p, 45, seed) * warp)[:, None]
    w = np.zeros((len(p), len(BONES)))
    if near:
        from scipy.spatial import cKDTree
        d, i = cKDTree(V[bv]).query(p, k=6); q = 1 / (d + .01); w = (WT[bv[i]] * (q / q.sum(1, keepdims=True))[..., None]).sum(1)
    else: w[:, BI[bone]] = 1
    return p, f, w
PARTS = {}
def add(part, piece, colour, camo=0., dirt=.12): PARTS.setdefault(part, []).append((*piece, np.array(colour, float), camo, dirt))
def skin_of(names, tri, colour, part, off=0.):
    F = [f for n in names for f in groups[n]]; ids = np.unique(np.ravel(F)); return ids, F
Y = V[:, 1]; hd = HEAD["head"]; torso = dom("pelvis", "spine_01", "spine_02", "spine_03", "clavicle_l", "clavicle_r"); arms = dom("upperarm_l", "upperarm_r", "lowerarm_l", "lowerarm_r"); legs = dom("thigh_l", "thigh_r", "calf_l", "calf_r")
hands = dom("hand_l", "hand_r"); feet = dom("foot_l", "foot_r", "ball_l", "ball_r"); headw = dom("head", "neck_01"); waist = HEAD["spine_01"][1]; neckY = HEAD["neck_01"][1]
TAN, KHAKI, OLIVE, BROWN, DARK, SKIN, SAND = (.56, .47, .34), (.45, .39, .27), (.27, .28, .19), (.27, .19, .13), (.085, .083, .08), (.55, .36, .26), (.68, .58, .43)
add("base", shell((torso + arms + headw * (Y < neckY + .045) > .5) & (Y > waist - .13) & (hands < .55), lambda p: .017 + .010 * (p[:, 1] < waist + .06), 3300, 7, .0042, 1), KHAKI, 1)
add("base", shell(((legs + dom("pelvis")) > .5) & (Y < waist + .03) & (Y > .135), lambda p: .019 + .022 * np.exp(-((p[:, 1] - .24) / .08) ** 2), 2900, 7, .0056, 2), KHAKI, 1)
add("base", shell((feet + dom("calf_l", "calf_r") > .5) & (Y < .275) & (Y > .06), lambda p: .017 + .004 * np.sin(p[:, 1] * 230), 900, 8), BROWN, 0)
def boot(x):
    """The upper of a boot: the hull of the foot, so no toes show."""
    q = V[(dom("foot_" + x, "ball_" + x) > .5) & (Y < .125)]; b = bmesh.new(); [b.verts.new(v) for v in q]; r = bmesh.ops.convex_hull(b, input=b.verts); bmesh.ops.delete(b, geom=[v for v in b.verts if not v.link_faces], context="VERTS"); bmesh.ops.triangulate(b, faces=b.faces[:])
    me = bpy.data.meshes.new("boot"); b.to_mesh(me); b.free(); o = bpy.data.objects.new("boot", me); bpy.context.collection.objects.link(o); m = o.modifiers.new("r", "REMESH"); m.mode = "VOXEL"; m.voxel_size = .009; m = o.modifiers.new("s", "SMOOTH"); m.iterations = 10; m = o.modifiers.new("d", "DECIMATE"); m.ratio = .16
    o, me = bake(o); p, f, _ = grab(o, me); p = p + vn(me) * .009; p[:, 1] = np.maximum(p[:, 1], .012); w = np.zeros((len(p), len(BONES))); t = np.clip((p[:, 2] - HEAD["ball_" + x][2]) / .03 + .5, 0, 1); w[:, BI["foot_" + x]] = 1 - t; w[:, BI["ball_" + x]] = t; return p, f, w
for x in "lr": add("base", boot(x), BROWN, 0)
for x in "lr":
    b = HEAD["ball_" + x]; a = HEAD["foot_" + x]; m = (b * .62 + a * .38); add("base", solid("box", (m[0], .014, m[2] + .012), (.112, .036, .315), "foot_" + x, .016), DARK)
    k = HEAD["calf_" + x]; add("pads", solid("ball", k + np.array([0, .012, .058]), (.125, .17, .075), "calf_" + x, seg=8), OLIVE)
add("base", shell(hands > .35, .0045, 1700, 2), BROWN, 0)
face = (dom("head", "neck_01") > .3) & (Y > neckY - .03); F = shell(face, 0., 3400, 0, sub=0); add("face", F, SKIN)
for x in "lr":
    e = np.unique(np.ravel(groups[f"helper-{x}-eye"])); c = V[e].mean(0); r = float(np.ptp(V[e][:, 0])); add("face", solid("ball", c, (r, r, r), "head", seg=6), (.5, .47, .43)); add("face", solid("ball", c + np.array([0, 0, r * .36]), (r * .5, r * .5, r * .36), "head", seg=6), (.03, .022, .02))
eye = (HEAD["head"] * 0 + sum(V[np.unique(np.ravel(groups[f"helper-{x}-eye"]))].mean(0) for x in "lr") / 2); top = Y.max(); crown = np.array([0, top - .115, eye[2] - .085])
# headgear
def dome(c, sx, sy, sz, cut, tri=900, seg=18, warp=0, brim=0):
    p, f, w = solid("ball", c, (sx, sy, sz), "head", seg=seg, warp=warp, seed=5); lim = cut(p); k = lim[f].all(1); used = np.unique(f[k]); m = -np.ones(len(p), int); m[used] = np.arange(len(used)); return p[used], m[f[k]], w[used]
add("helmet", dome(crown + np.array([0, .012, 0]), .232, .27, .272, lambda p: p[:, 1] > crown[1] - .035 - .035 * (p[:, 2] < crown[2] + .02) + .03 * (p[:, 2] > crown[2] + .09), warp=.0012), TAN, .8)
add("helmet", solid("ring", crown + np.array([0, -.026, -.004]), (.226, .1, .262, .011, .14), "head", seg=12), TAN, .8); add("helmet", solid("box", crown + np.array([0, .035, .138]), (.045, .04, .018), "head", .006), DARK)
add("helmet", solid("ring", crown + np.array([0, .018, 0]), (.236, .1, .276, .007, .12), "head", seg=12), OLIVE)
gog = eye + np.array([0, .078, .03]); add("goggles", solid("box", gog + np.array([0, .0, .02]), (.165, .062, .05), "head", .022, turn=rot((1, 0, 0), -.25)), DARK)
add("shades", solid("box", eye + np.array([-.034, -.004, .022]), (.058, .038, .016), "head", .007), (.02, .02, .022)); add("shades", solid("box", eye + np.array([.034, -.004, .022]), (.058, .038, .016), "head", .007), (.02, .02, .022))
for q in (-1, 1): add("shades", solid("box", eye + np.array([q * .07, .004, -.045]), (.006, .01, .13), "head", .002), (.02, .02, .022))
# headscarf round the neck and jaw, and a wrapped one for the head
for i, (dy, r, z) in enumerate(((-.0, .205, .0), (.032, .19, .012), (-.035, .235, .012))): add("scarf", solid("ring", np.array([0, neckY + .035 + dy, HEAD["neck_01"][2] + .012 + z]), (r, .1, r * 1.05, .034, .42), "neck_01", turn=rot((1, 0, .3 * (i - 1)), .2 + .1 * i), warp=.006, seed=i, seg=12), SAND, .0, .25)
wrap = shell((dom("head") > .5) & (Y > eye[1] - .13), lambda p: .013 + .008 * noise3(p, 30, 4), 1300, 8, drape=None); p, f, w = wrap; fr = lambda q: ~((np.abs(q[:, 0]) < .062) & (q[:, 2] > eye[2] - .03) & (np.abs(q[:, 1] - eye[1] - .004) < .026)); k = fr(p)[f].all(1); add("wrap", (p, f[k], w), SAND, 0, .25)
for i in range(3): add("wrap", solid("ring", crown + np.array([0, .0 + i * .022, -.003]), (.196 - .012 * i, .1, .236 - .012 * i, .021, .26), "head", turn=rot((.25 * (i - 1), 0, 1), .13 * (1 - i)), warp=.004, seed=i + 7), SAND, 0, .25)
# beret and cap, boonie hat for snipers, the hood under a ghillie suit
p, f, w = solid("ball", crown + np.array([-.010, .034, -.004]), (.238, .15, .262), "head", seg=20, seed=5, warp=.003)
low = np.clip((-.02 - (p[:, 0] - crown[0])) / .1, 0, 1); p[:, 1] = np.maximum(p[:, 1], crown[1] + .018 - .026 * low); p[:, 1] += .022 * np.clip((p[:, 2] - crown[2]) / .12, -1, 1) ** 2 * (p[:, 2] > crown[2]) - .03 * low * (p[:, 1] > crown[1] + .03); add("beret", (p, f, w), (.33, .04, .035)); add("beret", solid("ring", crown + np.array([0, .022, 0]), (.196, .1, .236, .008, .16), "head"), DARK)
add("boonie", dome(crown + np.array([0, .03, 0]), .222, .215, .262, lambda p: p[:, 1] > crown[1] + .01, warp=.003), KHAKI, 1); add("boonie", solid("tube", crown + np.array([0, .026, 0]), (.36, .40, .012), "head", .004, turn=rot((1, 0, 0), math.pi / 2), warp=.012, seed=2, seg=20), KHAKI, 1)
def veil(p): q = p.copy(); d = np.clip((neckY + .11 - q[:, 1]) / .12, 0, 1); q[:, 0] *= 1 + .5 * d; q[:, 2] -= .02 * d; return q
hood = shell((headw + dom("spine_03", "clavicle_l", "clavicle_r") > .5) & (Y > neckY - .06) & ~((V[:, 2] > eye[2] - .055) & (Y < eye[1] + .035) & (Y > neckY + .035)), lambda p: .03 + .006 * noise3(p, 26, 8), 1500, 14, drape=veil); add("hood", hood, KHAKI, 1)
# load carriage
ch = (HEAD["spine_03"] + HEAD["spine_02"]) / 2; sh = HEAD["upperarm_l"]
vest = shell((dom("spine_01", "spine_02", "spine_03", "clavicle_l", "clavicle_r") > .7) & (np.abs(V[:, 0]) < .165) & (Y > waist + .02) & (Y < neckY - .012), lambda p: .036 * np.clip((.185 - np.abs(p[:, 0])) / .045, .35, 1), 1500, 16); add("vest", vest, TAN, 0)
front = lambda y: V[(np.abs(V[:, 0]) < .1) & (np.abs(Y - y) < .02) & (torso > .8)][:, 2].max(); back = lambda y: V[(np.abs(V[:, 0]) < .1) & (np.abs(Y - y) < .02) & (torso > .8)][:, 2].min()
yb = waist + .13; add("vest", solid("box", (0, yb + .11, front(yb + .11) + .045), (.255, .27, .034), "spine_02", .014, turn=rot((1, 0, 0), -.1)), TAN); add("vest", solid("box", (0, yb + .12, back(yb + .12) - .04), (.27, .32, .034), "spine_02", .014), TAN)
for i in range(3): add("vest", solid("box", (-.088 + .088 * i, yb + .03, front(yb + .02) + .078), (.078, .15, .042), "spine_02", .011, turn=rot((1, 0, 0), -.1)), OLIVE); add("vest", solid("box", (-.088 + .088 * i, yb + .085, front(yb + .02) + .098), (.074, .05, .012), "spine_02", .004), TAN)
add("vest", solid("box", (.115, yb + .21, front(yb + .2) + .05), (.055, .13, .035), "spine_03", .008), DARK); add("vest", solid("tube", (.128, yb + .33, front(yb + .2) + .05), (.009, .009, .16), "spine_03", .002, turn=rot((1, 0, 0), math.pi / 2), seg=6), DARK)
bw = np.abs(V[(np.abs(Y - waist + .03) < .02) & (torso > .8)][:, 0]).max(); bz = V[(np.abs(Y - waist + .03) < .02) & (torso > .8)][:, 2]
add("belt", solid("ring", (0, waist - .03, (bz.max() + bz.min()) / 2), (bw * 2 + .075, .1, np.ptp(bz) + .075, .012, .42), "pelvis", seg=14), OLIVE)
for a, sz in ((.9, (.09, .12, .05)), (2.2, (.09, .13, .055)), (4.4, (.13, .12, .07)), (5.6, (.08, .12, .05))): d = np.array([math.cos(a), 0, math.sin(a)]); add("belt", solid("box", np.array([d[0] * (bw + .055), waist - .055, (bz.max() + bz.min()) / 2 + d[2] * (np.ptp(bz) / 2 + .06)]), (sz[0], sz[1], sz[2]), "pelvis", .013, turn=rot((0, 1, 0), math.pi / 2 - a)), BROWN if a < 1 else OLIVE)
pk = np.array([0, yb + .15, back(yb + .15) - .12]); add("pack", solid("box", pk, (.31, .42, .17), "spine_03", .05, warp=.007, seed=3), OLIVE, .7); add("pack", solid("box", pk + np.array([0, -.06, -.1]), (.23, .2, .07), "spine_03", .025, warp=.004, seed=4), OLIVE, .7); add("pack", solid("tube", pk + np.array([0, .235, .0]), (.12, .12, .36), "spine_03", .02, turn=rot((0, 1, 0), math.pi / 2), warp=.004, seed=6), TAN, .3)
add("radio", solid("box", pk + np.array([0, -.02, .015]), (.27, .34, .13), "spine_03", .012), OLIVE); add("radio", solid("tube", pk + np.array([-.1, .5, 0]), (.012, .012, .8), "spine_03", .002, turn=rot((1, 0, 0), math.pi / 2), seg=6), DARK); add("radio", solid("box", pk + np.array([.06, .16, -.05]), (.1, .03, .05), "spine_03", .005), DARK)
add("coat", solid("box", (0, waist - .03, bz.max() + .034), (.052, .042, .012), "pelvis", .004), (.5, .4, .2)); add("coat", solid("tube", (.0, yb + .1, front(yb + .1) + .07), (.055, .055, .15), "spine_02", .008, turn=rot((0, 1, 0), 0) @ rot((1, 0, 0), math.pi / 2), seg=10), DARK)
for q in (-1, 1): add("coat", solid("box", (q * .15, sh[1] + .055, sh[2] - .003), (.1, .012, .05), "clavicle_" + ("l" if q > 0 else "r"), .004, turn=rot((0, 0, 1), -q * .25)), (.5, .4, .2))
# ---------------------------------------------------------------- weapons for the garrison (rigid, muzzle +z, origin at the grip)
RIGID = {}
def hard(n, piece, colour, **k): RIGID.setdefault(n, []).append((piece[0], piece[1], np.array(colour, float)))
wood, steel = (.30, .155, .07), (.055, .056, .06)
B = lambda n, c, s, col, bev=.004, t=None: hard(n, solid("box", c, s, "head", bev, turn=t), col); T = lambda n, c, r, l, col, seg=10: hard(n, solid("tube", c, (r * 2, r * 2, l), "head", .0015, seg=seg), col)
B("carbine", (0, .035, .06), (.036, .062, .26), steel); B("carbine", (0, .068, .05), (.03, .016, .24), steel); B("carbine", (0, -.045, -.012), (.03, .1, .042), wood, .01, rot((1, 0, 0), .3)); B("carbine", (0, .008, -.19), (.036, .085, .26), wood, .012, rot((1, 0, 0), -.1)); B("carbine", (0, -.008, -.325), (.04, .125, .03), wood, .008)
B("carbine", (0, .034, .27), (.044, .05, .19), wood, .014); T("carbine", (0, .066, .27), .012, .2, wood); T("carbine", (0, .04, .46), .0085, .36, steel); T("carbine", (0, .04, .635), .012, .05, steel); T("carbine", (0, .066, .4), .008, .1, steel); B("carbine", (0, .078, .56), (.008, .06, .012), steel, .002); B("carbine", (0, .085, .15), (.018, .016, .03), steel, .002)
my, mz = -.005, .112
for i in range(6): a = i * .15; my -= .03 * math.cos(a); mz += .03 * math.sin(a); B("carbine", (0, my, mz), (.026, .036, .062), steel, .002, rot((1, 0, 0), -a))
for q in (-1, 1): hard("binocs", solid("tube", (q * .034, 0, .06), (.05, .05, .13), "head", .004, seg=12), steel); hard("binocs", solid("tube", (q * .03, 0, -.03), (.034, .034, .06), "head", .003, seg=10), steel)
B("binocs", (0, .004, .03), (.05, .022, .07), steel)
# ---------------------------------------------------------------- moves
def glb(p):
    b = open(p, "rb").read(); n = struct.unpack("<I", b[12:16])[0]; j = json.loads(b[20:20 + n]); return j, b[28 + n:]
def acc(j, b, i):
    a = j["accessors"][i]; v = j["bufferViews"][a["bufferView"]]; c = {"SCALAR": 1, "VEC3": 3, "VEC4": 4}[a["type"]]; return np.frombuffer(b, "<f4", a["count"] * c, v.get("byteOffset", 0) + a.get("byteOffset", 0)).reshape(a["count"], c).astype(float)
def qm(q): x, y, z, w = np.moveaxis(nz(q), -1, 0); return np.stack([np.stack([1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], -1), np.stack([2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], -1), np.stack([2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)], -1)], -2)
def mq(m):  # (…,3,3) to quaternions x y z w
    from scipy.spatial.transform import Rotation; return Rotation.from_matrix(m.reshape(-1, 3, 3)).as_quat().reshape(*m.shape[:-2], 4)
G2U = {"DEF-hips": "pelvis", "DEF-spine.001": "spine_01", "DEF-spine.002": "spine_02", "DEF-spine.003": "spine_03", "DEF-neck": "neck_01", "DEF-head": "head", "Head": "head"}
for a, b in (("shoulder", "clavicle"), ("upper_arm", "upperarm"), ("forearm", "lowerarm"), ("hand", "hand"), ("thigh", "thigh"), ("shin", "calf"), ("foot", "foot"), ("toe", "ball")):
    for x in "LR": G2U[f"DEF-{a}.{x}"] = f"{b}_{x.lower()}"
def between(a, b):
    a, b = nz(np.asarray(a, float)), nz(np.asarray(b, float)); return np.array(Vector(a).rotation_difference(Vector(b)).to_matrix())
FPS = 20
class Lib:
    def __init__(s, path):
        s.j, s.b = glb(path); s.N = s.j["nodes"]; s.par = {c: i for i, n in enumerate(s.N) for c in n.get("children", [])}; s.id = {G2U.get(n.get("name"), n.get("name")): i for i, n in enumerate(s.N)}
        s.anim = {a["name"]: a for a in s.j["animations"]}; s.R0, s.P0 = s.world({}, 1); d = lambda a, b: s.P0[b][0] - s.P0[a][0]
        s.A = {b: np.eye(3) for b in BONES}
        for x in "lr":
            for a, c in (("upperarm", "lowerarm"), ("lowerarm", "hand"), ("thigh", "calf"), ("calf", "foot")): s.A[f"{a}_{x}"] = between(HEAD[f"{c}_{x}"] - HEAD[f"{a}_{x}"], d(f"{a}_{x}", f"{c}_{x}"))
            s.A[f"hand_{x}"] = s.A[f"lowerarm_{x}"]
        s.k = HEAD["pelvis"][1] / s.P0["pelvis"][0][1]
    def world(s, tracks, n):
        R, P = {}, {}
        def go(i):
            if i in R: return
            x = s.N[i]; r = tracks.get((i, "rotation")); t = tracks.get((i, "translation")); r = qm(r) if r is not None else np.broadcast_to(qm(np.array(x.get("rotation", [0, 0, 0, 1.]))), (n, 3, 3)); t = t if t is not None else np.broadcast_to(np.array(x.get("translation", [0, 0, 0.])), (n, 3))
            if i in s.par: q = s.par[i]; go(q); R[i], P[i] = R[q] @ r, P[q] + np.einsum("nij,nj->ni", R[q], t)
            else: R[i], P[i] = r, t
        for i in s.id.values(): go(i)
        return {k: R[i] for k, i in s.id.items()}, {k: P[i] for k, i in s.id.items()}
    def clip(s, name):
        a = s.anim[name]; tr, end = {}, 0; S = a["samplers"]; end = max(acc(s.j, s.b, q["input"])[-1, 0] for q in S); n = max(2, int(round(end * FPS)) + 1); T = np.linspace(0, end, n)
        for c in a["channels"]:
            p = c["target"]["path"]
            if p == "scale": continue
            q = S[c["sampler"]]; t, v = acc(s.j, s.b, q["input"])[:, 0], acc(s.j, s.b, q["output"]).copy()
            if p == "rotation":
                for i in range(1, len(v)): v[i] *= 1 if v[i] @ v[i - 1] >= 0 else -1
            tr[(c["target"]["node"], p)] = np.stack([np.interp(T, t, v[:, k]) for k in range(v.shape[1])], 1)
        R, P = s.world(tr, n); out = {b: R[b] @ np.linalg.inv(s.R0[b][0]) @ s.A[b] for b in BONES}
        return out, (P["pelvis"] - s.P0["pelvis"][0]) * s.k + HEAD["pelvis"]
L1 = Lib(next((SRC / "moves").rglob("*Godot_Standard.glb"))); L2 = Lib(next((SRC / "moves_2").rglob("UAL2_Standard.glb")))
def fk(R, pel):
    P = {"pelvis": pel}
    for b in BONES[1:]: q = PAR[b]; P[b] = P[q] + np.einsum("nij,j->ni", R[q], HEAD[b] - HEAD[q])
    return P
def frame(d, up): d = nz(d); s = nz(np.cross(up, d)); return np.stack([s, np.cross(d, s), d], -1)
rx, ry, rz = (lambda a: rot((1, 0, 0), a)), (lambda a: rot((0, 1, 0), a)), (lambda a: rot((0, 0, 1), a))
GRIP = {"r": (np.array([.008, -.052, -.088]), np.array([.05, -.10, 1.]), np.array([1., -.1, .1])), "l": (np.array([.045, -.055, .215]), np.array([-.5, .28, .82]), np.array([-.35, .93, .1]))}  # wrist, hand direction, palm direction, in the rifle's frame
def reach(R, P, x, i, wrist, hand, pole):
    """Bend one arm so the wrist lands on its mark."""
    a, b = HEAD[f"lowerarm_{x}"] - HEAD[f"upperarm_{x}"], HEAD[f"hand_{x}"] - HEAD[f"lowerarm_{x}"]; la, lb = np.linalg.norm(a), np.linalg.norm(b); S = P[f"upperarm_{x}"][i]; d = wrist - S; L = np.linalg.norm(d)
    if L > (la + lb) * .995: d = d / L * (la + lb) * .995; L = (la + lb) * .995
    u = d / L; c = (la * la + L * L - lb * lb) / (2 * la * L); pv = nz(pole - u * (pole @ u)); E = S + u * la * c + pv * la * math.sqrt(max(0, 1 - c * c)); h0 = np.cross(a, b); h1 = np.cross(E - S, S + d - E)
    R[f"upperarm_{x}"][i] = frame(E - S, h1) @ frame(a, h0).T; F = frame(S + d - E, h1) @ frame(b, h0).T; Hn = hand
    q0, q1 = Quaternion(Matrix(F.tolist()).to_quaternion()), Matrix(Hn.tolist()).to_quaternion(); tw = q1 @ q0.inverted(); ax = Vector(nz(S + d - E)); pr = Vector((tw.x, tw.y, tw.z)).dot(ax); t = Quaternion((tw.w, *(ax * pr))); t = t.normalized() if t.magnitude > 1e-4 else Quaternion(); t = Quaternion().slerp(t if t.w > 0 else -t, .55); R[f"lowerarm_{x}"][i] = np.array(t.to_matrix()) @ F; R[f"hand_{x}"][i] = Hn
HREST = {x: frame(HEAD[f"middle_01_{x}"] - HEAD[f"hand_{x}"], PALM[x]) for x in "lr"}
def hold(R, pel, place, lean=None, mark="rifle", off=None):
    """Put both hands on a rifle whose origin and direction `place` gives for each frame."""
    R = {k: v.copy() for k, v in R.items()}; n = len(pel)
    if lean: lean(R)
    P = fk(R, pel); G = {**GRIP, **(off or {})}
    for i in range(n):
        o, d, up = place(R, P, i); M = frame(np.asarray(d, float), np.asarray(up, float))
        for x in "rl":
            w, hdv, pn = G[x]; reach(R, P, x, i, o + M @ w, M @ frame(hdv, pn) @ HREST[x].T, np.array([(1 if x == "l" else -1) * (.55 if mark == "rifle" else .9), -1, -.15]))
    return R, pel
def twist(yaw, headback=1., pitch=0.):
    def f(R):
        for k, a in (("spine_01", .35), ("spine_02", .7), ("spine_03", 1.)): R[k] = ry(-yaw * a) @ rx(pitch * a) @ R[k]
        for b in ("clavicle_l", "clavicle_r"): R[b] = ry(-yaw) @ rx(pitch) @ R[b]
        R["neck_01"] = ry(-yaw * .5 * headback) @ rx(pitch * .5) @ R["neck_01"]
    return f
def carry(d, o, follow=.7):
    def f(R, P, i): c = R["spine_03"][i]; q = Matrix(c.tolist()).to_quaternion(); q = np.array(Quaternion().slerp(q, follow).to_matrix()); return P["spine_03"][i] + q @ np.array(o), q @ np.array(d), q @ np.array([0, 1., .2])
    return f
def aim(drop=0., head=True):
    def f(R, P, i):
        s = P["upperarm_r"][i]; o = s + np.array([.045, .015 - drop, .34])
        if head and i == 0:
            for k in range(len(R["head"])): R["head"][k] = rz(.16) @ rx(.10) @ ry(.06); R["neck_01"][k] = rz(.08) @ rx(.18)
        return o, (0, 0, 1.), (0, 1., 0)
    return f
low, port = carry((.60, -.66, .46), (-.075, .03, .235)), carry((.62, .52, .42), (-.12, -.02, .25))
CLIPS = {}
def keep(name, RP, loop=True, speed=0): CLIPS[name] = (*RP, loop, speed)
C1, C2 = L1.clip, L2.clip
keep("idle", hold(*C1("Idle_Loop"), low)); keep("walk", hold(*C1("Walk_Loop"), low), speed=1.35); keep("jog", hold(*C1("Jog_Fwd_Loop"), port), speed=3.6); keep("sprint", hold(*C1("Sprint_Loop"), port), speed=5.6)
keep("crouch", hold(*C1("Crouch_Idle_Loop"), low)); keep("crouchwalk", hold(*C1("Crouch_Fwd_Loop"), low), speed=1.1); keep("aim", hold(*C1("Idle_Loop"), aim(), twist(.6))); keep("aimwalk", hold(*C1("Walk_Loop"), aim(), twist(.5)), speed=1.35); keep("crouchaim", hold(*C1("Crouch_Idle_Loop"), aim(), twist(.45, 1, -.12)))
def still(c, f=0): R, p = c; return {k: v[f:f + 1].repeat(2, 0) for k, v in R.items()}, p[f:f + 1].repeat(2, 0)
bino = {"r": (np.array([-.062, -.052, -.055]), np.array([.35, .62, .7]), np.array([.85, .1, .1])), "l": (np.array([.062, -.052, -.055]), np.array([-.35, .62, .7]), np.array([-.85, .1, .1]))}
keep("binocs", hold(*C1("Idle_Loop"), lambda R, P, i: (P["head"][i] + R["head"][i] @ (eye - HEAD["head"] + np.array([0, -.005, .09])), R["head"][i] @ np.array([0, 0, 1.]), R["head"][i] @ np.array([0, 1., 0])), mark="b", off=bino))
keep("talk", C1("Idle_Talking_Loop")); keep("phone", C2("Idle_TalkingPhone_Loop")); keep("sit", C1("Sitting_Idle_Loop")); keep("fix", C1("Fixing_Kneeling")); keep("arms", C2("Idle_FoldArms_Loop")); keep("rail", C2("Idle_Rail_Loop")); keep("smoke", C1("Idle_Torch_Loop"))
keep("die", C1("Death01"), False); keep("knock", C2("Hit_Knockback"), False); keep("hit", C1("Hit_Chest"), False); keep("roll", C1("Roll"), False)
# lying on the front: worked out by hand, because the free packs have no crawl
def prone(n, crawl):
    R = {b: np.zeros((n, 3, 3)) for b in BONES}; pel = np.zeros((n, 3)); base = rx(math.pi / 2 - .02)
    for i in range(n):
        t = i / max(1, n - 1) * 2 * math.pi if crawl else 0; sw = math.sin(t) * crawl; pel[i] = (.02 * sw, .145 + .012 * abs(math.cos(t)) * crawl, -.62); y = ry(.09 * sw)
        R["pelvis"][i] = y @ rz(.05 * sw) @ base; ex = 0
        for b, a in (("spine_01", .04), ("spine_02", .12), ("spine_03", .13)): ex += a; R[b][i] = ry(.09 * sw * (1 - ex * 5)) @ rx(-ex) @ base
        for b in ("clavicle_l", "clavicle_r"): R[b][i] = R["spine_03"][i]
        R["neck_01"][i] = rx(-ex - .42) @ base; R["head"][i] = rz(0 if crawl else .10) @ rx(-ex - .98) @ base
        for x, sg in (("l", 1), ("r", -1)):
            up = max(0, math.sin(t + (0 if sg > 0 else math.pi))) ** .8 * crawl; th = nz(np.array([sg * (.24 + .75 * up), -.035, -1 + .62 * up])); ca = nz(np.array([sg * (.10 - .1 * up), -.03 if not up else -.02, -1.])); T0, K0 = HEAD["calf_" + x] - HEAD["thigh_" + x], HEAD["foot_" + x] - HEAD["calf_" + x]
            B0 = ry(sg * (.35 + .5 * up)) @ base; R["thigh_" + x][i] = between(B0 @ T0, th) @ B0; R["calf_" + x][i] = between(B0 @ K0, ca) @ B0; q = rz(0) @ ry(sg * .5) @ rx(math.pi / 2 + .95); R["foot_" + x][i] = R["ball_" + x][i] = q
        for x in "lr":
            for b in ("upperarm", "lowerarm", "hand"): R[f"{b}_{x}"][i] = R["spine_03"][i]
    return R, pel
def crawlarms(R, P, i): t = i / (len(R["head"]) - 1) * 2 * math.pi; c = P["spine_03"][i]; return np.array([c[0] - .03 + .05 * math.sin(t), .13 + .015 * abs(math.sin(t)), c[2] + .36 + .11 * math.cos(t)]), (.62 - .15 * math.sin(t), .06, .8), (0, 1., 0)
keep("prone", hold(*prone(2, 0), lambda R, P, i: (np.array([P["upperarm_r"][i][0] + .06, .235, P["upperarm_r"][i][2] + .33]), (0, .0, 1.), (0, 1., 0)))); keep("crawl", hold(*prone(29, 1), crawlarms), speed=.62)
for k, (R, pel, loop, sp) in CLIPS.items():  # stand everybody on the ground
    if k in ("prone", "crawl", "roll", "die", "sit"): continue
    P = fk(R, pel); lowf = np.minimum(P["ball_l"][:, 1], P["ball_r"][:, 1]); sh_ = HEAD["ball_l"][1] - (np.percentile(lowf, 20)); pel[:, 1] += sh_
print({k: (len(v[1]), round(float(v[1][:, 1].min()), 2)) for k, v in CLIPS.items()})
# ---------------------------------------------------------------- shading and saving
P = Pack("people"); allp = [x for k in ("base", "face", "vest", "belt") for x in PARTS[k]]; off = 0; av, af = [], []
for p, f, *_ in allp: av.append(p); af.append(f + off); off += len(p)
TREE = BVHTree.FromPolygons(np.concatenate(av).tolist(), np.concatenate(af).tolist()); dirs = nz(rng.normal(size=(26, 3)) + [0, .35, 0])
def shade(p, n, tree=TREE, far=.3):
    o = np.empty(len(p))
    for i in range(len(p)): s = Vector(p[i] + n[i] * .006); D = [d for d in dirs if d @ n[i] > .05]; o[i] = 1 - sum(1 - min(1, (tree.ray_cast(s, Vector(d), far)[3] or far) / far) for d in D) / max(1, len(D))
    return .25 + .75 * o
def normals(p, f): n = np.zeros_like(p); fn = np.cross(p[f[:, 1]] - p[f[:, 0]], p[f[:, 2]] - p[f[:, 0]]); [np.add.at(n, f[:, k], fn) for k in range(3)]; return nz(n)
PREV = {}
P.j.update(parts={}, rigid={}, clips={}, bones=[[b, -1 if PAR[b] is None else BI[PAR[b]], *[round(float(x), 5) for x in HEAD[b]]] for b in BONES], fps=FPS)
def emit(name, pieces, rigid):
    ps, ns, cs, ws, fs, os_, k = [], [], [], [], [], [], 0
    for q in pieces:
        p, f = q[0], q[1]; n = normals(p, f); w = q[2] if not rigid else None; col, camo, dirt = (q[2], 0, .1) if rigid else q[3:6]; ao = shade(p, n) if not rigid else np.ones(len(p)); c = np.repeat(col[None], len(p), 0) * (1 + dirt * noise3(p, 40, 9)[:, None])
        if name == "face":  # stubble, brows and lips, so a face seen through the scope is not a doll's
            r = p - eye; brow = (np.abs(r[:, 1] - .021) < .0065) & (np.abs(np.abs(r[:, 0]) - .034) < .024) & (r[:, 2] > -.03); jaw = (r[:, 1] < -.045) & (r[:, 1] > -.135) & (r[:, 2] > -.075); hair = (r[:, 1] > .062) | ((r[:, 2] < -.085) & (r[:, 1] > -.05)); lips = (np.abs(r[:, 1] + .073) < .007) & (np.abs(r[:, 0]) < .024)
            if len(p) > 400: c[jaw] *= (.72, .74, .78); c[brow] = (.09, .06, .045); c[hair] = (.075, .055, .042); c[lips] = (.42, .22, .18)
        ps.append(p); ns.append(n); cs.append(np.column_stack([np.clip(c, 0, 1), np.full(len(p), camo)])); os_.append(ao); fs.append(f + k); k += len(p)
        if not rigid: ws.append(w)
    p, n, c, f, ao = np.concatenate(ps), np.concatenate(ns), np.concatenate(cs), np.concatenate(fs), np.concatenate(os_); J = Wq = None
    if not rigid: w = np.concatenate(ws); J = np.argsort(-w, 1)[:, :4]; Wq = np.take_along_axis(w, J, 1); Wq /= Wq.sum(1, keepdims=True)
    r = P.part(p, n, p[:, :2], f.ravel(), ao, J, Wq); r["col"] = P.put((np.clip(c, 0, 1) * 255).round().astype("u1")); P.j["rigid" if rigid else "parts"][name] = r; PREV[name] = (p, f, c, ao, None if rigid else (J, Wq)); print(name, len(f), "tris")
for k, v in PARTS.items(): emit(k, v, False)
for k, v in RIGID.items(): emit(k, v, True)
for k, (R, pel, loop, sp) in CLIPS.items():
    G = np.stack([R[b] for b in BONES], 1); Lc = G.copy()
    for b in BONES[1:]: Lc[:, BI[b]] = np.swapaxes(G[:, BI[PAR[b]]], 1, 2) @ G[:, BI[b]]
    q = mq(Lc)
    for i in range(1, len(q)): s_ = np.sign((q[i] * q[i - 1]).sum(-1, keepdims=True)); s_[s_ == 0] = 1; q[i] *= s_
    P.j["clips"][k] = {"n": len(pel), "loop": loop, "speed": sp, "q": P.put((q * 32767).round().astype("i2")), "p": P.put(pel.astype("f4"))}
for nm, x, G in (("rifle", "r", GRIP), ("binocs", "r", bino)): w, d, pn = G[x]; M = np.eye(4); M[:3, :3] = frame(d, pn) @ HREST[x].T; M[:3, 3] = w; P.j[nm + "InHand"] = [round(float(v), 5) for v in np.linalg.inv(M).T.ravel()]
P.j["eye"] = [float(x) for x in eye]; P.save()
# ---------------------------------------------------------------- line-up picture
if "preview" in sys.argv:
    clear(); S = bpy.context.scene; S.render.engine = "CYCLES"; S.cycles.samples = 20; S.render.resolution_x, S.render.resolution_y = 1800, 900; S.world = bpy.data.worlds.new("w"); S.world.use_nodes = True; S.world.node_tree.nodes["Background"].inputs[0].default_value = (.6, .7, .9, 1); S.world.node_tree.nodes["Background"].inputs[1].default_value = .7
    sun = bpy.data.objects.new("s", bpy.data.lights.new("s", "SUN")); sun.data.energy = 4; sun.rotation_euler = (.7, .5, .3); S.collection.objects.link(sun); mt = bpy.data.materials.new("m"); mt.use_nodes = True; at = mt.node_tree.nodes.new("ShaderNodeVertexColor"); at.layer_name = "c"; mt.node_tree.links.new(at.outputs[0], next(n for n in mt.node_tree.nodes if n.type == "BSDF_PRINCIPLED").inputs["Base Color"])
    def put(p, f, c, ao, x):
        q = np.column_stack([p[:, 0] + x[0], -p[:, 2] - x[1], p[:, 1]]); me = bpy.data.meshes.new("p"); me.from_pydata(q.tolist(), [], f.tolist()); a = me.color_attributes.new("c", "FLOAT_COLOR", "POINT"); a.data.foreach_set("color", np.column_stack([c[:, :3] * ao[:, None], np.ones(len(c))]).ravel()); me.shade_smooth(); me.materials.append(mt); S.collection.objects.link(bpy.data.objects.new("p", me))
    def man(clip, f, parts, x, yaw=0, item="carbine"):
        R, pel = CLIPS[clip][:2]; f = min(f, len(pel) - 1); Pj = fk(R, pel); Yw = ry(yaw)
        for k in parts:
            p, fc, c, ao, (J, Wq) = PREV[k]; o = np.zeros_like(p)
            for j, b in enumerate(BONES): w = np.where(J == j, Wq, 0).sum(1)[:, None]; o += w * ((p - HEAD[b]) @ R[b][f].T + Pj[b][f])
            put(o @ Yw.T, fc, c, ao, x)
        if item: p, fc, c, ao, _ = PREV[item]; M = np.array(P.j[("binocs" if item == "binocs" else "rifle") + "InHand"]).reshape(4, 4).T; q = p @ M[:3, :3].T + M[:3, 3]; q = q @ R["hand_r"][f].T + Pj["hand_r"][f]; put(q @ Yw.T, fc, c, ao, x)
    rif = ["base", "face", "helmet", "goggles", "scarf", "vest", "belt", "pads"]
    man("idle", 0, rif, (-3.6, 0), .3); man("walk", 7, ["base", "face", "wrap", "scarf", "vest", "belt", "pack"], (-2.6, 0), -.5); man("aim", 0, rif + ["shades"], (-1.6, 0), .9); man("binocs", 0, ["base", "face", "beret", "belt", "coat"], (-.6, 0), .3, "binocs"); man("crouchaim", 0, rif + ["pack"], (.5, 0), -.9); man("walk", 0, ["base", "face", "boonie", "belt", "radio"], (1.5, 0), 2.6); man("jog", 5, rif, (2.5, 0), .5); man("talk", 9, ["base", "face", "beret", "shades", "belt", "coat"], (3.5, 0), 0, None)
    man("prone", 0, ["base", "face", "hood", "pack"], (-2.4, 1.6), 1.2); man("crawl", 6, ["base", "face", "hood"], (.3, 1.7), 1.2); man("die", 99, rif, (2.7, 1.6), 1.3, None)
    pl = bpy.data.meshes.new("g"); pl.from_pydata([(-9, -9, 0), (9, -9, 0), (9, 9, 0), (-9, 9, 0)], [], [(0, 1, 2, 3)]); S.collection.objects.link(bpy.data.objects.new("g", pl))
    cam = bpy.data.objects.new("c", bpy.data.cameras.new("c")); cam.location = (0, -8.4, 2.5) if "close" not in sys.argv else (-1.2, -4.2, 1.9); cam.rotation_euler = (1.36, 0, 0); cam.data.lens = 38; S.collection.objects.link(cam); S.camera = cam; S.render.filepath = "/tmp/people.png"; bpy.ops.render.render(write_still=True)
