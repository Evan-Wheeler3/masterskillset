#!/usr/bin/env python3
"""Turns open map data into a city for the jet game.

    pip install numpy pillow scipy shapely pyproj pyarrow rasterio
    python3 web/jet/build.py nashville          # writes web/jet/build/nashville
    python3 web/jet/build.py nashville --land   # everything but the photos

A new city needs an entry in cities.json: a title, a centre, and which places deserve sharper photos. US only, because
the photos are USGS NAIP. Downloads are kept in web/jet/downloads, so a second run is quick.

Sources: photos USGS NAIP and, further out, Copernicus Sentinel-2; ground AWS Terrain Tiles (USGS 3DEP); buildings, roads and water Overture Maps
(OpenStreetMap, Esri, Microsoft; ODbL)."""
import argparse, colorsys, gzip, io, json, math, os, re, shutil, struct, time, urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import numpy as np, pyarrow as pa, pyarrow.compute as pc, pyarrow.parquet as pq, shapely
from PIL import Image, ImageDraw, ImageFilter
from pyarrow import fs
from pyproj import Transformer
from scipy import ndimage
from shapely import ops
import imagery
from imagery import SIZE, TILE, span

HERE = Path(__file__).resolve().parent
RELEASE = '2026-12-16.0'          # Overture keeps only the last two releases online
HALF = SIZE / 2
CHUNK = span(5)                   # buildings, trees and lights are grouped in squares this size
ap = argparse.ArgumentParser(); ap.add_argument('city'); ap.add_argument('--land', action='store_true', help='no photos'); ap.add_argument('--now', action='store_true', help='use the photos that are already here'); args = ap.parse_args()
city = json.loads((HERE / 'cities.json').read_text())[args.city]
raw, out = HERE / 'downloads' / args.city, HERE / 'build' / args.city
raw.mkdir(parents=True, exist_ok=True); (out / 'land').mkdir(parents=True, exist_ok=True); (out / 'photo').mkdir(exist_ok=True)
epsg = 32600 + int((city['lon'] + 180) // 6) + 1
to_xy = Transformer.from_crs(4326, epsg, always_xy=True); to_ll = Transformer.from_crs(epsg, 4326, always_xy=True)
CX, CY = map(round, to_xy.transform(city['lon'], city['lat']))
log = lambda *a: print(f'[{time.time() - T0:5.0f} s]', *a, flush=True)
T0 = time.time()

# ---------- ground
def terrain(z):
    """Height sampler from AWS Terrain Tiles at one zoom level."""
    lon, lat = to_ll.transform(*np.array([[-1, -1], [1, 1], [-1, 1], [1, -1]]).T * (HALF if z < 14 else 8300) + np.array([[CX], [CY]]))
    px = lambda lon, lat: ((np.asarray(lon) + 180) / 360 * 2 ** z * 256, (1 - np.arcsinh(np.tan(np.radians(lat))) / np.pi) / 2 * 2 ** z * 256)
    X, Y = px(lon, lat); x0, x1, y0, y1 = int(X.min() // 256), int(X.max() // 256), int(Y.min() // 256), int(Y.max() // 256)
    (raw / 'ground').mkdir(exist_ok=True)
    def get(t):
        f = raw / 'ground' / f'{z}_{t[0]}_{t[1]}.png'
        for k in range(6):
            try:
                if not f.exists(): f.write_bytes(urllib.request.urlopen(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{t[0]}/{t[1]}.png', timeout=60).read())
                a = np.asarray(Image.open(f).convert('RGB')).astype(np.float32); return a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768
            except Exception: f.unlink(missing_ok=True); time.sleep(2)
        raise SystemExit(f'no ground tile {t}')
    with ThreadPoolExecutor(16) as ex: tiles = list(ex.map(get, [(x, y) for y in range(y0, y1 + 1) for x in range(x0, x1 + 1)]))
    n = x1 - x0 + 1; big = np.vstack([np.hstack(tiles[i:i + n]) for i in range(0, len(tiles), n)])
    def at(x, y):
        X, Y = px(*to_ll.transform(np.asarray(x) + CX, np.asarray(y) + CY)); return ndimage.map_coordinates(big, [Y - y0 * 256 - .5, X - x0 * 256 - .5], order=1, mode='nearest')
    return at
def grid(at, size, n, smooth):
    v = np.linspace(-size / 2, size / 2, n); X, Y = np.meshgrid(v, v[::-1]); return ndimage.gaussian_filter(at(X, Y), smooth)
FAR, NEAR = dict(size=SIZE, n=1025), dict(size=16384, n=1025)
far = grid(terrain(13), SIZE, 1025, .5); near = grid(terrain(14), 16384, 1025, .6)
def ground(x, y):
    """The same lookup the game does, so that decks and lights sit on the drawn ground."""
    x, y = np.asarray(x, float), np.asarray(y, float); f = lambda g, size: ndimage.map_coordinates(g, [(size / 2 - y) / size * 1024, (x + size / 2) / size * 1024], order=1, mode='nearest')
    return np.where(np.maximum(abs(x), abs(y)) < 8192, f(near, 16384), f(far, SIZE))
def pack16(a): a = np.round(a * 10).astype(np.int64); d = np.diff(a, axis=1, prepend=0); return (d & 0xffff).astype('<u2').tobytes()
(out / 'ground.bin').write_bytes(gzip.compress(pack16(far) + pack16(near), 9)); log('ground', round(float(far.min())), 'to', round(float(far.max())), 'm')

# ---------- Overture
w, s = to_ll.transform(CX - HALF, CY - HALF); e, n = to_ll.transform(CX + HALF, CY + HALF); BOX = (w - .01, s - .01, e + .01, n + .01)
def overture(theme, kind):
    f = raw / f'{kind}.parquet'
    if not f.exists():
        s3 = fs.S3FileSystem(anonymous=True, region='us-west-2', proxy_options=os.environ.get('HTTPS_PROXY'))
        paths = [i.path for i in s3.get_file_info(fs.FileSelector(f'overturemaps-us-west-2/release/{RELEASE}/theme={theme}/type={kind}')) if i.path.endswith('.parquet')]
        def one(path):
            p = pq.ParquetFile(s3.open_input_file(path)); m = p.metadata; names = [m.schema.column(i).path for i in range(m.num_columns)]; c = {k: names.index('bbox.' + k) for k in ('xmin', 'xmax', 'ymin', 'ymax')}; keep = []
            for g in range(m.num_row_groups):
                st = {k: m.row_group(g).column(i).statistics for k, i in c.items()}
                if st['xmin'].min <= BOX[2] and st['xmax'].max >= BOX[0] and st['ymin'].min <= BOX[3] and st['ymax'].max >= BOX[1]: keep.append(g)
            if not keep: return None
            t = p.read_row_groups(keep); b = t['bbox'].combine_chunks(); v = lambda k: pc.struct_field(b, k)
            return t.filter(pc.and_(pc.and_(pc.less_equal(v('xmin'), BOX[2]), pc.greater_equal(v('xmax'), BOX[0])), pc.and_(pc.less_equal(v('ymin'), BOX[3]), pc.greater_equal(v('ymax'), BOX[1]))))
        with ThreadPoolExecutor(24) as ex: pq.write_table(pa.concat_tables([t for t in ex.map(one, paths) if t is not None and t.num_rows], promote_options='permissive'), f)
    t = pq.read_table(f); g = shapely.from_wkb(np.array(t['geometry'].to_pylist(), dtype=object))
    return t, shapely.transform(g, lambda a: np.column_stack(to_xy.transform(a[:, 0], a[:, 1])) - [CX, CY])
col = lambda t, k: t[k].to_pylist()
name = lambda t: [(x or {}).get('primary') or '' for x in col(t, 'names')]

# ---------- water: a signed distance map keeps the banks crisp at a low resolution
wt, wg = overture('base', 'water'); wc = col(wt, 'class')
wet = [g for g, c in zip(wg, wc) if g.geom_type.endswith('Polygon') and c not in ('swimming_pool', 'wastewater', 'fountain') and g.area > 2500]
WATER = shapely.union_all([g for g in wet if g.area > 40000])
def shores(size, px, reach, k=2):
    im = Image.new('1', (px * k, px * k)); d = ImageDraw.Draw(im); f = lambda ring: [((x + size / 2) / size * px * k, (size / 2 - y) / size * px * k) for x, y in ring.coords]
    for g in wet:
        for p in shapely.get_parts(g):
            if p.bounds[0] > size / 2 or p.bounds[2] < -size / 2 or p.bounds[1] > size / 2 or p.bounds[3] < -size / 2: continue
            d.polygon(f(p.exterior), fill=1); [d.polygon(f(h), fill=0) for h in p.interiors]
    a = np.asarray(im); m = size / px / k; sd = ndimage.distance_transform_edt(a) - ndimage.distance_transform_edt(~a)
    return np.clip(128 + sd[k // 2::k, k // 2::k] * m / reach * 127, 0, 255).astype(np.uint8)
Wf, Wn = shores(SIZE, 2048, 96), shores(12288, 2048, 32)
(out / 'water.bin').write_bytes(gzip.compress(Wf.tobytes() + Wn.tobytes(), 9)); log('water', len(wet))

# ---------- buildings
bt, bg = overture('buildings', 'building'); pt, pg = overture('buildings', 'building_part')
bg = shapely.make_valid(bg); pg = shapely.make_valid(pg)
bid, bh, bmin, bf, bn, bu, bcl, bsub, bfc = (col(bt, 'id'), col(bt, 'height'), col(bt, 'min_height'), col(bt, 'num_floors'), name(bt), col(bt, 'is_underground'), col(bt, 'class'), col(bt, 'subtype'), col(bt, 'facade_color'))
area = shapely.area(bg); cen = shapely.get_coordinates(shapely.centroid(bg))
parts = {}
for i, b in enumerate(col(pt, 'building_id')):
    h, f = pt['height'][i].as_py(), pt['num_floors'][i].as_py()
    if (h or f) and not pt['is_underground'][i].as_py(): parts.setdefault(b, []).append((pg[i], h or f * 3.5 + 1, pt['min_height'][i].as_py() or 0, pt['facade_color'][i].as_py()))
rnd = np.random.default_rng(7); dice = rnd.random((len(bg), 4)); swap = city.get('replace', []); fix = city.get('fix', [])
near_ = lambda i, o: math.hypot(cen[i, 0] - o['at'][0], cen[i, 1] - o['at'][1]) < o.get('r', 30)
BRICK = [(142, 92, 74), (160, 112, 88), (122, 82, 70), (176, 150, 124), (188, 172, 150), (150, 128, 108), (205, 196, 182)]
SIDING = [(226, 222, 212), (206, 200, 186), (178, 184, 184), (150, 98, 78), (164, 118, 94), (196, 186, 166), (134, 146, 150), (232, 230, 226), (140, 90, 74)]
STONE = [(206, 198, 184), (186, 180, 172), (170, 160, 150), (214, 208, 198), (150, 142, 136), (196, 176, 154)]
GLASS = [(70, 104, 124), (84, 120, 132), (58, 84, 108), (96, 126, 136), (74, 96, 104), (104, 132, 148)]
METAL = [(206, 206, 202), (186, 186, 182), (214, 208, 196), (164, 166, 168), (196, 190, 178)]
def paint(v):
    v = (v or '').lstrip('#')
    if len(v) == 6 and re.fullmatch('[0-9a-fA-F]{6}', v): return tuple(int(v[i:i + 2], 16) for i in (0, 2, 4))
solid = []   # polygon, base height, top height, style, colour, pitched roof
tall = [i for i in range(len(bg)) if (bh[i] or 0) > 45]
twin = {}    # where a tower and its whole block are both given the tower's height, the block becomes a podium
tt = shapely.STRtree(bg[tall]) if tall else None
for a, b in (tt.query(bg[tall], predicate='contains').T if tall else []):
    i, j = tall[a], tall[b]
    if i != j and area[j] < .7 * area[i] and abs(bh[i] - bh[j]) < .05 * bh[i]: twin[i] = 18
for i, g in enumerate(bg):
    if bu[i] or area[i] < 24 or max(abs(cen[i])) >= HALF: continue
    if any(near_(i, o) and area[i] > o.get('min', 0) for o in swap): continue
    a, h, r = area[i], bh[i], math.hypot(*cen[i]); mine = parts.get(bid[i], []); o = next((o for o in fix if near_(i, o) and area[i] > o.get('min', 0)), {})
    if h is None: h = bf[i] * 3.5 + 1.5 if bf[i] else 5.2 if a < 300 else 6.5 if a < 900 else 14 if r < 2000 else 8.5 if a < 5000 else 10.5
    if mine and bf[i] and h > bf[i] * 7: h = bf[i] * 4
    h = o.get('h', twin.get(i, max(h, 2.6)))
    if mine and sum(p[0].area for p in mine) > .75 * a: todo = mine
    else: todo = [(g, h, bmin[i] or 0, None)] + [p for p in mine if p[1] > h]
    for g_, h_, m_, c_ in todo:
        a_ = g_.area; d = dice[i]
        if h_ >= 45: st = 3 if d[0] < .5 else 2
        elif h_ >= 15: st = 2 if d[0] < .55 else 1
        elif a_ > 2500 or bcl[i] in ('warehouse', 'industrial', 'hangar', 'retail') and a_ > 700: st = 4
        elif a_ < 450 and bsub[i] not in ('commercial', 'industrial'): st = 0
        else: st = 1
        st = o.get('style', st); P = [SIDING, BRICK, STONE, GLASS, METAL][st]; c = paint(o.get('color')) or paint(c_) or paint(bfc[i]) or P[int(d[1] * len(P))]
        c = [int(min(255, max(0, v * (.92 + .16 * d[2])))) for v in c]; g_ = shapely.simplify(g_, .35)
        for p in shapely.get_parts(g_):
            if p.geom_type != 'Polygon' or p.area < 15: continue
            roof = 0
            if st == 0 and h_ < 11:
                q = shapely.minimum_rotated_rectangle(p)
                if p.area / max(q.area, 1) > .66 and q.geom_type == 'Polygon': p, roof = q, 1
            stack = [p]
            while stack:   # courtyards: cut the outline through each hole, so that every piece is a simple ring
                p = stack.pop(); holes = [h2 for h2 in getattr(p, 'interiors', []) if shapely.Polygon(h2).area > 60]
                if p.geom_type != 'Polygon': stack += [q for q in shapely.get_parts(p) if q.geom_type == 'Polygon']; continue
                if holes:
                    x = shapely.Polygon(holes[0]).centroid.x; b = p.bounds; p = shapely.Polygon(p.exterior, holes)
                    stack += [p.intersection(shapely.box(b[0] - 1, b[1] - 1, x, b[3] + 1)), p.intersection(shapely.box(x, b[1] - 1, b[2] + 1, b[3] + 1))]; continue
                ring = np.asarray(p.exterior.coords)[:-1]
                if shapely.is_ccw(p.exterior) is np.False_ or not shapely.is_ccw(p.exterior): ring = ring[::-1]
                if roof and np.hypot(*(ring[1] - ring[0])) < np.hypot(*(ring[2] - ring[1])): ring = np.roll(ring, -1, 0)
                if 3 <= len(ring) < 255 and p.area > 12: solid.append((ring, m_, max(h_, m_ + 1), st, c, roof))
log('buildings', len(solid))

# ---------- roads: bridges, street lights and cars
st_, sg = overture('transportation', 'segment'); sc, sn, ss = col(st_, 'class'), name(st_), col(st_, 'subtype'); flags = [(a or []) + (b or []) for a, b in zip(col(st_, 'road_flags'), col(st_, 'rail_flags'))]
WIDE = dict(motorway=17, trunk=16, primary=20, secondary=20, tertiary=12, standard_gauge=7, pedestrian=9, cycleway=5, residential=10, motorway_link=9)
runs = {}
for i in shapely.STRtree(sg).query(WATER, predicate='intersects'):
    if sc[i] not in WIDE: continue
    for q in flags[i]:
        if 'is_bridge' in (q['values'] or []):
            a, b = q['between'] or (0, 1); runs.setdefault((sn[i], sc[i]), []).append(ops.substring(sg[i], a, b, normalized=True))
decks, bridges = [], []
for (nm, kind), ls in runs.items():
    m = shapely.line_merge(shapely.union_all(ls))
    for l in shapely.get_parts(m):
        if l.geom_type != 'LineString' or l.intersection(WATER).length < 45: continue
        decks.append((nm, kind, l))
for nm, kind, l in decks:
    pair = any(o[2] is not l and o[1] == kind and o[2].distance(l) < 40 for o in decks); wide = WIDE[kind] * (.72 if pair and kind not in ('motorway', 'pedestrian', 'cycleway') else 1)
    N = max(8, int(l.length / 20)); p = np.array([l.interpolate(t, normalized=True).coords[0][:2] for t in np.linspace(0, 1, N + 1)]); t = np.linspace(0, 1, N + 1); g = ground(*p.T)
    z = g[0] + (g[-1] - g[0]) * t + 1; low = g.min(); z += max(3.0, low + 14 - z.min()) * np.minimum(1, np.minimum(t, 1 - t) * 5) * .8; z = np.maximum(z, g + .6)
    bridges.append(dict(name=nm, kind=kind, w=round(wide, 1), p=[[round(float(v), 1) for v in q] for q in np.column_stack([p, z])]))
log('bridges', [(b['name'], b['kind'], len(b['p'])) for b in bridges])
def deck(xy):
    """Height of a road at these points: the bridge deck where there is one."""
    z = ground(*xy.T) + .8
    for b in bridges:
        q = np.array(b['p']); m = (abs(xy - q[:, :2].mean(0)) < 1500).all(1)
        if m.any(): d = np.hypot(xy[m, None, 0] - q[None, :, 0], xy[m, None, 1] - q[None, :, 1]); k = d.argmin(1); hit = d[np.arange(len(k)), k] < b['w'] / 2 + 9; v = z[m]; v[hit] = q[k[hit], 2] + .8; z[m] = v
    return z
LAMP = dict(motorway=(2, 55), trunk=(2, 50), primary=(1, 42), secondary=(1, 42), tertiary=(1, 50), residential=(0, 62), motorway_link=(2, 60), unclassified=(0, 80))
DRIVE = dict(motorway=(29, 70), trunk=(25, 80), primary=(16, 60), secondary=(15, 80), motorway_link=(20, 110), tertiary=(13, 170))
lamps, cars = [], []
for g, c, kind in zip(sg, sc, ss):
    if kind != 'road' or g.geom_type != 'LineString': continue
    if c in LAMP:
        k, step = LAMP[c]; n = int(g.length // step)
        if n: 
            q = shapely.get_coordinates(shapely.line_interpolate_point(g, np.arange(n) * step + step / 2)); d = np.gradient(q, axis=0) if n > 1 else np.array([[1., 0]]); d /= np.maximum(np.hypot(*d.T), 1e-6)[:, None]; side = np.where(np.arange(n) % 2, 1, -1)[:, None] * (9 if k else 5)
            lamps.append(np.column_stack([q + d[:, ::-1] * [1, -1] * side, np.full(n, k)]))
    if c in DRIVE:
        q = shapely.get_coordinates(shapely.simplify(g, 3)); L = np.hypot(*np.diff(q, axis=0).T); ok = L > 12; sp, gap = DRIVE[c]
        if ok.any(): cars.append(np.column_stack([q[:-1][ok], q[1:][ok], np.full(ok.sum(), sp), np.full(ok.sum(), gap)]))
lamps, cars = np.concatenate(lamps), np.concatenate(cars)
lamps = np.column_stack([lamps, deck(lamps[:, :2]) + 7]); cars = np.column_stack([cars, deck(cars[:, :2]), deck(cars[:, 2:4])]); log('lamps', len(lamps), 'car lanes', len(cars))

# ---------- pictures of the ground
def tone(a):
    """A light lift: the pictures were taken on a low-sun November day and are dark in the shadows."""
    a = a.astype(np.float32) / 255; a = a ** .86; g = a.mean(-1, keepdims=True); return (np.clip(g + (a - g) * 1.16, 0, 1) * 255).astype(np.uint8)
if not args.now and not args.land: imagery.download(raw / 'photos', epsg, CX, CY, city)
here = imagery.have(raw / 'photos', city); want = imagery.wanted(city); fam = {(l, x // 2, y // 2) for l, x, y in want if l > 4}; log('photos here', len(here), 'of', len(imagery.pieces(city)[0]))
big = imagery.satellite(raw, city['satellite'], CX, CY).astype(np.float32)
fine = [f for f in here if f[0] in (5, 6, 7)]
if len(fine) > 5:       # give the satellite picture the brightness and contrast of the air photos, so that the seam between them is quiet
    small = lambda a, n: np.asarray(Image.fromarray(a.astype(np.uint8)).resize((n, n), Image.BOX)).reshape(-1, 3).astype(float); A, B = [], []
    for l, x, y in fine: k = 1024 >> (l - 4); A.append(small(np.asarray(Image.open(raw / 'photos' / f'{l}_{x}_{y}.jpg')), k // 16)); B.append(small(big[y * k:y * k + k, x * k:x * k + k], k // 16))
    A, B = np.concatenate(A), np.concatenate(B); big = (big - B.mean(0)) / B.std(0) * A.std(0) * .5 + big * .5 + A.mean(0) * .5
    big = np.clip(big, 0, 255)
sat = Image.fromarray(big.astype(np.uint8)); lanes_ = [i for i, (c, k) in enumerate(zip(sc, ss)) if k == 'road' and c not in ('footway', 'path', 'steps', 'cycleway', 'bridleway', 'track', 'corridor')]
road_t = shapely.STRtree(sg[lanes_]); rail_ = [i for i, k in enumerate(ss) if k == 'rail']; rail_t = shapely.STRtree(sg[rail_]); roofs = shapely.STRtree([shapely.Polygon(b[0]) for b in solid])
PAVED = dict(motorway=14, motorway_link=7, trunk=14, primary=15, secondary=14, tertiary=11, residential=8.5, unclassified=7.5, service=5, living_street=7, pedestrian=8)
swirl = [ndimage.gaussian_filter(np.random.default_rng(k).standard_normal((1024, 1024)), sg_, mode='wrap') for k, sg_ in enumerate((.7, 1.6, 5))]; swirl = [a / a.std() for a in swirl]
# what the land is used for: colour (before the light lift) and how strongly it is laid over the satellite picture
LAND = dict(residential=((98, 104, 72), .32), retail=((124, 122, 116), .45), commercial=((122, 120, 112), .38), industrial=((126, 122, 114), .38), school=((100, 110, 74), .3), university=((98, 110, 72), .35), park=((88, 104, 62), .45), grass=((94, 112, 62), .7), golf_course=((92, 108, 62), .5), fairway=((94, 120, 64), .75), green=((108, 138, 78), .85), tee=((104, 132, 74), .8), bunker=((200, 188, 152), .85), driving_range=((94, 118, 64), .7),
            cemetery=((92, 110, 64), .6), grave_yard=((92, 110, 64), .6), recreation_ground=((90, 112, 62), .5), pitch=((84, 118, 62), .8), track=((146, 82, 66), .75), playground=((150, 128, 96), .6), wood=((66, 70, 44), .4), forest=((66, 70, 44), .4), garden=((88, 108, 62), .5), dog_park=((120, 118, 80), .5), quarry=((168, 162, 150), .4), international_airport=((112, 116, 78), .45), airport=((112, 116, 78), .45), construction=((150, 130, 104), .4))
TAR = dict(parking=(104, 105, 108), apron=(150, 149, 145), runway=(92, 93, 96), taxiway=(118, 118, 118), helipad=(130, 130, 130))
use, tar = [], []
for kind in ('land_use', 'infrastructure', 'land'):
    t, g = overture('base', kind)
    for c, q in zip(col(t, 'class'), g):
        if c in TAR and q.geom_type == 'LineString' and c in ('runway', 'taxiway'): tar.append((q.buffer(23 if c == 'runway' else 10, cap_style='flat'), c, q))
        for p in shapely.get_parts(q):
            if p.geom_type == 'Polygon' and p.area > 40 and (c in LAND or c in TAR): (tar if c in TAR else use).append((p, c, None) if c in TAR else (p, c))
use.sort(key=lambda a: -a[0].area); tar.sort(key=lambda a: ('apron', 'parking', 'helipad', 'taxiway', 'runway').index(a[1])); use_t = shapely.STRtree([a[0] for a in use]); tar_t = shapely.STRtree([a[0] for a in tar])
def stalls():
    """Parked cars, in rows along the longest side of every car park. Which stalls are taken is made up."""
    r = np.random.default_rng(8); out = []
    for p, c, _ in tar:
        if c != 'parking' or p.area < 250: continue
        e = np.array(p.minimum_rotated_rectangle.exterior.coords); d = np.diff(e, axis=0)[:2]; k = int(np.argmax(np.hypot(*d.T))); u = d[k] / np.hypot(*d[k]); v = np.array([-u[1], u[0]]); a, b = e[:4] @ u, e[:4] @ v
        rows = np.array([o + s for o in np.arange(b.min() + 3.2, b.max(), 17.4) for s in (0, 11.8)]); at = np.arange(a.min() + 2, a.max() - 1, 2.75)
        if not len(rows) or not len(at): continue
        A, B = map(np.ravel, np.meshgrid(at, rows)); q = A[:, None] * u + B[:, None] * v; ok = (r.random(len(q)) < .28 + .4 * r.random()) & shapely.contains_xy(p.buffer(-2.6), q[:, 0], q[:, 1]); q = q[ok]
        if len(q): out.append(np.column_stack([q, np.tile(np.r_[u, v], (len(q), 1)), r.integers(0, 7, len(q))]))
    return np.vstack(out)
parked = stalls(); parked = parked[np.argsort(parked[:, 0])]; log('land use', len(use), 'paved', len(tar), 'parked cars', len(parked))
CAR = [(222, 222, 220), (196, 198, 202), (44, 46, 50), (60, 64, 72), (128, 132, 138), (126, 34, 30), (44, 66, 110)]
def painted(f):
    """Ground where there is no air photo: the satellite picture, sharpened with the real streets, railways, roofs and their shadows."""
    l, x, y = f; s = 2 * span(l); m = s / 1024; x0, y1 = -HALF + x * s, HALF - y * s; k = 1024 // 2 ** (l - 4); pad = 8
    im = sat.crop((x * k - pad, y * k - pad, x * k + k + pad, y * k + k + pad)); e = round(pad * 1024 / k); im = im.resize((1024 + 2 * e,) * 2, Image.BICUBIC).crop((e, e, e + 1024, e + 1024)); a = np.asarray(im).astype(np.float32)
    lum = a.mean(-1, keepdims=True); green = np.clip((a[..., 1:2] - a[..., 2:3]) / 22, 0, 1); a = a * .72 + np.array([112, 112, 96]) * .28 * (lum / 118 * .5 + .5)          # the 10 m picture mixes roofs, trees and streets: pull it towards lawn
    lay = Image.new('RGB', (1024, 1024)); veil = Image.new('L', (1024, 1024)); dl, dv = ImageDraw.Draw(lay), ImageDraw.Draw(veil); inn = shapely.box(x0, y1 - s, x0 + s, y1)
    for i in sorted(use_t.query(inn)):
        c, k_ = LAND[use[i][1]]; pts = [((u - x0) / m, (y1 - v) / m) for u, v in use[i][0].exterior.coords]; dl.polygon(pts, fill=c); dv.polygon(pts, fill=int(k_ * 255))
    o = np.asarray(veil.filter(ImageFilter.GaussianBlur(1.5 / m)))[..., None] / 255.; a = a * (1 - o) + np.asarray(lay) * (.55 + .45 * lum / 112) * o
    a += (swirl[0] * 5 + swirl[1] * 7 + swirl[2] * 5)[..., None] * (.6 + .9 * green); w = 2; big_ = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).resize((2048, 2048), Image.BILINEAR); d = ImageDraw.Draw(big_); q = lambda c: [((u - x0) / m * w, (y1 - v) / m * w) for u, v in c]; box_ = shapely.box(x0 - 30, y1 - s - 30, x0 + s + 30, y1 + 30)
    for i in sorted(tar_t.query(box_)):
        p, c, line = tar[i]; d.polygon(q(p.exterior.coords), fill=TAR[c])
        for h in p.interiors: d.polygon(q(h.coords), fill=(98, 108, 68))
        if line is not None and m < 3: d.line(q(line.coords), fill=(214, 214, 208) if c == 'runway' else (190, 160, 60), width=max(1, round((.9 if c == 'runway' else .3) / m * w)))
    if m < 1.6:
        n0, n1 = np.searchsorted(parked[:, 0], [x0 - 5, x0 + s + 5]); near = parked[n0:n1]; near = near[(near[:, 1] < y1 + 5) & (near[:, 1] > y1 - s - 5)]
        for X, Y, ux, uy, vx, vy, k_ in near:
            box4 = lambda a_, b_, dx=0, dy=0: [((X + dx + i_ * a_ * ux + j_ * b_ * vx - x0) / m * w, (y1 - Y - dy - i_ * a_ * uy - j_ * b_ * vy) / m * w) for i_, j_ in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
            d.polygon(box4(.95, 2.3, -.4, .8), fill=(62, 63, 66)); d.polygon(box4(.95, 2.3), fill=CAR[int(k_)]); d.polygon(box4(.75, .9), fill=(52, 56, 62))
    for i in rail_t.query(box_): d.line(q(sg[rail_[i]].coords), fill=(112, 102, 94), width=max(2, round(5 / m * w)), joint='curve')
    ids = sorted(road_t.query(box_), key=lambda i: PAVED.get(sc[lanes_[i]], 6))
    for grow, shade in ((2.6, (150, 146, 136)), (0, (92, 93, 95))):
        for i in ids:
            c = sc[lanes_[i]]; W = PAVED.get(c, 6)
            if grow and W < 8: continue
            d.line(q(sg[lanes_[i]].coords), fill=(108, 108, 108) if c in ('motorway', 'motorway_link') and not grow else shade, width=max(1, round((W + grow) / m * w)), joint='curve')
    if m < 1.6:
        for i in ids:
            if PAVED.get(sc[lanes_[i]], 6) > 10: d.line(q(sg[lanes_[i]].coords), fill=(176, 160, 104), width=max(1, round(.35 / m * w)))
    near = roofs.query(box_); veil = Image.new('L', (2048, 2048)); v = ImageDraw.Draw(veil)
    for i in near:
        h = min(solid[i][2], 60); r = solid[i][0]; to = r + np.array([-.33, .72]) * h * .75; hull = shapely.convex_hull(shapely.MultiPoint(np.vstack([r, to]))) if len(r) < 9 else shapely.Polygon(to).buffer(0)
        for p in shapely.get_parts(hull):
            if p.geom_type == 'Polygon': v.polygon(q(p.exterior.coords), fill=60)          # faint: the game casts the real ones, and these serve the far ground
    a = np.asarray(big_).astype(np.float32) * (1 - np.asarray(veil)[..., None].astype(np.float32) / 255); im = Image.fromarray(a.astype(np.uint8)); d = ImageDraw.Draw(im)
    for i in near: d.polygon(q(solid[i][0]), fill=(128, 126, 120))
    return np.asarray(im.resize((1024, 1024), Image.BOX))
from functools import lru_cache
def matched(f):
    """An air photo, with its broad colours moved to those of the painted ground: photos were taken on different days and would show as patches."""
    a = np.asarray(Image.open(raw / 'photos' / f'{f[0]}_{f[1]}_{f[2]}.jpg').convert('RGB')).astype(np.float32); r = min(45 / (2 * span(f[0]) / 1024), 200); w = max(1, int(r // 8)); n = 1024 // w
    shrink = lambda q: np.stack([np.asarray(Image.fromarray(q[..., i].astype(np.float32)).resize((n, n), Image.BOX)) for i in range(3)], -1)
    d = ndimage.gaussian_filter(shrink(painted(f)) - shrink(a), (r / w, r / w, 0), mode='nearest'); d = np.stack([np.asarray(Image.fromarray(d[..., i]).resize((1024, 1024), Image.BICUBIC)) for i in range(3)], -1)
    return np.clip(a + d * .94, 0, 255).astype(np.uint8)
@lru_cache(40)
def picture(f):
    """A family of four tiles, 1024 px: the photo; else shrunk from finer pictures; else painted."""
    if f in here: return matched(f)
    ch = imagery.children(*f)
    if any(c in here for c in ch) and all(c in fam for c in ch):
        im = Image.new('RGB', (1024, 1024)); [im.paste(Image.fromarray(picture(c)).resize((512, 512), Image.BOX), (k % 2 * 512, k // 2 * 512)) for k, c in enumerate(ch)]; return np.asarray(im)
    return painted(f)
toned = Image.fromarray(tone(big))
def photos():
    pyramid = {4: toned}
    for l in range(3, -1, -1): pyramid[l] = pyramid[l + 1].resize((TILE * 2 ** l,) * 2, Image.BOX)
    packs = {}
    for l, x, y in sorted(want): packs.setdefault(f'{l}_{x >> 2}_{y >> 2}' if l > 2 else 'base', []).append((l, x, y))
    shutil.rmtree(out / 'photo'); (out / 'photo').mkdir()
    def write(item):
        key, tiles = item; head, body, pics = [], b'', {}
        for l, x, y in tiles:
            if l <= 4: im = pyramid[l].crop((x * TILE, y * TILE, (x + 1) * TILE, (y + 1) * TILE))
            else:
                f = (l, x // 2, y // 2)
                if f not in pics: pics[f] = tone(picture(f))
                im = Image.fromarray(pics[f][y % 2 * TILE:y % 2 * TILE + TILE, x % 2 * TILE:x % 2 * TILE + TILE])
            b = io.BytesIO(); im.save(b, 'WEBP', quality=74 if l < 7 else 68, method=5); head.append((l, x, y, len(b.getvalue()))); body += b.getvalue()
        d = struct.pack('<I', len(head)) + np.array(head, '<u4').tobytes() + body; (out / 'photo' / f'{key}.bin').write_bytes(d); return len(d)
    with ThreadPoolExecutor(4) as ex: size = sum(ex.map(write, packs.items()))
    log('photos', len(want), 'tiles in', len(packs), 'packs,', size // 1000000, 'MB')
if not args.land: photos()

# roof colours: the middle colour of the photo inside each outline
def sample():
    cols = np.zeros((len(solid), 3), np.uint8); cache = {}; order = np.array([b[0].mean(0) for b in solid]); r = np.random.default_rng(3)
    def pic(x, y):
        for l in (7, 6, 5):
            s = 2 * span(l); f = (l, int((x + HALF) // s), int((HALF - y) // s))
            if f in here: return f
        return None
    keys = {}
    for i, (x, y) in enumerate(order): keys.setdefault(pic(x, y), []).append(i)
    for f, ids in keys.items():
        if f: a = tone(picture(f)); m = 2 * span(f[0]) / 1024; x0, y0 = -HALF + f[1] * 1024 * m, HALF - f[2] * 1024 * m
        else: a, m, x0, y0 = tone(big), 6, -HALF, HALF
        for i in ids:
            ring, h = solid[i][0], solid[i][2]; c = ring.mean(0); w = r.random((14, len(ring))) ** 3; q = np.vstack([(w / w.sum(1, keepdims=True)) @ ring * .8 + c * .2, c]); px = np.clip(((q - [x0, y0]) * [1, -1] / m).astype(int), 0, a.shape[0] - 1)
            v = np.median(a[px[:, 1], px[:, 0]].astype(float), 0)
            if h > 60 or f is None: v = v * .35 + (np.array([150, 148, 144]) if h > 12 else np.array([[104, 100, 98], [124, 116, 108], [88, 88, 92], [138, 130, 120]][i % 4])) * .65     # a tall roof is shifted in the photo; far ones are too small
            cols[i] = np.clip(v, 52, 235)
    return cols
roofcol = sample(); log('roof colours')

# ---------- trees: green or rust-coloured, rough-textured, and not on a roof, a road or water
def blocked(cx, cy):
    x0, y1 = -HALF + cx * CHUNK, HALF - cy * CHUNK; block = Image.new('1', (1024, 1024)); d = ImageDraw.Draw(block); box = shapely.box(x0, y1 - CHUNK, x0 + CHUNK, y1); f = lambda c: [((x - x0) / 1.5, (y1 - y) / 1.5) for x, y in c]
    for i in roofs.query(box): d.polygon(f(solid[i][0]), fill=1, outline=1)
    for o in city.get('landmarks', []):          # no trees growing in the stands
        if o['name'].split()[-1] in ('Stadium', 'Park', 'Speedway') and o['h'] < 80 and any(k in o['name'] for k in ('Stadium', 'GEODIS', 'First Horizon', 'Speedway')): (a, b), = f([o['at']]); d.ellipse([a - 76, b - 76, a + 76, b + 76], fill=1)
    for i in road_t.query(box): d.line(f(sg[lanes_[i]].coords), fill=1, width=int(PAVED.get(sc[lanes_[i]], 6) / 1.5) + 4)
    for i in rail_t.query(box): d.line(f(sg[rail_[i]].coords), fill=1, width=7)
    for i in tar_t.query(box): d.polygon(f(tar[i][0].exterior.coords), fill=1)
    for i in use_t.query(box):
        if use[i][1] in ('pitch', 'fairway', 'green', 'bunker', 'track', 'tee'): d.polygon(f(use[i][0].exterior.coords), fill=1)
    for g in wet:
        if g.intersects(box): [d.polygon(f(p.exterior.coords), fill=1) for p in shapely.get_parts(g)]
    return np.asarray(block)
raw_sat = imagery.satellite(raw, city['satellite'], CX, CY).astype(np.float32)
def grove(cx, cy):
    a = np.asarray(Image.fromarray(raw_sat[cy * 256:cy * 256 + 256, cx * 256:cx * 256 + 256].astype(np.uint8)).resize((1024, 1024), Image.BICUBIC)).astype(np.float32); lum = a.mean(-1)
    leaf = np.clip((74 - lum) / 34, 0, 1) * np.clip((a[..., 1] - a[..., 2]) / 10 + .3, 0, 1); block = blocked(cx, cy); r = np.random.default_rng(cx * 99 + cy); step = 8
    gx, gy = np.meshgrid(np.arange(4, 1020, step), np.arange(4, 1020, step)); gx = (gx + r.integers(-3, 4, gx.shape)).ravel(); gy = (gy + r.integers(-3, 4, gy.shape)).ravel(); p = leaf[gy, gx]; away = np.maximum(abs(-HALF + cx * CHUNK + gx * 1.5), abs(HALF - cy * CHUNK - gy * 1.5)); ok = (r.random(len(gx)) < p * 1.1 * np.clip((17000 - away) / 5500, 0, 1)) & ~block[gy, gx]
    size = np.clip(7 + 8 * r.random(len(gx)) + 3 * p, 6, 17); c = np.array([[74, 82, 42], [88, 88, 46], [112, 88, 46], [66, 78, 44], [128, 82, 42], [96, 96, 50]])[r.integers(0, 6, len(gx))] * (.8 + .4 * r.random(len(gx)))[:, None]; c = c.astype(int)
    return np.column_stack([gx * 1.5, gy * 1.5, size, (c[:, 0] >> 3) << 11 | (c[:, 1] >> 2) << 5 | c[:, 2] >> 3])[ok]
def trees(cx, cy):
    f = raw / 'photos' / f'6_{cx}_{cy}.jpg'
    f6 = (6, cx, cy)
    if f6 not in here:
        # no air photo with infrared: plant where the satellite picture shows canopy
        if max(abs(-HALF + (cx + .5) * CHUNK), abs(HALF - (cy + .5) * CHUNK)) > 17000: return np.zeros((0, 4))
        return grove(cx, cy)
    rgb = np.asarray(Image.open(f)).astype(np.float32); nir = np.asarray(Image.open(f.with_name(f.stem + 'n.jpg'))).astype(np.float32); lum = rgb.mean(-1)
    ndvi = (nir - rgb[..., 0]) / (nir + rgb[..., 0] + 1); sm = lambda a, k=5: ndimage.uniform_filter(a, k); rough = np.sqrt(np.maximum(sm(lum ** 2, 9) - sm(lum, 9) ** 2, 0))
    block = blocked(cx, cy)
    red = rgb[..., 0] - rgb[..., 2]
    leafy = ((sm(ndvi) > .06) | (sm(red) > 22)) & (sm(lum, 7) < 112) & (rough > 13) & ~block
    cover = sm(leafy.astype(np.float32), 5); step = 6; r = np.random.default_rng(cx * 99 + cy); gx, gy = np.meshgrid(np.arange(3, 1021, step), np.arange(3, 1021, step)); gx = (gx + r.integers(-2, 3, gx.shape)).ravel(); gy = (gy + r.integers(-2, 3, gy.shape)).ravel()
    ok = (cover[gy, gx] > .5) & ~block[gy, gx]; size = np.clip(6 + 7 * r.random(len(gx)) + 4 * sm(leafy.astype(np.float32), 25)[gy, gx], 5, 16)
    t = tone(np.stack([sm(rgb[..., k], 5) for k in range(3)], -1))[gy, gx].astype(int); return np.column_stack([gx * 1.5, gy * 1.5, size, (t[:, 0] >> 3) << 11 | (t[:, 1] >> 2) << 5 | t[:, 2] >> 3])[ok]

def record(ring, m, h, st, c, roof, rc): g = ground(*ring.T); return struct.pack('<HHHBBBBBBBB', round(float(g.min()) * 10), round((h + float(g.mean() - g.min())) * 10), round(m * 10), st | roof << 4, len(ring), *c, *map(int, rc))
TALL = 28       # anything taller is in one file for the whole map, so that the skyline never disappears
high = [i for i, b in enumerate(solid) if b[2] >= TALL]; H = b''.join(record(*solid[i], roofcol[i]) for i in high); V = np.concatenate([solid[i][0] for i in high]) * 20
(out / 'tall.bin').write_bytes(gzip.compress(struct.pack('<II', len(high), len(V)) + H + V.round().astype('<i4').tobytes(), 9)); log('towers', len(high))

# ---------- write the land in squares of 4 x 4 chunks
where = lambda x, y: (np.clip((np.asarray(x) + HALF) // CHUNK, 0, 31).astype(int), np.clip((HALF - np.asarray(y)) // CHUNK, 0, 31).astype(int))
box = {}
for b, rc in zip(solid, roofcol):
    if b[2] < TALL: box.setdefault(tuple(int(v) for v in where(*b[0].mean(0))), []).append((b, rc))
lx, ly = where(*lamps[:, :2].T); vx, vy = where(cars[:, 0], cars[:, 1]); total = 0; ntree = 0; NIGHT = 11000
for X in range(8):
    for Y in range(8):
        blob = b''
        for cx in range(X * 4, X * 4 + 4):
            for cy in range(Y * 4, Y * 4 + 4):
                x0, y0 = -HALF + (cx + .5) * CHUNK, HALF - (cy + .5) * CHUNK; bs = box.get((cx, cy), []); V, H = [], bytearray()
                for (ring, m, h, st, c, roof), rc in bs:
                    H += record(ring, m, h, st, c, roof, rc); V.append(ring - [x0, y0])
                v = (np.clip(np.concatenate(V) * 20, -32767, 32767).round().astype('<i2') if V else np.zeros((0, 2), '<i2'))
                t = trees(cx, cy); ntree += len(t); lit = max(abs(x0), abs(y0)) < NIGHT + CHUNK
                m = (lx == cx) & (ly == cy) & (lit | (lamps[:, 2] > 0)); a = lamps[m]; L = np.column_stack([(a[:, 0] - x0) * 20, (a[:, 1] - y0) * 20, a[:, 2], a[:, 3] * 10]).round().astype('<i2')
                a = cars[(vx == cx) & (vy == cy)] if lit else cars[:0]; C = np.column_stack([(a[:, [0, 2]] - x0) * 15, (a[:, [1, 3]] - y0) * 15, a[:, 4:6], a[:, 6:8] * 10])[:, [0, 2, 1, 3, 4, 5, 6, 7]]; C = np.clip(C.round(), -32767, 32767).astype('<i2')
                part = struct.pack('<IIIII', len(bs), len(v), len(t), len(L), len(C)) + bytes(H) + v.tobytes() + np.column_stack([t[:, :2] * 40, t[:, 2] * 100, t[:, 3]]).round().astype('<u2').tobytes() + L.tobytes() + C.tobytes(); blob += struct.pack('<I', len(part)) + part
        z = gzip.compress(blob, 9); (out / 'land' / f'{X}_{Y}.bin').write_bytes(z); total += len(z)
log('land', total // 1000, 'kB,', ntree, 'trees')

# ---------- neighbourhood names, and the lines of the ring courses
dt, dg = overture('divisions', 'division'); BLAND = re.compile(r'apartments?|condominium|townhom|estates|villas|villages? of|at |park$|court|square|homes|county|annex|meadows|woods$', re.I); places = []
for nm, k, p in zip(name(dt), col(dt, 'subtype'), shapely.get_coordinates(dg)):
    nm = re.sub(r' Nashville,? ?(TN)?$', '', nm)
    if k in ('neighborhood', 'macrohood', 'locality') and nm not in city.get('hide', []) and max(abs(p)) < HALF and (math.hypot(*p) < 9000 or not BLAND.search(nm)): places.append([city.get('rename', {}).get(nm, nm), round(p[0]), round(p[1])])
tree = shapely.STRtree([shapely.Polygon(b[0]) for b in solid]); tops = np.array([b[2] for b in solid])
def clear(x, y, h, r):
    """The lowest height, from h up, with nothing solid within r metres."""
    for _ in range(12):
        near = tops[tree.query(shapely.Point(x, y).buffer(r), predicate='intersects')]; hit = near[near > h - r * .8]
        if not len(hit): break
        h = float(hit.max()) + r * .8 + 1
    return h
def fair(p):
    """Shift rings sideways, or up where that is not enough, so that the straight line from each to the next misses every building by a wing's width."""
    cell = 3; x0, y1 = p[:, 0].min() - 120, p[:, 1].max() + 120; W, H = (int((np.ptp(p[:, k]) + 240) / cell) + 1 for k in (0, 1)); im = Image.new('F', (W, H), -999); d = ImageDraw.Draw(im)
    ids = tree.query(shapely.box(x0, y1 - H * cell, x0 + W * cell, y1)); mid = np.array([solid[i][0].mean(0) for i in ids]); top = tops[ids] + ground(mid[:, 0], mid[:, 1])
    for k in np.argsort(top): d.polygon([((x - x0) / cell, (y1 - y) / cell) for x, y in solid[ids[k]][0]], fill=float(top[k]), outline=float(top[k]))
    wall = ndimage.maximum_filter(np.asarray(im), 9); t = np.linspace(0, 1, max(40, int(np.hypot(*np.diff(p[:, :2], axis=0).T).max() / 5)))
    side = np.gradient(p[:, :2], axis=0); side = np.column_stack([-side[:, 1], side[:, 0]]) / np.hypot(*side.T)[:, None]; S = np.array([(o, u) for o in range(-42, 43, 6) for u in (0, 10, 25, 50, 90)], float)
    at = [np.column_stack([q[:2] + S[:, :1] * v, ground(*(q[:2] + S[:, :1] * v).T) + q[2] + S[:, 1]]) for q, v in zip(p, side)]; own = abs(S[:, 0]) * .12 + S[:, 1] * .5; cost, back = own.copy(), []
    for a, b in zip(at, at[1:]):
        l = a[:, None, None] * (1 - t[:, None]) + b[None, :, None] * t[:, None]; w = wall[((y1 - l[..., 1]) / cell).astype(int), ((l[..., 0] - x0) / cell).astype(int)]; c = cost[:, None] + np.maximum(0, w + 7 - l[..., 2]).sum(-1) * 3 + abs(S[:, None, 0] - S[None, :, 0]) * .1; k = c.argmin(0); back.append(k); cost = c.min(0) + own
    k = int(cost.argmin()); path = [k]
    for b in back[::-1]: k = int(b[k]); path.append(k)
    log('course cost', round(float(cost.min()))); return [[round(float(q[k][0])), round(float(q[k][1])), round(float(z[2] + S[k, 1]))] for q, k, z in zip(at, path[::-1], p)]
def along(c):
    """Ring positions as x, y, height above the ground: evenly spaced on a curve through the course's points, clear of buildings."""
    if 'line' in c:
        ls = [g for g, nm in zip(wg, name(wt)) if nm == c['line'] and g.geom_type == 'LineString']; a, b = shapely.Point(c['from']), shapely.Point(c['to']); l = min(ls, key=lambda g: g.distance(a) + g.distance(b)); s, t = l.project(a), l.project(b); n = round(abs(t - s) / c['every'])
        p = np.array([l.interpolate(s + (t - s) * i / n).coords[0][:2] for i in range(n + 1)])
        for g in WATER.geoms if WATER.geom_type == 'MultiPolygon' else [WATER]:       # move each ring to the middle of the river
            for i, q in enumerate(p):
                if g.contains(shapely.Point(q)):
                    d = p[min(i + 1, n)] - p[max(i - 1, 0)]; d = np.array([-d[1], d[0]]) / np.hypot(*d) * 250; cut = shapely.LineString([q - d, q + d]).intersection(g); cut = min(shapely.get_parts(cut), key=lambda k: k.distance(shapely.Point(q))); p[i] = cut.centroid.coords[0][:2]
        return [[round(x), round(y), c['h']] for x, y in p]
    P = np.array(c['points'], float); P = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]]); t = np.linspace(0, 1, 60, endpoint=False)[:, None]
    q = np.vstack([.5 * (2 * P[i] + (P[i + 1] - P[i - 1]) * t + (2 * P[i - 1] - 5 * P[i] + 4 * P[i + 1] - P[i + 2]) * t ** 2 + (3 * P[i] - P[i - 1] - 3 * P[i + 1] + P[i + 2]) * t ** 3) for i in range(1, len(P) - 2)] + [P[-2:-1]])
    L = np.r_[0, np.cumsum(np.hypot(*np.diff(q[:, :2], axis=0).T))]; n = round(L[-1] / c['every']); at = np.linspace(0, L[-1], n + 1); r = np.column_stack([np.interp(at, L, q[:, k]) for k in range(3)])
    return fair(np.array([[x, y, clear(x, y, h, 17)] for x, y, h in r]))
def room(x, y, h, over):
    """1 where a ring may swing from side to side at the harder levels: nothing solid beside it, and over the river only water."""
    if over == 'river': return int(WATER.contains(shapely.Point(x, y).buffer(20)))
    near = tops[tree.query(shapely.Point(x, y).buffer(20), predicate='intersects')]; return int(not (near > h - 14).any())
courses = [dict(title=c['title'], note=c['note'], over=c.get('over', 'ground'), gold=c['gold'], points=[[*p, room(*p, c.get('over'))] for p in along(c)]) for c in city.get('courses', [])]
for b in bridges: b.update(city.get('bridges', {}).get(b['name'], {}))
log('places', len(places), 'courses', [(c['title'], len(c['points'])) for c in courses])

# ---------- index
meta = dict(title=city['title'], origin=[CX, CY], epsg=epsg, size=SIZE, detail=[d for d in city['detail'] if d['level'] > 4], tiles=[f'{l}/{x}/{y}' for l, x, y in sorted(want) if l > 4], bridges=bridges, ground=[FAR, NEAR], water=[dict(size=SIZE, n=2048, reach=96), dict(size=12288, n=2048, reach=32)], landmarks=city.get('landmarks', []), places=places, river=city.get('river'), courses=courses)
(out / 'city.json').write_text(json.dumps(meta, separators=(',', ':'))); log('done')
