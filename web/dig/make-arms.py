"""Builds the player's arm from MakeHuman's CC0 body: python3 -I make-arms.py <folder with base.pack, targets.pack, textures/> out.glb
The folder is `assets` in the npm package ara3d-data (1.4.0). Then: node scripts/asset.mjs pack out.glb web/dig --as hero ...
One right arm, shoulder to fingertips, smoothed once. Every bone points along +Z and a finger closes by turning about -X. The left arm is a mirror image, made in arms.js"""
import gzip, io, json, struct, sys
import numpy as np
from PIL import Image, ImageFilter
SRC, OUT = sys.argv[1].rstrip('/') + '/', sys.argv[2]
def pack(f):
    d = gzip.decompress(open(SRC + f, 'rb').read()); n = struct.unpack('<I', d[4:8])[0]; h = json.loads(d[8:8 + n]); a = {}
    for x in h['arrays']: a[x['name']] = np.frombuffer(d, {'Uint32Array': '<u4', 'Uint8Array': 'u1', 'Float32Array': '<f4', 'Uint16Array': '<u2'}[x['type']], x['length'], 8 + n + x['offset'])
    return h['meta'], a
M, B = pack('base.pack'); TM, T = pack('targets.pack'); P = B['positions'].reshape(-1, 3).astype(float).copy()
def morph(name, k):
    a, n, s = TM['targets'][name]; i = np.cumsum(T['idx'][a:a + n].astype(int))
    for c, q in enumerate('xyz'): P[i, c] += undo(T[q + 'lo'][a:a + n], T[q + 'hi'][a:a + n]) * s * k
def undo(lo, hi): v = np.cumsum(lo.astype(int) | hi.astype(int) << 8) & 65535; return np.where(v > 32767, v - 65536, v)   # stored as differences
morph('macrodetails/caucasian-male-young', 1); morph('macrodetails/universal-male-young-averagemuscle-averageweight', .45); morph('macrodetails/universal-male-young-maxmuscle-averageweight', .55)
joint = {k: P[v].mean(0) for k, v in M['joints'].items()}; names = [b['name'] for b in M['bones']]
# ---- Bones: ours, and which of theirs each one takes over
BONES = [('upper', None, 'upperarm01.R', 'lowerarm01.R____head'), ('fore', 'upper', 'lowerarm01.R', 'lowerarm02.R____head'), ('twist', 'fore', 'lowerarm02.R', 'wrist.R____head'), ('hand', 'twist', 'wrist.R', 'finger3-1.R____head')]
for f in range(1, 6):
    for j in range(1, 4): BONES.append((f'f{f}{j}', 'hand' if j == 1 else f'f{f}{j-1}', f'finger{f}-{j}.R', f'finger{f}-{j}.R____tail'))
ID = {b[0]: i for i, b in enumerate(BONES)}; takes = np.full(len(names), -1)
for i, n in enumerate(names):
    if not n.endswith('.R'): continue
    for o, _, src, _ in BONES:
        if n == src: takes[i] = ID[o]
    if n.startswith('metacarpal'): takes[i] = ID['hand']
    if n.startswith(('upperarm02', 'shoulder01')): takes[i] = ID['upper']
J = {b[0]: joint[b[2] + '____head'] for b in BONES}; E = {b[0]: joint[b[3]] for b in BONES}
unit = lambda v: v / np.linalg.norm(v); knuckles = unit(J['f51'] - J['f21']); frame = {}
for b, *_ in BONES:
    z = unit(E[b] - J[b]); x = knuckles
    if b[:2] == 'f1' and b != 'fore': x = -unit(np.cross(z, J['f51'] + .25 * (J['hand'] - J['f51']) - J['f11']))   # the thumb closes towards the root of the little finger
    x = unit(x - z * (x @ z)); frame[b] = np.array([x, np.cross(z, x), z]).T
# ---- Faces that belong to the arm
W = np.zeros((len(P), len(BONES) + 1)); off = B['wOff']
for v in range(len(P)):
    for k in range(off[v], off[v + 1]): W[v, takes[B['wBone'][k]]] += B['wVal'][k]
