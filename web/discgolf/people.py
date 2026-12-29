# Makes the golfers: bodies, clothes, hair and hats as smooth shapes, with the bones that move them. Writes look/people.bin, which people.js reads.
#   pip install numpy scipy scikit-image fast-simplification && python3 people.py
# Metres. They stand facing -z with arms straight out to the sides. y is up, and x is their right
import json, sys
import numpy as np
from concurrent.futures import ProcessPoolExecutor
from scipy.ndimage import map_coordinates
from skimage.measure import marching_cubes
import fast_simplification as fs

def frame(b):   # joints. b: 0 broad, 1 slim
    sx, hx = (.178, .088) if b == 0 else (.152, .092); y = 1.44
    J = {'hips': (0, .95, 0), 'spine': (0, 1.08, 0), 'chest': (0, 1.24, 0), 'head': (0, 1.53, .005)}
    for s, k in (('R', 1), ('L', -1)): J |= {f'arm{s}': (k * sx, y, .01), f'fore{s}': (k * (sx + .275), y, .012), f'hand{s}': (k * (sx + .53), y, .005), f'thigh{s}': (k * hx, .92, 0), f'shin{s}': (k * (hx + .006), .5, -.006), f'foot{s}': (k * (hx + .008), .085, .02)}
    return J
BONES = ['hips', 'spine', 'chest', 'head', 'armR', 'foreR', 'handR', 'armL', 'foreL', 'handL', 'thighR', 'shinR', 'footR', 'thighL', 'shinL', 'footL']
PARENT = [-1, 0, 1, 2, 2, 4, 5, 2, 7, 8, 0, 10, 11, 0, 13, 14]

smin = lambda a, b, k: np.minimum(a, b) - np.maximum(k - np.abs(a - b), 0) ** 2 / (4 * k)
smax = lambda a, b, k: -smin(-a, -b, k)
def cone(P, a, b, r1, r2, flat=1):   # a limb: thick r1 at a and r2 at b
    a, b = np.array(a, 'f4'), np.array(b, 'f4'); d = b - a; q = [P[i] - a[i] for i in range(3)]; t = np.clip(sum(q[i] * d[i] for i in range(3)) / (d @ d), 0, 1); return np.sqrt(sum(((q[i] - t * d[i]) * (flat if i == 2 else 1)) ** 2 for i in range(3))) - (r1 + (r2 - r1) * t)
def egg(P, c, r):
    q = [(P[i] - c[i]) / r[i] for i in range(3)]; k = np.sqrt(q[0] ** 2 + q[1] ** 2 + q[2] ** 2); g = np.sqrt(sum((q[i] / r[i]) ** 2 for i in range(3))) + 1e-6; return k * (k - 1) / g
def join(k, *f):
    o = f[0]
    for g in f[1:]: o = smin(o, g, k)
    return o

HEAD = (0, 1.655, -.012)
def skull(P, grow=0):
    return join(.05, egg(P, (0, 1.675, .004), (.076 + grow, .094 + grow, .096 + grow)), egg(P, (0, 1.605, -.03), (.054 + grow, .062 + grow, .062 + grow)))
def head(P):
    X = np.abs(P[0]); A = [X, P[1], P[2]]
    f = skull(P); f = join(.03, f, cone(P, (0, 1.44, .02), (0, 1.58, .004), .058, .053)); f = join(.012, f, cone(P, (0, 1.672, -.1), (0, 1.632, -.119), .008, .0135)); f = join(.012, f, egg(A, (.012, 1.63, -.108), (.01, .008, .01)))
    f = join(.012, f, egg(P, (0, 1.603, -.094), (.024, .0085, .012))); f = join(.016, f, egg(P, (0, 1.567, -.08), (.024, .018, .018))); f = join(.008, f, egg(A, (.08, 1.65, .008), (.011, .031, .019)))
    return smax(f, -egg(A, (.032, 1.662, -.107), (.02, .013, .014)), .016)
