# Where the leaves, branches and trunk of each 3D tree are, from the very models the game draws (look/near.bin), so a disc hits what you see. Writes shapes.js
#   python3 shapes.py          Needs: pip install numpy pillow
# cells: half-metre boxes of the model, 2 bits each. 0 air, 1 thin leaves, 2 thick leaves, 3 a branch. trunk: middle and radius of the trunk every half metre up, in cm
import base64, json, math, os
import numpy as np
from PIL import Image
os.chdir(os.path.dirname(os.path.abspath(__file__))); look = json.load(open('look/look.json')); raw = open('look/near.bin', 'rb').read(); C = .5; out = {}
KIND = [('p', '<i2', 3), ('w', '<i2'), ('n', 'i1', 3), ('_', 'i1'), ('u', 'u1', 2), ('l', 'u1', 2)]
# The pine lost its trunk when it was made light enough for a phone. This is its line, read from what is left of it: height, x, thickness. A round trunk is added to the model once
PINE = [(y / 2, float(np.interp(y / 2, [0, 1.25, 2.75, 3.75, 4.75, 5.75, 6.5, 7.75, 8.75, 9.75, 10.75], [.06, .06, -.06, -.16, -.26, -.4, -.47, -.63, -.77, -.97, -1.23])), .17 * (1 - y / 27)) for y in range(22)]
def trunk_for_pine():
    global raw
    i = look['near']['pine']
    if i.get('stem'): return
    V = np.frombuffer(raw, dtype=KIND, count=i['v'], offset=i['at']); T = np.frombuffer(raw, '<u2', i['i'], i['at'] + i['v'] * 16).reshape(-1, 3); old = V[V['w'] == 1]; N = 8; new = np.zeros(len(PINE) * N, dtype=KIND); f = []
    for k, (y, x, r) in enumerate(PINE):
        for j in range(N):
            a = j / N * 2 * math.pi; q = new[k * N + j]; q['p'] = np.round(np.array([x + math.cos(a) * r * (1.25 if k == 0 else 1), y - (.3 if k == 0 else 0), -.03 + math.sin(a) * r * (1.25 if k == 0 else 1)]) * 100); q['w'] = 1; q['n'] = [math.cos(a) * 127, 0, math.sin(a) * 127]; q['u'] = [255 * abs(j / N * 2 - 1), 255 * abs((k / 4) % 2 - 1)]; q['l'] = old['l'].mean(0) * (1.5 if k < 6 else 1)
            if k: b, c = (k - 1) * N + j, (k - 1) * N + (j + 1) % N; f += [[b, b + N, c], [c, b + N, c + N]]
    V = np.r_[new, V]; T = np.r_[np.array(f), T.astype(int) + len(new)].astype('<u2'); assert len(V) < 65536 and i['at'] + i['v'] * 16 + i['i'] * 2 >= len(raw) - 4   # the pine is the last model in the file
    raw = raw[:i['at']] + V.tobytes() + T.tobytes(); i.update(v=len(V), i=int(T.size), stem=1); open('look/near.bin', 'wb').write(raw); json.dump(look, open('look/look.json', 'w'))
