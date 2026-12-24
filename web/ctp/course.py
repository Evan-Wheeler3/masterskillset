# Rebuilds a real hole from public data: USGS LiDAR (ground, trees, building heights), a USDA aerial photo
# (colours) and OpenStreetMap (buildings, roads). Needs: pip install numpy scipy scikit-image pillow laspy lazrs pyproj
#   python3 course.py id "Name" teeLat teeLon pinLat pinLon [mound height in m] [other pads as lat,lon,bearing ...]
# Writes courses/<id>/. Downloads are kept in courses/cache. Git ignores all of courses/.
import base64, concurrent.futures as cf, hashlib, io, json, math, os, sys, time, urllib.parse, urllib.request, xml.etree.ElementTree as ET
import laspy, numpy as np
from PIL import Image, ImageDraw
from pyproj import Transformer
from scipy import ndimage as nd
from skimage.segmentation import watershed
os.chdir(os.path.dirname(os.path.abspath(__file__))); os.makedirs('courses/cache', exist_ok=True)
ID, NAME = sys.argv[1:3]; TEE, PIN = [tuple(map(float, sys.argv[i:i + 2])) for i in (3, 5)]; MOUND = float(sys.argv[7]) if len(sys.argv) > 7 else 0
EPT = 'https://s3-us-west-2.amazonaws.com/usgs-lidar-public/USGS_LPC_TN_Middle_B2_2018_LAS_2019/'
PHOTO = 'https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPPlus/ImageServer/exportImage?'   # only its USDA photos are used: the service also holds state ones with other terms
SIDE, BACK, PAST, FAR, CELL = 85, 60, 75, 420, 4   # metres kept in detail to each side, behind the tee and past the pin; then the wider view and its grid
DRAFT = os.environ.get('CTP') == 'draft'   # no photo: enough to test how a hole plays
OUT = f'courses/cache/draft/{ID}' if DRAFT else f'courses/{ID}'; os.makedirs(OUT, exist_ok=True)
AWAY = os.environ.get('CTP') == 'away'   # any course in the country: the survey is looked up and the photo comes in two pieces
T = Transformer.from_crs(4326, 3857, always_xy=True); K = math.cos(math.radians(TEE[0]))   # Web Mercator stretches by 1/K
tx, ty = T.transform(TEE[1], TEE[0]); east = lambda la, lo: ((T.transform(lo, la)[0] - tx) * K, (T.transform(lo, la)[1] - ty) * K)
pe, pn = east(*PIN); L = math.hypot(pe, pn); fe, fn = pe / L, pn / L
to = lambda e, n: (e * fn - n * fe, -(e * fe + n * fn))          # metres east and north of the tee -> game x, z
back = lambda x, z: (x * fn - z * fe, -x * fe - z * fn)

UNIT = 1
if AWAY and not os.environ.get('CTP_ONLY'):
    import survey; name_, dense = survey.best(tx, ty)
    if not name_: sys.exit('NO SURVEY')
    EPT = survey.S3 + name_ + '/'; print('survey', name_, round(dense, 1), 'points a square metre')
def get(url):
    f = 'courses/cache/' + url.split('//')[1].replace('/', '_').replace('?', '_'); f = f if len(f) < 200 else f[:60] + hashlib.sha1(url.encode()).hexdigest()
    if os.path.exists(f): return open(f, 'rb').read()
    if 'imagery' in url and os.environ.get('CTP_PHOTO') == 'no': raise OSError('no photo')   # do not wait for the photo server: only pictures already fetched are used
    for k in range(4):
        try: b = urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'ctp-prototype'}), timeout=110 if 'imagery' in url else 45).read(); open(f + str(os.getpid()), 'wb').write(b); os.replace(f + str(os.getpid()), f); return b
        except Exception as e: err = e; time.sleep(3 * k + 2)
    raise err

class Area:   # a rectangle in game metres
    def __init__(s, x0, x1, z0, z1, cell): s.x0, s.x1, s.z0, s.z1, s.cell = x0, x1, z0, z1, cell; s.nx, s.nz = int((x1 - x0) / cell) + 1, int((z1 - z0) / cell) + 1
    def at(s, A, x, z, order=1): return nd.map_coordinates(A, [(np.asarray(z) - s.z0) / s.cell, (np.asarray(x) - s.x0) / s.cell], order=order, mode='nearest')
    def box(s): c = [back(x, z) for x in (s.x0, s.x1) for z in (s.z0, s.z1)]; return [f(q[i] for q in c) / K + (tx, ty)[i] for f in (min, max) for i in (0, 1)]

