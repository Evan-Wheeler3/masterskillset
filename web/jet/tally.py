"""Counts the buildings of a built city, neighborhood by neighborhood, for the destruction counter.  python3 tally.py nashville"""
import gzip, json, struct, sys
from pathlib import Path
import numpy as np
D = Path(__file__).parent / 'build' / sys.argv[1]; city = json.loads((D / 'city.json').read_text()); SIZE = city['size']; CH = 1536
P = np.array([[x, y] for _, x, y in city['places']], float); count = np.zeros(len(P), int); blocks = [0] * 1024; pts = []
def block(u, o, nb, wide, cx, cy):
    q = o + nb * 14; st, f, k = (8, '<%di', 4) if wide else (4, '<%dh', 2)
    for i in range(nb):
        n = u[o + i * 14 + 7]; r = np.array(struct.unpack_from(f % (n * 2), u, q)).reshape(-1, 2) / 20; q += n * st; a, b = r.min(0), r.max(0); pts.append(((a[0] + b[0]) / 2 + cx, (a[1] + b[1]) / 2 + cy))
for f in sorted((D / 'land').glob('*.bin')):
    X, Y = map(int, f.stem.split('_')); u = gzip.decompress(f.read_bytes()); o = 0
    for k in range(16):
        n = struct.unpack_from('<I', u, o)[0]; nb = struct.unpack_from('<I', u, o + 4)[0]; blocks[(X * 4 + k // 4) * 32 + Y * 4 + k % 4] = nb; block(u, o + 24, nb, False, -SIZE / 2 + (X * 4 + k // 4 + .5) * CH, SIZE / 2 - (Y * 4 + k % 4 + .5) * CH); o += 4 + n
u = gzip.decompress((D / 'tall.bin').read_bytes()); block(u, 8, struct.unpack_from('<I', u, 0)[0], True, 0, 0)
A = np.array(pts)
for i in range(0, len(A), 20000): d = ((A[i:i + 20000, None] - P[None]) ** 2).sum(2); count += np.bincount(d.argmin(1), minlength=len(P))
(D / 'tally.json').write_text(json.dumps({'total': len(A), 'places': count.tolist(), 'blocks': blocks}, separators=(',', ':'))); print(len(A), sorted(zip(count.tolist(), [p[0] for p in city['places']]))[-4:], [(p[0], int(c)) for p, c in zip(city['places'], count) if p[0] in ('Downtown', 'The Gulch', 'Germantown', 'Midtown')])
