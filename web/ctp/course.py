# Rebuilds a real hole from public data: USGS LiDAR (ground, tree positions and heights), a Tennessee state aerial photo
# (colours, roads) and OpenStreetMap (buildings). Needs: pip install numpy scipy scikit-image pillow laspy lazrs pyproj
#   python3 course.py id "Name" teeLat teeLon pinLat pinLon [mound height in m] [other pads as lat,lon,bearing ...]
# Writes courses/<id>.js, which holds everything including the photo. Downloads are kept in courses/cache. Git ignores all of courses/.
import base64, concurrent.futures as cf, io, json, math, os, sys, urllib.request, xml.etree.ElementTree as ET
import laspy, numpy as np
from PIL import Image, ImageDraw
from pyproj import Transformer
from scipy import ndimage as nd
from skimage.segmentation import watershed
os.chdir(os.path.dirname(os.path.abspath(__file__))); os.makedirs('courses/cache', exist_ok=True)
ID, NAME = sys.argv[1:3]; TEE, PIN = [tuple(map(float, sys.argv[i:i + 2])) for i in (3, 5)]; MOUND = float(sys.argv[7]) if len(sys.argv) > 7 else 0
EPT = 'https://s3-us-west-2.amazonaws.com/usgs-lidar-public/USGS_LPC_TN_Middle_B2_2018_LAS_2019/'
PHOTO = 'https://tnmap.tn.gov/arcgis/rest/services/BASEMAPS/IMAGERY_WEB_MERCATOR/MapServer/tile/'
SIDE, BACK, PAST = 85, 60, 75   # metres kept to each side, behind the tee and past the pin
T = Transformer.from_crs(4326, 3857, always_xy=True); K = math.cos(math.radians(TEE[0]))   # Web Mercator stretches by 1/K
tx, ty = T.transform(TEE[1], TEE[0]); east = lambda la, lo: ((T.transform(lo, la)[0] - tx) * K, (T.transform(lo, la)[1] - ty) * K)
pe, pn = east(*PIN); L = math.hypot(pe, pn); fe, fn = pe / L, pn / L
to = lambda e, n: (e * fn - n * fe, -(e * fe + n * fn))          # metres east and north of the tee -> game x, z
back = lambda x, z: (x * fn - z * fe, -x * fe - z * fn)
Z0, Z1 = -L - PAST, BACK; corners = [back(x, z) for x in (-SIDE, SIDE) for z in (Z0, Z1)]
box = [f(c[i] for c in corners) / K + (tx, ty)[i] for f in (min, max) for i in (0, 1)]

def get(url):
    f = 'courses/cache/' + url.split('//')[1].replace('/', '_').replace('?', '_')
    if os.path.exists(f): return open(f, 'rb').read()
    for k in range(4):
        try: b = urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'ctp-prototype'}), timeout=60).read(); open(f, 'wb').write(b); return b
        except Exception as e: err = e
    raise err

def lidar():
    b = json.loads(get(EPT + 'ept.json'))['bounds']; keep, todo = [], ['0-0-0-0']
    def hit(k): d, x, y, _ = map(int, k.split('-')); s = (b[3] - b[0]) / 2 ** d; return b[0] + x * s < box[2] and b[0] + (x + 1) * s > box[0] and b[1] + y * s < box[3] and b[1] + (y + 1) * s > box[1]
    with cf.ThreadPoolExecutor(12) as ex:
        while todo:
            new = []
            for h in ex.map(lambda k: json.loads(get(f'{EPT}ept-hierarchy/{k}.json')), todo):
                for k, v in h.items():
                    if hit(k): (new if v == -1 else keep).append(k)
            todo = new
        def read(k): a = laspy.read(io.BytesIO(get(f'{EPT}ept-data/{k}.laz'))); return np.c_[np.array(a.x), np.array(a.y), np.array(a.z), np.array(a.classification)]
        P = np.concatenate(list(ex.map(read, keep)))
    x, z = to((P[:, 0] - tx) * K, (P[:, 1] - ty) * K); m = (abs(x) < SIDE) & (z > Z0) & (z < Z1) & (P[:, 3] != 7); return x[m], z[m], P[m, 2], P[m, 3]
x, z, y, cls = lidar(); print(len(x), 'LiDAR points')

# Ground on a 1 m grid
nx, nz = 2 * SIDE + 1, int(Z1 - Z0) + 1; i, j = np.clip((z - Z0).round().astype(int), 0, nz - 1), np.clip((x + SIDE).round().astype(int), 0, nx - 1); g = cls == 2
s, c = np.zeros((nz, nx)), np.zeros((nz, nx)); np.add.at(s, (i[g], j[g]), y[g]); np.add.at(c, (i[g], j[g]), 1)
G = np.where(c > 0, s / np.maximum(c, 1), np.nan); G = G[tuple(nd.distance_transform_edt(np.isnan(G), return_distances=False, return_indices=True))]; G = nd.gaussian_filter(G, .9)
at = lambda A, X, Z, o=1: nd.map_coordinates(A, [np.asarray(Z) - Z0, np.asarray(X) + SIDE], order=o, mode='nearest'); zero = float(at(G, [0], [0])[0]); G -= zero; h = y - zero - at(G, x, z)