def arms(P, b):
    J = frame(b); X = np.abs(P[0]); A = [X, P[1], P[2]]; s, e, w = J['armR'], J['foreR'], J['handR']; m = 1 if b == 0 else .84; at = lambda t: tuple(e[i] + (w[i] - e[i]) * t for i in range(3))
    f = join(.03, cone(A, s, e, .053 * m, .041 * m), egg(A, (s[0] + .12, 1.452, .002), (.09, .043 * m, .045 * m)), cone(A, e, at(.35), .042 * m, .044 * m), cone(A, at(.35), w, .044 * m, .027 * m))
    x = w[0]; f = join(.02, f, egg(A, (x + .05, 1.436, .0), (.052, .0165, .04 * (m + .04))))
    for i, z in enumerate((-.029, -.0095, .01, .028)):   # fingers curled as if round the rim of a disc
        l = (.036, .041, .038, .03)[i]; k0 = (x + .088, 1.434, z); k1 = (x + .088 + l * .8, 1.418, z); k2 = (x + .082 + l * .5, 1.396, z); f = join(.007, f, cone(A, k0, k1, .0098, .009), cone(A, k1, k2, .009, .0078))
    return join(.012, f, cone(A, (x + .025, 1.428, -.032), (x + .072, 1.411, -.048), .0125, .0095))
def legs(P, b):
    J = frame(b); A = [np.abs(P[0]), P[1], P[2]]; h, k, a = J['thighR'], J['shinR'], J['footR']; m = 1 if b == 0 else .94
    return join(.035, cone(A, h, k, .083 * m, .053 * m), egg(A, (k[0], k[1] - .005, -.018), (.045 * m, .055, .045 * m)), cone(A, k, a, .05 * m, .034), egg(A, (k[0], .37, .024), (.05 * m, .115, .046 * m)))
def torso(P, b, grow=0):
    g = grow; A = [np.abs(P[0]), P[1], P[2]]
    if b == 0: return join(.09, egg(P, (0, 1.325, .004), (.178 + g, .175 + g, .112 + g)), egg(P, (0, 1.12, -.004), (.146 + g, .19 + g, .104 + g)), egg(P, (0, .96, .006), (.152 + g, .12 + g, .11 + g)), cone(A, (.03, 1.463, .018), (.165, 1.444, .012), .052 + g, .057 + g))
    return join(.08, egg(P, (0, 1.32, .006), (.15 + g, .165 + g, .095 + g)), egg(A, (.062, 1.29, -.064), (.062 + g, .062 + g, .05 + g)), egg(P, (0, 1.13, .0), (.116 + g, .17 + g, .086 + g)), egg(P, (0, .955, .01), (.156 + g, .115 + g, .112 + g)), cone(A, (.03, 1.462, .016), (.142, 1.444, .012), .044 + g, .047 + g))

def skin(P, b): return np.minimum(join(.03, head(P), smax(torso(P, b, -.012), 1.40 - P[1], .02)), arms(P, b))
def calves(P, b): return smax(legs(P, b), P[1] - .72, .02)
def shirt(P, b):
    J = frame(b); A = [np.abs(P[0]), P[1], P[2]]; s, e = J['armR'], J['foreR']; m = 1 if b == 0 else .88; end = s[0] + (.185 if b == 0 else .14)
    sl = smax(cone(A, (s[0] - .02, 1.446, .012), (e[0], 1.438, .012), .067 * m, .063 * m), A[0] - end, .006); fold = .0035 * np.sin(P[1] * 46 + np.abs(P[0]) * 30 + P[2] * 20) * np.clip((1.3 - P[1]) * 4, 0, 1)
    f = join(.05, torso(P, b, .012) + fold, sl); f = join(.07, f, bottoms(P, b, 0) - .004 + np.clip(P[1] - .93, 0, 1) * .22); f = smax(f, .872 + .012 * np.cos(P[2] * 20) - P[1], .008); f = smax(f, -egg(P, (0, 1.545, -.012), (.076, .065, .078)), .008);
    return np.minimum(f, smax(np.abs(cone(P, (0, 1.42, .018), (0, 1.52, .008), .069, .063)) - .0055, np.maximum(P[1] - 1.505 - P[2] * .25, 1.44 - P[1]), .004))
