"""The working suit that Halloran and the player wear: soft cloth grown from the CC0 figure, hard parts fixed to its bones.
  python3 suit.py [--look out.png]      needs the moves file: node scripts/asset.mjs moves"""
import argparse, math, tempfile
from shape import *
import bpy, bmesh
from mathutils.kdtree import KDTree
A = argparse.ArgumentParser(); A.add_argument("--look"); A.add_argument("--build", default="/tmp/cold-haul"); A = A.parse_args(); B = Path(A.build).resolve(); B.mkdir(exist_ok=True, parents=True)
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=str(Path(tempfile.gettempdir()) / "moves/1/AnimationLibrary_Godot_Standard.glb"))
arm = next(o for o in bpy.data.objects if o.type == "ARMATURE"); body = max((o for o in bpy.data.objects if o.type == "MESH" and o.find_armature()), key=lambda o: len(o.data.vertices)); arm.data.pose_position = "REST"; bpy.context.view_layer.update()
print("meshes", [(o.name, len(o.data.vertices)) for o in bpy.data.objects if o.type == "MESH"], arm.matrix_world.to_scale())
bm = bmesh.new(); bm.from_mesh(body.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4); open_ = [e for e in bm.edges if e.is_boundary]; print("open edges", len(open_)); bmesh.ops.holes_fill(bm, edges=open_, sides=0); bmesh.ops.triangulate(bm, faces=bm.faces); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(body.data); bm.free(); body.data.update()
names = [g.name for g in body.vertex_groups]; mw = body.matrix_world; P = np.array([mw @ v.co for v in body.data.vertices]); N = np.array([(mw.to_3x3() @ v.normal).normalized() for v in body.data.vertices]); W = np.zeros((len(P), len(names)))
for i, v in enumerate(body.data.vertices):
    for g in v.groups: W[i, g.group] = g.weight
W /= np.maximum(W.sum(1, keepdims=True), 1e-6); J = {b.name: (np.array(arm.matrix_world @ b.head_local), np.array(arm.matrix_world @ b.tail_local)) for b in arm.data.bones}
print("height", P[:, 2].min(), P[:, 2].max()); [print(k, J[k][0].round(3), J[k][1].round(3)) for k in ("DEF-hips", "DEF-spine.003", "DEF-neck", "DEF-head", "DEF-upper_arm.L", "DEF-forearm.L", "DEF-hand.L", "DEF-thigh.L", "DEF-shin.L", "DEF-foot.L", "DEF-toe.L")]
FAT = {"hips": .042, "spine": .05, "neck": .03, "head": -.03, "shoulder": .04, "upper_arm": .036, "forearm": .03, "hand": .01, "f_": .006, "thumb": .006, "thigh": .036, "shin": .036, "foot": .024, "toe": .022}
fat = np.array([next((v for k, v in FAT.items() if k in n), .03) for n in names]); me = body.data.copy(); inv = np.array(mw.inverted()); G = P + N * (W @ fat)[:, None]
o = bpy.data.objects.new("suit", me); bpy.context.collection.objects.link(o); me.vertices.foreach_set("co", G.astype(np.float32).ravel()); me.update()
bm = bmesh.new(); bm.from_mesh(me)
for sd in (".L", ".R"):
    for bone, r0, r1 in (("DEF-thigh", .098, .078), ("DEF-shin", .078, .07)):
        a, b = J[bone + sd]; a = a + (0 if "shin" in bone else -.03) * np.array([0, 0, 1]); d = b - a; from mathutils import Matrix, Vector; ro = Vector(d).to_track_quat("Z", "Y").to_matrix().to_4x4(); bmesh.ops.create_cone(bm, cap_ends=True, segments=28, radius1=r0, radius2=r1, depth=float(np.linalg.norm(d)) + .03, matrix=Matrix.Translation(Vector((a + b) / 2)) @ ro)
    a = J["DEF-foot" + sd][0]; bmesh.ops.create_cone(bm, cap_ends=True, segments=24, radius1=.062, radius2=.072, depth=.14, matrix=Matrix.Translation(Vector(a)))
bm.to_mesh(me); bm.free(); me.update()
for m in (("REMESH", dict(mode="VOXEL", voxel_size=.0085)), ("SMOOTH", dict(factor=.6, iterations=5))):
    q = o.modifiers.new(m[0], m[0]); [setattr(q, k, v) for k, v in m[1].items()]