def lidar(a, gap=0):   # gap: how far apart the points may be, 0 for all of them
    box = a.box(); b = json.loads(get(EPT + 'ept.json'))['bounds']; keep, todo = [], ['0-0-0-0']; deep = math.ceil(math.log2((b[3] - b[0]) / 128 / gap)) if gap else 99
    def hit(k): d, x, y, _ = map(int, k.split('-')); s = (b[3] - b[0]) / 2 ** d; return d <= deep and b[0] + x * s < box[2] and b[0] + (x + 1) * s > box[0] and b[1] + y * s < box[3] and b[1] + (y + 1) * s > box[1]
    with cf.ThreadPoolExecutor(12) as ex:
        while todo:
            new = []
            for h in ex.map(lambda k: json.loads(get(f'{EPT}ept-hierarchy/{k}.json')), todo):
                for k, v in h.items():
                    if hit(k): (new if v == -1 else keep).append(k)
            todo = new
        def read(k): q = laspy.read(io.BytesIO(get(f'{EPT}ept-data/{k}.laz'))); return np.c_[np.array(q.x), np.array(q.y), np.array(q.z), np.array(q.classification)]
        P = np.concatenate(list(ex.map(read, keep)))
    x, z = to((P[:, 0] - tx) * K, (P[:, 1] - ty) * K); m = (x > a.x0) & (x < a.x1) & (z > a.z0) & (z < a.z1) & (P[:, 3] != 7) & (P[:, 3] != 18); return x[m], z[m], P[m, 2], P[m, 3]

def ground(a, x, z, y, c, blur):
    i, j = np.minimum(((z - a.z0) / a.cell).round().astype(int), a.nz - 1), np.minimum(((x - a.x0) / a.cell).round().astype(int), a.nx - 1); g = c == 2; s, n = np.zeros((a.nz, a.nx)), np.zeros((a.nz, a.nx)); np.add.at(s, (i[g], j[g]), y[g]); np.add.at(n, (i[g], j[g]), 1)
    G = np.where(n > 0, s / np.maximum(n, 1), np.nan); G = G[tuple(nd.distance_transform_edt(np.isnan(G), return_distances=False, return_indices=True))]; return nd.gaussian_filter(G, blur)

def forest(a, x, z, h, c, inside, res, blur):   # finds each crown: position, height, radius and where the leaves start
    nz, nx = int((a.z1 - a.z0) * res) + 1, int((a.x1 - a.x0) * res) + 1; H = np.zeros((nz, nx)); veg = (h > 1.8) & (h < 38) & (c != 6) & ~inside; i, j = ((z - a.z0) * res).astype(int), ((x - a.x0) * res).astype(int); np.maximum.at(H, (i[veg], j[veg]), h[veg])
    k = 2 * res + 1; H = nd.grey_closing(H, k); F = nd.gaussian_filter(H, blur * res); can = nd.binary_opening(F > 1.5, iterations=res); w = int(1.9 * res); foot = np.hypot(*np.mgrid[-w:w + 1, -w:w + 1]) <= w
    tops, n = nd.label((nd.maximum_filter(F, footprint=foot) == F) & can); lab = watershed(-F, tops, mask=can); whole, nw = nd.label(can); size = nd.sum(can, whole, range(nw + 1)) / res ** 2; count = {}
    for t in range(1, n + 1): q = np.argwhere(tops == t)[0]; count.setdefault(int(whole[tuple(q)]), []).append(t)
    for w_, ts in count.items():   # one tree standing alone can have several high points
        if size[w_] < 130 and len(ts) > 1:
            for t in ts[1:]: lab[lab == t] = ts[0]
    vl = lab[i, j]; order = np.argsort(vl[veg]); hv, lv = h[veg][order], vl[veg][order]; cut = np.searchsorted(lv, np.arange(n + 2)); out = []; at = nd.find_objects(lab)
    for t in range(1, n + 1):
        if t > len(at) or at[t - 1] is None: continue
        m = lab[at[t - 1]] == t; area = m.sum() / res ** 2; hs = hv[cut[t]:cut[t + 1]]
        if area < 4 or len(hs) < 3: continue
        if np.percentile(hs, 10) > .8 * hs.max() and area < 60: continue   # nothing below the top: a power line
        cz, cx = nd.center_of_mass(m); cz += at[t - 1][0].start; cx += at[t - 1][1].start; top = float(np.percentile(hs, 98)); low = max(.8, min(top * .45, float(np.percentile(hs, 5)))); lone = size[int(whole[tuple(np.argwhere(lab == t)[0])])] < 130 if n < 900 else False
        out.append({'x': cx / res + a.x0, 'z': cz / res + a.z0, 'h': top, 'low': low, 'R': min(7, math.sqrt(area / math.pi) * 1.1), 'lone': bool(lone)})
    return out, nd.zoom(F, 1 / res / a.cell, order=1)

near = Area(-SIDE, SIDE, -L - PAST, BACK, 1); far = Area(-FAR, FAR, -L / 2 - FAR, -L / 2 + FAR, CELL)
def whole(a, res):   # one picture that covers an area
    b = a.box(); w, h_ = [min(1500, round((b[i + 2] - b[i]) * K / res)) for i in (0, 1)]
    ask = {'bbox': ','.join('%.2f' % q for q in b), 'bboxSR': 3857, 'imageSR': 3857, 'size': f'{w},{h_}', 'format': 'png', 'bandIds': '0,1,2', 'interpolation': 'RSP_CubicConvolution', 'mosaicRule': json.dumps({'mosaicMethod': 'esriMosaicAttribute', 'sortField': 'Year', 'sortValue': 3000, 'where': "agency = 'USDA' AND Category = 1"}), 'f': 'image'}
    return np.asarray(Image.open(io.BytesIO(get(PHOTO + urllib.parse.urlencode(ask)))).convert('RGB')).astype(float), b, w, h_
