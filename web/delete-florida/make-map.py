# Bakes the map: how far every point is from land, from Florida and from a state line. A shader can draw a sharp coast from that at any zoom.
#   npm pack us-atlas world-atlas, unpack both, then:  python3 make-map.py <us-atlas folder> <world-atlas folder> assets
import json, sys, math
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import distance_transform_edt as edt
us, world, out = sys.argv[1:4]
def arcs(t):
    (sx, sy), (tx, ty) = t['transform']['scale'], t['transform']['translate']; r = []
    for a in t['arcs']:
        x = y = 0; line = []
        for p in a: x += p[0]; y += p[1]; line.append((x * sx + tx, y * sy + ty))
        r.append(line)
    return r
def ring(A, ids):
    line = []
    for i in ids: a = A[i] if i >= 0 else A[~i][::-1]; line += a[1 if line else 0:]
    return line
def rings(A, g):
    if g['type'] == 'GeometryCollection': return [x for k in g['geometries'] for x in rings(A, k)]
    return [[ring(A, r) for r in p] for p in ([g['arcs']] if g['type'] == 'Polygon' else g['arcs'] if g['type'] == 'MultiPolygon' else [])]
W = json.load(open(f'{world}/countries-50m.json')); WA = arcs(W); land = rings(WA, W['objects']['land'])
U = json.load(open(f'{us}/states-10m.json')); UA = arcs(U); states = {g['properties']['name']: rings(UA, g) for g in U['objects']['states']['geometries']}
def across(polys):  # a shape over the date line is made whole, then drawn on both sides of the map
    out = []
    for p in polys:
        whole = []
        for r in p:
            n = [r[0]]
            for x, y in r[1:]: n.append((x - 360 * round((x - n[-1][0]) / 360), y))
            if abs(n[-1][0] - n[0][0]) > 180: n += [(n[-1][0], -90), (n[0][0], -90)]  # Antarctica goes all the way round
            whole.append(n)
        out += [[[(x + o, y) for x, y in r] for r in whole] for o in (-360, 0, 360)] if any(abs(x) > 180 for r in whole for x, y in r) or len(whole[0]) != len(p[0]) else [whole]
    return out
def paint(polys, box, w, h, k=4, lines=False):
    a, b, c, d = box; im = Image.new('L', (w * k, h * k)); D = ImageDraw.Draw(im); q = lambda r: [((x - a) / (b - a) * w * k, (d - y) / (d - c) * h * k) for x, y in r]
    for p in polys:
        if lines:
            for r in p: D.line(q(r), fill=255, width=3)
            continue
        D.polygon(q(p[0]), fill=255)
        for r in p[1:]: D.polygon(q(r), fill=0)
    return np.asarray(im) > 127
def field(mask, k, reach):  # signed distance in output pixels: 128 is the edge, more is inside
    s = (edt(mask) - edt(~mask)) / k; s = s.reshape(s.shape[0] // k, k, s.shape[1] // k, k).mean((1, 3)); return np.clip(128 + s / reach * 127, 0, 255).astype(np.uint8)
def near(mask, k, reach): s = edt(~mask) / k; s = s.reshape(s.shape[0] // k, k, s.shape[1] // k, k).mean((1, 3)); return np.clip(255 - s / reach * 255, 0, 255).astype(np.uint8)
def save(name, chans): Image.fromarray(np.dstack(chans)).save(f'{out}/{name}', lossless=True, quality=100, method=6); print(name, chans[0].shape)
g = field(paint(across(land), (-180, 180, -90, 90), 2048, 1024, 3), 3, 12); save('globe.webp', [g, g, g])
if sys.argv[4:] == ['globe']: sys.exit()
rest = [p for n, s in states.items() if n != 'Florida' for p in s]; every = [p for s in states.values() for p in s]
for name, box, w, h, reach in [('usa.webp', (-128, -64, 22, 54), 2048, 1024, 24), ('florida.webp', (-90, -78, 23, 33), 1024, 1024, 24)]:
    # Canada, Mexico and the islands come from the world map
    others = [p for g in W['objects']['countries']['geometries'] if g['properties']['name'] != 'United States of America' for p in rings(WA, g)]
    fl = paint(states['Florida'], box, w, h); ld = (paint(rest, box, w, h) | paint(others, box, w, h)) & ~fl
    save(name, [field(ld, 4, reach), field(fl, 4, reach), near(paint(every, box, w, h, 4, True), 4, 12)])
# The border Florida shares with the other states, from the Atlantic to the Gulf
mine = set(abs(i) if i >= 0 else ~i for g in U['objects']['states']['geometries'] if g['properties']['name'] == 'Florida' for p in g['arcs'] for r in (p if g['type'] == 'MultiPolygon' else [p]) for i in r)
theirs = set(i if i >= 0 else ~i for g in U['objects']['states']['geometries'] if g['properties']['name'] in ('Georgia', 'Alabama') for p in g['arcs'] for r in (p if g['type'] == 'MultiPolygon' else [p]) for i in r)
bits = [UA[i] for i in mine & theirs]; line = []; at = (-81.44, 30.71)
while bits:
    d = lambda p: math.hypot(p[0] - at[0], p[1] - at[1]); i = min(range(len(bits)), key=lambda i: min(d(bits[i][0]), d(bits[i][-1]))); b = bits.pop(i)
    if d(b[-1]) < d(b[0]): b = b[::-1]
    line += b; at = b[-1]
km = lambda p, q: math.hypot((p[0] - q[0]) * math.cos(math.radians(30.7)) * 111.32, (p[1] - q[1]) * 110.9); total = sum(km(p, q) for p, q in zip(line, line[1:]))
pts = [line[0]]; run = 0; step = total / 96
for p, q in zip(line, line[1:]):
    run += km(p, q)
    if run >= step * len(pts): pts.append(q)
pts.append(line[-1]); print('border', len(line), 'points', round(total), 'km', round(total / 1.609), 'miles', line[0], line[-1])
open(f'{out}/../border.js', 'w').write('// Made by make-map.py: the border between Florida and its neighbours, from the Atlantic to the Gulf, as longitude and latitude\nexport const MILES = %d;\nexport const BORDER = %s;\n' % (round(total / 1.609), json.dumps([[round(x, 3), round(y, 3)] for x, y in pts]).replace(' ', '')))
