"""Hard-surface modelling for Cold Haul: bevelled panels with worn edges, pipes, and flat charts for baked light.
Everything is in the game's own axes: x right, y up, z towards the stern, metres.
Each vertex: position, normal, metres on the surface (uv0), place in the light map (uv1), colour, and metal (alpha)."""
import json, struct, subprocess, sys
from pathlib import Path
import numpy as np
HERE = Path(__file__).resolve().parent; HOME = HERE.parent; ROOT = HOME.parent.parent
MATS = ["paint", "tread", "soft", "sign"]          # at most 4 materials in a model: see standards/limits.json
BARE = (.55, .53, .5, 1.0)                          # edges where the paint has gone
def rgb(h, metal=0.0):
    h = h.lstrip("#"); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]; return (*[(v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4) for v in c], metal)
def unit(v): v = np.asarray(v, float); return v / max(np.linalg.norm(v), 1e-9)
def turn(x=0, y=0, z=0):
    cx, sx, cy, sy, cz, sz = [f(a) for a in (x, y, z) for f in (np.cos, np.sin)]
    return np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]]) @ np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]]) @ np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])
class Shape:
    def __init__(self, seed=1): self.v, self.t, self.charts, self.n = [], [], [], 0; self.rnd = np.random.default_rng(seed); self.M = np.eye(3); self.O = np.zeros(3); self.tag = 0
    # ---- A moving frame, so that a chair or a console can be built once and placed
    def at(self, o=(0, 0, 0), r=None): self.O = np.asarray(o, float); self.M = np.eye(3) if r is None else r; return self
    def _put(self, P, N, uv, lm, chart, col, tris, mat):
        P = np.asarray(P, float) @ self.M.T + self.O; N = np.asarray(N, float) @ self.M.T; k = len(P); col = np.broadcast_to(np.asarray(col, float), (k, 4))
        self.v.append(np.hstack([P, N, np.asarray(uv, float), np.asarray(lm, float), np.full((k, 1), chart), col])); t = np.asarray(tris, int).reshape(-1, 3); self.t.append(np.hstack([t + self.n, np.full((len(t), 1), MATS.index(mat)), np.full((len(t), 1), chart), np.full((len(t), 1), self.tag)])); self.n += k
    def _chart(self, w, h, glow=0.0): self.charts.append([max(w, 1e-3), max(h, 1e-3), glow]); return len(self.charts) - 1
    def face(self, pts, mat="paint", col=(1, 1, 1, 0), glow=0.0, uv=None, off=None, edge=None):
        """A flat polygon, anticlockwise seen from the front."""
        P = np.asarray(pts, float); c = np.roll(P, -1, 0); n = unit(np.cross(P, c).sum(0)); u = unit(P[1] - P[0]); v = np.cross(n, u); q = np.stack([(P - P[0]) @ u, (P - P[0]) @ v], 1); lo = q.min(0); q = q - lo; w, h = q.max(0); ch = self._chart(w, h, glow)
        t = [[0, i, i + 1] for i in range(1, len(P) - 1)]; o = self.rnd.random(2) * 7 if off is None else np.asarray(off); self._put(P, np.tile(n, (len(P), 1)), q + o if uv is None else uv, q, ch, col, t, mat); return ch, q, n
    def box(self, c, s, col="#888888", mat="paint", r=None, bevel=.012, metal=0.0, worn=True, skip="", glow=0.0, uv=None):
        """A box with bevelled edges. skip: faces that are never seen, such as "-y"."""
        col = rgb(col, metal) if isinstance(col, str) else col; c = np.asarray(c, float); h = np.asarray(s, float) / 2; R = np.eye(3) if r is None else r; b = min(bevel, *(h * .45)); off = self.rnd.random(2) * 7; F = {}; ax = "xyz"
        for i in range(3):
            for sg in (1, -1):
                name = ("+" if sg > 0 else "-") + ax[i]
                j, k = (i + 1) % 3, (i + 2) % 3
                if i == 1: j, k = 2, 0
                q = []
                for a, d in ((-1, -1), (1, -1), (1, 1), (-1, 1)) if sg > 0 else ((-1, -1), (-1, 1), (1, 1), (1, -1)): p = np.zeros(3); p[i] = sg * h[i]; p[j] = a * (h[j] - b); p[k] = d * (h[k] - b); q.append(p)
                n = np.zeros(3); n[i] = sg; F[(i, sg)] = dict(p=q, n=n, skip=name in skip.split())
        for f in F.values():
            if f["skip"]: continue
            f["ch"], f["q"], _ = self.face([R @ p + c for p in f["p"]], mat, col, glow, uv, off)
        if b <= 0: return
        ec = BARE if worn and mat == "paint" and glow == 0 else col
        for i in range(3):                                                           # edges: they borrow the light of the face next to them
            j, k = (i + 1) % 3, (i + 2) % 3
            for sj in (1, -1):
                for sk in (1, -1):
                    A, B = F[(j, sj)], F[(k, sk)]; host = B if A["skip"] else A
                    if host["skip"]: continue
                    P, N, L = [], [], []
                    for f, s1 in ((A, -1), (A, 1), (B, 1), (B, -1)):
                        p = np.zeros(3); p[i] = s1 * (h[i] - b); p[j] = sj * (h[j] if f is A else h[j] - b); p[k] = sk * (h[k] if f is B else h[k] - b); P.append(R @ p + c); N.append(R @ f["n"]); d = [np.linalg.norm(p - x) for x in host["p"]]; L.append(host["q"][int(np.argmin(d))])
                    nn = np.cross(P[1] - P[0], P[2] - P[0]); t = [[0, 1, 2], [0, 2, 3]] if nn @ (N[0] + N[2]) > 0 else [[0, 2, 1], [0, 3, 2]]; self._put(P, N, np.asarray(L) + off, L, host["ch"], ec, t, mat)
        for sx in (1, -1):
            for sy in (1, -1):
                for sz in (1, -1):
                    fs = [F[(0, sx)], F[(1, sy)], F[(2, sz)]]; host = next((f for f in fs if not f["skip"]), None)
                    if not host: continue
                    P, N, L = [], [], []
                    for i, f in enumerate(fs): p = np.array([sx * (h[0] - b), sy * (h[1] - b), sz * (h[2] - b)]); p[i] = (sx, sy, sz)[i] * h[i]; P.append(R @ p + c); N.append(R @ f["n"]); L.append(host["q"][int(np.argmin([np.linalg.norm(p - x) for x in host["p"]]))])
                    nn = np.cross(P[1] - P[0], P[2] - P[0]); self._put(P, N, np.asarray(L) + off, L, host["ch"], ec, [[0, 1, 2]] if nn @ sum(N) > 0 else [[0, 2, 1]], mat)
    def grid(self, P, N, w, h, mat, col, glow=0.0, flip=False):
        """A curved sheet: P[m][n] points, unrolled w by h metres."""
        P, N = np.asarray(P, float), np.asarray(N, float); m, n = P.shape[:2]; lm = np.stack(np.meshgrid(np.linspace(0, w, n), np.linspace(0, h, m)), -1).reshape(-1, 2); ch = self._chart(w, h, glow); t = []
        for i in range(m - 1):
            for j in range(n - 1): a, b, c, d = i * n + j, i * n + j + 1, (i + 1) * n + j + 1, (i + 1) * n + j; t += [[a, b, c], [a, c, d]] if not flip else [[a, c, b], [a, d, c]]
        self._put(P.reshape(-1, 3), N.reshape(-1, 3), lm + self.rnd.random(2) * 7, lm, ch, col, t, mat)
    def tube(self, path, rad, col="#888888", mat="paint", metal=0.0, seg=10, caps=False, glow=0.0):
        """A pipe along points. rad: one radius, or one for each point."""
        col = rgb(col, metal) if isinstance(col, str) else col; X = np.asarray(path, float); rs = np.broadcast_to(rad, len(X)); T = np.gradient(X, axis=0); T /= np.maximum(np.linalg.norm(T, axis=1, keepdims=True), 1e-9); up = np.array([0, 1, 0]) if abs(T[0][1]) < .9 else np.array([1, 0, 0]); u = unit(np.cross(T[0], up)); P, N = [], []; a = np.linspace(0, 2 * np.pi, seg + 1)
        for p, t, r in zip(X, T, rs): u = unit(u - t * (u @ t)); v = np.cross(t, u); n = np.cos(a)[:, None] * u + np.sin(a)[:, None] * v; P.append(p + n * r); N.append(n)
        l = np.linalg.norm(np.diff(X, axis=0), axis=1).sum(); self.grid(P, N, 2 * np.pi * rs.max(), l, mat, col, glow)
        if caps: self.face(P[-1][:-1], mat, col, glow); self.face(P[0][:-1][::-1], mat, col, glow)
    def lathe(self, prof, c=(0, 0, 0), r=None, col="#888888", mat="paint", metal=0.0, seg=20, glow=0.0, hard=True):
        """A turned shape: (radius, height) pairs from bottom to top, round the y axis."""
        col = rgb(col, metal) if isinstance(col, str) else col; R = np.eye(3) if r is None else r; a = np.linspace(0, 2 * np.pi, seg + 1); c = np.asarray(c, float); prof = np.asarray(prof, float)
        for (r0, y0), (r1, y1) in zip(prof, prof[1:]):
            l = np.hypot(r1 - r0, y1 - y0)
            if l < 1e-6: continue
            nr, ny = (y1 - y0) / l, (r0 - r1) / l; ring = lambda q, y: np.stack([np.cos(a) * q, np.full(seg + 1, y), -np.sin(a) * q], 1); N = np.stack([np.cos(a) * nr, np.full(seg + 1, ny), -np.sin(a) * nr], 1); self.grid([ring(r0, y0) @ R.T + c, ring(r1, y1) @ R.T + c], [N @ R.T, N @ R.T], 2 * np.pi * max(r0, r1), l, mat, col, glow)
    def sign(self, c, w, h, right, up, uv, col=(1, 1, 1, 0), glow=0.0):
        """A label or a screen: a piece (u0, v0, u1, v1) of the sign picture. alpha: how much it shines."""
        c, x, y = np.asarray(c, float), unit(right) * w / 2, unit(up) * h / 2; u0, v0, u1, v1 = uv; self.face([c - x - y, c + x - y, c + x + y, c - x + y], "sign", col, glow, uv=np.array([[u0, v0], [u1, v0], [u1, v1], [u0, v1]]))
    # ---- Finish
    def arrays(self): return np.vstack(self.v), np.vstack(self.t)
    def drop(self, dead):
        """Take away charts nobody can see."""
        V, T = self.arrays(); T = T[~np.isin(T[:, 4], list(dead))]; used = np.unique(T[:, :3]); m = np.full(len(V), -1); m[used] = np.arange(len(used)); T[:, :3] = m[T[:, :3]]; self.v, self.t, self.n = [V[used]], [T], len(used)
        if getattr(self, 'lm', None) is not None and len(self.lm) == len(V): self.lm = self.lm[used]      # the light map places must follow, or every later chart shows the wrong light
