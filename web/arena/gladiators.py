#!/usr/bin/env python3
"""Refit the free gladiators onto the game's skeleton, so that every move works on them.

  python3 assets/download_fighters.py
  python3 web/arena/gladiators.py            (after build.py; needs the same packages)

The bodies keep their own pose and proportions. For each bone this writes where the joint is on that body and the
turn from the body's pose to the skeleton's T-pose; gladiators.mjs turns that into a skinned GLB.
"""
import json, math, struct, subprocess, sys
from io import BytesIO
from pathlib import Path

import bpy
import numpy as np
from mathutils import Matrix, Vector
from mathutils.kdtree import KDTree
from PIL import Image

HERE = Path(__file__).resolve().parent
SRC, OUT = HERE.parent.parent / "downloads" / "fighters", HERE / "build"
FINGERS = ["index", "middle", "ring", "pinky"]
HIP = .932  # hip joint height of the game's skeleton, in metres
THUMB = Vector((.034, -.018, -.019)).normalized()  # where a left thumb points in the T-pose


def start(name):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(SRC / f"{name}.glb"))
    bpy.context.view_layer.update()


def flat(o, scale):
    """The mesh as it stands, in metres, with doubles merged so that weights flow across texture seams."""
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg)
    me.transform(Matrix.Scale(scale, 4) @ o.matrix_world)
    n = bpy.data.objects.new(o.name + "_flat", me)
    bpy.context.collection.objects.link(n)
    for g in o.vertex_groups:
        n.vertex_groups.new(name=g.name)
    bpy.context.view_layer.objects.active = n
    bpy.ops.object.select_all(action="DESELECT"); n.select_set(True)
    bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.mesh.remove_doubles(threshold=1e-5, use_sharp_edge_from_normals=False)
    bpy.ops.object.mode_set(mode="OBJECT")
    return n


def decimate(o, ratio):
    if ratio < 1:
        o.modifiers.new("d", "DECIMATE").ratio = ratio
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.modifier_apply(modifier="d")


def mirrored(j):
    out = dict(j)
    for n, p in j.items():
        if n.endswith("_l"):
            out[n[:-2] + "_r"] = Vector((-p.x, p.y, p.z))
    return out


def swing(a, b):
    return a.normalized().rotation_difference(b.normalized()).to_matrix()


def frame(along, across):
    x = along.normalized(); z = x.cross(across).normalized(); y = z.cross(x)
    return Matrix((x, y, z)).transposed()


def turns(j):
    """The rotation of each bone from this body's pose to the T-pose."""
    I = Matrix.Identity(3); R = {n: I.copy() for n in j}
    for s, k in (("l", 1), ("r", -1)):
        g = lambda n: j[f"{n}_{s}"]
        out, back = Vector((k, 0, 0)), Vector((0, 1, 0))
        up = swing(g("lowerarm") - g("upperarm"), out)
        low = swing(up @ (g("hand") - g("lowerarm")), out) @ up
        hand = frame(out, back) @ frame(g("middle_01") - g("hand"), g("pinky_01") - g("index_01")).transposed()
        # Half of the wrist's turn about the arm is taken by the forearm, as in a real arm
        d = (hand @ low.transposed()).to_quaternion(); a = 2 * math.atan2(d.x, d.w)
        a = (a + math.pi) % (2 * math.pi) - math.pi
        R[f"upperarm_{s}"], R[f"hand_{s}"] = up, hand
        R[f"lowerarm_{s}"] = Matrix.Rotation(a / 2, 3, "X") @ low
        print(f"  arm {s}: forearm twist {math.degrees(a):.0f} degrees")
        for f in FINGERS:
            r = hand
            for i in (1, 2, 3):
                r = swing(r @ (g(f"{f}_0{i + 1}") - g(f"{f}_0{i}")), out) @ r
                R[f"{f}_0{i}_{s}"] = r
        r, t = hand, Vector((THUMB.x * k, THUMB.y, THUMB.z))
        for i in (1, 2, 3):
            r = swing(r @ (g(f"thumb_0{i + 1}") - g(f"thumb_0{i}")), t) @ r
            R[f"thumb_0{i}_{s}"] = r
        down = Vector((0, 0, -1)); th = swing(g("calf") - g("thigh"), down)
        toe = g("ball") - g("foot"); yaw = Matrix.Rotation(-math.atan2(toe.x, -toe.y), 3, "Z")
        R[f"thigh_{s}"], R[f"calf_{s}"] = th, swing(th @ (g("foot") - g("calf")), down) @ th
        R[f"foot_{s}"] = R[f"ball_{s}"] = yaw
    return R