F = B['faceVerts'].reshape(-1, 4); FU = B['faceUVs'].reshape(-1, 4); ax = unit(E['upper'] - J['upper']); along = (P - J['upper']) @ ax
own = W[:, :-1].sum(1); keep = (own[F].min(1) > .3) & (along[F].min(1) > .55); F, FU = F[keep], FU[keep]
# only the piece that holds the fingers: helper shapes around the body are separate
par = list(range(len(P)))
def root(a):
    while par[a] != a: par[a] = par[par[a]]; a = par[a]
    return a
for f in F:
    for a in f[1:]: par[root(a)] = root(f[0])
tip = np.argmin(np.linalg.norm(P - E['f33'], axis=1) + (own < .5) * 9 + (~np.isin(np.arange(len(P)), F)) * 9); print('pieces', {r: sum(1 for f in F if root(f[0]) == r) for r in {root(f[0]) for f in F}}, 'with a finger', root(tip))
big = max({root(f[0]) for f in F}, key=lambda r: sum(1 for f in F if root(f[0]) == r)); ok = np.array([root(f[0]) == big for f in F]); F, FU = F[ok], FU[ok]; W = W[:, :-1]; W /= np.maximum(W.sum(1, keepdims=True), 1e-9); UV = B['uvs'].reshape(-1, 2).astype(float)
# ---- One round of Catmull-Clark
def smooth(P, W, UV, F, FU):
    edges, n = {}, len(P); fp = P[F].mean(1); fw = W[F].mean(1); ef = {}
    for i, f in enumerate(F):
        for a in range(4): ef.setdefault(tuple(sorted((f[a], f[(a + 1) % 4]))), []).append(i)
    key = list(ef); ep = np.array([(P[a] + P[b]) / 2 if len(ef[a, b]) < 2 else (P[a] + P[b] + fp[ef[a, b][0]] + fp[ef[a, b][1]]) / 4 for a, b in key]); ew = np.array([(W[a] + W[b]) / 2 for a, b in key]); en = {k: n + i for i, k in enumerate(key)}; Q = P.copy(); rim = {a for k in key if len(ef[k]) < 2 for a in k}
    sf, cf, se = np.zeros_like(P), np.zeros(n), np.zeros_like(P); ce = np.zeros(n)
    for i, f in enumerate(F):
        for a in f: sf[a] += fp[i]; cf[a] += 1
    for a, b in key:
        m = (P[a] + P[b]) / 2
        for c in (a, b): se[c] += m; ce[c] += 1
    for v in np.unique(F):
        if v not in rim: k = cf[v]; Q[v] = (sf[v] / k + 2 * se[v] / ce[v] + (k - 3) * P[v]) / k
    m = n + len(key); nf, nu, uv = [], [], list(UV); eu = {}
    for i, f in enumerate(F):
        c = len(uv); uv.append(UV[FU[i]].mean(0)); mids = []
        for a in range(4):
            k = tuple(sorted((FU[i][a], FU[i][(a + 1) % 4])))
            if k not in eu: eu[k] = len(uv); uv.append((UV[k[0]] + UV[k[1]]) / 2)
            mids.append(eu[k])
        for a in range(4): nf.append([f[a], en[tuple(sorted((f[a], f[(a + 1) % 4])))], m + i, en[tuple(sorted((f[a - 1], f[a])))]]); nu.append([FU[i][a], mids[a], c, mids[a - 1]])
    return np.vstack([Q, ep, fp]), np.vstack([W, ew, fw]), np.array(uv), np.array(nf), np.array(nu)
