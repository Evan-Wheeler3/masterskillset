"""Photos for build.py, cut into a pyramid of 512 px tiles: USGS NAIP from the air (public domain) near the city, and
Sentinel-2 from space (Copernicus, 10 m) for the country around it.
The NAIP server is slow and drops requests when it is busy, so every piece is small, few run at once, failures wait and
try again, and everything is kept in web/jet/downloads. Coarse pieces are made from finer ones where those exist."""
import io, math, os, time, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image

SIZE = 49152                      # the map is a square of this many metres
TILE = 512
URL = 'https://imagery.nationalmap.gov/arcgis/rest/services/{}/ImageServer/exportImage?'
TWINS = 'USGSNAIPPlus', 'USGSNAIPImagery'      # the same pictures behind two doors; a failed request tries the other one
span = lambda level: SIZE / 2 ** level

def wanted(city):
    """Every tile of the pyramid as (level, column, row); row 0 is the north edge."""
    out = {(l, x, y) for l in range(5) for x in range(2 ** l) for y in range(2 ** l)}
    for d in city['detail']:
        for l in range(5, d['level'] + 1):
            s = span(l); f = lambda v: min(max(v, 0), SIZE - 1)
            x0, x1 = (int(f(d['at'][0] + SIZE / 2 + k * (d['half'] - .5)) // s) for k in (-1, 1))
            y0, y1 = (int(f(SIZE / 2 - d['at'][1] + k * (d['half'] - .5)) // s) for k in (-1, 1))
            # whole families of four, so that a parent tile is either split completely or not at all
            for x in range(x0 & ~1, (x1 | 1) + 1):
                for y in range(y0 & ~1, (y1 | 1) + 1): out.add((l, x, y))
    return out

def piece(job):
    """One 1024 px request covers a family of four tiles. Saves colour and near-infrared."""
    folder, epsg, cx, cy, l, x, y = job
    name = folder / f'{l}_{x}_{y}'
    if (folder / f'{name.name}.jpg').exists() and (folder / f'{name.name}n.jpg').exists(): return 0
    s = 2 * span(l); w = cx - SIZE / 2 + x * s; n = cy + SIZE / 2 - y * s
    q = dict(bbox=f'{w},{n - s},{w + s},{n}', bboxSR=epsg, imageSR=epsg, size='1024,1024', format='tiff', f='image', interpolation='RSP_BilinearInterpolation')
    for k in range(60):
        try:
            with urllib.request.urlopen(URL.format(TWINS[k % 2]) + urllib.parse.urlencode(q), timeout=75) as r: im = Image.open(io.BytesIO(r.read())); im.load()
            a = np.asarray(im)
            if a.shape != (1024, 1024, 4): raise ValueError(a.shape)
            Image.fromarray(a[..., 3]).save(folder / f'{name.name}n.jpg', quality=85)
            tmp = folder / f'{name.name}.tmp'; Image.fromarray(a[..., :3]).save(tmp, 'JPEG', quality=95, subsampling=0); os.replace(tmp, folder / f'{name.name}.jpg')
            return 1
        except Exception as e:
            err = e; time.sleep(min(15, 2 + k))
    print('gave up', name.name, err, flush=True); return -1

def children(l, x, y): return [(l + 1, 2 * x + i, 2 * y + j) for j in (0, 1) for i in (0, 1)]
def pieces(city):
    """The families of tiles to download, and those that build.py can shrink from finer ones."""
    fam = {(l, x // 2, y // 2) for l, x, y in wanted(city) if l >= 5}
    made = {f for f in fam if all(c in fam for c in children(*f))}
    return sorted(fam - made, key=lambda j: ({7: 0, 6: 1, 5: 2, 8: 3}[j[0]], math.hypot(*((v + .5) * 2 * span(j[0]) - SIZE / 2 for v in j[1:])))), sorted(made, reverse=True)

def download(folder, epsg, cx, cy, city, threads=4):
    folder.mkdir(parents=True, exist_ok=True); jobs, made = pieces(city); t = time.time(); done = bad = 0
    with ThreadPoolExecutor(threads) as ex:
        for r in ex.map(piece, [(folder, epsg, cx, cy, *j) for j in jobs]):
            done += 1; bad += r < 0
            if r and done % 10 == 0: print(f'photos {done}/{len(jobs)}, {time.time() - t:.0f} s', flush=True)
    if bad: print(f'{bad} photos are missing: run it again')

def have(folder, city): return {f for f in pieces(city)[0] if (folder / f'{f[0]}_{f[1]}_{f[2]}.jpg').exists()}

def satellite(folder, scenes, cx, cy):
    """The whole square at 6 m per pixel from cloud-free Sentinel-2 scenes, named in cities.json."""
    import rasterio
    from rasterio.enums import Resampling
    from rasterio.windows import from_bounds
    f = folder / 'satellite.png'
    if not f.exists():
        folder.mkdir(parents=True, exist_ok=True); n = 8192; out = np.zeros((n, n, 3), np.uint8); b = (cx - SIZE / 2, cy - SIZE / 2, cx + SIZE / 2, cy + SIZE / 2)
        for s in scenes:
            _, t, d, *_ = s.split('_'); url = f'https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/{int(t[:2])}/{t[2]}/{t[3:]}/{d[:4]}/{int(d[4:6])}/{s}/TCI.tif'
            with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR', CURL_CA_BUNDLE=os.environ.get('SSL_CERT_FILE', '')), rasterio.open(url) as r:
                a = r.read((1, 2, 3), window=from_bounds(*b, r.transform), boundless=True, fill_value=0, out_shape=(3, n, n), resampling=Resampling.cubic).transpose(1, 2, 0)
            gap = (out.max(-1) == 0) & (a.max(-1) > 0); out[gap] = a[gap]; print('satellite', s, f'{(out.max(-1) > 0).mean():.0%} covered', flush=True)
        Image.fromarray(out).save(f)
    return np.asarray(Image.open(f))