def bottoms(P, b, long):
    J = frame(b); A = [np.abs(P[0]), P[1], P[2]]; h, k, a = J['thighR'], J['shinR'], J['footR']; m = 1 if b == 0 else .96; hips = smax(torso(P, b, .002), P[1] - .965, .01)
    if long: leg = join(.04, cone(A, (h[0] + .004, h[1], 0), k, .096 * m, .068 * m), cone(A, k, (a[0], .06, .02), .068 * m, .058 * m)) + .003 * np.sin(P[1] * 60 + P[2] * 25) * np.clip((.35 - P[1]) * 4, 0, 1); leg = smax(leg, .05 - P[1], .006)
    else: leg = cone(A, (h[0] + .006, h[1], 0), (k[0] + .008, k[1], 0), .098 * m, .083 * m); leg = smax(leg, (.545 if b == 0 else .62) - P[1], .006)
    return join(.05, hips, leg)
def shoes(P, b):
    a = frame(b)['footR']; A = [np.abs(P[0]), P[1], P[2]]; x = a[0]; f = join(.03, egg(A, (x, .052, .03), (.043, .056, .052)), egg(A, (x + .003, .04, -.075), (.047, .04, .085)), cone(A, (x, .085, .022), (x, .115, .024), .044, .042)); f = smax(f, .012 - P[1], .006); f = smax(f, P[1] - .125, .008)
    sole = np.maximum(join(.03, egg(A, (x, .015, .03), (.049, .05, .057)), egg(A, (x + .003, .015, -.07), (.053, .05, .094))), np.maximum(-P[1], P[1] - .026)); return np.minimum(f, sole)

def scalp(P, thick, line=1.655):   # hair that covers the head but not the face
    f = skull(P, thick); face = np.maximum(P[2] + .034 - np.clip(P[1] - 1.69, 0, 1) * .5, P[1] - 1.734 + (P[0] / .07) ** 2 * .02); return smax(smax(f, -face, .012), line - P[1] - np.clip(P[2] - .02, 0, .06) * 1.1, .012)
def curls(P, k, s): return k * (np.sin(P[0] * s) * np.sin(P[1] * s + 1) * np.sin(P[2] * s + 2))
def hair(P, n):
    if n == 0: return scalp(P, .011) + curls(P, .002, 160)
    if n == 1:   # cropped, with a beard
        beard = smax(smax(join(.03, egg(P, (0, 1.6, -.03), (.066, .062, .073)), egg(P, (0, 1.575, -.07), (.04, .035, .036))), P[1] - 1.632 - np.clip(np.abs(P[0]) - .045, 0, 1) * 2.2, .008), P[2] - .022, .01); beard = smax(beard, -egg(P, (0, 1.603, -.108), (.023, .009, .03)), .004); return np.minimum(scalp(P, .006), beard) + curls(P, .0012, 260)
    if n == 2: return scalp(P, .036) + curls(P, .012, 105)
    if n == 3: return join(.014, scalp(P, .009), egg(P, (0, 1.708, .108), (.022, .022, .02)), cone(P, (0, 1.708, .125), (0, 1.6, .165), .024, .03), cone(P, (0, 1.6, .165), (0, 1.46, .14), .03, .009)) + curls(P, .0015, 190)
    A = [np.abs(P[0]), P[1], P[2]]; return join(.03, scalp(P, .013), cone(A, (.066, 1.66, .02), (.078, 1.47, .03), .025, .02), egg(P, (0, 1.54, .068), (.09, .14, .034))) + curls(P, .002, 150)
def hat(P, n):
    if n == 0:   # cap
        dome = smax(egg(P, (0, 1.69, .004), (.094, .1, .114)), 1.7 - P[1], .003); brim = smax(egg(P, (0, 1.703, -.11), (.08, .4, .098)), np.maximum(np.abs(P[1] - 1.708 + (P[0] / .08) ** 2 * .016 + (P[2] + .1) * .12) - .0042, P[2] + .075), .003); return np.minimum(np.minimum(dome, brim), egg(P, (0, 1.792, .004), (.009, .006, .009)))
    if n == 1:   # bucket hat
        r = np.hypot(P[0] / .93, P[2] - .002); y = P[1]; top = smax(np.hypot(P[0] / .93, P[2] - .002) - (.105 - np.clip(y - 1.7, 0, .1) * .22), np.maximum(y - 1.79, 1.69 - y), .012); rim = np.maximum(np.abs(r - (.106 + (1.706 - y) * .95)) * .72 - .0045, np.maximum(y - 1.708, 1.664 - y)); return np.minimum(top, rim)
    f = smax(join(.02, egg(P, (0, 1.70, .008), (.092, .118, .112)), egg(P, (0, 1.79, .02), (.03, .03, .03))), 1.692 - P[1] - P[2] * .12, .004) + .0016 * np.sin(np.arctan2(P[0], P[2]) * 44); cuff = np.maximum(egg(P, (0, 1.70, .008), (.1, .13, .12)), np.maximum(P[1] - 1.735 + P[2] * .12, 1.688 - P[1] - P[2] * .12)); return np.minimum(f, cuff)