P, W, UV, F, FU = smooth(P, W, UV, F, FU)
N = np.zeros_like(P); d = np.cross(P[F[:, 2]] - P[F[:, 0]], P[F[:, 3]] - P[F[:, 1]]); [np.add.at(N, F[:, a], d) for a in range(4)]; N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12)
# ---- Pictures: the hand on the left half, the arm on the right half
hand = np.array([UV[u][:, 1].max() < .205 and .3 < UV[u][:, 0].mean() < .8 for u in FU]); img = Image.open(SRC + 'textures/skin_young_caucasian_male_bare.jpg').convert('RGB'); S = img.width; box, NU = {}, np.zeros((len(FU), 4, 2)); sheet = Image.new('RGB', (2048, 1024)); deep = Image.new('L', (2048, 1024), 128)
for side, m in ((0, hand), (1, ~hand)):
    u = UV[FU[m]].reshape(-1, 2); lo, hi = u.min(0) - .004, u.max(0) + .004; print('hand' if not side else 'arm', m.sum(), lo, hi); q = UV[FU[m]]; NU[m, :, 0] = ((q[:, :, 0] - lo[0]) / (hi[0] - lo[0]) + side) / 2; NU[m, :, 1] = 1 - (q[:, :, 1] - lo[1]) / (hi[1] - lo[1])
    c = img.crop((int(lo[0] * S), int((1 - hi[1]) * S), int(hi[0] * S), int((1 - lo[1]) * S))).resize((1024, 1024), Image.BICUBIC); sheet.paste(c, (side * 1024, 0))
rgb = np.asarray(sheet).astype(float) / 255; lum = rgb.mean(2); blur = lambda a, r: np.asarray(Image.fromarray(np.uint8(np.clip(a, 0, 1) * 255)).filter(ImageFilter.GaussianBlur(r))).astype(float) / 255; rng = np.random.default_rng(4)
crease = np.clip(blur(lum, 1.2) - blur(lum, 14), -.12, .07)
from PIL import ImageDraw
inside = Image.new('L', (2048, 1024)); pen = ImageDraw.Draw(inside); [pen.polygon([(float(x) * 2048, float(y) * 1024) for x, y in q], fill=255) for q in NU]; inside = np.clip(blur(np.asarray(inside.filter(ImageFilter.MinFilter(9))).astype(float) / 255, 5) * 1.6 - .6, 0, 1); crease = crease * inside
# skin cells: the distance to the nearest of many scattered points
from itertools import product
g = 11; cells = np.full((1024, 2048), 9.); gy, gx = np.mgrid[0:1024, 0:2048]; ny, nx = 1024 // g + 3, 2048 // g + 3; px, py = rng.random((ny, nx)) * .9, rng.random((ny, nx)) * .9; second = cells.copy()
for a, b in product((-1, 0, 1), (-1, 0, 1)):
    cy, cx = gy // g + a + 1, gx // g + b + 1; dd = np.hypot((cx - 1 + px[cy % ny, cx % nx]) * g - gx, (cy - 1 + py[cy % ny, cx % nx]) * g - gy) / g; second = np.minimum(second, np.maximum(cells, dd)); cells = np.minimum(cells, dd)
H = crease * 26 + np.clip(second - cells, 0, .3) * 1.5 + blur(rng.random((1024, 2048)), 1.4) * 2.5; dx, dy = np.gradient(H, axis=1), np.gradient(H, axis=0); nz = 1 / np.sqrt(dx * dx + dy * dy + 1); nor = np.dstack([-dx * nz * .5 + .5, dy * nz * .5 + .5, nz * .5 + .5])
# a digger's hands: soil in the creases and in patches
big_ = sum(np.asarray(Image.fromarray(np.uint8(rng.random((8 * k, 16 * k)) * 255)).resize((2048, 1024), Image.BICUBIC)).astype(float) / 255 * w for k, w in ((1, .5), (3, .3), (10, .2))); soil = np.clip((big_ - .47) * 2.2, 0, .5) + np.clip(-crease * 7, 0, .6) + np.clip(second - cells < .05, 0, 1) * .05; soil[:, 1024:] *= .5; soil *= .25 + .75 * inside
rgb = rgb ** 1.12 * np.array([.93, .87, .84]); rgb = rgb * (1 - soil[..., None] * .62) + np.array([.23, .15, .09]) * soil[..., None] * .5; rough = np.clip(.7 + soil * .4 - np.clip(crease, 0, 1), .5, .95); orm = np.dstack([np.ones_like(rough), rough, np.zeros_like(rough)])
jpg = lambda a, q: (lambda b: (Image.fromarray(np.uint8(np.clip(a, 0, 1) * 255)).save(b, 'PNG'), b.getvalue())[1])(io.BytesIO()); pics = [jpg(rgb, 92), jpg(nor, 92), jpg(orm, 88), jpg(np.ones((4, 4, 3)), 90)]
# ---- Write the glb. Metres
seen, v, tri = {}, [], []
for f, u in zip(F, NU):
    q = []
    for a, t in zip(f, u):
        k = (a, round(t[0], 5), round(t[1], 5))
        if k not in seen: seen[k] = len(v); v.append((a, t))
        q.append(seen[k])
    tri += [q[0], q[1], q[2], q[0], q[2], q[3]]