# Buildings
osm = ET.fromstring(get('https://api.openstreetmap.org/api/0.6/map?bbox=%.5f,%.5f,%.5f,%.5f' % (TEE[1] - .004, TEE[0] - .004, TEE[1] + .004, TEE[0] + .003))); N = {n.get('id'): (float(n.get('lat')), float(n.get('lon'))) for n in osm.findall('node')}
mask = Image.new('1', (nx, nz)); draw = ImageDraw.Draw(mask); houses = []
for w in osm.findall('way'):
    if not any(t.get('k') == 'building' for t in w.findall('tag')): continue
    q = [to(*east(*N[r.get('ref')])) for r in w.findall('nd')]; draw.polygon([(a + SIDE, b - Z0) for a, b in q], fill=1)
    if any(abs(a) < SIDE and Z0 < b < Z1 for a, b in q): houses.append(q)
built = nd.binary_dilation(np.array(mask), iterations=3); inside = built[i, j]; out = []
for q in houses:
    m = Image.new('1', (nx, nz)); ImageDraw.Draw(m).polygon([(a + SIDE, b - Z0) for a, b in q], fill=1); m = np.array(m)[i, j] & (h > 2)
    if m.sum() > 30: out.append({'p': [[round(a, 1), round(b, 1)] for a, b in q[:-1]], 'h': round(float(np.percentile(h[m], 75)), 1)})

# Trees: split the canopy into rounded clumps at its high points
R2 = 2; H = np.zeros((nz * R2, nx * R2)); veg = (h > 1.8) & (h < 38) & (cls != 6) & ~inside; ii, jj = np.clip(((z - Z0) * R2).astype(int), 0, nz * R2 - 1), np.clip(((x + SIDE) * R2).astype(int), 0, nx * R2 - 1); np.maximum.at(H, (ii[veg], jj[veg]), h[veg])
H = nd.grey_closing(H, 5); F = nd.gaussian_filter(H, 1.8); can = nd.binary_opening(F > 1.7, iterations=2); foot = np.hypot(*np.mgrid[-7:8, -7:8]) <= 7
tops, count = nd.label((nd.maximum_filter(F, footprint=foot) == F) & can); lab = watershed(-F, tops, mask=can); whole, nw = nd.label(can); trees = []; vl = lab[ii, jj]; area = nd.sum(can, whole, range(1, nw + 1)) / R2 ** 2
stems = {k + 1: nd.center_of_mass(whole == k + 1) for k in range(nw) if 12 < area[k] < 480}
for k in range(1, count + 1):
    m = lab == k; n = m.sum() / R2 ** 2
    if n < 5: continue
    cz, cx = nd.center_of_mass(m); X, Z = cx / R2 - SIDE, cz / R2 + Z0; hs = h[veg & (vl == k)]
    if len(hs) < 4: continue
    top = float(np.percentile(hs, 98)); low = max(1.3, min(top * .55, float(np.percentile(hs, 6)))); wk = int(whole[m][0]); lone = wk in stems; r = min(5.5, math.sqrt(n / math.pi) * 1.08)
    t = {'x': round(X, 1), 'z': round(Z, 1), 'h': round(top, 1), 'mid': round((top + low) / 2, 1), 'R': round(r, 2), 'v': round((top - low) / 2, 2)}
    if not lone: t['r'] = round(.09 + top * .011, 2)
    trees.append(t)
for k, (cz, cx) in stems.items():   # one trunk for each tree that stands alone, under all of its clumps
    X, Z = cx / R2 - SIDE, cz / R2 + Z0; top = float(H[whole == k].max()); trees.append({'x': round(X, 1), 'z': round(Z, 1), 'h': round(top * .62, 1), 'mid': round(top * .6, 1), 'R': 0, 'v': 1, 'r': round(.14 + top * .02, 2)})
print(len(trees), 'tree parts,', len(stems), 'lone trees,', len(out), 'buildings')