def shades(P, _):
    A = [np.abs(P[0]), P[1], P[2]]; lens = np.maximum(egg(A, (.034, 1.663, -.09), (.031, .02, .05)), np.abs(P[2] + .114 - A[0] ** 2 * 6) - .0035); bar = cone(A, (.0, 1.672, -.1145), (.02, 1.672, -.114), .0032, .0032); arm = cone(A, (.064, 1.671, -.09), (.083, 1.668, .012), .0034, .0034); return np.minimum(np.minimum(lens, bar), arm)

R = {'skin': ((-.95, 0.03, -.2), (.95, 1.8, .16)), 'body': ((-.6, .4, -.2), (.6, 1.56, .2)), 'legs': ((-.27, .06, -.2), (.27, 1.05, .2)), 'feet': ((-.2, -.02, -.22), (.2, .15, .12)), 'top': ((-.17, 1.4, -.26), (.17, 1.87, .23))}
PARTS = [(f'skin{b}', skin, b, 'skin', .0052, 5200) for b in (0, 1)] + [(f'calf{b}', calves, b, 'legs', .0052, 1300) for b in (0, 1)] + [(f'shirt{b}', shirt, b, 'body', .006, 2000) for b in (0, 1)] + [(f'short{b}', lambda P, b: bottoms(P, b, 0), b, 'legs', .006, 1100) for b in (0, 1)] + [(f'pants{b}', lambda P, b: bottoms(P, b, 1), b, 'legs', .006, 1500) for b in (0, 1)] + [(f'shoes{b}', shoes, b, 'feet', .004, 1100) for b in (0, 1)] + [(f'hair{n}', hair, n, 'top', .0036, 1500) for n in range(5)] + [(f'hat{n}', hat, n, 'top', .003, 1300) for n in range(3)] + [('shades', shades, 0, 'top', .0024, 700)]