vi = np.array([a for a, _ in v]); top = np.argsort(-W[vi], axis=1)[:, :4]; ww = np.take_along_axis(W[vi], top, 1); ww /= ww.sum(1, keepdims=True); K = .1; O = J['upper'] * K; blob, views, acc = b'', [], []
def put(a, kind, target=None, raw=False):
    global blob; blob += b'\0' * (-len(blob) % 4); data = a if raw else a.tobytes(); views.append({'buffer': 0, 'byteOffset': len(blob), 'byteLength': len(data), **({'target': target} if target else {})}); blob += data
    if raw: return len(views) - 1
    x = {'bufferView': len(views) - 1, 'componentType': {'<f4': 5126, '<u2': 5123, '<u4': 5125}[a.dtype.str], 'count': len(a), 'type': kind}
    if kind == 'VEC3': x.update(min=a.min(0).tolist(), max=a.max(0).tolist())
    acc.append(x); return len(acc) - 1
def quat(m):
    t = np.trace(m); q = np.zeros(4)
    if t > 0: s = np.sqrt(t + 1) * 2; q[:] = [(m[2, 1] - m[1, 2]) / s, (m[0, 2] - m[2, 0]) / s, (m[1, 0] - m[0, 1]) / s, s / 4]
    else:
        i = np.argmax(np.diag(m)); j, k = (i + 1) % 3, (i + 2) % 3; s = np.sqrt(1 + m[i, i] - m[j, j] - m[k, k]) * 2; q[i] = s / 4; q[j] = (m[j, i] + m[i, j]) / s; q[k] = (m[k, i] + m[i, k]) / s; q[3] = (m[k, j] - m[j, k]) / s
    return q.tolist()
mats = {}; nodes = [{'name': 'arm', 'mesh': 0, 'skin': 0}]
for b, p, *_ in BONES:
    m = np.eye(4); m[:3, :3] = frame[b]; m[:3, 3] = J[b] * K - O; mats[b] = m; l = m if p is None else np.linalg.inv(mats[p]) @ m; nodes.append({'name': b, 'translation': l[:3, 3].tolist(), 'rotation': quat(l[:3, :3]), 'children': [ID[c[0]] + 1 for c in BONES if c[1] == b]})
for n in nodes:
    if not n.get('children', 1): del n['children']
