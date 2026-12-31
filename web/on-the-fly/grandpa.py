#!/usr/bin/env python3
"""Prepare Grandpa for the page: smoother, 1.72 m tall, facing +z, with plain bones that code can pose.

  python3 web/on-the-fly/fetch.py
  python3 web/on-the-fly/grandpa.py

Source: "Animated Old Man Character" by Théo Lerbeil, CC BY 4.0. Writes build/grandpa.json, grandpa.bin and his textures.
Every bone's resting turn is zero, so a turn in the page is simply a turn about the room's axes.
"""
import json, sys
from pathlib import Path
import bpy
import numpy as np
from mathutils import Vector
from PIL import Image

HERE = Path(__file__).resolve().parent
SRC, OUT = HERE.parent.parent / "downloads/on-the-fly/grandpa.glb", HERE / "build"
NAMES = {"ventre_00": "hips", "buste_01": "chest", "coup_018": "neck", "tete_019": "head", "bouche_020": "jaw"}
for g, s in (("G", "L"), ("D", "R")): NAMES |= {f"epaule.{g}": f"clav{s}", f"bras1.{g}": f"arm{s}", f"bras2.{g}": f"fore{s}", f"main1.{g}": f"hand{s}", f"mail1.{g}": f"hand{s}", f"main2.{g}": f"palm{s}", f"main3.{g}": f"tips{s}", f"pouce1.{g}": f"thumbA{s}", f"pouce2.{g}": f"thumbB{s}", f"pelvis.{g}": f"pelvis{s}", f"jambe1.{g}": f"thigh{s}", f"jambe2.{g}": f"shin{s}", f"pied.{g}": f"foot{s}"}
name = lambda b: NAMES.get(b) or NAMES.get(b.rsplit("_", 1)[0])
OUT.mkdir(exist_ok=True); bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=str(SRC))
arm = next(o for o in bpy.data.objects if o.type == "ARMATURE"); arm.data.pose_position = "REST"; bpy.context.view_layer.update()
meshes = [o for o in bpy.data.objects if o.type == "MESH" and o.data.materials]
turn = lambda v: np.array([-v[2], v[1], v[0]])  # forward was +x and up was +y

for o in meshes:  # close the seams that the file format opened, then smooth
    bpy.ops.object.select_all(action="DESELECT"); o.select_set(True); bpy.context.view_layer.objects.active = o
    bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT"); bpy.ops.mesh.remove_doubles(threshold=1e-3); bpy.ops.object.mode_set(mode="OBJECT"); o.data.shade_smooth()
    if o.data.attributes.get("custom_normal"): bpy.ops.mesh.customdata_custom_splitnormals_clear()
    m = o.modifiers.new("s", "SUBSURF"); m.levels = m.render_levels = 1
bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get()
joints = {name(b.name): turn(arm.matrix_world @ b.head_local) for b in arm.data.bones if name(b.name)}
parent = {}
for b in arm.data.bones:
    q = b.parent
    while q and not name(q.name): q = q.parent
    if name(b.name): parent[name(b.name)] = name(q.name) if q else None
bones = [n for n in (name(b.name) for b in arm.data.bones) if n]
parts, blob = [], bytearray(); low, high = 1e9, -1e9; raw = []
for o in meshes:
    ev = o.evaluated_get(dg); me = bpy.data.meshes.new_from_object(ev, preserve_all_data_layers=True, depsgraph=dg); me.calc_loop_triangles()
    M = ev.matrix_world; N = M.to_3x3().inverted().transposed(); groups = [name(g.name) for g in o.vertex_groups]; uv = me.uv_layers[0].data; nl = me.corner_normals
    W = [sorted(((bones.index(groups[g.group]), g.weight) for g in v.groups if groups[g.group] and g.weight > .004), key=lambda x: -x[1])[:4] or [(0, 1.)] for v in me.vertices]
    P = np.array([turn(M @ v.co) for v in me.vertices]); low, high = min(low, P[:, 1].min()), max(high, P[:, 1].max())
    seen, pos, nor, tex, jo, we, idx = {}, [], [], [], [], [], []
    for t in me.loop_triangles:
        for l in t.loops:
            v = me.loops[l].vertex_index; u = uv[l].uv; k = (v, round(u.x, 5), round(u.y, 5))
            if k not in seen:
                seen[k] = len(pos); n = turn((N @ nl[l].vector).normalized()); pos.append(P[v]); nor.append(n); tex.append((u.x, 1 - u.y)); w = W[v] + [(0, 0)] * (4 - len(W[v])); s = sum(x[1] for x in w); jo.append([x[0] for x in w]); we.append([x[1] / s for x in w])
            idx.append(seen[k])
    raw.append((o.data.materials[0], *(np.array(a) for a in (pos, nor, tex, jo, we, idx))))
scale = 1.72 / (high - low)
for mat, pos, nor, tex, jo, we, idx in raw:
    n = {"material": "keys", "pentalon": "trousers", "shoose": "shoes"}.get(mat.name, mat.name); p = dict(name=n, count=len(pos), indices=len(idx), offset=len(blob))
    for a, ty in ((pos * scale - [0, low * scale, 0], "<f4"), (nor, "<f4"), (tex, "<f4"), (we, "<f4"), (jo, "<u2"), (idx, "<u4")): blob += np.asarray(a, ty).tobytes()
    im = next((x.image for x in mat.node_tree.nodes if x.type == "TEX_IMAGE" and x.image), None)
    if im:
        px = np.empty(im.size[0] * im.size[1] * 4, np.float32); im.pixels.foreach_get(px); Image.fromarray((px.reshape(im.size[1], im.size[0], 4)[::-1, :, :3] * 255 + .5).astype(np.uint8)).save(OUT / f"grandpa_{n}.webp", quality=88, method=6); p["map"] = f"grandpa_{n}.webp"
    parts.append(p); lo, hi = pos.min(0) * scale, pos.max(0) * scale; print(n, len(idx) // 3, "triangles", lo.round(2), hi.round(2), "picture", bool(im), "bones", sorted({bones[j] for j in jo[we > .3]}))
data = dict(bones=[dict(name=b, parent=parent[b], at=[round(float(v), 5) for v in joints[b] * scale - [0, low * scale, 0]]) for b in bones], parts=parts)
(OUT / "grandpa.json").write_text(json.dumps(data)); (OUT / "grandpa.bin").write_bytes(blob)
for b in data["bones"]: print(b)
print("done", len(blob) / 1e6, "MB")