def finish(j):
    """Joints that the game's clips expect in a fixed place relative to the hips."""
    mid = (j["thigh_l"] + j["thigh_r"]) / 2
    j["pelvis"] = mid + Vector((0, .05, -.015))
    return j


def write(name, objs, j, weights, paint):
    """objs: [(object, material name)], weights: object -> per-vertex list of {bone: weight}"""
    R, bones = turns(j), [n for n in j if not n.endswith(("_04_l", "_04_r"))]
    index, prims, blob = {n: i for i, n in enumerate(bones)}, [], bytearray()
    C = Matrix(((1, 0, 0), (0, 0, 1), (0, -1, 0)))  # Blender's axes to glTF's
    total = 0
    for o, mat in objs:
        me = o.data; me.calc_loop_triangles()
        nl, uvl = me.corner_normals, me.uv_layers[0].data
        seen, pos, nor, uv, jo, we, idx = {}, [], [], [], [], [], []
        for t in me.loop_triangles:
            for l in t.loops:
                v = me.loops[l].vertex_index; n = nl[l].vector; u = uvl[l].uv
                key = (v, round(u.x, 5), round(u.y, 5), round(n.x, 2), round(n.y, 2), round(n.z, 2))
                if key not in seen:
                    seen[key] = len(pos)
                    pos.append(C @ me.vertices[v].co); nor.append(C @ n); uv.append((u.x, 1 - u.y))
                    w = sorted(weights[o.name][v].items(), key=lambda x: -x[1])[:4]; s = sum(x[1] for x in w) or 1
                    w += [(bones[0], 0)] * (4 - len(w))
                    jo.append([index[b] for b, _ in w]); we.append([x / s for _, x in w])
                idx.append(seen[key])
        total += len(idx) // 3
        P = dict(material=mat, count=len(pos), indices=len(idx), offset=len(blob))
        for arr, ty in ((pos, "<f4"), (nor, "<f4"), (uv, "<f4"), (we, "<f4"), (jo, "<u4"), (idx, "<u4")):
            blob += np.asarray(arr, ty).tobytes()
        prims.append(P)
    turn = lambda m: [round(x, 6) for row in (C @ m @ C.transposed()) for x in row]
    data = dict(bones={n: dict(at=[round(x, 5) for x in C @ j[n]], turn=turn(R[n])) for n in bones}, prims=prims)
    (OUT / f"{name}.raw.json").write_text(json.dumps(data)); (OUT / f"{name}.raw.bin").write_bytes(blob)
    print(" ", name, total, "triangles", len(prims), "parts")
    maps, done = {}, {}
    for (_, m), spec in zip(objs, PAINT[name]):  # parts that share a picture share the file
        if spec not in done: done[spec] = textures(paint, f"{name}_{m}", *spec)
        maps[m] = done[spec]
    subprocess.run(["node", str(HERE / "gladiators.mjs"), str(OUT), name], check=True)
    for ext in ("json", "bin"):
        (OUT / f"{name}.raw.{ext}").unlink()
    return maps


