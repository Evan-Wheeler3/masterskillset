#!/usr/bin/env python3
"""Shape the desert: writes build/land.bin (1024 x 1024 heights over 2048 m, then shade and wear maps) and build/far.bin (the mountains around it).

The layout: the fort stands on a low mesa near the middle, a dry riverbed winds past it, and ridges and knolls ring the basin.
"""
import json
import numpy as np
from pathlib import Path
from scipy.ndimage import gaussian_filter, map_coordinates, zoom
OUT = Path(__file__).resolve().parent / "build"; OUT.mkdir(exist_ok=True)
N, SPAN = 1024, 2048.
rs = np.random.RandomState(11)

def noise(n, cells, seed):
    r = np.random.RandomState(seed); g = r.rand(cells + 3, cells + 3) * 2 - 1; t = np.linspace(1, cells + 1, n, endpoint=False); y, x = np.meshgrid(t, t, indexing="ij"); return map_coordinates(g, [y, x], order=3)
def fbm(n, cells, seed, oct=6, gain=.5, ridge=False):
    s, a = np.zeros((n, n)), 1.
    for o in range(oct):
        if cells * 2 ** o > n / 2: break
        v = noise(n, cells * 2 ** o, seed + o); s += a * ((1 - np.abs(v) * 2.2) if ridge else v); a *= gain
    return s
def erode(h, steps, cell, k=.012, talus=.62):
    """Rain: water collects downhill and cuts where it runs fast; then steep faces crumble."""
    n = len(h); idx = np.arange(n * n)
    for s in range(steps):
        p = np.pad(h, 1, mode="edge"); best = np.zeros((n, n)); to = idx.reshape(n, n).copy()
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                if dy or dx:
                    d = (h - p[1 + dy:n + 1 + dy, 1 + dx:n + 1 + dx]) / (cell * np.hypot(dy, dx)); m = d > best; best[m] = d[m]; yy, xx = np.nonzero(m); to[yy, xx] = np.clip(yy + dy, 0, n - 1) * n + np.clip(xx + dx, 0, n - 1)
        flow = np.ones(n * n); order = np.argsort(-h.ravel()); t = to.ravel()
        for _ in range(1):
            f = flow.tolist(); tl = t.tolist()
            for i in order.tolist():
                j = tl[i]
                if j != i: f[j] += f[i]
            flow = np.array(f)
        cut = k * cell * np.sqrt(flow.reshape(n, n)) * best; cut = np.minimum(cut, best * cell * .5); h = h - gaussian_filter(cut, .6)
        over = np.maximum(best - talus, 0) * cell * .25; h = h - over + gaussian_filter(over, 1.6)
    return h, flow.reshape(n, n)

t = (np.arange(N) + .5) / N * SPAN - SPAN / 2; Z, X = np.meshgrid(t, t, indexing="ij")
small = 512; warp = fbm(N, 4, 3) * 90; wx, wz = X + warp, Z + fbm(N, 4, 9) * 90
R = np.hypot(X, Z)
h = fbm(N, 5, 21) * 7 + fbm(N, 14, 31) * 2.2
ridge = np.clip(fbm(N, 6, 41, ridge=True, gain=.48), 0, None)
ring = np.clip((np.hypot(wx, wz) - 420) / 420, 0, 1); h += ridge * ring ** 1.3 * 62
def hill(x, z, r, a, sx=1, ang=0, p=2.):
    global h
    c, s = np.cos(ang), np.sin(ang); u, v = (wx - x) * c + (wz - z) * s, -(wx - x) * s + (wz - z) * c; d = np.hypot(u / sx, v) / r
    h = h + a * np.exp(-d ** p) * (1 + .22 * fbm(N, 20, int(abs(x) + abs(z)) % 97 + 50))
# knolls that make good firing points, at different ranges from the fort
hill(-330, 210, 85, 27, 1.5, .5); hill(300, 330, 75, 23, 1.6, -.6); hill(420, -130, 90, 31, 1.4, 1.2); hill(-420, -190, 95, 34, 1.3, 2.2); hill(30, 470, 80, 25, 1.9, .1); hill(-60, -400, 80, 26, 1.5, -.2)
hill(-150, 120, 34, 7, 1.8, 1.); hill(170, 150, 30, 6.5, 2., -.4); hill(160, -190, 36, 8, 1.6, .7); hill(-190, -90, 30, 6, 2.1, .2)
# the wadi: a dry riverbed that winds across the basin south and east of the fort
zz = np.linspace(-1100, 1100, 700); px = 150 + 95 * np.sin(zz / 210 + .6) + 40 * np.sin(zz / 83); path = np.stack([px + zz * .16, zz], 1)
from scipy.spatial import cKDTree
d, _ = cKDTree(path).query(np.stack([X.ravel(), Z.ravel()], 1), workers=4); d = d.reshape(N, N) + noise(N, 60, 77) * 4
wadi = np.exp(-(d / 17) ** 4); h -= 5.2 * wadi + 2.4 * np.exp(-(d / 46) ** 2)
# flat ground: the mesa with the fort, and the salt pan
def flat(x, z, r, lift, soft, warpk=.25):
    global h
    q = np.hypot(X + (wx - X) * warpk - x, Z + (wz - Z) * warpk - z); m = 1 / (1 + np.exp((q - r) / soft)); i = np.hypot(X - x, Z - z) < r * .7; lvl = h[i].mean() + lift; h = h * (1 - m) + (lvl + (h - gaussian_filter(h, 12)) * .12) * m; return m
