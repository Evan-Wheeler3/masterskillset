"""Shared helpers: load a model in Blender, simplify it, and write meshes and pictures in the compact form look.js reads."""
import json, math
from pathlib import Path
import bpy, numpy as np
from mathutils import Matrix, Vector
from PIL import Image

HERE = Path(__file__).resolve().parent
SRC, OUT = HERE / "downloads", HERE / "build"
OUT.mkdir(exist_ok=True)
YUP = np.array([[1, 0, 0], [0, 0, 1], [0, -1, 0]], float)  # Blender is z up, three.js is y up


def clear():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def load(aid):
    """Import a Poly Haven model; returns {object name: object} with transforms applied."""
    old = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(SRC / "models" / aid / f"{aid}.gltf"))
    new = {o.name: o for o in bpy.data.objects if o not in old and o.type == "MESH"}
    for o in new.values():
        o.data = o.data.copy(); o.data.transform(o.matrix_world); o.parent = None; o.matrix_world = Matrix()
    return new


def join(objs, name):
    objs = [o for o in objs]; bpy.ops.object.select_all(action="DESELECT")
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1: bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active; o.name = name; return o


def tris(o): return sum(len(p.vertices) - 2 for p in o.data.polygons)


def reduce(o, target):
    """A copy of o with about `target` triangles."""
    c = o.copy(); c.data = o.data.copy(); bpy.context.collection.objects.link(c); n = tris(c)
    if n > target:
        m = c.modifiers.new("d", "DECIMATE"); m.ratio = target / n
        bpy.context.view_layer.update(); me = bpy.data.meshes.new_from_object(c.evaluated_get(bpy.context.evaluated_depsgraph_get()))
        c.modifiers.clear(); c.data = me
    return c


def arrays(o, extra=()):
    """Per-material (positions, normals, uvs, extras, indices), welded, y up."""
    me = o.data; me.calc_loop_triangles(); L = len(me.loops)
    v = np.empty(len(me.vertices) * 3, "f"); me.vertices.foreach_get("co", v); v = v.reshape(-1, 3)
    n = np.empty(L * 3, "f"); me.corner_normals.foreach_get("vector", n); n = n.reshape(-1, 3)
    lv = np.empty(L, "i"); me.loops.foreach_get("vertex_index", lv)
    uv = np.zeros(L * 2, "f")
    if me.uv_layers: me.uv_layers.active.data.foreach_get("uv", uv)
    uv = uv.reshape(-1, 2)
    T = len(me.loop_triangles); t = np.empty(T * 3, "i"); me.loop_triangles.foreach_get("loops", t); t = t.reshape(-1, 3)
    tm = np.empty(T, "i"); me.loop_triangles.foreach_get("material_index", tm)
    ex = [e[lv] if len(e) != L else e for e in extra]
    out = {}
    for m in np.unique(tm):
        l = t[tm == m].ravel()
        key = np.column_stack([v[lv[l]].round(5), (n[l] * 60).round() / 60, uv[l].round(5)] + [e[l] for e in ex])
        u, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); s = l[first]
        w = [e[s] for e in ex]
        out[me.materials[m].name if me.materials and me.materials[m] else "none"] = (v[lv[s]] @ YUP.T, n[s] @ YUP.T, np.column_stack([uv[s][:, 0], 1 - uv[s][:, 1]]), w, inv.ravel())
    return out


class Pack:
    """Collects meshes and writes <name>.bin and <name>.json."""
    def __init__(s, name): s.name, s.b, s.j = name, bytearray(), {"meshes": {}}
    def put(s, a):
        while len(s.b) % 4: s.b += b"\0"
        off = len(s.b); s.b += a.tobytes(); return off
    def part(s, p, n, uv, idx, ao=None, joints=None, weights=None):
        lo, hi = p.min(0), p.max(0); span = max(float((hi - lo).max()), 1e-6); q = np.zeros((len(p), 4), "u2")
        q[:, :3] = ((p - lo) / span * 65535).round()
        if ao is not None: q[:, 3] = (np.clip(ao, 0, 1) * 65535).round()
        else: q[:, 3] = 65535
        nn = np.zeros((len(p), 4), "i1"); nn[:, :3] = (n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9) * 127).round()
        ul = uv.min(0); us = max(float((uv.max(0) - ul).max()), 1e-6)
        r = {"n": len(p), "lo": [round(float(x), 5) for x in lo], "span": round(span, 6), "pos": s.put(q), "nor": s.put(nn), "uv": s.put(((uv - ul) / us * 65535).round().astype("u2")), "ul": [float(x) for x in ul], "us": us}
        wide = len(p) > 65535; r["idx"] = s.put(idx.astype("u4" if wide else "u2")); r["i"] = len(idx); r["wide"] = wide
        if joints is not None: r["jnt"] = s.put(joints.astype("u1")); r["wgt"] = s.put((weights * 255).round().astype("u1"))
        return r
    def mesh(s, name, lods, rename=None):
        s.j["meshes"][name] = [{(rename or {}).get(k, k): s.part(p, n, uv, i) for k, (p, n, uv, _, i) in arrays(o).items()} for o in lods]
        print(name, [tris(o) for o in lods])
    def save(s):
        (OUT / f"{s.name}.bin").write_bytes(s.b); (OUT / f"{s.name}.json").write_text(json.dumps(s.j, separators=(",", ":"))); print(s.name, round(len(s.b) / 1e6, 2), "MB")


def picture(path, out, size, quality=82, fn=None, mode="RGB"):
    im = Image.open(path).convert(mode).resize((size, size) if isinstance(size, int) else size, Image.LANCZOS)
    if fn: im = Image.fromarray(np.clip(fn(np.asarray(im, float)), 0, 255).astype("u1"))
    im.save(OUT / f"{out}.webp", quality=quality, method=6)
