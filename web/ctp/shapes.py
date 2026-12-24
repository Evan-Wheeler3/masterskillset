# Where the leaves, branches and trunk of each 3D tree are, from the very models the game draws (look/near.bin), so a disc hits what you see. Writes shapes.js
#   python3 shapes.py          Needs: pip install numpy pillow
# cells: half-metre boxes of the model, 2 bits each. 0 air, 1 thin leaves, 2 thick leaves, 3 a branch. trunk: middle and radius of the trunk every half metre up, in cm
import base64, json, math, os
import numpy as np
from PIL import Image
os.chdir(os.path.dirname(os.path.abspath(__file__))); look = json.load(open('look/look.json')); raw = open('look/near.bin', 'rb').read(); C = .5; out = {}
for name, i in look['near'].items():
    V = np.frombuffer(raw, dtype=[('p', '<i2', 3), ('w', '<i2'), ('n', 'i1', 3), ('_', 'i1'), ('u', 'u1', 2), ('l', 'u1', 2)], count=i['v'], offset=i['at']); T = np.frombuffer(raw, '<u2', i['i'], i['at'] + i['v'] * 16).reshape(-1, 3); P = V['p'] / 100; wood = V['w'] == 1; U = V['u'] / 255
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
    if len(trunk) < 8: trunk = [[0, 0, round(17 * (1 - k / 26))] for k in range(20)]   # the pine's trunk is hidden inside its needles, so the model has none
    cells = np.where(D > .30, 2, np.where(D > .07, 1, 0)); w = spread(W)[size(W) > .012].reshape(-1, 3); j = np.clip((w[:, 1] / C).astype(int), 0, len(trunk) - 1); tr = np.array(trunk) / 100
    w = w[(np.hypot(w[:, 0] - tr[j, 0], w[:, 2] - tr[j, 1]) > .45) & (w[:, 1] > .5)]; B = np.zeros(n); np.add.at(B, tuple(((w - o) / C).astype(int).T), 1); cells[B > 14] = 3
    f = cells.ravel().astype('u1'); f = np.pad(f, (0, -len(f) % 4)).reshape(-1, 4); packed = (f << np.array([0, 2, 4, 6], 'u1')).sum(1).astype('u1'); t = look['trees'][name]
    out[name] = {'tall': t['tall'], 'wide': round(t['wide'], 2), 'at': [float(v) for v in o], 'n': [int(v) for v in n], 'trunk': trunk, 'cells': base64.b64encode(packed.tobytes()).decode()}
    print(name, n, 'thin %.3f thick %.3f branch %.4f' % tuple((cells == v).mean() for v in (1, 2, 3)), 'lowest leaves', round(o[1] + C * np.flatnonzero((cells > 0).any((0, 2)))[0], 1), 'trunk', len(trunk), trunk[:1], trunk[-1:])
s = look['sun']; open('shapes.js', 'w').write('// Made by shapes.py: where the leaves, branches and trunk of each 3D tree are, so a disc hits what you see\nexport const TURN = ' + repr(round(math.atan2(s[0], s[2]), 6)) + ';\nexport const SHAPES = ' + json.dumps(out, separators=(',', ':')) + ';\n'); print(os.path.getsize('shapes.js') // 1024, 'KB')
