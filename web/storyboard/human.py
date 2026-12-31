"""Packs the CC0 MakeHuman body (base mesh, people, expressions) into build/human.json.
pip download --no-deps anny && unzip anny-*.whl 'anny/data/mpfb2/*' -d x && python3 human.py x/anny/data/mpfb2
Only the data in mpfb2/ is read; its LICENSE.md is CC0 1.0."""
import base64, gzip, json, re, sys
from pathlib import Path
import numpy as np
from PIL import Image
D = Path(sys.argv[1])
V, UV, faces, g = [], [], {}, ''
for l in open(D / '3dobjs/base.obj'):
    t = l.split()
    if not t: continue
    if t[0] == 'v': V.append([float(x) for x in t[1:4]])
    elif t[0] == 'vt': UV.append([float(x) for x in t[1:3]])
    elif t[0] == 'g': g = t[1]
    elif t[0] == 'f': faces.setdefault(g, []).append([[int(x) - 1 for x in c.split('/')[:2]] for c in t[1:]])
V, UV = np.array(V), np.array(UV)
def target(p):
    out = np.zeros_like(V)
    for l in gzip.open(D / 'targets' / f'{p}.target.gz', 'rt'):
        t = l.split()
        if len(t) == 4 and t[0] != '#': out[int(t[0])] = [float(x) for x in t[1:]]
    return out
joint = lambda P, n: P[sorted({v for f in faces[f'joint-{n}'] for v, _ in f})].mean(0)
W = json.load(open(D / 'rigs/standard/weights.mixamo.json'))['weights']
total = np.full(len(V), 1e-9)
for a in W.values():
    for i, x in a: total[i] += x
def weight(pat):
    w = np.zeros(len(V))
    for k, a in W.items():
        if re.search(pat, k):
            for i, x in a: w[i] += x
    w /= total
    for side, n in (('Left', 'l'), ('Right', 'r')): # joint markers move with their bones
        for j, b in (('shoulder', 'Arm'), ('elbow', 'ForeArm'), ('hand', 'Hand')):
            if re.search(pat, side + b): w[sorted({v for f in faces[f'joint-{n}-{j}'] for v, _ in f})] = 1
    return np.clip(w, 0, 1)[:, None]
turns = []
for s, n, sign in (('Left', 'l', -1), ('Right', 'r', 1)):
    a, b = joint(V, f'{n}-shoulder'), joint(V, f'{n}-elbow'); down = np.degrees(np.arctan2(a[1] - b[1], abs(b[0] - a[0]))); print(n, 'arm hangs', round(down)); more = 79 - down
    c = joint(V, f'{n}-hand'); fore = np.degrees(np.arctan2(b[1] - c[1], abs(c[0] - b[0]))); print('forearm', round(fore))
    turns += [(weight(f'{s}(Shoulder|Arm|ForeArm|Hand)'), f'{n}-clavicle', sign * more * .1), (weight(f'{s}(Arm|ForeArm|Hand)'), f'{n}-shoulder', sign * more * .9), (weight(f'{s}(ForeArm|Hand)'), f'{n}-elbow', sign * (84 - fore - more))]
def relax(P): # arms down from the T pose
    P = P.copy()
    for w, j, deg in turns:
        c = joint(P, j); a = np.radians(deg) * w[:, 0]; q = P - c; x = q[:, 0] * np.cos(a) - q[:, 1] * np.sin(a); y = q[:, 0] * np.sin(a) + q[:, 1] * np.cos(a)
        P[:, 0] = c[0] + x; P[:, 1] = c[1] + y
    return P
quads = [f for k in faces if k == 'body' for f in faces[k]]
lash = [f for k in faces if 'eyelashes' in k for f in faces[k]]; teeth = [f for k in faces if 'teeth' in k for f in faces[k]]
use = sorted({v for f in quads + lash + teeth for v, _ in f}); new = {v: i for i, v in enumerate(use)}
eyes = {s: sorted({v for f in faces[f'helper-{s}-eye'] for v, _ in f}) for s in 'lr'}
b64 = lambda a: base64.b64encode(a.tobytes()).decode()
people, info = {}, {}
for race in ('caucasian', 'african', 'asian'):
    for sex in ('female', 'male'):
        for age in ('child', 'young', 'old'):
            P = relax(V + target(f'macrodetails/{race}-{sex}-{age}') + target(f'macrodetails/universal-{sex}-{age}-averagemuscle-averageweight')) / 10
            f = P[use]; f0 = f[:, 1].min(); P[:, 1] -= f0; k = f'{race}-{sex}-{age}'
            people[k] = b64(np.round(P[use] * 15000).astype('<i2'))
            e = {s: P[eyes[s]] for s in 'lr'}
            info[k] = {'h': round(float(P[use][:, 1].max()), 4), 'eye': {s: [round(float(x), 4) for x in (e[s].max(0) + e[s].min(0)) / 2] + [round(float(np.ptp(e[s][:, 0]) / 2), 4)] for s in 'lr'}}
units = {}
for f in sorted((D / 'targets/expression/units/caucasian').glob('*.gz')) + [D / 'targets/eyes' / f'{s}-eye-{n}.target.gz' for s in 'lr' for n in ('height2-incr', 'height2-decr', 'scale-incr', 'scale-decr', 'corner1-up', 'corner2-up', 'corner1-down', 'corner2-down')]:
    k = f.name.split('.')[0]; d = target(str(f.relative_to(D / 'targets')).split('.')[0]) / 10; ix = [i for i, v in enumerate(use) if np.abs(d[v]).max() > 4e-5]
    units[k] = {'i': b64(np.array(ix, '<u2')), 'd': b64(np.round(d[use][ix] * 400000).clip(-32767, 32767).astype('<i2'))}
mask = {}; first = {}
for f in quads:
    for v, t in f: first.setdefault(v, t)
for n in ('lips', 'eyelids', 'ears', 'inside-mouth', 'face', 'fingernails'):
    im = np.asarray(Image.open(D / f'textures/mpfb_{n}.jpg').convert('L')); h, w = im.shape
    mask[n] = b64(np.array([im[min(h - 1, int((1 - UV[first[v]][1]) * h)), min(w - 1, int(UV[first[v]][0] * w))] if v in first else 0 for v in use], np.uint8))
flat = lambda F: b64(np.array([[new[c[0]] for c in f] for f in F], '<u2'))
zone = {n: b64(np.round(weight(p)[use, 0] * 255).astype(np.uint8)) for n, p in {'head': 'Head', 'neck': 'Neck', 'fore': 'ForeArm|Hand', 'hand': 'Hand', 'leg': 'Leg|UpLeg|Foot|Toe', 'foot': 'Foot|Toe'}.items()}
uv = np.zeros((len(use), 2)); [uv.__setitem__(new[v], UV[t]) for v, t in first.items()]
lashUV = [[UV[c[1]].round(3).tolist() for c in f] for f in lash]
out = {'n': len(use), 'quads': flat(quads), 'lash': flat(lash), 'lashUV': lashUV, 'teeth': flat(teeth), 'uv': b64((uv.clip(0, 1) * 65535).astype('<u2')), 'people': people, 'info': info, 'units': units, 'mask': mask, 'zone': zone}
s = json.dumps(out, separators=(',', ':')); (Path(__file__).parent / 'build/human.json').write_text(s)
print(len(s) // 1024, 'KB', len(use), 'verts', len(quads), 'quads'); print(json.dumps({k: info[k] for k in list(info)[:6]}))