fort = flat(0, 0, 66, 7.5, 5); pan = flat(-250, -330, 105, -4.5, 16)
c = zoom(h, small / N, order=1); c, flow = erode(c, 22, SPAN / small); base = zoom(c, N / small, order=3); keep = np.maximum(fort, pan)
h = base * (1 - keep) + h * keep + fbm(N, 90, 61, oct=3) * .22 * (1 - .7 * keep)
fl = zoom(np.log1p(flow), N / small, order=1); fl = np.clip((fl - 2) / 5, 0, 1)
# the track from the gate to the edge of the map
tz = np.linspace(40, 1020, 500); track = np.stack([-28 - 60 * np.sin(tz / 170) - tz * .12, tz], 1); td, _ = cKDTree(track).query(np.stack([X.ravel(), Z.ravel()], 1), workers=4); td = td.reshape(N, N); road = np.exp(-(td / 3.4) ** 4)
smooth = gaussian_filter(h, 5); h = h * (1 - .85 * np.exp(-(td / 5) ** 2)) + smooth * .85 * np.exp(-(td / 5) ** 2)
lo, hi = h.min(), h.max(); print("height", lo, hi, "fort", h[N // 2, N // 2])
def ao(h, cell):
    """How much sky each point sees, from the horizon in 16 directions."""
    n = len(h); s = np.zeros((n, n)); yy, xx = np.meshgrid(np.arange(n), np.arange(n), indexing="ij")
    for a in np.arange(12) / 12 * 2 * np.pi:
        m = np.zeros((n, n))
        for r in (1, 2, 4, 7, 12, 20, 34):
            q = h[np.clip((yy + np.sin(a) * r).astype(int), 0, n - 1), np.clip((xx + np.cos(a) * r).astype(int), 0, n - 1)]; m = np.maximum(m, (q - h) / (r * cell))
        s += 1 - np.sin(np.arctan(m))
    return s / 12
occ = ao(h, SPAN / N)
hq = ((h - lo) / (hi - lo) * 65535).round().astype("<u2"); u8 = lambda a: (np.clip(a, 0, 1) * 255).astype("u1")
maps = np.stack([u8(occ), u8(np.maximum(wadi * .9, fl * .75)), u8(np.maximum(road, 0)), u8(pan)], -1)
(OUT / "land.bin").write_bytes(hq.tobytes() + maps.tobytes())
# the wide country beyond: 16 km, 384 x 384
M, FS = 384, 16384.; t2 = (np.arange(M) + .5) / M * FS - FS / 2; Z2, X2 = np.meshgrid(t2, t2, indexing="ij"); R2 = np.hypot(X2, Z2)
f = fbm(M, 7, 121) * 26 + np.clip(fbm(M, 7, 141, ridge=True, gain=.52), 0, None) * np.clip((R2 - 1500) / 5200, 0, 1) ** 1.2 * 640
f += np.clip(fbm(M, 11, 171, ridge=True), 0, None) * np.clip((R2 - 900) / 1200, 0, 1) * 34
f, _ = erode(f, 14, FS / M, k=.02, talus=.8)
inside = np.clip((np.maximum(np.abs(X2), np.abs(Z2)) - 1024) / 420, 0, 1); s = inside * inside * (3 - 2 * inside); ix = (np.clip(X2, -1020, 1020) + 1024) / 2; iz = (np.clip(Z2, -1020, 1020) + 1024) / 2; edge = map_coordinates(gaussian_filter(h, 8), [iz, ix], order=1)
f = edge * (1 - s) + f * s; f[np.maximum(np.abs(X2), np.abs(Z2)) < 990] -= 30
flo, fhi = f.min(), f.max(); (OUT / "far.bin").write_bytes(((f - flo) / (fhi - flo) * 65535).round().astype("<u2").tobytes() + u8(ao(f, FS / M)).tobytes())
json.dump({"n": N, "span": SPAN, "lo": float(lo), "hi": float(hi), "far": {"n": M, "span": FS, "lo": float(flo), "hi": float(fhi)}, "track": track[::10].round(1).tolist(), "wadi": path[::14].round(1).tolist()}, open(OUT / "land.json", "w"))
from PIL import Image
gy, gx = np.gradient(h, 2.); sh = np.clip((-gx * .7 - gy * .3 + .55) / np.sqrt(1 + gx ** 2 + gy ** 2), 0, 1.4) / 1.4 * occ; im = np.stack([sh * 235, sh * 200 - road * 30, sh * 160 + pan * 60], -1); Image.fromarray(np.clip(im, 0, 255).astype("u1")).save("/tmp/land.png")
gy, gx = np.gradient(f, FS / M); Image.fromarray((np.clip((-gx * .7 - gy * .3 + .55), 0, 1) * 255).astype("u1")).resize((768, 768)).save("/tmp/far.png")