def pack(shapes, size, most=90, pad=2):
    """Lay the charts of these shapes on one square light map, as large as fits. Returns texels per metre."""
    items = []
    for si, s in enumerate(shapes):
        V, T = s.arrays()
        for c in np.unique(T[:, 4]): w, h, g = s.charts[c]; items.append((si, c, w, h, .25 if g else 1))
    A = np.array([(i[2], i[3], i[4]) for i in items]); lo, hi, best = .1, most, None
    def lay(d):
        w = np.maximum(np.ceil(A[:, 0] * d * A[:, 2]), 1) + 1 + pad; h = np.maximum(np.ceil(A[:, 1] * d * A[:, 2]), 1) + 1 + pad; rot = h > w; W, H = np.where(rot, h, w), np.where(rot, w, h)
        if W.max() > size: return None
        order = np.lexsort((-W, -H)); x = y = shelf = 0; out = np.zeros((len(A), 5))
        for i in order:
            if x + W[i] > size: y += shelf; x = shelf = 0
            if shelf == 0: shelf = H[i]
            if y + H[i] > size: return None
            out[i] = (x, y, rot[i], w[i] - 1 - pad, h[i] - 1 - pad); x += W[i]
        return out
    for _ in range(14):
        d = (lo + hi) / 2; o = lay(d)
        if o is None: hi = d
        else: lo, best = d, o
    for si, s in enumerate(shapes):
        V, T = s.arrays(); where = {c: best[k] for k, (sj, c, *_) in enumerate(items) if sj == si}; X = np.array([where.get(int(c), np.zeros(5)) for c in V[:, 10]]); S = np.array([s.charts[int(c)][:2] for c in V[:, 10]]); q = V[:, 8:10] / S * np.maximum(X[:, 3:5], 1e-6) + .5 + pad / 2; q = np.where(X[:, 2:3] > 0, q[:, ::-1], q); s.lm = (X[:, :2] + q) / size
    return lo