# The photographs of hand and arm differ a little in colour: both lean towards their average at the wrist
lin = np.dstack([blur(rgb[..., c], 9) for c in range(3)]) ** 2.2; at = lambda t: lin[min(1023, int(t[1] * 1024)), min(2047, int(t[0] * 2048))]; seam = {}
for i, (a, t) in enumerate(v): seam.setdefault(a, {})[t[0] > .5] = at(t)
seam = {a: q for a, q in seam.items() if len(q) == 2}; sp = np.array([P[a] for a in seam]); gain = [np.array([(q[False] + q[True]) / 2 / q[k] for q in seam.values()]) for k in (False, True)]; col = np.ones((len(v), 4)); print('seam', len(seam), gain[0].mean(0), gain[1].mean(0))
for i, (a, t) in enumerate(v): d = np.linalg.norm(sp - P[a], axis=1); w = np.exp(-(d / .12) ** 2) + 1e-9; k = np.clip(1 - d.min() / .9, 0, 1); k = k * k * (3 - 2 * k); col[i, :3] = 1 + ((gain[int(t[0] > .5)] * w[:, None]).sum(0) / w.sum() - 1) * k
col = np.clip(col / 1.5, 0, 1); col[:, 3] = 1
f4 = lambda a: np.asarray(a, '<f4'); prim = {'attributes': {'POSITION': put(f4(P[vi] * K - O), 'VEC3', 34962), 'NORMAL': put(f4(N[vi]), 'VEC3', 34962), 'TEXCOORD_0': put(f4([t for _, t in v]), 'VEC2', 34962), 'COLOR_0': put(f4(col), 'VEC4', 34962), 'JOINTS_0': put(np.asarray(top, '<u2'), 'VEC4', 34962), 'WEIGHTS_0': put(f4(ww), 'VEC4', 34962)}, 'indices': put(np.asarray(tri, '<u4'), 'SCALAR', 34963), 'material': 0}
# ---- A rolled shirt sleeve: a tube around the arm from the shoulder to below the elbow
def sleeve():
    A, Bp, C = [x * K - O for x in (J['upper'], E['upper'], J['hand'])]; L1, L2 = np.linalg.norm(Bp - A), np.linalg.norm(C - Bp); u1, u2 = unit(Bp - A), unit(C - Bp); end = L1 + L2 * .36; side = unit(np.cross(u1, u2)); pts = P[np.unique(F)] * K - O
    def line(s):
        k = np.clip((s - L1 + .05) / .1, 0, 1); k = k * k * (3 - 2 * k); c = A + u1 * min(s, L1) + u2 * max(0, s - L1) if s < L1 - .05 or s > L1 + .05 else None
        if c is None: a, b = A + u1 * (L1 - .05), Bp + u2 * .05; t = (s - L1 + .05) / .1; c = (1 - t) ** 2 * a + 2 * t * (1 - t) * Bp + t * t * b
        d = unit(u1 * (1 - k) + u2 * k); return c, d, side, np.cross(d, side), k
    n, m = 56, 64; rad = np.zeros((m, n)); S = np.linspace(.02, end, m)
    for i, q in enumerate(S):
        c, d, x, y, _ = line(q); r = pts - c; near = np.abs(r @ d) < .012; r = r[near]; an, di = np.arctan2(r @ y, r @ x), np.hypot(r @ x, r @ y); ok = di < .09
        for j in range(n): t = j / n * 2 * np.pi; w = np.exp(-(np.angle(np.exp(1j * (an[ok] - t))) / .3) ** 2); rad[i, j] = (w * di[ok]).sum() / max(w.sum(), 1e-9)
    for _ in range(3): rad = (rad + np.roll(rad, 1, 1) + np.roll(rad, -1, 1) + np.vstack([rad[:1], rad[:-1]]) + np.vstack([rad[1:], rad[-1:]])) / 5
    r2 = np.random.default_rng(2); waves = [(r2.integers(1, 5), r2.uniform(35, 120), r2.uniform(0, 6.3)) for _ in range(9)]; rows = []
    for i, q in enumerate(S):
        k = np.exp(-((q - L1) / .07) ** 2) * .8 + .45; row = []
        for j in range(n): t = j / n * 2 * np.pi; f = sum(np.sin(a * t + b * q + e) for a, b, e in waves) / 9; row.append(rad[i, j] + .0085 + (1 - abs(f) * 2) * .0055 * k)
        rows.append((q, np.array(row), q))
    last = rad[-1]; roll = [(0, .011), (-.002, .0165), (.004, .0185), (.03, .0178), (.034, .0155), (.0345, .0125), (.037, .0165), (.046, .0168), (.05, .014), (.049, .009), (.03, .004)]
    for a, b in roll: q = end + a - .012; rows.append((q, last + b + np.array([.0012 * np.sin(5 * j / n * 6.283 + a * 90) + .0008 * np.sin(11 * j / n * 6.283) for j in range(n)]), end + a * .9))
    ps, uv, jo, we = [], [], [], []
    for q, r, tv in rows:
        c, d, x, y, k = line(q)
        for j in range(n + 1): t = j % n / n * 2 * np.pi; ps.append(c + (x * np.cos(t) + y * np.sin(t)) * r[j % n]); uv.append((j / n * 3, tv * 9)); jo.append((0, 1, 0, 0)); we.append((1 - k, k, 0, 0))
    ps = np.array(ps); ix = []; w = n + 1
    for i in range(len(rows) - 1):
        for j in range(n): a = i * w + j; ix += [a, a + 1, a + w, a + 1, a + w + 1, a + w]
    ix = np.array(ix).reshape(-1, 3); no = np.zeros_like(ps); d = np.cross(ps[ix[:, 1]] - ps[ix[:, 0]], ps[ix[:, 2]] - ps[ix[:, 0]]); [np.add.at(no, ix[:, a], d) for a in range(3)]; e = no[0::w] + no[n::w]; no[0::w] = no[n::w] = e; no /= np.maximum(np.linalg.norm(no, axis=1, keepdims=True), 1e-12)
    if (no[5 * w + 3] @ (ps[5 * w + 3] - line(rows[5][0])[0])) < 0: no = -no; ix = ix[:, ::-1]
    return {'attributes': {'POSITION': put(f4(ps), 'VEC3', 34962), 'NORMAL': put(f4(no), 'VEC3', 34962), 'TEXCOORD_0': put(f4(uv), 'VEC2', 34962), 'JOINTS_0': put(np.asarray(jo, '<u2'), 'VEC4', 34962), 'WEIGHTS_0': put(f4(we), 'VEC4', 34962)}, 'indices': put(np.asarray(ix.ravel(), '<u4'), 'SCALAR', 34963), 'material': 1}
