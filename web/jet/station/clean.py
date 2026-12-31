"""Takes the grain out of a baked light picture: each point is averaged with its like on the same surface, so edges and shadows stay."""
import numpy as np
def clean(p, L, chart, rounds=(1, 2, 3, 1), tol=.30):
    S = len(p); q = L.reshape(-1, 2) * S; c = np.repeat(chart, 3); n = c.max() + 1; lo = np.full((n, 2), 1e9); hi = -lo; np.minimum.at(lo, c, q); np.maximum.at(hi, c, q); lo = np.clip(np.floor(lo - 1.0), 0, S).astype(int); hi = np.clip(np.ceil(hi + 1.0), 0, S).astype(int); ids = np.full((S, S), -1, np.int32)
    for i in range(n): ids[lo[i, 1]:hi[i, 1], lo[i, 0]:hi[i, 0]] = i
    p = p.astype(np.float32); ok = p.sum(2) > 0
    for r, step in enumerate(rounds):
        lum = np.log(p.mean(2) + .01); near = np.zeros_like(lum); k = np.zeros_like(lum); move = lambda a, y, x: np.roll(a, (y * step, x * step), (0, 1))
        same = {}
        for y in (-1, 0, 1):
            for x in (-1, 0, 1): w = ((move(ids, y, x) == ids) & move(ok, y, x)).astype(np.float32); same[y, x] = w; near += move(lum, y, x) * w; k += w
        near /= np.maximum(k, 1); out = np.zeros_like(p); k = np.zeros_like(lum) + 1e-6; t = tol if r else tol * 2
        for (y, x), w in same.items(): w = w * np.exp(-((move(near, y, x) - near) / t) ** 2) * (1, .7, .5)[abs(x) + abs(y)]; out += move(p, y, x) * w[..., None]; k += w
        p = np.where(ok[..., None], out / k[..., None], p)
    return p