me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o)
co = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get("co", co); co = co.reshape(-1, 3).astype(float); no = np.empty_like(co, dtype=np.float32).ravel(); me.vertices.foreach_get("normal", no); no = no.reshape(-1, 3)
kd = KDTree(len(P)); [kd.insert(p, i) for i, p in enumerate(P)]; kd.balance()
def weights(X, k=8):
    out = np.zeros((len(X), len(names)))
    for i, x in enumerate(X):
        for _, j, d in kd.find_n(x, k): out[i] += W[j] / (d + .012) ** 2
    out[out < .04 * out.max(1, keepdims=True)] = 0; top = np.sort(out, 1)[:, -4][:, None]; out[out < top] = 0; return out / out.sum(1, keepdims=True)
w = weights(co)
# folds: rings of cloth that gather round elbows, knees, hips and wrists, crossed with something less regular
fold = np.zeros(len(co)); rng = np.random.default_rng(3)
for s in (".L", ".R"):
    for a, b, r0, amp, f in (("DEF-upper_arm", "DEF-forearm", .15, .0075, 27), ("DEF-forearm", "DEF-hand", .11, .005, 34), ("DEF-thigh", "DEF-shin", .2, .010, 21), ("DEF-shin", "DEF-foot", .16, .008, 25), ("DEF-shoulder", "DEF-upper_arm", .15, .007, 24), ("DEF-hips", "DEF-thigh", .17, .007, 22)):
        j, d = J[b + s][0], unit(J[b + s][1] - J[b + s][0]); x = co - j; t = x @ d; r = np.linalg.norm(x, axis=1); ph = np.arctan2(x @ unit(np.cross(d, [.3, 1, .2])), x @ np.array([0, 1, 0])); fall = np.exp(-(r / r0) ** 2 * 1.3); ridge = 1 - 2 * np.abs(np.sin(t * f * 3.14 + 1.3 * np.sin(ph * 2 + t * 9) + .9 * np.sin(ph * 3 + 1))) ** .75; fold += amp * fall * ridge
t = co[:, 2]; ph = np.arctan2(co[:, 0], co[:, 1]); torso = np.exp(-((t - 1.12) / .13) ** 2); fold += .007 * torso * (1 - 2 * np.abs(np.sin(t * 52 + 1.1 * np.sin(ph * 2) + .7 * np.sin(ph * 5 + t * 12))) ** .8) * (np.hypot(co[:, 0], co[:, 1]) < .3)
hand = sum(w[:, i] for i, n in enumerate(names) if any(k in n for k in ("hand", "f_", "thumb"))); feet = sum(w[:, i] for i, n in enumerate(names) if any(k in n for k in ("foot", "toe"))); head = sum(w[:, i] for i, n in enumerate(names) if "head" in n or "neck" in n); co = co + no * (fold * (1 - hand) * (1 - feet) * (1 - head))[:, None]; me.vertices.foreach_set("co", co.astype(np.float32).ravel()); me.update()
CLOTH, DARKC, GLOVE, PATCH = rgb("#b5ae9e"), rgb("#3b3e41"), rgb("#2a2b2c"), rgb("#b4521f"); col = np.tile(CLOTH, (len(co), 1)); shin = sum(w[:, i] for i, n in enumerate(names) if "shin" in n); fore = sum(w[:, i] for i, n in enumerate(names) if "forearm" in n)
z = co[:, 2]; col[(np.abs(co[:, 0]) > .11) & (z < 1.3) & (z > .62) & (np.abs(co[:, 1] - J["DEF-thigh.L"][0][1]) < .035) & (shin < .5) & (fore < .5) & (hand < .3)] = DARKC; col[torso > .93] = np.array(CLOTH) * .8; col[feet > .45] = DARKC; col[hand > .5] = GLOVE; col[head > .5] = DARKC; col *= (.82 + .18 * np.clip(fold / .006 + .5, 0, 1))[:, None]; col[:, 3] = 0; me.materials.clear()
suit = bpy.data.objects.new("suit", me); bpy.context.collection.objects.link(suit); suit.parent = arm; suit.matrix_world = arm.matrix_world.copy() if False else suit.matrix_world; ca = me.color_attributes.new("Color", "FLOAT_COLOR", "POINT"); ca.data.foreach_set("color", col.astype(np.float32).ravel())
suit.vertex_groups.clear()
for i, n in enumerate(names):
    g = suit.vertex_groups.new(name=n); idx = np.nonzero(w[:, i] > .001)[0]; [g.add([int(k)], float(w[k, i]), "REPLACE") for k in idx]
