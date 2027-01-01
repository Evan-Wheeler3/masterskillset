"""Real buildings for the west side of Manhattan, 14th to 59th St, 11th to 5th Ave.

    pip install shapely && python3 tools/city_data.py        # writes manhattan.json

Source: NYC Open Data, "Building Footprints" (5zhs-2jue), free to use. Outlines, roof heights and years are real.
Each real block is fitted to the game's block, which is within 4 % of its true size from 11th to 6th Ave.
"""
import json, math, os, sys, urllib.parse, urllib.request
from shapely.geometry import Polygon, box
from shapely.affinity import affine_transform
HERE = os.path.dirname(os.path.abspath(__file__)); A = math.radians(28.9); LAT, LON = 40.7590, -73.9845; KX, KY = 111320 * math.cos(math.radians(LAT)), 110950
# Where the streets really run, in metres from 7th Ave and 47th St, read off the gaps between the buildings
AVE = {-4: -1117, -3: -842, -2: -569, -1: -296, 0: -23, 1: 251, 2: 562}
ST = dict(zip(range(-12, 34), [-981, -900, -815, -731, -652, -573, -492, -413, -334, -254, -175, -96, -16, 64, 141, 221, 300, 385, 464, 550, 627, 706, 784, 863, 941, 1026, 1108, 1191, 1266, 1345, 1427, 1502, 1580, 1658, 1737, 1815, 1901, 1985, 2063, 2137, 2212, 2287, 2360, 2436, 2516, 2603]))
WIDE = {-10, 5, 13, 24, 33}; W, D = 243.0, 60.0                     # the game's block inside the building line
def load():
    if len(sys.argv) > 1: return json.load(open(sys.argv[1]))
    q = {'$limit': 30000, '$select': 'the_geom,height_roof,construction_year', '$where': 'within_box(the_geom,40.7745,-74.0120,40.7340,-73.9700)'}
    return json.load(urllib.request.urlopen('https://data.cityofnewyork.us/resource/5zhs-2jue.json?' + urllib.parse.urlencode(q)))
def flat(p): e, n = (p[0] - LON) * KX, (p[1] - LAT) * KY; return e * math.cos(A) - n * math.sin(A), -(e * math.sin(A) + n * math.cos(A))
out = {}; kept = 0; fits = []
blocks = {}
for i in range(-4, 2):
    for j in range(-12, 33):
        a, b = AVE[i] + 13.5, AVE[i + 1] - 13.5; c = ST[j] + (14 if j in WIDE else 9); d = ST[j + 1] - (14 if j + 1 in WIDE else 9); blocks[i, j] = (a, c, b, d)
for r in load():
    h = float(r.get('height_roof') or 0) * .3048; y = int(float(r.get('construction_year') or 0))
    if h < 3: continue
    for part in r['the_geom']['coordinates']:
        p = Polygon([flat(q) for q in part[0]]).buffer(0)
        if p.is_empty: continue
        x0, z0, x1, z1 = p.bounds
        for (i, j), (a, c, b, d) in blocks.items():
            if x1 < a or x0 > b or z1 < c or z0 > d: continue
            q = p.intersection(box(a, c, b, d))
            for g in getattr(q, 'geoms', [q]):
                if g.geom_type != 'Polygon' or g.area < 14: continue
                g = affine_transform(g, [W / (b - a), 0, 0, D / (d - c), -a * W / (b - a), -c * D / (d - c)]).simplify(.7)
                ring = list(g.exterior.coords)[:-1]
                if Polygon(ring).exterior.is_ccw is False: ring.reverse()       # the same way round as lots() in city.js
                ring = [(0 if x < 1.2 else W if x > W - 1.2 else x, 0 if z < 1.2 else D if z > D - 1.2 else z) for x, z in ring]
                out.setdefault(f'{i},{j}', []).append([round(h * 10), y] + [round(v * 10) for s in ring for v in s]); kept += 1
json.dump(out, open(os.path.join(HERE, '..', 'manhattan.json'), 'w'), separators=(',', ':'))
print(kept, 'buildings in', len(out), 'of', len(blocks), 'blocks;', os.path.getsize(os.path.join(HERE, '..', 'manhattan.json')) // 1000, 'kB')