cloth = sleeve(); nodes.append({'name': 'sleeve', 'mesh': 1, 'skin': 0})
ibm = put(f4([np.linalg.inv(mats[b[0]]).T.ravel() for b in BONES]), 'MAT4'); images = [{'bufferView': put(p, '', raw=True), 'mimeType': 'image/png'} for p in pics]
doc = {'asset': {'version': '2.0', 'generator': 'make-arms.py'}, 'scene': 0, 'scenes': [{'nodes': [0, 1, len(nodes) - 1]}], 'nodes': nodes, 'meshes': [{'primitives': [prim]}, {'primitives': [cloth]}], 'skins': [{'joints': [i + 1 for i in range(len(BONES))], 'inverseBindMatrices': ibm, 'skeleton': 1}], 'accessors': acc, 'bufferViews': views, 'images': images, 'textures': [{'source': i} for i in range(4)], 'materials': [{'name': 'skin', 'pbrMetallicRoughness': {'baseColorTexture': {'index': 0}, 'metallicRoughnessTexture': {'index': 2}, 'metallicFactor': 0}, 'normalTexture': {'index': 1}}, {'name': 'cloth', 'doubleSided': True, 'pbrMetallicRoughness': {'baseColorTexture': {'index': 3}, 'metallicFactor': 0, 'roughnessFactor': .95}}], 'buffers': [{'byteLength': len(blob)}]}
j = json.dumps(doc).encode(); j += b' ' * (-len(j) % 4); blob += b'\0' * (-len(blob) % 4); open(OUT, 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(j) + len(blob)) + struct.pack('<I4s', len(j), b'JSON') + j + struct.pack('<I4s', len(blob), b'BIN\0') + blob)
print('vertices', len(v), 'triangles', len(tri) // 3, 'arm', np.linalg.norm(E['upper'] - J['upper']) * K, np.linalg.norm(J['hand'] - J['fore']) * K, 'hand', np.linalg.norm(E['f33'] - J['hand']) * K); sheet = Image.fromarray(np.uint8(np.clip(np.vstack([rgb, nor]), 0, 1) * 255)).resize((1024, 1024)); sheet.save(OUT + '.png')