d = suit.modifiers.new("d", "DECIMATE"); d.ratio = min(1, 20000 / (len(me.polygons) * 2)); print("w", w.shape, w.sum(1).min(), w.sum(1).max(), sum(len(v.groups) > 0 for v in suit.data.vertices), len(suit.data.vertices)); me2 = bpy.data.meshes.new_from_object(suit.evaluated_get(bpy.context.evaluated_depsgraph_get()), preserve_all_data_layers=True, depsgraph=bpy.context.evaluated_depsgraph_get()); suit.modifiers.clear(); suit.data = me2; print("cloth", len(me2.polygons), sum(len(v.groups) > 0 for v in me2.vertices), len(me2.vertices), len(suit.vertex_groups)); [setattr(p, "use_smooth", True) for p in me2.polygons]
# ---- Hard parts, modelled in the game's axes: x to the figure's left, y up, z forward
T3 = lambda p: np.array([p[0], p[2], -p[1]]); hd, nk, ch, hp = T3(J["DEF-head"][0]), T3(J["DEF-neck"][0]), T3(J["DEF-spine.003"][0]), T3(J["DEF-hips"][0]); S = {}
def part(bone, seed=3): S.setdefault(bone, []).append(Shape(seed)); return S[bone][-1]
WHITE, GREY, BLK, OR, STEEL = "#c2bcae", "#6d7173", "#1b1d1f", "#b84c17", "#8d9194"; c = hd + [0, .1, .012]
h = part("DEF-head"); R = .163; lat = np.linspace(-1.12, math.pi / 2, 14); h.lathe([(math.cos(a) * R, math.sin(a) * R * 1.06) for a in lat], c, col=WHITE, seg=32)                    # helmet
az = np.linspace(-1.12, 1.12, 19); el = np.linspace(-.62, .72, 13); V, VN = [], []
for e in el: k = np.sqrt(np.clip(1 - (np.abs(az) / 1.3) ** 4, 0, 1)); ee = .05 + (e - .05) * k; n = np.stack([np.sin(az) * np.cos(ee), np.sin(ee), np.cos(az) * np.cos(ee)], 1); V.append(c + n * [R * 1.04, R * 1.1, R * 1.1]); VN.append(n)
glass = part("DEF-head"); glass.grid(np.array(V), np.array(VN), .35, .25, "sign", rgb("#ffffff", 1)); glass.visor = True
def rim(q, r): n = [unit(p - c) for p in q]; h.tube([p + m * .002 for p, m in zip(q, n)], r, BLK, seg=8)
rim(V[0], .011); rim(V[-1], .011); rim([v[0] for v in V], .011); rim([v[-1] for v in V], .011)
for k in (-1, 1): h.lathe([(.045, 0), (.045, .02), (.03, .03), (0, .03)], c + [k * .158, -.01, -.02], turn(z=-k * math.pi / 2), GREY, seg=18); h.box(c + [k * .135, .115, .085], (.045, .035, .07), BLK, "paint", turn(y=k * .3), .008); h.box(c + [k * .14, .115, .122], (.034, .024, .006), rgb("#fff2d8", 1), "sign", turn(y=k * .3), 0, glow=1)
h.box(c + [0, .172, -.02], (.05, .02, .2), OR, "paint", bevel=.008)
q = part("DEF-spine.003"); q.lathe([(.15, -.045), (.165, -.03), (.165, .0), (.15, .02), (.135, .02)], nk + [0, .035, .0], col=STEEL, metal=1, seg=28)
q.box(ch + [0, .1, .175], (.3, .2, .07), GREY, "paint", turn(x=-.12), .022); q.box(ch + [0, .1, .215], (.24, .14, .03), BLK, "paint", turn(x=-.12), .01); q.box(ch + [-.06, .12, .235], (.07, .05, .012), rgb("#7fd6c8", .9), "sign", turn(x=-.12), 0, glow=1); [q.lathe([(.014, 0), (.012, .016), (0, .016)], ch + [.02 + i * .04, .125, .222], turn(x=math.pi / 2 - .12), [OR, STEEL, STEEL][i], seg=10) for i in range(3)]; [q.box(ch + [.03 + i * .05, .07, .226], (.03, .02, .012), STEEL, "paint", bevel=.003) for i in range(2)]
q.box(ch + [0, .06, -.21], (.36, .5, .15), WHITE, "paint", bevel=.035); q.box(ch + [0, .06, -.29], (.27, .38, .03), GREY, "paint", bevel=.012); q.box(ch + [0, .27, -.21], (.3, .08, .13), OR, "paint", bevel=.02)                                                                      # backpack
for k in (-1, 1):
    q.lathe([(.045, 0), (.05, .02), (.05, .32), (.03, .36), (0, .36)], ch + [k * .125, -.18, -.31], col=STEEL, metal=.9, seg=14); q.tube([ch + [k * .13, .14, .2], ch + [k * .2, .2, .12], ch + [k * .19, .24, -.02], ch + [k * .15, .26, -.16]], .018, BLK, "soft", seg=8); q.box(ch + [k * .12, .19, .1], (.05, .025, .2), DARK if False else "#34383b", "soft", turn(x=-.5), .008); u, v = T3(J[f"DEF-upper_arm.{'L' if k > 0 else 'R'}"][0]), T3(J[f"DEF-upper_arm.{'L' if k > 0 else 'R'}"][1]); s = "L" if k > 0 else "R"
    def along(a, b): y = unit(b - a); x = unit(np.cross(y, [0, 0, 1])); return np.stack([x, y, np.cross(x, y)], 1)
    p = part("DEF-upper_arm." + s); M = along(u, v); p.lathe([(.098, 0), (.1, .012), (.1, .03), (.096, .042)], u + (v - u) * .2, M, STEEL, metal=1, seg=22); p.box(u + (v - u) * .1 + [0, .085, 0], (.13, .035, .15), WHITE, "paint", M, .015) if False else None
    a, b = T3(J["DEF-forearm." + s][0]), T3(J["DEF-forearm." + s][1]); M = along(a, b); p = part("DEF-forearm." + s); p.lathe([(.064, 0), (.068, .012), (.068, .035), (.06, .045)], a + (b - a) * .86, M, STEEL, metal=1, seg=20); p.box(a + (b - a) * .55 + [0, .066, .02], (.11, .03, .075), GREY, "paint", None, .01)
    a, b = T3(J["DEF-shin." + s][0]), T3(J["DEF-shin." + s][1]); p = part("DEF-shin." + s); p.box(a + [0, -.0, .088], (.115, .16, .045), GREY, "paint", turn(x=.05), .02); p.box(a + [0, 0, .113], (.07, .09, .012), BLK, "soft", bevel=.005); p.lathe([(.09, 0), (.096, .02), (.096, .05), (.088, .06)], a + (b - a) * .74, along(b, a), "#34383b", seg=20)
    f, t0 = T3(J["DEF-foot." + s][0]), T3(J["DEF-toe." + s][0]); p = part("DEF-foot." + s); p.box([f[0], .022, (f[2] + t0[2]) / 2 - .02], (.125, .044, .29), BLK, "soft", bevel=.012); p.box([f[0], .05, f[2] - .075], (.1, .07, .05), GREY, "paint", bevel=.015); part("DEF-toe." + s).box([t0[0], .022, t0[2] + .04], (.122, .044, .1), BLK, "soft", bevel=.012)
