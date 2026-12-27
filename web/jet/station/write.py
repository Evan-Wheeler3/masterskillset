"""Packs a baked mesh for the game: whole numbers, each stream as differences with high and low bytes apart, then gzip. write.py <work> <out> hangar|hull"""
import sys, json, gzip, numpy as np
from PIL import Image
work, out, what = sys.argv[1:4]; Z = np.load(f'{work}/mesh_{what}.npz'); P, N, T, M, F, L = (Z[k] for k in 'PNTMFL'); FL = F.ravel(); T = T[FL].reshape(-1, 3, 2)
# bevels join faces with different texture directions: lay the texture on them anew
Q = P[F]; lay = M[F[:, 0], 0].astype(int); tile = np.array([4., 3., 1.5, 2.5, 4., 6., 3., 3., 3.5, 1, 1, 1])[lay]; edge = lambda a: np.linalg.norm(a - np.roll(a, 1, 1), axis=2); bad = ((edge(T) * tile[:, None]) > edge(Q) * 1.6 + .02).any(1) & (lay < 9); ax = np.abs(N[F].sum(1)).argmax(1); uv = np.stack([np.where(ax == 0, 2, 0), np.where(ax == 1, 2, 1)], 1); T[bad] = np.take_along_axis(Q[bad], np.repeat(uv[bad][:, None], 3, 1), 2) / tile[bad][:, None, None]; print('relaid', bad.sum())
T = (T - np.round((T.min(1, keepdims=True) + T.max(1, keepdims=True)) / 8) * 4).reshape(-1, 2)  # long runs start again every four tiles
ends = [int((M[F[:, 0], 7] <= v).sum() * 3) for v in range(7)]; wh = M[FL, 7] == 90; P = P[FL].copy(); P[wh] -= [0, 108, -18]
step = .0016 if what == 'hangar' else .0105; rgb = np.clip(M[FL, 1:4], 0, 1)
rec = np.concatenate([np.round(P / step), np.round(N[FL] * 127), np.round(T * 1024), np.round(L * 65535) - 32768, np.round(rgb * 255), M[FL, 0:1], np.round(M[FL, 6:7] * 10), np.round(M[FL, 4:5] * 255), np.round(M[FL, 5:6] * 100)], 1)
print(what, 'range', np.abs(rec).max(0)); assert np.abs(rec[:, :10]).max() <= 32768; rec = np.clip(rec, -32768, 32767).astype(np.int32)
u, inv = np.unique(rec, axis=0, return_inverse=True); inv = inv.ravel(); order = np.full(len(u), -1); first = np.full(len(u), len(inv)); np.minimum.at(first, inv, np.arange(len(inv))); o = np.argsort(first, kind='stable'); order[o] = np.arange(len(u)); u = u[o]; ix = order[inv]  # corners in the order in which they are first used
def split(a): d = np.diff(a.astype(np.int64), prepend=0) & 0xffff if a.max() < 65536 else None; return bytes((d & 255).astype('u1')) + bytes((d >> 8).astype('u1'))
hi = np.maximum.accumulate(ix); prev = np.concatenate([[-1], hi[:-1]]); code = prev + 1 - ix  # distance back from the newest corner
assert code.min() >= 0; far = code.max(); print('corners', len(u), 'triangles', len(ix) // 3, 'reach', far); assert far < 65536 * 2
body = b''.join(split(u[:, i]) for i in range(u.shape[1])) + b''.join(bytes(((code >> s) & 255).astype('u1')) for s in (0, 8, 16)); head = json.dumps({'n': len(u), 'i': len(ix), 'step': step, 'ends': ends}).encode(); z = gzip.compress(len(head).to_bytes(4, 'little') + head + body, 9); open(f'{out}/{what}.bin', 'wb').write(z); print('bytes', len(z))
p = np.load(f'{work}/light_{what}.npy').astype(np.float32)
if what == 'hangar': from clean import clean; p = clean(p, L, np.load(f'{work}/chart_{what}.npy'))
top = 6. if what == 'hangar' else 1.4; print('light', p.mean(), np.percentile(p, [50, 90, 99, 99.9])); q = (np.clip(np.sqrt(np.clip(p, 0, None) / top), 0, 1) * 255 + .5).astype('uint8'); im = Image.fromarray(q); im = im.convert('L') if what == 'hull' else im; im.save(f'{out}/{what}.webp', quality=88, method=6)
