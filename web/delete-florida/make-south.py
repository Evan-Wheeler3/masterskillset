# Bakes what the last chapter sees round the strip: how far every spot is from the sea, in steps of the giant you are then (5.7 km), and the outline of Ohio.
#   npm pack us-atlas world-atlas, unpack both, then:  python3 make-south.py <us-atlas folder> <world-atlas folder>
# The strip is the border pulled straight. Everything else keeps its real place: 1 step east or south is 5.7 km, and x = 51 is where the border meets the Atlantic
import json, os, re, sys
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import distance_transform_edt as edt
us, world = sys.argv[1:3]; out = os.path.dirname(os.path.abspath(__file__)); src = open(f'{out}/make-map.py').read(); code = src[src.index('def arcs'):src.index('def across')]; exec(code)
LON, LAT = .05954, .0512; X0, X1, Z0, Z1, N = -190, 88, -150, 150, 4   # N: pictures per step, before it is made smaller
U = json.load(open(f'{us}/states-10m.json')); UA = arcs(U); W = json.load(open(f'{world}/countries-50m.json')); WA = arcs(W); st = {g['properties']['name']: rings(UA, g) for g in U['objects']['states']['geometries']}
im = Image.new('L', ((X1 - X0) * N, (Z1 - Z0) * N)); D = ImageDraw.Draw(im); q = lambda r: [(((x + 81.443) / LON + 51 - X0) * N, ((30.85 - y) / LAT - Z0) * N) for x, y in r]
for p in rings(WA, W['objects']['land']):
    if any(-100 < x < -74 and 20 < y < 42 for x, y in p[0]):
        D.polygon(q([(x, y) for x, y in p[0]]), fill=255)
# The world map is coarse, so near the border the states are drawn over it
box = [int((-120 - X0) * N), 0, int((88 - X0) * N), int((118 - Z0) * N)]; b = np.array(im); b[box[1]:box[3], box[0]:box[2]] = 0; im = Image.fromarray(b); D = ImageDraw.Draw(im)
for n in ['Florida', 'Georgia', 'Alabama', 'Mississippi', 'Louisiana', 'South Carolina', 'North Carolina', 'Tennessee', 'Arkansas', 'Texas', 'Oklahoma', 'Missouri', 'Kentucky', 'Virginia', 'Illinois', 'Indiana', 'Ohio', 'West Virginia', 'Maryland', 'Kansas', 'Delaware']:
    for p in st[n]: D.polygon(q(p[0]), fill=255)
m = np.array(im) > 127
d = (edt(m) - edt(~m)) / N; d = d.reshape(d.shape[0] // N, N, d.shape[1] // N, N).mean((1, 3)); Image.fromarray(np.clip(128 + d * 16, 0, 255).astype(np.uint8)).save(f'{out}/assets/south.webp', lossless=True, method=6); print(d.shape)
r = max((p[0] for p in st['Ohio']), key=len); w = max(x for x, y in r) - min(x for x, y in r); cx = sum(x for x, y in r) / len(r); cy = (max(y for x, y in r) + min(y for x, y in r)) / 2
def thin(l, e):  # Douglas-Peucker
    (ax, ay), (bx, by) = l[0], l[-1]; n = ((bx - ax) ** 2 + (by - ay) ** 2) ** .5 or 1e-9; f = [abs((bx - ax) * (ay - y) - (ax - x) * (by - ay)) / n if n > 1e-8 else ((x - ax) ** 2 + (y - ay) ** 2) ** .5 for x, y in l]; i = max(range(len(l)), key=f.__getitem__); return [l[0], l[-1]] if f[i] < e else thin(l[:i + 1], e)[:-1] + thin(l[i:], e)
h = len(r) // 2; o = thin(r[:h + 1], .03)[:-1] + thin(r[h:], .03); o = [[round((x - cx) * .77 / w, 3), round((y - cy) / w, 3)] for x, y in o]; print(len(o))
open(f'{out}/ohio.js', 'w').write('// Made by make-south.py: the outline of Ohio, one wide. For the tool\nexport const OHIO = %s;\n' % json.dumps(o, separators=(',', ':')))