if os.environ.get('CTP_ONLY') == 'photo': whole(near, .6); whole(far, 1.2); sys.exit()   # the photo server is slow, so the pictures can be fetched ahead
x, z, y, c = lidar(near); X, Z, Y, C = lidar(far, 1); print(len(x), 'LiDAR points close by,', len(X), 'further out')
if AWAY:
    g = np.flatnonzero(C == 2)
    if len(g) < 500: sys.exit('NO GROUND')
    g = g[:: max(1, len(g) // 3000)]; e_, n_ = back(X[g], Z[g]); UNIT, off = survey.metres(e_ / K + tx, n_ / K + ty, Y[g]); print('heights in', 'metres' if UNIT == 1 else 'feet', {k: round(v, 1) for k, v in off.items()}); y = y * UNIT; Y = Y * UNIT
    if off[UNIT] > 12: sys.exit('HEIGHTS DO NOT MATCH')
G = ground(near, x, z, y, c, .9); W = ground(far, X, Z, Y, C, .7); zero = float(near.at(G, [0], [0])[0]); G -= zero; W -= zero; h = y - zero - near.at(G, x, z); H = Y - zero - far.at(W, X, Z)

la, lo = TEE; osm = ET.fromstring(get('https://api.openstreetmap.org/api/0.6/map?bbox=%.5f,%.5f,%.5f,%.5f' % (lo - .007, la - .005, lo + .006, la + .006))); N = {n.get('id'): (float(n.get('lat')), float(n.get('lon'))) for n in osm.findall('node')}
WAYS = [({k.get('k'): k.get('v') for k in w.findall('tag')}, [to(*east(*N[r.get('ref')])) for r in w.findall('nd')]) for w in osm.findall('way')]
if AWAY:   # lakes and big buildings are often drawn as a group of lines that carry no tags of their own
    outer = {m.get('ref'): {k.get('k'): k.get('v') for k in r.findall('tag')} for r in osm.findall('relation') for m in r.findall('member') if m.get('type') == 'way' and m.get('role') == 'outer'}
    WAYS = [({**outer.get(w.get('id'), {}), **t}, q) for w, (t, q) in zip(osm.findall('way'), WAYS)]
def paint(a, res, what):   # draws OpenStreetMap shapes into a mask
    m = Image.new('1', (int((a.x1 - a.x0) * res), int((a.z1 - a.z0) * res))); D = ImageDraw.Draw(m)
    for t, q in WAYS: what(D, t, [((p - a.x0) * res, (r - a.z0) * res) for p, r in q], res)
    return np.array(m)
def houses(D, t, q, res): 'building' in t and len(q) > 2 and D.polygon(q, fill=1)
wide = lambda t: 2.4 if t['highway'] in ('footway', 'cycleway', 'path') else 3.5 if t.get('service') else 6.5
def about(D, t, q, res):
    if t.get('amenity') == 'parking' and len(q) > 2: D.polygon(q, fill=1)
    if 'highway' in t: D.line(q, fill=1, width=round((wide(t) + 3) * res), joint='curve')
def core(k):
    def f(D, t, q, res): 'highway' in t and D.line(q, fill=1, width=max(1, round(wide(t) * k * res)), joint='curve')
    return f
pick = lambda M, a, x, z: M[np.clip((z - a.z0).astype(int), 0, M.shape[0] - 1), np.clip((x - a.x0).astype(int), 0, M.shape[1] - 1)]
nb, fb = nd.binary_dilation(paint(near, 1, houses), iterations=2), nd.binary_dilation(paint(far, 1, houses), iterations=2)
trees, F = forest(near, x, z, h, c, pick(nb, near, x, z), 2, .9); more, FF = forest(far, X, Z, H, C, pick(fb, far, X, Z), 1, 1.2)

def lakes(D, t, q, res):
    if (t.get('natural') == 'water' or t.get('landuse') in ('reservoir', 'basin') and t.get('basin') != 'detention') and len(q) > 3: D.polygon(q, fill=1)
    if t.get('waterway') in ('river', 'stream', 'canal'): D.line(q, fill=1, width=max(1, round((9 if t['waterway'] == 'river' else 2.2) * res)))
if AWAY:
    wet = paint(near, 1, lakes); wi, wj = np.clip((z - near.z0).astype(int), 0, wet.shape[0] - 1), np.clip((x - near.x0).astype(int), 0, wet.shape[1] - 1); m = c == 9; w9 = np.zeros(wet.shape); np.add.at(w9, (wi[m], wj[m]), 1); wet |= nd.binary_opening(w9 > .5, iterations=2); wide_wet = paint(far, 1, lakes)
# Wires and pylons look like a row of small trees to the survey. The land under a big line is kept clear, so nothing within reach of one is a tree
def wires(t, reach=11): return any(abs((b - q) * (t['x'] - p) - (a - p) * (t['z'] - q)) / (math.hypot(a - p, b - q) or 1) < reach and -8 < ((t['x'] - p) * (a - p) + (t['z'] - q) * (b - q)) / (math.hypot(a - p, b - q) or 1) < math.hypot(a - p, b - q) + 8 for w, l in WAYS if w.get('power') == 'line' for (p, q), (a, b) in zip(l, l[1:]))
was = len(trees); trees = [t for t in trees if not wires(t)]; more = [t for t in more if not wires(t)]; print(was - len(trees), 'bits of power line left out')
def lanes():   # The survey sees under the leaves. Where little grows between knee and head height beneath the trees, near the line of play, is the real fairway
    b = np.zeros((near.nz, near.nx)); n = b.copy(); i, j = (z - near.z0).astype(int), (x - near.x0).astype(int); m = (h > .4) & (h < 4) & (c != 2) & (c != 6); np.add.at(b, (i[m], j[m]), 1); m = h < 4; np.add.at(n, (i[m], j[m]), 1)
    v, u = np.mgrid[:near.nz, :near.nx]; u = u + near.x0 + .5; v = v + near.z0 + .5; brush = nd.gaussian_filter(b, 1) / (nd.gaussian_filter(n, 1) + .3); under = F[:near.nz, :near.nx] > 1.5; under = np.pad(under, [(0, near.nz - under.shape[0]), (0, near.nx - under.shape[1])]); along = (v < 4) & (v > -L - 9)
    open_ = nd.binary_opening((brush < .2) & under & (np.abs(u) < 12) & along, iterations=1) | under & (np.abs(u) < 2.2) & along | (np.hypot(u, v) < 4) & under | (np.hypot(u, v + L) < 5) & under   # and always enough room to throw, at the tee and at the basket
    lab, k = nd.label(open_); size = nd.sum(open_, lab, range(k + 1)); return np.isin(lab, [q for q in range(1, k + 1) if size[q] > 25])
lane = lanes(); edge, (li, lj) = nd.distance_transform_edt(lane, return_indices=True); veg = (h > 2) & (h < 38) & (c != 6); vi, vj = (z - near.z0).astype(int), (x - near.x0).astype(int); over = veg & lane[vi, vj]; keep, moved = [], 0
for t in trees:
    i, j = min(near.nz - 1, max(0, int(t['z'] - near.z0))), min(near.nx - 1, max(0, int(t['x'] - near.x0)))
    if lane[i, j]:   # a trunk is only guessed from its crown, so one standing in the lane really stands beside it
        a, b = li[i, j] - i, lj[i, j] - j; r = math.hypot(a, b); moved += 1
        if r > 5.5: continue
        t['x'] += b * (r + .6) / r; t['z'] += a * (r + .6) / r
    near_by = over & (np.abs(x - t['x']) < t['R']) & (np.abs(z - t['z']) < t['R'])
    if near_by.sum() > 5: t['low'] = max(t['low'], min(t['h'] * .72, float(np.percentile(h[near_by], 12))))
    keep.append(t)
back_off = 0
for t in keep:   # nobody plays from inside a bush: a tree whose branches would hang over the tee, or the first 12 m of the throw, steps back
    zz = max(-12, min(3, t['z'])); dx, dz = t['x'], t['z'] - zz; r = math.hypot(dx, dz) or .01; room = 1.05 * max(t['R'], .3 * t['h']) + 1.2
    if r < room: t['x'] += (dx / r if r > .1 else 1) * (room - r); t['z'] += dz / r * (room - r); back_off += 1
print(back_off, 'trees moved back from the tee')
print('fairway found under the trees:', int(lane.sum()), 'square metres;', moved, 'trunks moved,', len(trees) - len(keep), 'of them dropped'); trees = keep
more = [t for t in more if not (abs(t['x']) < SIDE and near.z0 < t['z'] < near.z1) and math.hypot(t['x'], t['z'] + L / 2) < FAR - 5]

K0 = math.cos(math.radians(round(TEE[0], 1)))   # one scale for the whole park
def edge(q, b):   # a square partly or wholly outside the park photo: what it has, and plain grass beyond. CTP=park uses this, for when the photo server is down
    I = Image.open('courses/cache/park.png').convert('RGB'); w, h = I.size; x, y = [np.linspace(q[k], q[k + 2], 513)[:-1] + (q[k + 2] - q[k]) / 1024 for k in (0, 1)]; u = (x - b[0]) / (b[2] - b[0]) * w - .5; v = (b[3] - y[::-1]) / (b[3] - b[1]) * h - .5; V, U = np.meshgrid(v, u, indexing='ij'); A = np.asarray(I).astype(float)
    out = np.stack([nd.map_coordinates(A[..., k], [V, U], order=1, mode='nearest') for k in range(3)], -1); far_ = np.clip(np.maximum.reduce([-U, U - w, -V, V - h]) / 25, 0, 1)[..., None]; return out + (np.array([92, 98, 76.]) - out) * far_
def tile(i, j, m):
    if os.path.exists('courses/cache/park.png'):   # one photo of the whole park, if it was fetched: park.json holds its corners
        b = json.load(open('courses/cache/park.json'))['b']; q = [k * 512 * m for k in (i, j, i + 1, j + 1)]
        if q[0] > b[0] and q[1] > b[1] and q[2] < b[2] and q[3] < b[3]: I = Image.open('courses/cache/park.png').convert('RGB'); w, h = I.size; return np.asarray(I.resize((512, 512), Image.BICUBIC, ((q[0] - b[0]) / (b[2] - b[0]) * w, (b[3] - q[3]) / (b[3] - b[1]) * h, (q[2] - b[0]) / (b[2] - b[0]) * w, (b[3] - q[1]) / (b[3] - b[1]) * h))).astype(float)
    if os.environ.get('CTP') == 'park': return edge(q, b)
    ask = {'bbox': ','.join('%.3f' % (q * 512 * m) for q in (i, j, i + 1, j + 1)), 'bboxSR': 3857, 'imageSR': 3857, 'size': '512,512', 'format': 'png', 'bandIds': '0,1,2', 'interpolation': 'RSP_CubicConvolution', 'mosaicRule': json.dumps({'mosaicMethod': 'esriMosaicAttribute', 'sortField': 'Year', 'sortValue': 3000, 'where': "agency = 'USDA' AND Category = 1"}), 'f': 'image'}
    return np.asarray(Image.open(io.BytesIO(get(PHOTO + urllib.parse.urlencode(ask)))).convert('RGB')).astype(float)
PLAIN = []
def plain(a, u, v, px):   # no photo to be had: mown grass, worn and lush in patches the way real grass is, with the mapped roads
    PLAIN.append(1); r = np.random.default_rng(int(abs(TEE[0] * 1e5)) % 2 ** 31); patch = sum(w * nd.zoom(r.normal(size=(int(v.shape[0] / px / m) + 4, int(u.shape[1] / px / m) + 4)), m * px, order=3)[:v.shape[0], :u.shape[1]] for m, w in ((9, .5), (22, .8), (55, .9)))
    A = np.array([100, 108, 74.]) + patch[..., None] * np.array([7, .5, 2.]) + r.normal(size=(*u.shape, 1)) * 2; A[paint(a, px, core(1))] = ROAD; lot = Image.new('1', (u.shape[1], u.shape[0])); D = ImageDraw.Draw(lot)
    for t, q in WAYS:
        if t.get('amenity') == 'parking' and len(q) > 2: D.polygon([((p - a.x0) * px, (z_ - a.z0) * px) for p, z_ in q], fill=1)
    A[np.array(lot)] = ROAD; return A
def photo(a, res, px):   # the aerial photo, turned to face the hole. res: metres per pixel to ask for
    u, v = np.meshgrid((np.arange(int((a.x1 - a.x0) * px)) + .5) / px + a.x0, (np.arange(int((a.z1 - a.z0) * px)) + .5) / px + a.z0); e, n = back(u, v)
    if DRAFT: return np.full((*u.shape, 3), (110, 120, 95.)), u, v
    if AWAY:
        try:
            A, b, w, h_ = whole(a, .6 if a is near else 1.2)
            if (A.max(-1) < 3).mean() > .02: raise OSError
        except OSError: return plain(a, u, v, px), u, v
        U = (e / K + tx - b[0]) / (b[2] - b[0]) * w - .5; V = (b[3] - n / K - ty) / (b[3] - b[1]) * h_ - .5; return np.stack([nd.map_coordinates(A[..., k], [V, U], order=1, mode='nearest') for k in range(3)], -1), u, v
    # Asked for in small squares on a fixed grid, so holes near each other share them and the public server is asked once
    m = res / K0; b = a.box(); i0, j0, i1, j1 = [math.floor(q / m / 512) for q in b]; A = np.zeros(((j1 - j0 + 1) * 512, (i1 - i0 + 1) * 512, 3)); jobs = [(i, j) for i in range(i0, i1 + 1) for j in range(j0, j1 + 1)]
    for (i, j), q in zip(jobs, map(lambda t: tile(*t, m), jobs)): A[(j1 - j) * 512:(j1 - j + 1) * 512, (i - i0) * 512:(i - i0 + 1) * 512] = q
    U = (e / K + tx) / m - i0 * 512 - .5; V = (j1 + 1) * 512 - (n / K + ty) / m - .5
    return np.stack([nd.map_coordinates(A[..., k], [V, U], order=1, mode='nearest') for k in range(3)], -1), u, v

pads = []
for q in sys.argv[8:]: la, lo, b = map(float, q.split(',')); px_, pz_ = to(*east(la, lo)); pads.append({'x': round(px_, 1), 'z': round(pz_, 1), 'a': round(math.radians(b) - math.atan2(fe, fn), 2)})

def gain(A, a, px):
    m = nd.binary_erosion(paint(a, px, core(.6)), iterations=1) & (A.mean(-1) > 95); return ROAD / np.median(A[m], 0) if m.sum() > 300 else None
def balance(A, a, px, spare=None):   # evens out the photo's colour and brightness, so a road looks the same grey in any photo
    g = gain(A, a, px); g = spare if g is None else g; g = 1 if g is None else g; return np.clip(A * g, 0, 255)
def summer(A, u, v, wood, a, px):
    # Winter grass made green, keeping where it is thin, worn or lush. Second result: how much pavement (red), woodland floor (green) and bare soil (blue)
    lum = A.mean(-1); s = px / 4; g = lambda M, k: nd.gaussian_filter(M, k * s); grey = g(A[..., 2] - A[..., 0], 1.5); pale = g(lum, 1.2)
    hard = paint(a, px, about) & (pale > 112) & (grey > 4) & (wood < .6) | paint(a, px, core(1.05)); r = max(1, round(4 * s)); hard = nd.binary_opening(nd.binary_closing(hard, iterations=r), iterations=max(1, r - 1)); slab = np.zeros(lum.shape, bool)
    for p, q in [(0, 0)] + [(q['x'], q['z']) for q in pads]: slab |= np.hypot(u - p, v - q) < 3.4   # the game draws its own pads
    if AWAY: slab |= np.hypot(u, v + L) < 3.2   # a path drawn a little off can run under the basket
    hard &= ~slab; hs = g(hard.astype(float), 1.2); dark = nd.binary_dilation(g(lum, .8) < np.median(lum[(wood < .1) & ~hard]) * .74, iterations=max(1, round(3 * s))) & ~hard   # tree shadows: fill them from the grass around
    soft = np.where(hard | slab | dark, np.nan, lum); fill = soft[tuple(nd.distance_transform_edt(np.isnan(soft), return_distances=False, return_indices=True))]
    broad = g(fill, 5); near_grass = tuple(nd.distance_transform_edt(np.isnan(soft), return_distances=False, return_indices=True)); light = np.clip(broad / g(fill, 60), .8, 1.22); warm = g(np.clip(((A[..., 0] - A[..., 1])[near_grass] + WARM) / 20, 0, 1), 5) * (1 - wood); thin = np.clip((g((A[..., 0] - A[..., 1])[near_grass], 3) - np.median((A[..., 0] - A[..., 1])[~np.isnan(soft) & (wood < .1)])) / 9 + .5, 0, 1); thin = thin * thin * (3 - 2 * thin) * (1 - wood); lush, dry, floor = np.array([84, 104, 44.]), np.array([128, 122, 66.]), np.array([74, 72, 44.]); t = np.clip(np.maximum(warm * 1.15 - .1, thin * .62), 0, 1)[..., None]
    base = lush + (dry - lush) * t; base = base + (floor - base) * (wood * .9)[..., None]; road = np.clip(100 + (lum - np.median(lum[hard]) if hard.any() else lum) * .6, 92, 150)[..., None] * np.array([1, .985, .95]); img = base * light[..., None] * (1 - hs[..., None]) + road * hs[..., None]
    return np.clip(img, 0, 255).astype('u1'), np.stack([hs, wood, np.clip(warm * 1.5 - .75, 0, 1)], -1), thin

ROAD, WARM = np.array([124, 129, 138.]), 0; B, U, V = photo(far, .6, 1); usual = gain(B, far, 1)   # a hole with no road close by takes its colours from the wider photo
A, u, v = photo(near, .3, 4); A = balance(A, near, 4, usual); Image.fromarray(A.astype('u1')).save('courses/cache/turned.png'); wood = np.clip((near.at(F, u, v) - 1.5) / 3, 0, 1); img, kinds, thin = summer(A, u, v, wood, near, 4); rub = lambda x, z, rx, rz: np.exp(-((u - x) / rx) ** 2 - ((v - z) / rz) ** 2); kinds[..., 2] = np.maximum(kinds[..., 2], np.clip(rub(0, -2.6, 1.2, 1.5) * .95 + rub(0, 3.2, 1.3, 1.1) * .8 + rub(0, -L, 1.3, 1.3) * 1.05, 0, 1))   # feet wear out the ends of the tee and the ground round the basket
WATER = np.array([62, 78, 80.])
def lake(K, k): K = K.copy(); K[..., 0] = np.maximum(K[..., 0], k); K[..., 1] *= 1 - k; K[..., 2] = np.maximum(K[..., 2] * (K[..., 0] < .3), k); return K   # paved and bare at once means water, see groundMaterial in photo.js
def flood(img, wet, a, px): k = np.clip(nd.gaussian_filter(nd.zoom(wet[:int(a.z1 - a.z0), :int(a.x1 - a.x0)].astype(float), px, order=0), .8 * px / 2 + .3), 0, 1); k = np.pad(k, [(0, max(0, img.shape[0] - k.shape[0])), (0, max(0, img.shape[1] - k.shape[1]))], mode='edge')[:img.shape[0], :img.shape[1], None]; return (img * (1 - k) + WATER * k).astype('u1'), k[..., 0]
if AWAY: img, k_ = flood(img, wet, near, 4); kinds = lake(kinds, k_)
Image.fromarray(img).save(f'{OUT}/near.jpg', quality=88); Image.fromarray((kinds * 255).astype('u1')).save(f'{OUT}/kinds.jpg', quality=88)
B = balance(B, far, 1); fimg, fk, _ = summer(B, U, V, np.clip((far.at(FF, U, V) - 1.5) / 3, 0, 1), far, 1); 
if AWAY: fimg, k_ = flood(fimg, wide_wet, far, 1); fk = lake(fk, k_)
Image.fromarray(fimg).save(f'{OUT}/far.jpg', quality=85); Image.fromarray((fk * 255).astype('u1')).save(f'{OUT}/farkinds.jpg', quality=85)

def evergreen(t, A, a, px):   # still green in a photo taken in December, when the hardwoods are bare
    i, j = int((t['z'] - a.z0) * px), int((t['x'] - a.x0) * px); r = max(1, int(t['R'] * .55 * px)); q = A[max(0, i - r):i + r + 1, max(0, j - r):j + r + 1].reshape(-1, 3)
    if not len(q): return 0
    m = q.mean(0); return float(m[1] - (m[0] + m[2]) / 2), float(m.mean())
for ts, P, a, px in ((trees, A, near, 4), (more, B, far, 1)):
    for t in ts: t['e'] = evergreen(t, P, a, px)
if AWAY:   # a summer photo cannot tell pines from oaks. Then the share is a guess from the part of the country
    leafy = PLAIN or np.median([t['e'][0] for t in trees + more if t['e']] or [0]) > 4; la, lo = TEE; share = .45 if la < 36.2 and lo > -96 else .3 if la > 45 or lo > -76 and la > 41 else .1; roll = np.random.default_rng(5); print('photo', 'summer' if leafy else 'winter')
    if leafy:
        for t in trees + more: t['e'] = (99, 0) if roll.random() < share else (0, 99)
if '--stats' in os.environ.get('CTP', ''): [print(round(t['x']), round(t['z']), round(t['h'], 1), round(t['R'], 1), t['lone'], [round(q, 1) for q in t['e']]) for t in trees if t['lone'] or t['x'] < -30]
def pack(t, detail):
    ever = t['e'][0] > 8.5 and t['e'][1] < 68; hh, R = t['h'], t['R']
    if detail and t['lone'] and hh < 12: hh *= 1.18; R *= 1.2   # grown since the 2018 survey; a guess
    o = {'x': round(t['x'], 1), 'z': round(t['z'], 1), 'h': round(hh, 1), 'low': round(t['low'], 1), 'R': round(R, 2), 'e': int(ever)}
    if detail: o.update(lone=t['lone'], r=round(.07 + hh * .011, 2), mid=round((hh + t['low']) / 2, 1), v=round((hh - t['low']) / 2, 2))
    return o
trees = [pack(t, 1) for t in trees]; more = [pack(t, 0) for t in more]

build = []
for a, A_, px, xs, zs, hs_, close in ((near, A, 4, x, z, h, 1), (far, B, 1, X, Z, H, 0)):
    for t, q in WAYS:
        if 'building' not in t or len(q) < 4: continue
        cx, cz = np.mean(q[:-1], 0); isnear = abs(cx) < SIDE and near.z0 < cz < near.z1
        if isnear != bool(close) or not (a.x0 + 8 < cx < a.x1 - 8 and a.z0 + 8 < cz < a.z1 - 8): continue
        r = max(math.hypot(p - cx, s - cz) for p, s in q); k = (abs(xs - cx) < r) & (abs(zs - cz) < r) & (hs_ > 2); m = Image.new('1', (int(2 * r) + 2,) * 2); ImageDraw.Draw(m).polygon([(p - cx + r, s - cz + r) for p, s in q], fill=1); k[k] = np.array(m)[(zs[k] - cz + r).astype(int), (xs[k] - cx + r).astype(int)]
        if k.sum() < 6: continue
        w = max(1, int(1.5 * px)); i, j = int((cz - a.z0) * px), int((cx - a.x0) * px); build.append({'p': [[round(p, 1), round(s, 1)] for p, s in q[:-1]], 'top': round(float(np.percentile(hs_[k], 97)), 1), 'eave': round(float(np.percentile(hs_[k], 15)), 1), 'c': [int(s) for s in A_[i - w:i + w + 1, j - w:j + w + 1].mean((0, 1))]})
b64 = lambda M: base64.b64encode((M * 100).round().astype('<i2').tobytes()).decode(); kg = np.zeros((near.nz, near.nx), 'u1'); s4 = kinds[::4, ::4]; kg[:s4.shape[0], :s4.shape[1]] = np.where(s4[:near.nz, :near.nx, 0] > .25, 1, np.where(s4[:near.nz, :near.nx, 1] > .5, 2, 0)); kg[nb[:near.nz, :near.nx].nonzero()] = 1
# The finer kinds, as GROUND in flight.js lists them: 3 unmown edges, where the survey finds low growth beside the woods. 4 dry, thin grass and 5 bare soil, from the photo's colour. 6 is gravel, where the map says so
low = (h < 1.3) & (h > -.4) & (c != 6); i, j = (z[low] - near.z0).astype(int), (x[low] - near.x0).astype(int); many, tall = np.zeros((near.nz, near.nx)), np.zeros((near.nz, near.nx)); np.add.at(many, (i, j), 1); np.add.at(tall, (i, j), h[low]); tall = nd.gaussian_filter(tall, 1.6) / (nd.gaussian_filter(many, 1.6) + 1e-6)
blob, nb_ = nd.label(kg == 2); woods = np.isin(blob, 1 + np.flatnonzero(nd.sum(kg == 2, blob, range(1, nb_ + 1)) > 250)); by = nd.distance_transform_edt(~woods); thin = nd.gaussian_filter(thin, 4)[::4, ::4][:near.nz, :near.nx]; fit = lambda M: np.pad(M, [(0, near.nz - M.shape[0]), (0, near.nx - M.shape[1])], mode='edge')
stones = lambda D, t, q, res: t.get('surface') in ('gravel', 'fine_gravel', 'pebblestone') and ('highway' in t and D.line(q, fill=1, width=round(wide(t) * res)) or len(q) > 2 and 'highway' not in t and D.polygon(q, fill=1))
grass = kg == 0; kg[grass & (fit(thin) > .55)] = 4; kg[grass & (fit(s4[:near.nz, :near.nx, 2]) > .3)] = 5; kg[grass & ((by < 3.5) | (by < 9) & (tall > .05))] = 3; kg[lane & (kg != 1)] = 5; kg[(kg == 1) & fit(paint(near, 1, stones))[:near.nz, :near.nx]] = 6; 
if AWAY: kg[wet[:near.nz, :near.nx] if wet.shape[0] >= near.nz else np.pad(wet, [(0, near.nz - wet.shape[0]), (0, near.nx - wet.shape[1])])] = 7   # water: out of bounds
print('ground', dict(zip(*np.unique(kg, return_counts=True))))
json.dump({**({'lake': 1} if AWAY and max(float(np.minimum(kinds[..., 0], kinds[..., 2]).max()), float(np.minimum(fk[..., 0], fk[..., 2]).max())) > .6 else {}), 'id': ID, 'name': NAME, 'L': round(L, 2), 'side': SIDE, 'z0': round(near.z0, 2), 'nx': near.nx, 'nz': near.nz, 'mound': MOUND, 'ground': b64(G), 'kind': base64.b64encode(kg.tobytes()).decode(), 'trees': trees, 'buildings': build, 'pads': pads, 'north': round(math.atan2(fe, fn), 3), 'far': {'r': FAR, 'cell': CELL, 'z0': round(far.z0, 2), 'n': far.nx, 'ground': b64(W), 'trees': [[t[k] for k in ('x', 'z', 'h', 'low', 'R', 'e')] for t in more]}}, open(f'{OUT}/hole.json', 'w'))
print(len(trees), 'trees close by,', sum(t['e'] for t in trees), 'evergreen;', len(more), 'further out,', sum(t['e'] for t in more), 'evergreen;', len(build), 'buildings'); print('%.0f ft, pin %.1f ft from the tee' % (L * 3.2808, (float(near.at(G, [0], [-L])[0]) + MOUND) * 3.2808), {f: os.path.getsize(f'{OUT}/{f}') // 1024 for f in os.listdir(OUT)}, 'KB')

if AWAY:   # what the course is called, and anything that would make this a poor hole
    here = [(t, q) for t, q in WAYS if t.get('name') and len(q) > 3]; inside = lambda q: sum((q[i - 1][1] > 0) != (q[i][1] > 0) and 0 < (q[i][0] - q[i - 1][0]) * -q[i - 1][1] / (q[i][1] - q[i - 1][1]) + q[i - 1][0] for i in range(len(q))) % 2; course = next((t['name'] for t, q in here if t.get('leisure') == 'disc_golf_course' and inside(q)), None) or next((k.get('v') for n in osm.findall('node') for k in n.findall('tag') if k.get('k') == 'name' and any(q.get('v') == 'disc_golf_course' for q in n.findall('tag'))), None); park = next((t['name'] for t, q in sorted(here, key=lambda w: len(w[1])) if t.get('leisure') in ('park', 'recreation_ground', 'nature_reserve', 'golf_course') and inside(q)), None); school = next((t['name'] for t, q in here if t.get('amenity') in ('school', 'college', 'university') and inside(q)), None)
    line = [(int(-L * k / 60 - near.z0), int(SIDE)) for k in range(61)]; strip = np.array([kg[i, j - 6:j + 7] for i, j in line]); rise = (float(near.at(G, [0], [-L])[0])) * 3.2808; bad = []
    if (strip == 7).mean() > .25: bad.append('mostly over water')
    if 7 in kg[line[-1][0] - 7:line[-1][0] + 8, 78:93] or 7 in kg[line[0][0] - 3:line[0][0] + 4, 82:89]: bad.append('water at the tee or pin')
    if 1 in kg[line[-1][0] - 1:line[-1][0] + 2, 84:87]: bad.append('pin on pavement')
    if (strip == 1).mean() > .3: bad.append('mostly over pavement')
    if any(-L - 4 < p[1] < 4 and abs(p[0]) < 3 for b in build for p in b['p']) or any(math.hypot(b['p'][0][0], b['p'][0][1] + q) < 9 for b in build for q in (0, L)): bad.append('building in the way')
    if abs(rise) > 45: bad.append('too steep')
    if any(t.get('access') == 'private' and t.get('leisure') and inside(q) for t, q in WAYS): bad.append('private')
    json.dump({'course': course, 'park': park, 'school': school, 'survey': name_, 'points': round(dense, 1), 'feet': round(L * 3.28084), 'rise': round(rise), 'water': round(float((kg == 7).mean()), 3), 'trees': len(trees), 'bad': bad, 'photo': not PLAIN, 'green': round(float(np.median(A[..., 1] - A[..., 0])), 1)}, open(f'{OUT}/meta.json', 'w')); print('META', course, '|', park, '|', bad)
