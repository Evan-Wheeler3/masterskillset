"""Real Manhattan, 14th to 59th St, 11th to 1st Ave: where the roads run, how wide they are, and what stands between them.

    pip install shapely && python3 web/medallion/tools/city_data.py [folder for downloads]      # writes manhattan.json

Source: NYC Open Data, "Building Footprints" (5zhs-2jue) and "Centerline" (inkn-q76z), free to use. Metres, turned so that the
avenues run along z (south is +z) and the streets along x (east is +x), from 7th Ave and 47th St. Nothing is stretched.
"""
import collections, json, math, os, re, statistics, sys, time, urllib.parse, urllib.request
from shapely.geometry import LineString, Polygon, box
from shapely.affinity import translate
HERE = os.path.dirname(os.path.abspath(__file__)); A = math.radians(28.98); LAT, LON = 40.7590, -73.9845; KX, KY = 111320 * math.cos(math.radians(LAT)), 110950; FT = .3048
TMP = sys.argv[1] if len(sys.argv) > 1 else None
def get(id, name, q):
    f = TMP and os.path.join(TMP, name)
    if f and os.path.exists(f): return json.load(open(f))
    d = []
    while True:             # in pages, because the server sometimes drops a big answer
        url = f'https://data.cityofnewyork.us/resource/{id}.json?' + urllib.parse.urlencode({**q, '$limit': 8000, '$offset': len(d), '$order': ':id'})
        for go in range(5):
            try: page = json.load(urllib.request.urlopen(url, timeout=60)); break
            except OSError as e:
                if go == 4: raise
                time.sleep(2 + go * 3)
        d += page
        if len(page) < 8000: break
    if f: json.dump(d, open(f, 'w'))
    return d
def flat(p): e, n = (p[0] - LON) * KX, (p[1] - LAT) * KY; return e * math.cos(A) - n * math.sin(A), -(e * math.sin(A) + n * math.cos(A))
AREA = 'within_box(the_geom,40.7790,-74.0140,40.7290,-73.9600)'
lines = get('inkn-q76z', 'roads.json', {'$where': AREA}); houses = get('5zhs-2jue', 'houses.json', {'$select': 'the_geom,height_roof,construction_year', '$where': AREA})
NAMES = [r'11 AVE$', r'10 AVE$', r'9 AVE$', r'8 AVE$', r'7 AVE$', r'AVE OF THE AMERICAS', r'5 AVE$', r'MADISON AVE', r'(PARK AVE( S)?|UNION SQ E)$', r'(LEXINGTON AVE|IRVING PL)$', r'3 AVE$', r'2 AVE$', r'1 AVE$']
segs = []; bway = []
for r in lines:
    name = re.sub(r'\s+', ' ', r.get('full_street_name', '')).strip()
    if r.get('rw_type') not in ('1', '3') or not r.get('streetwidth'): continue
    num = lambda k: int(float(r.get(k) or 0))
    for l in r['the_geom']['coordinates']:
        p = [flat(q) for q in l]; L = math.dist(p[0], p[-1]); s = dict(name=name, p=p, L=L, w=num('streetwidth') * FT, lanes=num('number_travel_lanes'), park=num('number_park_lanes'), dir=r['trafdir'])
        # FT: traffic runs the way the line is drawn
        d = (p[-1][0] - p[0][0], p[-1][1] - p[0][1]); s['d'] = d; s['one'] = {'FT': 1, 'TF': -1}.get(r['trafdir'], 0); s['open'] = r['trafdir'] != 'NV'
        (bway if name == 'BROADWAY' else segs).append(s)
med = statistics.median
def heavy(list_, key): c = collections.Counter();  [c.update({key(s): s['L']}) for s in list_]; return c.most_common(1)[0][0]
Z0, Z1 = -1000, 2640; aves = []; streets = []
for n, pat in enumerate(NAMES):
    v = [s for s in segs if re.match(pat, s['name']) and abs(s['d'][1]) > 3 * abs(s['d'][0]) and Z0 < s['p'][0][1] < Z1 and s['open']]
    x = med([q[0] for s in v for q in s['p']])
    v = [s for s in v if abs(s['p'][0][0] - x) < 24]; aves.append(dict(x=x, v=v))
for st in range(59, 13, -1):
    v = [s for s in segs if re.match(rf'[EW] {st} ST$' if st < 59 else r'([EW] 59 ST|CENTRAL PARK S|COLUMBUS CIR)$', s['name']) and abs(s['d'][0]) > 3 * abs(s['d'][1]) and -1160 < s['p'][0][0] < 1680 and s['open']]; z = med([q[1] for s in v for q in s['p']])
    streets.append(dict(st=st, z=z, v=[s for s in v if abs(s['p'][0][1] - z) < 12]))
