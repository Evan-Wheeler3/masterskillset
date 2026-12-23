#!/usr/bin/env python3
"""The emperor on his throne, in a tunic, a purple toga and a gold laurel. His right arm can rise.

  python3 assets/download_fighters.py
  python3 web/arena/king.py        # --look draws pictures to build/king_N.png and writes nothing else

Run after gladiators.py. Writes king.glb. He sits at the origin with his seat at height 0, and wears the Murmillo's skin textures.
The body has two shapes to mix: "lift" (arm forward) and "hail" (arm raised).
"""
import json, math, sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
LOOK = "--look" in sys.argv; sys.argv = sys.argv[:1]
import people as P  # noqa: E402
import bpy  # noqa: E402
import bmesh  # noqa: E402
import numpy as np  # noqa: E402
from mathutils import Matrix, Vector  # noqa: E402
from meshes import export  # noqa: E402

OUT, S, B = HERE / "build", bpy.context.scene, P.B
arm, sk = P.load("glad"); body = sk[0]
bpy.ops.object.select_all(action="DESELECT"); body.select_set(True); bpy.context.view_layer.objects.active = body
n = sum(len(p.vertices) - 2 for p in body.data.polygons); d = body.modifiers.new("d", "DECIMATE"); d.ratio = min(1, 14000 / n); bpy.ops.object.modifier_move_to_index(modifier="d", index=0); bpy.ops.object.modifier_apply(modifier="d")
SIT = {B("spine_01"): (0, .10, 1), B("spine_02"): (0, .04, 1), B("spine_03"): (0, -.02, 1), B("thigh_l"): (.26, -1, -.04), B("calf_l"): (.02, -.22, -1), B("thigh_r"): (-.2, -1, .02), B("calf_r"): (-.02, .12, -1),
       B("upperarm_l"): (.42, -.25, -.9), B("lowerarm_l"): (.05, -1, -.12)}
ARMS = {"rest": ((-.42, -.25, -.9), (-.05, -1, -.12)), "lift": ((-.35, -.85, -.35), (-.05, -.95, .35)), "hail": ((-.38, -.72, .42), (-.12, -.45, .95))}


def posed(which):
    a, b = ARMS[which]; P.pose(arm, {**SIT, B("upperarm_r"): a, B("lowerarm_r"): b}); dg = bpy.context.evaluated_depsgraph_get(); e = body.evaluated_get(dg)
    return bpy.data.meshes.new_from_object(e, preserve_all_data_layers=True, depsgraph=dg), dg


shapes = {}
for k in ("lift", "hail", "rest"):
    me, dg = posed(k); me.transform(body.matrix_world); shapes[k] = np.array([v.co for v in me.vertices])
