"""Gives every surface its own place in the light picture: flat pieces grown over neighbours that face the same way, packed on shelves."""
import numpy as np
from math import *
def unfold(P, F, part, size, thin, limit=50, pad=3):
    A, B, C = P[F[:, 0]], P[F[:, 1]], P[F[:, 2]]; n = np.cross(B - A, C - A); area = np.linalg.norm(n, axis=1); n /= area[:, None] + 1e-12; key = np.concatenate([np.round(P * 2000), part[:, None]], 1).astype(np.int64); _, vid = np.unique(key, axis=0, return_inverse=True); W = vid.ravel()[F]
    E = np.sort(np.concatenate([W[:, [0, 1]], W[:, [1, 2]], W[:, [2, 0]]]), 1); t = np.tile(np.arange(len(F)), 3); o = np.lexsort((E[:, 1], E[:, 0])); E, t = E[o], t[o]; same = (E[1:] == E[:-1]).all(1); near = [[] for _ in F]
    for i in np.nonzero(same)[0]: a, b = t[i], t[i + 1]; near[a].append(b); near[b].append(a)
    chart = np.full(len(F), -1); flat = cos(radians(limit)); seeds = []; nl = n.tolist()
    for s in np.argsort(-area):
        if chart[s] >= 0: continue
        c = len(seeds); seeds.append(s); chart[s] = c; st = [s]; m = nl[s]; lim = -2 if thin[F[s, 0]] else flat
        while st:
            for q in near[st.pop()]:
                if chart[q] < 0 and nl[q][0] * m[0] + nl[q][1] * m[1] + nl[q][2] * m[2] > lim: chart[q] = c; st.append(q)
    np.save('/dev/shm/chart.npy', chart); seeds = np.array(seeds); N = len(seeds); fc = np.repeat(chart, 3); Q = P[F.ravel()]; best = None
    for e in (B - A, C - B, A - C):  # lie along whichever side gives the smallest box
        x = e[seeds]; x = x / (np.linalg.norm(x, axis=1, keepdims=True) + 1e-12); y = np.cross(n[seeds], x); g = np.stack([(Q * x[fc]).sum(1), (Q * y[fc]).sum(1)], 1); lo = np.full((N, 2), 1e9); hi = -lo; np.minimum.at(lo, fc, g); np.maximum.at(hi, fc, g); g -= lo[fc]; ex = hi - lo; a = ex.prod(1) + 1e-4 * ex.sum(1)
        if best is None: best = [g, ex, a]
        else: k = a < best[2] * .999; best[0][k[fc]] = g[k[fc]]; best[1][k] = ex[k]; best[2][k] = a[k]
    uv, ext, _ = best; dim = np.clip(ext.max(1) / 2.2, .30, 1) * np.where(ext.min(1) < .35, .4, 1)
    flip = ext[:, 1] > ext[:, 0]; uv[flip[fc]] = uv[flip[fc]][:, ::-1]; ext[flip] = ext[flip][:, ::-1]
    def pack(d):
        k = ext * (d * dim)[:, None]; w = np.ceil(k).astype(int) + 1 + np.where(k.max(1) < 2.5, 1, pad)[:, None]; w[:, 0] = np.minimum(w[:, 0], size - 1); o = np.lexsort((-w[:, 0], -w[:, 1])); X = np.zeros((N, 2), int); x0 = y0 = h = 0
        for i in o:
            a, b = w[i]
            if x0 + a > size: x0 = 0; y0 += h; h = 0
            if y0 + b > size: return None
            X[i] = x0, y0; x0 += a; h = max(h, b)
        return X, w
    a, b = 1., 200.; best = None
    for _ in range(11):
        m = sqrt(a * b); r = pack(m)
        if r: best, a = (m, *r), m
        else: b = m
    d, X, w = best; q = ext.max(1); print('texels by length', [(a, int((q <= a).sum()), int(w.prod(1)[(q > b) & (q <= a)].sum()) // 1000) for b, a in ((0, .1), (.1, .3), (.3, 1), (1, 3), (3, 10), (10, 99), (99, 999))], 'used', w.prod(1).sum() / size ** 2); D = (d * dim)[:, None]; pd = np.where((ext * D).max(1) < 2.5, 1, pad)[:, None]; s = np.minimum(D, (w - 1 - pd) / np.maximum(ext, 1e-9)); tiny = ext * D < 1; s = np.where(tiny, 0, s); L = (uv * s[fc] + np.where(tiny, .5, 0)[fc] + X[fc] + pd[fc] / 2 + .5) / size; print('pieces', N, 'points of light per metre', round(d, 1)); return L