for n, a in enumerate(aves):
    v = a['v']; x = a['x']; two = NAMES[n].startswith('(PARK')
    if two: l = [s for s in v if s['d'][1] * s['one'] > 0 and s['p'][0][1] < 1000]; r = [s for s in v if s['d'][1] * s['one'] < 0 and s['p'][0][1] < 1000]; xl, xr = med([s['p'][0][0] for s in l]), med([s['p'][0][0] for s in r]); w = heavy(l, lambda s: s['w']); x = (xl + xr) / 2; a.update(x=x, half=abs(xr - xl) / 2 + w / 2, dir=0, lanes=2 * heavy(l, lambda s: s['lanes']), mid=abs(xr - xl) - w)
    else: a.update(half=heavy([s for s in v if s['lanes'] > 1], lambda s: s['w']) / 2, dir=heavy(v, lambda s: 1 if s['one'] * s['d'][1] > 0 else -1 if s['one'] else 0), lanes=heavy(v, lambda s: s['lanes']), mid=0)
    a['row'] = {7: 12.2, 9: 11.4}.get(n, 21.3 if two else 15.25)
for a in streets:
    v = a['v']; w = heavy(v, lambda s: s['w']); a.update(half=w / 2, dir=heavy(v, lambda s: 1 if s['one'] * s['d'][0] > 0 else -1 if s['one'] else 0), lanes=heavy(v, lambda s: s['lanes']), mid=0, row=15.25 if w > 14 else 9.15)
# Which stretches are open to cars: one letter for each gap between two crossings
def covered(v, k, a, b): return sum(max(0, min(b, max(s['p'][0][k], s['p'][-1][k])) - max(a, min(s['p'][0][k], s['p'][-1][k]))) for s in v) / (b - a)
for a in aves: a['open'] = ''.join('1' if covered(a['v'], 1, p['z'] + 9, q['z'] - 9) > .6 else '0' for p, q in zip(streets, streets[1:]))
for a in streets: a['open'] = ''.join('1' if covered(a['v'], 0, p['x'] + 15, q['x'] - 15) > .6 else '0' for p, q in zip(aves, aves[1:]))
row = lambda a, k: [round(a[k], 1), round(a['half'], 2), a['dir'], a['lanes'], round(a['row'], 2), round(a['mid'], 1), a['open']]
# Broadway cuts across it all: its open stretches as one list of points each, with half width
B = [s for s in bway if s['open'] and max(q[1] for q in s['p']) > streets[0]['z'] and min(q[1] for q in s['p']) < streets[-1]['z']]
broad = [[round(s['w'] / 2, 2)] + [round(v, 1) for q in LineString(s['p']).simplify(.6).coords for v in q] for s in B]
I, J = len(aves) - 1, len(streets) - 1; cells = {}
for i in range(I):
    for j in range(J):
        a, b, c, d = aves[i], aves[i + 1], streets[j], streets[j + 1]; x0, x1, z0, z1 = a['x'] + a['row'], b['x'] - b['row'], c['z'] + c['row'], d['z'] - d['row']
        # Where a street is missing, buildings may stand on it
        ex = x1 if b['open'][j] == '1' else b['x'] + b['row']; ez = z1 if d['open'][i] == '1' else d['z'] + d['row']; cells[i, j] = (x0, z0, ex, ez, x1, z1)
out = {}; kept = 0
for r in houses:
    h = float(r.get('height_roof') or 0) * FT; y = int(float(r.get('construction_year') or 0))
    if h < 3: continue
    for part in r['the_geom']['coordinates']:
        p = Polygon([flat(q) for q in part[0]]).buffer(0)
        if p.is_empty: continue
        bx = p.bounds
        for (i, j), (x0, z0, ex, ez, x1, z1) in cells.items():
            if bx[2] < x0 or bx[0] > ex or bx[3] < z0 or bx[1] > ez: continue
            q = p.intersection(box(x0, z0, ex, ez))
            for g in getattr(q, 'geoms', [q]):
                if g.geom_type != 'Polygon' or g.area < 14: continue
                W, D = x1 - x0, z1 - z0; g = translate(g, -x0, -z0).simplify(.7); ring = list(g.exterior.coords)[:-1]; near = lambda v, e: 0 if v < 1.2 else e if abs(v - e) < 1.2 else v
                if not Polygon(ring).exterior.is_ccw: ring.reverse()
                ring = [(near(x, W), near(z, D)) for x, z in ring]; flat10 = [round(v * 10) for s in ring for v in s]
                if Polygon([(flat10[k], flat10[k + 1]) for k in range(0, len(flat10), 2)]).area < 1000: continue
                out.setdefault(f'{i - 4},{j - 12}', []).append([round(h * 10), y] + flat10); kept += 1
f = os.path.join(HERE, '..', 'manhattan.json'); json.dump({'aves': [row(a, 'x') for a in aves], 'streets': [row(a, 'z') for a in streets], 'broadway': broad, 'blocks': out}, open(f, 'w'), separators=(',', ':'))
for n, a in zip(NAMES, aves): print(n, row(a, 'x'))
for a in streets: print(a['st'], row(a, 'z'))
print(kept, 'buildings in', len(out), 'of', len(cells), 'blocks;', len(broad), 'pieces of Broadway,', bway and sum(not s['open'] for s in bway), 'closed;', os.path.getsize(f) // 1000, 'kB')