G = lambda *n: P.group(sk, dg, n)
torso, hips, tl, tr, cl, cr, ual, uar, lal, head = G("spine_01", "spine_02", "spine_03", "clavicle"), G("pelvis"), G("thigh_l"), G("thigh_r"), G("calf_l"), G("calf_r"), G("upperarm_l"), G("upperarm_r"), G("lowerarm_l"), G("head")
mid = Vector([sum(p[k] for p in hips) / len(hips) for k in range(3)]); w = sorted(torso, key=lambda p: p.z); n = len(w) // 5; bands = [w[k * n:(k + 2) * n] for k in range(4)]
near = lambda g, r: [p for p in g if (p - min(g, key=lambda q: abs(q.x - mid.x))).length < r]
low = lambda g: [p for p in g if p.z > min(q.z for q in g) + .07]  # the hem ends above the feet
dress = P.cloth([*bands, hips + w[:n], hips + tl + tr, tl[::2] + tr[::2], [p for p in tl if p.y < mid.y - .3] + [p for p in tr if p.y < mid.y - .3] + low(cl) + low(cr), near(uar, .17), near(ual, .2)], "dress", .016, 5, (.8, .76, .66), (0, 0, 0), 3, .013)
left = [p for p in torso if p.x > mid.x + .05]; belly = [p for p in torso + hips if p.z < mid.z + .26]; knee = lambda t: [p for p in t if p.y < mid.y - .3]
wrap = P.cloth([left + near(ual, .3), ual + lal[: len(lal) // 2], belly + left[::3], belly + knee(tl), knee(tl) + [p for p in cl if p.z > min(q.z for q in cl) + .16], [p for p in torso if p.x > mid.x - .02 and p.z > mid.z + .3]], "wrap", .058, 6, (.16, .03, .12), (0, .75, 0), 2, .014)
me = shapes and posed("rest")[0]; me.transform(body.matrix_world); king = bpy.data.objects.new("king", me); S.collection.objects.link(king); king.shape_key_add(name="Basis")
for k in ("lift", "hail"): key = king.shape_key_add(name=k); key.data.foreach_set("co", shapes[k].astype(np.float32).ravel())
uv = me.uv_layers[0].name
while len(me.uv_layers) > 1: me.uv_layers.remove(next(l for l in me.uv_layers if l.name != uv))
while me.color_attributes: me.color_attributes.remove(me.color_attributes[0])
for p in me.polygons: p.use_smooth = True

c = Vector([(min(p[k] for p in head) + max(p[k] for p in head)) / 2 for k in range(3)]); top = max(p.z for p in head)
swell = lambda p, k=.01: p + (p - c).normalized() * k
hair = P.cloth([[swell(p) for p in head if p.z > c.z + .055 and p.y > c.y - .085], [swell(p) for p in head if p.y > c.y + .01 and p.z > c.z - .07]], "hair", .006, 2, (.3, .29, .27), (0, 0, 0), 1, .010)
beard = P.cloth([[swell(p, .012) for p in head if p.z < c.z - .055 and p.y < c.y - .02 and p.z > min(q.z for q in head) + .02]], "beard", .004, 2, (.3, .29, .27), (0, 0, 0), 4, .009)
for o, k in ((hair, .014), (beard, .01)): o.modifiers["f"].strength = k
# Laurel: two rows of leaves round the head, meeting at the brow
bm = bmesh.new(); ring = [p for p in head if abs(p.z - (c.z + .06)) < .02]; cx, cy = [(min(p[k] for p in ring) + max(p[k] for p in ring)) / 2 for k in (0, 1)]; rx, ry = [(max(p[k] for p in ring) - min(p[k] for p in ring)) / 2 + .016 for k in (0, 1)]
for s in (-1, 1):
    for i in range(15):
        for row in (0, 1):
            t = -math.pi / 2 + s * (.1 + i * .19 + row * .09); at = Vector((cx + rx * math.cos(t), cy + ry * math.sin(t), c.z + .062 + row * .014 - .012 * math.sin(t))); out_ = Vector((math.cos(t), math.sin(t), 0)); along = Vector((-math.sin(t) * -s, math.cos(t) * -s, 0)); way = (along * .85 + Vector((0, 0, .75 if row else .1)) + out_ * .3).normalized(); side = way.cross(out_).normalized(); L = .05
            v = [bm.verts.new(q) for q in (at, at + way * L * .45 + side * .012, at + way * L, at + way * L * .45 - side * .012, at + way * L * .5 + out_ * .006)]
            for a, b in ((0, 1), (1, 2), (2, 3), (3, 0)): bm.faces.new((v[a], v[b], v[4]))
g = bpy.data.meshes.new("laurel"); bm.to_mesh(g); bm.free(); laurel = bpy.data.objects.new("laurel", g); S.collection.objects.link(laurel); m = bpy.data.materials.new("gold"); m["colour"] = (.9, .6, .15); g.materials.append(m)
dg = bpy.context.evaluated_depsgraph_get(); parts = [king, laurel]
for o, name, count in ((dress, "dress", 7000), (wrap, "wrap", 8000), (hair, "hair", 1500), (beard, "beard", 700)):
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); q = bpy.data.objects.new(name, me); S.collection.objects.link(q); q.modifiers.new("d", "DECIMATE").ratio = min(1, count / max(1, sum(len(p.vertices) - 2 for p in me.polygons)))
    q.data = bpy.data.meshes.new_from_object(q.evaluated_get(bpy.context.evaluated_depsgraph_get())); q.modifiers.clear(); parts.append(q); m = bpy.data.materials.new(name); m["colour"] = o.data.materials[0]["colour"]; q.data.materials.clear(); q.data.materials.append(m)
    for p in q.data.polygons: p.use_smooth = True; p.material_index = 0
seat = min(p.z for p in hips); M = Matrix.Translation((-mid.x, -mid.y, -seat))
for o in parts:
    o.data.transform(M, shape_keys=True)
print({o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in parts}, "eyes at", c.z - seat, "feet", min(p.z for p in cl) - seat)
for o in [o for o in bpy.data.objects if o not in parts and o.type != "CAMERA"]: bpy.data.objects.remove(o)
if LOOK:
    S.view_settings.view_transform = "AgX"; S.render.film_transparent = False; S.cycles.use_denoising = True; S.cycles.samples = 24; S.world.use_nodes = True; S.world.node_tree.nodes["Background"].inputs[0].default_value = (.5, .6, .8, 1); S.render.resolution_x, S.render.resolution_y = 460, 620
    l = bpy.data.objects.new("l", bpy.data.lights.new("l", "SUN")); l.data.energy = 3; l.rotation_euler = (.8, .4, 0); S.collection.objects.link(l)
    for o in parts[1:]: m = o.data.materials[0]; m.use_nodes = True; m.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (*m["colour"], 1); m.node_tree.nodes["Principled BSDF"].inputs["Metallic"].default_value = o.name == "laurel"
    cam = P.cam; cam.data.type = "PERSP"; cam.data.lens = 50
    for i, (hail, at, to) in enumerate(((0, (.6, -3.2, .2), (0, 0, .3)), (1, (-1.2, -3, -.2), (0, 0, .4)), (.5, (0, -1.1, .55), (0, 0, .72)), (1, (2.6, -1.4, .6), (0, 0, .3)))):
        king.data.shape_keys.key_blocks["hail"].value = hail; cam.location = at; cam.rotation_euler = (Vector(to) - Vector(at)).to_track_quat("-Z", "Y").to_euler(); S.render.filepath = str(OUT / f"king_{i}.png"); bpy.ops.render.render(write_still=True)
    sys.exit()
for o in parts: o.data.name = o.name
king.data.materials.clear(); m = bpy.data.materials.new("skin"); king.data.materials.append(m)
for p in king.data.polygons: p.material_index = 0
export(parts, "king.glb")
info = json.loads((OUT / "arena.json").read_text()); info["files"] = list(dict.fromkeys(info["files"] + ["king.glb"])); info["bytes"] = sum((OUT / f).stat().st_size for f in info["files"]); (OUT / "arena.json").write_text(json.dumps(info)); print("done king.glb", (OUT / "king.glb").stat().st_size // 1000, "kB")