# ---- Out: a plain .glb, then through the repository's own packer
def glb(shape, path, lm=True):
    V, T = shape.arrays(); blob, views, acc, prims = b"", [], [], []
    def add(a, kind, target):
        nonlocal blob; blob += b"\0" * (-len(blob) % 4); views.append(dict(buffer=0, byteOffset=len(blob), byteLength=a.nbytes, target=target)); blob += a.tobytes(); e = dict(bufferView=len(views) - 1, componentType=5126 if a.dtype == np.float32 else 5125, count=len(a), type=kind)
        if kind == "VEC3": e.update(min=a.min(0).tolist(), max=a.max(0).tolist())
        acc.append(e); return len(acc) - 1
    used = [i for i in range(4) if (T[:, 3] == i).any()]
    for m, i in enumerate(used):
        t = T[T[:, 3] == i][:, :3]; u, inv = np.unique(t, return_inverse=True); X = V[u].astype(np.float32); at = dict(POSITION=add(X[:, :3].copy(), "VEC3", 34962), NORMAL=add((X[:, 3:6] / np.maximum(np.linalg.norm(X[:, 3:6], axis=1, keepdims=True), 1e-9)).copy(), "VEC3", 34962), TEXCOORD_0=add(X[:, 6:8].copy(), "VEC2", 34962), COLOR_0=add(np.clip(X[:, 11:15], 0, 1).copy(), "VEC4", 34962))
        if lm: at["TEXCOORD_1"] = add(shape.lm[u].astype(np.float32), "VEC2", 34962)
        prims.append(dict(attributes=at, indices=add(inv.reshape(-1).astype(np.uint32), "SCALAR", 34963), material=m))
    # Two tiny pictures keep both sets of coordinates alive through packing. The page swaps in the real materials by name
    import io; from PIL import Image; imgs = []
    for c in ("#ffffff", "#fefefe"): f = io.BytesIO(); Image.new("RGB", (4, 4), c).save(f, "png"); d = f.getvalue(); blob += b"\0" * (-len(blob) % 4); views.append(dict(buffer=0, byteOffset=len(blob), byteLength=len(d))); blob += d; imgs.append(dict(bufferView=len(views) - 1, mimeType="image/png"))
    # The packer joins materials that look the same, whatever their names, so each has its own roughness
    mat = lambda n: dict(name=n, pbrMetallicRoughness=dict(baseColorTexture=dict(index=0), roughnessFactor=.2 + .2 * MATS.index(n)), **(dict(occlusionTexture=dict(index=1, texCoord=1)) if lm else {}))
    j = dict(asset=dict(version="2.0"), scene=0, scenes=[dict(nodes=[0])], nodes=[dict(mesh=0, name="it")], meshes=[dict(primitives=prims)], materials=[mat(MATS[i]) for i in used], textures=[dict(source=0), dict(source=1)], images=imgs, accessors=acc, bufferViews=views, buffers=[dict(byteLength=len(blob))]); b = json.dumps(j).encode(); b += b" " * (-len(b) % 4); blob += b"\0" * (-len(blob) % 4)
    Path(path).write_bytes(struct.pack("<4sII", b"glTF", 2, 28 + len(b) + len(blob)) + struct.pack("<I4s", len(b), b"JSON") + b + struct.pack("<I4s", len(blob), b"BIN\0") + blob); return len(T)