def part(i):
    name, f, arg, box, h, tris = PARTS[i]; lo, hi = R[box]; ax = [np.arange(lo[k], hi[k], h, dtype='f4') for k in range(3)]; P = np.meshgrid(*ax, indexing='ij'); V = f(P, arg).astype('f4'); v, t, _, _ = marching_cubes(V, 0, spacing=(h,) * 3); v, t = fs.simplify(v.astype('f4'), t.astype('i4'), target_count=tris, agg=3)
    g = np.gradient(V, h); n = np.stack([map_coordinates(q, (v / h).T, order=1, mode='nearest') for q in g], 1); n /= np.linalg.norm(n, axis=1)[:, None] + 1e-9; v = v + np.array(lo, 'f4')
    face = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]]); wrong = (face * n[t].sum(1)).sum(1) < 0; t[wrong] = t[wrong][:, ::-1]
    if name[:4] in ('skin', 'calf'):   # what clothes always cover is left out, so it can never poke through
        deep = (shirt if name[0] == 's' else lambda P, b: bottoms(P, b, 0))(list(v.T), arg) < -.003; t = t[~deep[t].all(1)]; keep = np.unique(t); new = np.zeros(len(v), 'i4'); new[keep] = np.arange(len(keep)); v, n, t = v[keep], n[keep], new[t]
    # Soft shade where parts meet: how open the air is a little way off the surface
    b = arg if box != 'top' else 0; Q = lambda d: list((v + n * d).T); whole = lambda P: np.minimum(np.minimum(np.minimum(skin(P, b), legs(P, b)), shirt(P, b)), bottoms(P, b, name.startswith('pants'))); ao = np.ones(len(v)); 
    for d in (.03, .08): ao *= np.clip(.45 + .55 * np.clip(whole(Q(d)), 0, 1) / d * 1.25, .4, 1)
    c = np.ones((len(v), 3)); X, Y, Z = np.abs(v[:, 0]), v[:, 1], v[:, 2]
    if name.startswith('skin'):
        lip = np.clip(1.6 - np.hypot(X / .024, (Y - 1.603) / .0085), 0, 1) * (Z < -.09); c *= 1 - lip[:, None] * np.array([.12, .38, .3]); warm = np.clip(1.4 - np.hypot(X - .045, (Y - 1.63) * 1.1) / .026, 0, 1) * (Z < -.05) * .13 + np.clip((X - .8) * 8, 0, .1); c *= 1 - warm[:, None] * np.array([0, .6, .55])
    if name.startswith('shirt'): c *= np.where((Y > 1.462) & (X < .085), .78, 1)[:, None]
    if name.startswith('shoes'): c *= np.where(Y < .027, 1.9, 1)[:, None]
    J = frame(b); J = {k: np.array(q) for k, q in J.items()}; ends = {'hips': J['hips'] - [0, .05, 0], 'spine': J['chest'], 'chest': np.array([0, 1.46, .01]), 'head': np.array([0, 1.8, 0])}
    for s in 'RL': ends |= {f'arm{s}': J[f'fore{s}'], f'fore{s}': J[f'hand{s}'], f'hand{s}': J[f'hand{s}'] + (J[f'hand{s}'] - J[f'fore{s}']) * .6, f'thigh{s}': J[f'shin{s}'], f'shin{s}': J[f'foot{s}'], f'foot{s}': J[f'foot{s}'] + [0, -.04, -.12]}
    use = ['head'] if box == 'top' else BONES; D = np.full((len(v), 16), 9.)
    for k in use:
        a, e = J[k], ends[k]; d = e - a; s = np.clip(((v - a) @ d) / (d @ d), 0, 1); r = np.linalg.norm(v - a - s[:, None] * d, axis=1)
        if k == 'chest': r = np.minimum(r, np.linalg.norm(np.stack([np.maximum(X - .13, 0), Y - 1.40, Z], 1), axis=1)) - .02
        if k == 'hips': r = np.linalg.norm(np.stack([np.maximum(X - .07, 0), np.maximum(np.abs(Y - .985) - .04, 0), Z], 1), axis=1) - .01
        if k[-1] in 'RL' and k not in ('head',): r = np.where(v[:, 0] * (1 if k[-1] == 'R' else -1) < -.004, 9, r)
        if k[:3] == 'arm': r = r + np.clip(J['armR'][0] + .035 - X, 0, 1) * 1.1
        if k == 'head': r = r + np.clip(1.51 - Y, 0, 1) * 2
        D[:, BONES.index(k)] = r
    W = np.exp(-(D - D.min(1, keepdims=True)) / .022); o = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, o, 1); w = np.where(w < .02, 0, w); w /= w.sum(1, keepdims=True); w = np.round(w * 255); w[:, 0] += 255 - w.sum(1)
    c = np.clip(c * ao[:, None] * 127, 0, 255); N = len(v); assert N < 65536
    return name, N, len(t), b''.join([np.round(v * 16000).astype('<i2').tobytes().ljust((N * 6 + 3) // 4 * 4, b'\0'), np.c_[np.round(n * 127), np.zeros(N)].astype('i1').tobytes(), np.c_[c, np.zeros(N)].astype('u1').tobytes(), o.astype('u1').tobytes(), w.astype('u1').tobytes(), t.astype('<u2').tobytes().ljust((len(t) * 6 + 3) // 4 * 4, b'\0')])

if __name__ == '__main__':
    with ProcessPoolExecutor(4) as pool: done = list(pool.map(part, range(len(PARTS))))
    at, info, blob = 0, {}, b''
    for name, n, t, data in done: info[name] = [at, n, t * 3]; at += len(data); blob += data; print(name, n, t)
    head_ = json.dumps({'bones': BONES, 'parent': PARENT, 'joints': [[list(map(float, frame(b)[k])) for k in BONES] for b in (0, 1)], 'parts': info}).encode(); head_ += b' ' * (-len(head_) % 4)
    open('look/people.bin', 'wb').write(np.array([len(head_)], '<u4').tobytes() + head_ + blob); print(len(blob) / 1e3, 'KB')