trunk_for_pine()
for name, i in look['near'].items():
    V = np.frombuffer(raw, dtype=KIND, count=i['v'], offset=i['at']); T = np.frombuffer(raw, '<u2', i['i'], i['at'] + i['v'] * 16).reshape(-1, 3); P = V['p'] / 100; wood = V['w'] == 1; U = V['u'] / 255
    A = np.asarray(Image.open(f"look/leaf_{i['leaf']}.webp").convert('RGBA'))[..., 3] / 255; g = (np.arange(7) + .5) / 7; a, b = [q.ravel() for q in np.meshgrid(g, g)]; k = a + b < 1; a, b = a[k], b[k]
    def spread(tri): return (P[tri[:, 0]][:, None] * (1 - a - b)[:, None] + P[tri[:, 1]][:, None] * a[:, None] + P[tri[:, 2]][:, None] * b[:, None])
    L, W = T[~wood[T[:, 0]]], T[wood[T[:, 0]]]; size = lambda t: np.linalg.norm(np.cross(P[t[:, 1]] - P[t[:, 0]], P[t[:, 2]] - P[t[:, 0]]), axis=1) / 2
    uv = U[L[:, 0]][:, None] * (1 - a - b)[:, None] + U[L[:, 1]][:, None] * a[:, None] + U[L[:, 2]][:, None] * b[:, None]; solid = A[np.clip(((1 - uv[..., 1]) * A.shape[0]).astype(int), 0, A.shape[0] - 1), np.clip((uv[..., 0] * A.shape[1]).astype(int), 0, A.shape[1] - 1)] > .35
    o = np.floor(P.min(0) / C) * C; n = np.ceil((P.max(0) - o) / C).astype(int) + 1; D = np.zeros(n); q = spread(L); np.add.at(D, tuple(((q[solid] - o) / C).astype(int).T), np.repeat(size(L)[:, None] / len(a), len(a), 1)[solid])
    trunk = []; k = np.maximum(1, (size(W) * 40).astype(int)); wp = spread(W[np.repeat(np.arange(len(W)), np.minimum(k, 8))]).reshape(-1, 3); foot = wp[np.abs(wp[:, 1] - 1) < .5][:, [0, 2]]; c = np.median(foot, 0) if len(foot) else np.zeros(2); y = 0
    while True:   # follow the trunk up from the ground until it is no thicker than a branch
        s = wp[np.abs(wp[:, 1] - y - C / 2) < C * .7][:, [0, 2]]; d = np.hypot(*(s - c).T); last = trunk[-1][2] / 100 if trunk else .4; near = s[d < last + .1]
        if len(near) < 9: break
        c = np.median(near, 0) * .5 + (near.min(0) + near.max(0)) * .25; r = min(last, float(np.percentile(np.hypot(*(near - c).T), 60)))   # it only gets thinner on the way up
        if r < .06 or y > look['trees'][name]['tall'] * .8: break
        trunk.append([round(float(v) * 100) for v in (*c, min(r, .4))]); y += C
    if name == 'pine': trunk = [[round(x * 100), -3, round(r * 100)] for _, x, r in PINE]
    cells = np.where(D > .30, 2, np.where(D > .07, 1, 0)); w = spread(W)[size(W) > .012].reshape(-1, 3); j = np.clip((w[:, 1] / C).astype(int), 0, len(trunk) - 1); tr = np.array(trunk) / 100
    w = w[(np.hypot(w[:, 0] - tr[j, 0], w[:, 2] - tr[j, 1]) > .45) & (w[:, 1] > .5)]; B = np.zeros(n); np.add.at(B, tuple(((w - o) / C).astype(int).T), 1); cells[B > 14] = 3
    f = cells.ravel().astype('u1'); f = np.pad(f, (0, -len(f) % 4)).reshape(-1, 4); packed = (f << np.array([0, 2, 4, 6], 'u1')).sum(1).astype('u1'); t = look['trees'][name]
    out[name] = {'tall': t['tall'], 'wide': round(t['wide'], 2), 'at': [float(v) for v in o], 'n': [int(v) for v in n], 'trunk': trunk, 'cells': base64.b64encode(packed.tobytes()).decode()}
    print(name, n, 'thin %.3f thick %.3f branch %.4f' % tuple((cells == v).mean() for v in (1, 2, 3)), 'lowest leaves', round(o[1] + C * np.flatnonzero((cells > 0).any((0, 2)))[0], 1), 'trunk', len(trunk), trunk[:1], trunk[-1:])
s = look['sun']; open('shapes.js', 'w').write('// Made by shapes.py: where the leaves, branches and trunk of each 3D tree are, so a disc hits what you see\nexport const TURN = ' + repr(round(math.atan2(s[0], s[2]), 6)) + ';\nexport const SHAPES = ' + json.dumps(out, separators=(',', ':')) + ';\n'); print(os.path.getsize('shapes.js') // 1024, 'KB')