def ship_out(shape, name, build, kind="hero", lm=True):
    f = build / f"{name}.glb"; n = glb(shape, f, lm); r = subprocess.run(["node", str(ROOT / "scripts/asset.mjs"), "pack", str(f), str(HOME), "--as", kind, "--id", name, "--name", f"Cold Haul: {name}", "--by", "This repository", "--license", "own", "--source", "web/cold-haul/tools"], capture_output=True, text=True); print(n, r.stdout.strip(), r.stderr.strip()[-300:], flush=True)
# ---- Blender, for light only
def blender(threads=0):
    import bpy; bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; s.render.engine = "CYCLES"; s.cycles.device = "CPU"; s.cycles.max_bounces = 6; s.cycles.diffuse_bounces = 5; s.cycles.use_denoising = False; s.cycles.sample_clamp_indirect = 4
    if threads: s.render.threads_mode = "FIXED"; s.render.threads = threads
    w = bpy.data.worlds.new("w"); s.world = w; w.use_nodes = True; w.node_tree.nodes["Background"].inputs[1].default_value = 0; return bpy, s
def mesh(bpy, shape, name):
    """Our axes to Blender's. Material 0 paint, 1 light: its strength is the chart's glow, its colour the vertex colour."""
    V, T = shape.arrays(); G = np.array([c[2] for c in shape.charts]); me = bpy.data.meshes.new(name); P = np.stack([V[:, 0], -V[:, 2], V[:, 1]], 1).astype(np.float32); t = T[:, :3].astype(np.int32); me.vertices.add(len(P)); me.vertices.foreach_set("co", P.ravel()); me.loops.add(t.size); me.loops.foreach_set("vertex_index", t.ravel()); me.polygons.add(len(t)); me.polygons.foreach_set("loop_start", np.arange(0, t.size, 3, dtype=np.int32)); me.polygons.foreach_set("material_index", (G[T[:, 4]] > 0).astype(np.int32)); me.update()
    if hasattr(shape, "lm"): uv = me.uv_layers.new(name="light"); uv.data.foreach_set("uv", shape.lm[t.ravel()].astype(np.float32).ravel())
    ca = me.color_attributes.new("col", "FLOAT_COLOR", "POINT"); c = V[:, 11:15].copy(); g = G[V[:, 10].astype(int)]; c[:, 3] = g; ca.data.foreach_set("color", c.astype(np.float32).ravel())
    for glow in (0, 1):
        m = bpy.data.materials.new(f"{name}{glow}"); m.use_nodes = True; N, L = m.node_tree.nodes, m.node_tree.links; N.clear(); out = N.new("ShaderNodeOutputMaterial"); a = N.new("ShaderNodeVertexColor"); a.layer_name = "col"
        if glow: e = N.new("ShaderNodeEmission"); L.new(a.outputs["Alpha"], e.inputs["Strength"])
        else: e = N.new("ShaderNodeBsdfDiffuse")
        L.new(a.outputs["Color"], e.inputs["Color"]); L.new(e.outputs[0], out.inputs["Surface"]); me.materials.append(m)
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); return o
def hidden(bpy, shape, others=(), near=.02, seed=3):
    """Charts pressed against something else: every ray from them stops at once."""
    from mathutils.bvhtree import BVHTree
    V, T = shape.arrays(); allV, allT, k = [V[:, :3]], [T[:, :3]], len(V)
    for o in others: a, b = o.arrays(); allV.append(a[:, :3]); allT.append(b[:, :3] + k); k += len(a)
    P, X = np.vstack(allV), np.vstack(allT); tree = BVHTree.FromPolygons(P.tolist(), X.tolist()); rnd = np.random.default_rng(seed); seen = set(); A, B, C = (V[T[:, i], :3] for i in range(3)); n = np.cross(B - A, C - A); l = np.linalg.norm(n, axis=1); n = n / np.maximum(l, 1e-12)[:, None]; big = {}
    for i in np.argsort(-l): big.setdefault(int(T[i, 4]), []).append(i) if len(big.get(int(T[i, 4]), [])) < 6 else None
    for c, ts in big.items():
        for i in ts:
            for _ in range(7):
                u, v = rnd.random(2); u, v = (1 - u, 1 - v) if u + v > 1 else (u, v); p = A[i] + (B[i] - A[i]) * u + (C[i] - A[i]) * v + n[i] * .002; d = unit(rnd.normal(size=3) + n[i] * 1.6); d = d if d @ n[i] > .1 else n[i]
                if tree.ray_cast(p.tolist(), d.tolist(), near)[0] is None: seen.add(c); break
            if c in seen: break
    return set(big) - seen
def bake(bpy, s, o, size, samples, kind="DIFFUSE"):
    img = bpy.data.images.new("bake", size, size, float_buffer=True, alpha=False); img.colorspace_settings.name = "Non-Color"
    for m in o.data.materials: n = m.node_tree.nodes.new("ShaderNodeTexImage"); n.image = img; m.node_tree.nodes.active = n
    for x in bpy.context.scene.objects: x.select_set(False)
    o.select_set(True); bpy.context.view_layer.objects.active = o; s.cycles.samples = samples; k = dict(pass_filter={"DIRECT", "INDIRECT"}) if kind == "DIFFUSE" else {}; bpy.ops.object.bake(type=kind, uv_layer="light", margin=3, margin_type="EXTEND", **k); px = np.empty(size * size * 4, np.float32); img.pixels.foreach_get(px); return px.reshape(size, size, 4)[..., :3]