# Photo, turned to face the hole. Winter grass is regreened and tree shadows are evened out; roads keep their own colour
zoom = 19; px = 4; size = 2 ** zoom * 256; mx = lambda e, n: (((e / K + tx) / 40075016.686 + .5) * size, (.5 - (n / K + ty) / 40075016.686) * size)
u, v = np.meshgrid(np.arange(2 * SIDE * px) / px - SIDE, np.arange(int((Z1 - Z0) * px)) / px + Z0); U, V = mx(*back(u, v)); X0, Y0, X1, Y1 = int(U.min() // 256), int(V.min() // 256), int(U.max() // 256), int(V.max() // 256)
big = Image.new('RGB', ((X1 - X0 + 1) * 256, (Y1 - Y0 + 1) * 256)); cells = [(a, b) for a in range(X0, X1 + 1) for b in range(Y0, Y1 + 1)]
with cf.ThreadPoolExecutor(8) as ex:
    for (a, b), d in zip(cells, ex.map(lambda q: get(f'{PHOTO}{zoom}/{q[1]}/{q[0]}'), cells)): big.paste(Image.open(io.BytesIO(d)).convert('RGB'), ((a - X0) * 256, (b - Y0) * 256))
A = np.asarray(big).astype(float); A = np.stack([nd.map_coordinates(A[..., k], [V - Y0 * 256, U - X0 * 256], order=1) for k in range(3)], -1); Image.fromarray(A.astype('uint8')).save('courses/cache/turned.png')
lum = A.mean(-1); wood = np.clip(at(nd.zoom(F, .5, order=1), u, v) / 4, 0, 1); 
ways = Image.new('1', lum.shape[::-1]); core = Image.new('1', lum.shape[::-1]); dw, dc = ImageDraw.Draw(ways), ImageDraw.Draw(core)
for w in osm.findall('way'):   # the map says where pavement is, the photo says exactly how wide
    t = {k.get('k'): k.get('v') for k in w.findall('tag')}; q = [((a + SIDE) * px, (b - Z0) * px) for a, b in (to(*east(*N[r.get('ref')])) for r in w.findall('nd'))]
    if t.get('amenity') == 'parking' and len(q) > 2: dw.polygon(q, fill=1)
    if 'highway' in t:
        m = 2.4 if t['highway'] in ('footway', 'cycleway', 'path') else 3.5 if t.get('service') else 6.5
        for D, wide in ((dw, m + 3), (dc, m * .75)): D.line(q, fill=1, width=round(wide * px), joint='curve')
grey = nd.gaussian_filter(A[..., 2] - A[..., 0], 1.5); pale = nd.gaussian_filter(lum, 1.2); hard = np.array(ways) & (pale > 112) & (grey > 4) & (wood < .6) | np.array(core); hard = nd.binary_opening(nd.binary_closing(hard, iterations=4), iterations=3)
pads = []
for a in sys.argv[8:]: la, lo, b = map(float, a.split(',')); X, Z = to(*east(la, lo)); pads.append({'x': round(X, 1), 'z': round(Z, 1), 'a': round(math.radians(b) - math.atan2(fe, fn), 2)})
slab = np.zeros(lum.shape, bool)   # the game draws its own tee pads, so take them out of the photo
for X, Z in [(0, 0)] + [(q['x'], q['z']) for q in pads]: slab |= np.hypot(u - X, v - Z) < 3.4
hard &= ~slab; hs = nd.gaussian_filter(hard.astype(float), 1.5)[..., None]
soft = np.where(hard | slab, np.nan, lum); fill = soft[tuple(nd.distance_transform_edt(np.isnan(soft), return_distances=False, return_indices=True))]; detail = np.clip(fill / nd.gaussian_filter(fill, 22), .72, 1.3)
warm = nd.gaussian_filter(np.clip((A[..., 0] - A[..., 1] + 7) / 20, 0, 1), 3) * (1 - wood); grass = np.array([128, 168, 74.]); dirt = np.array([176, 152, 104.]); floor = np.array([98, 112, 62.])
base = grass + (dirt - grass) * np.clip(warm * 1.1 - .15, 0, .9)[..., None]; base = base + (floor - base) * (wood * .85)[..., None]; road = np.clip(A * 1.12, 0, 235) * np.array([1.02, 1, .95])
img = base * detail[..., None] ** .8 * (1 - hs) + road * hs; Image.fromarray(np.clip(img, 0, 255).astype('uint8')).save(photo := io.BytesIO(), 'JPEG', quality=84)
kind = np.zeros((nz, nx), 'uint8'); kind[at(nd.gaussian_filter(wood[::px, ::px], 1), *np.meshgrid(np.arange(nx) - SIDE, np.arange(nz) + Z0)) > .5] = 2; hm = nd.zoom(hs[..., 0], 1 / px, order=1); kind[:hm.shape[0], :hm.shape[1]][hm[:nz, :nx] > .25] = 1; kind[built] = 1

open(f'courses/{ID}.js', 'w').write('export default ' + json.dumps({'id': ID, 'name': NAME, 'L': round(L, 2), 'side': SIDE, 'z0': round(Z0, 2), 'nx': nx, 'nz': nz, 'mound': MOUND, 'ground': base64.b64encode((G * 100).round().astype('<i2').tobytes()).decode(), 'kind': base64.b64encode(kind.tobytes()).decode(), 'trees': trees, 'buildings': out, 'pads': pads, 'north': round(math.atan2(fe, fn), 3), 'image': 'data:image/jpeg;base64,' + base64.b64encode(photo.getvalue()).decode()}) + ';\n')
print('%.0f ft, pin %.1f ft above the tee' % (L * 3.2808, (float(at(G, [0], [-L])[0]) + MOUND) * 3.2808), os.path.getsize(f'courses/{ID}.js') // 1024, 'KB')