q = part("DEF-hips"); q.box(hp + [0, .07, .13], (.09, .055, .03), STEEL, "paint", metal=1, bevel=.008)
for k in (-1, 1): q.box(hp + [k * .175, .02, .04], (.05, .13, .12), "#4a4338", "soft", bevel=.015)
q.box(hp + [0, .06, -.13], (.2, .1, .06), "#4a4338", "soft", bevel=.015)
# ---- One mesh
mats = {n: bpy.data.materials.new(n) for n in ("cloth", "hard", "visor")}; [(setattr(m, "use_nodes", True), setattr(m.node_tree.nodes["Principled BSDF"].inputs["Roughness"], "default_value", r)) for m, r in zip(mats.values(), (.9, .6, .1))]; me2.materials.append(mats["cloth"]); parts = [suit]
for bone, ss in S.items():
    for s in ss:
        X, F = s.arrays(); m = bpy.data.meshes.new("p"); m.from_pydata(np.stack([X[:, 0], -X[:, 2], X[:, 1]], 1).tolist(), [], F[:, :3].tolist()); m.normals_split_custom_set_from_vertices(np.stack([X[:, 3], -X[:, 5], X[:, 4]], 1).tolist()); at = m.color_attributes.new("Color", "FLOAT_COLOR", "POINT"); C = X[:, 11:15].copy(); C[:, 3] = np.where(np.isin(X[:, 10], [i for i, c_ in enumerate(s.charts) if c_[2] > 0]), .5, np.where(C[:, 3] > .8, 1, 0)); at.data.foreach_set("color", C.astype(np.float32).ravel()); m.materials.append(mats["visor" if hasattr(s, "visor") else "hard"]); e = bpy.data.objects.new("p", m); bpy.context.collection.objects.link(e); e.vertex_groups.new(name=bone).add(list(range(len(X))), 1, "REPLACE"); parts.append(e)
