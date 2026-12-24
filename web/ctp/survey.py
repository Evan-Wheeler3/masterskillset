# Finds the best LiDAR survey for a place, and whether its heights are in feet or metres. Used by course.py for places outside Crockett Park.
# The surveys are the USGS ones on Amazon's open data store. The check on heights uses the public Terrain Tiles there, which are in metres
import concurrent.futures as cf, io, json, math, os, re, urllib.parse, urllib.request
import numpy as np
from PIL import Image
S3 = 'https://s3-us-west-2.amazonaws.com/usgs-lidar-public/'; LIST = 'courses/cache/surveys.json'
def read(url):
    for k in range(4):
        try: return urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'ctp-prototype'}), timeout=45).read()
        except urllib.error.HTTPError as e:
            if e.code == 404: raise
            err = e
        except Exception as e: err = e
    raise err
def surveys():
    if os.path.exists(LIST): return json.load(open(LIST))
    names, tok = [], ''
    while tok is not None:
        t = read(S3 + '?list-type=2&delimiter=/' + (tok and '&continuation-token=' + urllib.parse.quote(tok))).decode(); names += re.findall(r'<Prefix>([^<]+)/</Prefix>', t); m = re.search(r'<NextContinuationToken>([^<]+)', t); tok = m and m[1]
    def one(p):
        try: return p, json.loads(read(f'{S3}{p}/ept.json'))['boundsConforming']
        except Exception: return None
    with cf.ThreadPoolExecutor(24) as ex: out = [r for r in ex.map(one, names) if r]
    json.dump(out, open(LIST, 'w')); return out
def year(name): y = [int(q) for q in re.findall(r'(?<!\d)(20[012]\d)(?!\d)', name)] + [2000 + int(q) for q in re.findall(r'_[A-F](\d\d)(?:_|$)', name)]; return max(y, default=2005)
def depth(name, x, y, r=40):   # points a square metre around a place in Web Mercator, from the survey's own index
    e = json.loads(read(f'{S3}{name}/ept.json')); b = e['bounds']; n = 0; todo = ['0-0-0-0']; seen = {}
    def near(k): d, i, j, _ = map(int, k.split('-')); s = (b[3] - b[0]) / 2 ** d; return b[0] + i * s < x + r and b[0] + (i + 1) * s > x - r and b[1] + j * s < y + r and b[1] + (j + 1) * s > y - r
    while todo:
        h = json.loads(read(f'{S3}{name}/ept-hierarchy/{todo.pop()}.json'))
        for k, v in h.items():
            if near(k):
                if v == -1: todo.append(k)
                else: seen[k] = v
    for k, v in seen.items(): s = (b[3] - b[0]) / 2 ** int(k.split('-')[0]); n += v * min(1, (2 * r / s) ** 2)
    return n / (2 * r) ** 2
def best(x, y):
    # the newest survey that is really there and dense enough. Newer ones matter: trees grow
    c = sorted([p for p, b in surveys() if b[0] < x < b[3] and b[1] < y < b[4]], key=year, reverse=True); ok = []
    for p in c[:9]:
        try: d = depth(p, x, y)
        except Exception: continue
        if d > 1.6: ok.append((year(p) + min(d, 8) * .6, p, d))
        if len(ok) == 3: break
    return max(ok)[1:] if ok else (None, 0)
def metres(x, y, z):   # 1 if heights z at Web Mercator x, y are in metres, .3048 if in feet
    W = 20037508.342789; n = 2 ** 13; u, v = (x + W) / (2 * W) * n, (W - y) / (2 * W) * n; T = {}
    for i, j in {(int(a), int(b)) for a, b in zip(u, v)}: A = np.asarray(Image.open(io.BytesIO(read(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/13/{i}/{j}.png'))).convert('RGB')).astype(float); T[i, j] = A[..., 0] * 256 + A[..., 1] + A[..., 2] / 256 - 32768
    t = np.array([T[int(a), int(b)][int(b % 1 * 256), int(a % 1 * 256)] for a, b in zip(u, v)]); off = {k: float(np.median(np.abs(z * k - t))) for k in (1, .3048)}; k = min(off, key=off.get); return k, off