def textures(src, name, material, size, factor=(1, 1)):
    """Save one material's pictures as WebP: colour, normal, and occlusion/roughness/metal packed as the game expects."""
    raw = (SRC / f"{src}.glb").read_bytes(); n = struct.unpack("<I", raw[12:16])[0]
    g, body = json.loads(raw[20:20 + n]), raw[28 + n:]
    m = next(m for m in g["materials"] if m["name"] == material); pbr = m.get("pbrMetallicRoughness", {})
    def pic(t):
        if not t: return None
        v = g["bufferViews"][g["images"][g["textures"][t["index"]]["source"]]["bufferView"]]; o = v.get("byteOffset", 0)
        return Image.open(BytesIO(body[o:o + v["byteLength"]])).convert("RGB").resize((size, size), Image.LANCZOS)
    b, nn, a = pic(pbr.get("baseColorTexture")), pic(m.get("normalTexture")), pic(pbr.get("metallicRoughnessTexture"))
    rough, metal = pbr.get("roughnessFactor", 1), pbr.get("metallicFactor", 1)
    if a is None: a = Image.new("RGB", (size, size), (255, 255, 255))
    a = np.asarray(a).astype(np.float32); a = np.stack([np.full(a.shape[:2], 255.), a[..., 1] * rough * factor[0], a[..., 2] * metal * factor[1]], -1)
    ao = pic(m.get("occlusionTexture"))
    if ao: a[..., 0] = np.asarray(ao)[..., 0]
    print("   ", name, "colour", b is not None, "normal", nn is not None, "rough", round(float(a[..., 1].mean())), "metal", round(float(a[..., 2].mean())))
    out = {}
    for k, im, q in (("b", b, 82), ("n", nn, 84), ("a", Image.fromarray(a.clip(0, 255).astype(np.uint8)), 76)):
        if im is None: continue
        if k == "a": im = im.resize((size // 2, size // 2), Image.LANCZOS)
        im.save(OUT / f"{name}_{k}.webp", quality=q, method=6); out[k] = f"{name}_{k}.webp"
    return out


# Which material of the source file paints each part, the picture size, and corrections to roughness and metal
PAINT = {
    "rufus": [("Default", 1024)] * 6,
    "murmillo": [("Gladiator_213", 1024), ("Tunic_L", 512), ("Tunic_R", 512), ("Helm_1", 1024), ("Shoulder_armour1_4", 512)],
}


# ---- Rufus: "Stylized gladiator" by count_zero, which has no skeleton
def fingers(o, wrist):
    """Follow each finger of the left hand from its tip: the middle of the ring of skin at each distance."""
    import heapq
    me, W = o.data, Vector(wrist)
    near = {v.index for v in me.vertices if v.co.x > W.x - .01}
    link = {i: [] for i in near}
    for e in me.edges:
        a, b = e.vertices
        if a in near and b in near:
            d = (me.vertices[a].co - me.vertices[b].co).length; link[a].append((b, d)); link[b].append((a, d))
    def spread(src):
        D, q = {i: 0. for i in src}, [(0., i) for i in src]
        while q:
            d, i = heapq.heappop(q)
            if d > D[i]: continue
            for k, l in link[i]:
                if d + l < D.get(k, 9): D[k] = d + l; heapq.heappush(q, (d + l, k))
        return D
    root = spread([i for i in near if me.vertices[i].co.x < W.x + .004])
    tips = []
    for i in sorted(root, key=lambda i: -root[i]):
        if all((me.vertices[i].co - me.vertices[t].co).length > .016 for t in tips):
            if all(root[k] <= root[i] for k, _ in link[i]): tips.append(i)
    lines = []
    for t in tips[:14]:
        D, line = spread([t]), []
        for r in np.arange(.006, .075, .004):
            ring = [me.vertices[i].co for i in D if abs(D[i] - r) < .004]
            if len(ring) < 4: continue
            c = sum(ring, Vector()) / len(ring); wide = max((p - c).length for p in ring)
            if wide > .021: break
            line.append(c)
        lines.append((me.vertices[t].co.copy(), line, root[t]))
    good = [l for l in lines if len(l[1]) >= 6]
    print("  fingertips", [(tuple(round(x, 3) for x in l[0]), len(l[1])) for l in lines])
    assert len(good) >= 5, "could not find five fingers"
    return good[:5]


def rufus():
    start("stylized-gladiator_count_zero")
    src = {o.name.split("_low")[0]: o for o in bpy.data.objects if o.type == "MESH"}
    cm = lambda x, y, z: Vector((x, y, z)) / 100
    j = dict(spine_01=cm(0, 3.5, 104), spine_02=cm(0, 3.5, 116), spine_03=cm(0, 5, 129), neck_01=cm(0, 6, 146), Head=cm(0, 3.6, 155),
             clavicle_l=cm(2, -1, 143), upperarm_l=cm(19.2, 7, 138), lowerarm_l=cm(37, 5.6, 117), hand_l=cm(49.2, -6.6, 104),
             thigh_l=cm(8.8, 2, 93), calf_l=cm(8.6, 2, 47.5), foot_l=cm(8.7, 5.6, 9), ball_l=cm(8.9, -9.5, 2.5))
    body = flat(src["body"], .01)
    F = fingers(body, j["hand_l"])
    thumb = min(F, key=lambda f: f[2]); rest = sorted([f for f in F if f is not thumb], key=lambda f: f[0].y)
    wrist = j["hand_l"]
    for n, (tip, line, _) in zip(["thumb", *FINGERS], [thumb, *rest]):
        at = lambda d: line[min(len(line) - 1, max(0, round((d - .006) / .004)))]
        if n == "thumb":
            js = [wrist.lerp(at(.05), .42), at(.05), at(.026), tip]
        else:
            base = line[-1]; knuckle = base + (wrist - base).normalized() * max(0, .078 - .004 * len(line)) * .8
            js = [knuckle, knuckle.lerp(tip, .48), knuckle.lerp(tip, .76), tip]
            js[1], js[2] = min(line, key=lambda p: (p - js[1]).length), min(line, key=lambda p: (p - js[2]).length)
        for i, p in enumerate(js): j[f"{n}_0{i + 1}_l"] = p.copy()
    j = finish(mirrored(j))
    s = HIP / j["thigh_l"].z
    # Weights from Blender's bone heat
    arm = bpy.data.objects.new("rig", bpy.data.armatures.new("rig")); bpy.context.collection.objects.link(arm)
    bpy.ops.object.select_all(action="DESELECT"); bpy.context.view_layer.objects.active = arm; arm.select_set(True)
    bpy.ops.object.mode_set(mode="EDIT")
    after = {"pelvis": "spine_01", "spine_01": "spine_02", "spine_02": "spine_03", "spine_03": "neck_01", "neck_01": "Head"}
    for k in "lr":
        after |= {f"clavicle_{k}": f"upperarm_{k}", f"upperarm_{k}": f"lowerarm_{k}", f"lowerarm_{k}": f"hand_{k}", f"hand_{k}": f"middle_01_{k}", f"thigh_{k}": f"calf_{k}", f"calf_{k}": f"foot_{k}", f"foot_{k}": f"ball_{k}"}
        after |= {f"{f}_0{i}_{k}": f"{f}_0{i + 1}_{k}" for f in [*FINGERS, "thumb"] for i in (1, 2, 3)}
    for n, p in j.items():
        if "_04_" in n: continue
        b = arm.data.edit_bones.new(n); b.head = p
        b.tail = j[after[n]] if n in after else p + (Vector((0, -.01, .17)) if n == "Head" else Vector((0, -.06, 0)))
    bpy.ops.object.mode_set(mode="OBJECT")
    body.select_set(True); bpy.ops.object.parent_set(type="ARMATURE_AUTO")
    names = {g.index: g.name for g in body.vertex_groups}
    W = {body.name: [{names[g.group]: g.weight for g in v.groups if g.weight > .01} for v in body.data.vertices]}
    bare = [i for i, w in enumerate(W[body.name]) if not w]; print("  vertices without heat:", len(bare), "of", len(W[body.name]))
    tree = KDTree(len(body.data.vertices))
    for i, v in enumerate(body.data.vertices):
        if W[body.name][i]: tree.insert(v.co, i)
    tree.balance()
    for i in bare: W[body.name][i] = W[body.name][tree.find(body.data.vertices[i].co)[1]]
    objs = [(body, "skin")]
    for part, mat in (("skirt", "skirt"), ("belt", "belt"), ("hair", "head"), ("eye_01", "head"), ("eye_02", "head")):
        o = flat(src[part], .01)
        if part == "hair": decimate(o, .5)
        rows = []
        for v in o.data.vertices:
            if mat == "head": rows.append({"Head": 1}); continue
            if part == "belt": rows.append({"pelvis": .75, "spine_01": .25}); continue
            k = min(1, max(0, (.94 - v.co.z) / .22)); k = k * k * (3 - 2 * k) * .92; left = min(1, max(0, .5 + v.co.x / .16)); left = left * left * (3 - 2 * left)
            rows.append({"pelvis": 1 - k, "thigh_l": k * left, "thigh_r": k * (1 - left)})
        W[o.name] = rows; objs.append((o, mat))
    # Under the skirt, slim the thighs and drop what is never seen, or they poke through the cloth in a deep stance
    import bmesh
    for v in body.data.vertices:
        z = v.co.z
        if .56 < z < .99 and abs(v.co.x) < .3 and not any("hand" in b or "0" in b[-5:] and "spine" not in b for b in W[body.name][v.index]):
            k = min(1, (z - .56) / .12); t = min(1, max(0, (.93 - z) / .455)); cx = (.088 - .002 * t) * (1 if v.co.x > 0 else -1)
            v.co.x += (cx - v.co.x) * .22 * k; v.co.y += (.02 - v.co.y) * .22 * k
    hidden = {v.index for v in body.data.vertices if .76 < v.co.z < .965 and abs(v.co.x) < .24 and set(W[body.name][v.index]) <= {"pelvis", "thigh_l", "thigh_r", "spine_01", "spine_02", "calf_l", "calf_r"}}
    bm = bmesh.new(); bm.from_mesh(body.data); bm.faces.ensure_lookup_table()
    gone = [f for f in bm.faces if all(v.index in hidden for v in f.verts)]
    bmesh.ops.delete(bm, geom=gone, context="FACES_ONLY"); bm.to_mesh(body.data); bm.free(); print("  hidden faces removed", len(gone))
    return scaled("rufus", objs, j, W, s, "stylized-gladiator_count_zero")


# ---- Murmillo: "Gladiator - rigged for UE4/5" by Andy Woodhead
def murmillo():
    start("gladiator_andywoodhead")
    rig = next(o for o in bpy.data.objects if o.type == "ARMATURE")
    import re
    clean = lambda n: "Head" if n.startswith("head") else re.sub(r"_\d+$", "", n)
    j = {clean(b.name): rig.matrix_world @ b.head for b in rig.pose.bones}
    keep = {"_rootJoint"} | {n for n in j if n.startswith("ik_") or "twist" in n}
    j = {n: p for n, p in j.items() if n not in keep}
    for k in "lr":
        for f in [*FINGERS, "thumb"]:
            j[f"{f}_04_{k}"] = j[f"{f}_03_{k}"] * 1.8 - j[f"{f}_02_{k}"] * .8
    print("  hips", [round(x, 3) for x in j["thigh_l"]], "toe", [round(x, 3) for x in j["ball_l"]])
    j = finish(j)
    objs, W, low = [], {}, 9
    for mat, part, ratio in (("Gladiator_213", "skin", .2), ("Tunic_L", "tunicl", .6), ("Tunic_R", "tunicr", .6), ("Helm_1", "helm", .9), ("Shoulder_armour1_4", "shoulder", .6)):
        o = next(o for o in bpy.data.objects if o.type == "MESH" and o.data.materials and o.data.materials[0].name == mat)
        n = flat(o, 1); decimate(n, ratio)
        names = {g.index: re.sub(r"_twist_01", "", clean(g.name)) for g in n.vertex_groups}; rows = []
        for v in n.data.vertices:
            w = {}
            for g in v.groups:
                b = names[g.group]; b = b if b in j else "pelvis"; w[b] = w.get(b, 0) + g.weight
            rows.append(w or {"pelvis": 1})
        W[n.name] = rows; objs.append((n, part)); low = min(low, min(v.co.z for v in n.data.vertices))
    print("  soles at", round(low, 3))
    return scaled("murmillo", objs, j, W, HIP / (j["thigh_l"].z - low), "gladiator_andywoodhead", low)


def scaled(name, objs, j, W, s, src, low=0):
    M = Matrix.Scale(s, 4) @ Matrix.Translation((0, 0, -low))
    for o, _ in objs:
        o.data.transform(M)
    j = {n: M @ p for n, p in j.items()}
    print("  scale", round(s, 3), "height", round(max(v.co.z for o, _ in objs for v in o.data.vertices), 2))
    return write(name, objs, finish(j), W, src)


info = json.loads((OUT / "arena.json").read_text()); info["fighters"] = {}
for name, make in (("rufus", rufus), ("murmillo", murmillo)):
    print(name); info["fighters"][name] = make()
plain = lambda f: not f.startswith(("rufus", "murmillo"))
info["files"] = [f for f in info["files"] if plain(f)] + [f for n, m in info["fighters"].items() for f in (n + ".glb", *dict.fromkeys(x for t in m.values() for x in t.values()))]
info["bytes"] = sum((OUT / f).stat().st_size for f in info["files"])
(OUT / "arena.json").write_text(json.dumps(info)); print("done", round(info["bytes"] / 1e6, 2), "MB")