for x in bpy.data.objects: x.select_set(x in parts)
bpy.context.view_layer.objects.active = suit; bpy.ops.object.join(); mod = suit.modifiers.new("arm", "ARMATURE"); mod.object = arm; print("suit", len(suit.data.polygons), sum(len(v.groups) > 0 for v in suit.data.vertices), len(suit.data.vertices))
for x in list(bpy.data.objects):
    if x.type == "MESH" and x is not suit: bpy.data.objects.remove(x)
if A.look:
    s = bpy.context.scene; s.render.engine = "CYCLES"; s.cycles.samples = 24; s.render.resolution_x, s.render.resolution_y = 1100, 800; w_ = bpy.data.worlds.new("w"); s.world = w_; w_.use_nodes = True; w_.node_tree.nodes["Background"].inputs[0].default_value = (.25, .27, .3, 1)
    for m in mats.values():
        m.use_nodes = True; n = m.node_tree.nodes; b = n["Principled BSDF"]; b.inputs["Roughness"].default_value = .8
        if m.name.startswith("visor"): b.inputs["Base Color"].default_value = (.6, .35, .1, 1); b.inputs["Metallic"].default_value = 1; b.inputs["Roughness"].default_value = .1
        else: v = n.new("ShaderNodeVertexColor"); v.layer_name = "Color"; m.node_tree.links.new(v.outputs[0], b.inputs["Base Color"])
    l = bpy.data.objects.new("l", bpy.data.lights.new("l", "SUN")); l.data.energy = 4; l.rotation_euler = (.9, 0, .6); s.collection.objects.link(l)
    twin = suit.copy(); s.collection.objects.link(twin); twin.location.x += 1.5; twin.rotation_euler.z = math.pi; twin.modifiers["arm"].object = None; twin.parent = None
    cam = bpy.data.objects.new("c", bpy.data.cameras.new("c")); s.collection.objects.link(cam); s.camera = cam; cam.location = (.75, -4.4, 1.15); cam.rotation_euler = (math.pi / 2 - .03, 0, 0); cam.data.lens = 45; s.render.filepath = A.look; bpy.ops.render.render(write_still=True); raise SystemExit
arm.data.pose_position = "POSE"; f = B / "suit.glb"; bpy.ops.export_scene.gltf(filepath=str(f), export_format="GLB", export_animations=True, export_vertex_color="ACTIVE" if True else "", export_all_vertex_colors=True, export_yup=True, export_skins=True)
clips = "Idle_Loop,Walk_Loop,Jog_Fwd_Loop,Interact,Fixing_Kneeling,Sitting_Idle_Loop,Idle_Talking_Loop,Punch_Jab,Punch_Cross,Hit_Chest,Death01,Pistol_Aim_Neutral"; r = subprocess.run(["node", str(ROOT / "scripts/asset.mjs"), "pack", str(f), str(HOME), "--as", "hero", "--id", "suit", "--clips", clips, "--name", "Working suit, on the Universal Animation Library figure", "--by", "This repository; figure and moves by Quaternius", "--license", "CC0", "--source", "https://opengameart.org/content/universal-animation-library"], capture_output=True, text=True); print(r.stdout, r.stderr[-400:])
