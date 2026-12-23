# Packs the tree pictures from trees.py, the sky and the scanned ground textures into look/ for the game.
#   python3 pack.py <trees.py output> <sky.hdr> <textures folder>        Needs: pip install numpy pillow scipy OpenEXR
import base64, json, math, os, sys
import numpy as np, OpenEXR
from PIL import Image
from scipy import ndimage as nd
RAW, SKY, TEX = [os.path.abspath(a) for a in sys.argv[1:4]]; os.chdir(os.path.dirname(os.path.abspath(__file__))); os.makedirs('look', exist_ok=True)
srgb = lambda x: np.where(x <= .0031308, x * 12.92, 1.055 * np.maximum(x, 1e-9) ** (1 / 2.4) - .055); lin = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4); byte = lambda x: (np.clip(x, 0, 1) * 255 + .5).astype('u1')
def exr(p):
    with OpenEXR.File(p) as f: c = f.channels(); return np.array(c['RGBA'].pixels if 'RGBA' in c else np.stack([c[k].pixels for k in 'RGBA'], -1), 'f4')
out = {'trees': {}}

# Trees: 12 sides on one sheet, 4 across. Colours are real light levels divided by 'gain'
names = sorted(f[:-5] for f in os.listdir(RAW) if f.endswith('.json')); tile = 512; shade = Image.new('L', (4 * tile, 2 * tile))
for n, name in enumerate(names):
    info = json.load(open(f'{RAW}/{name}.json')); ims = [exr(f'{RAW}/{name}_{v:02d}.exr') for v in range(12)]; ims = [np.stack([np.asarray(Image.fromarray(a[..., k]).resize((tile, tile), Image.LANCZOS)) for k in range(4)], -1) for a in ims]
    lit = np.concatenate([(a[..., :3] / np.maximum(a[..., 3:], .05))[a[..., 3] > .8].ravel() for a in ims]); gain = float(np.percentile(lit, 99.7)); sheet = np.zeros((3 * tile, 4 * tile, 4), 'u1')
    for v, a in enumerate(ims):
        al = np.clip(a[..., 3], 0, 1); c = a[..., :3] / np.maximum(al, .02)[..., None]; idx = nd.distance_transform_edt(al < .35, return_distances=False, return_indices=True); c = c[tuple(idx)]   # colour carried past the edge, so no dark outline
        sheet[v // 4 * tile:(v // 4 + 1) * tile, v % 4 * tile:(v % 4 + 1) * tile] = np.dstack([byte(srgb(np.maximum(c, 0) / gain)), byte(al)])
    if name != 'small': sheet = np.vstack([np.hstack([np.dstack([np.asarray(Image.fromarray(sheet[y * tile:(y + 1) * tile, x * tile:(x + 1) * tile, k]).resize((384, 384), Image.LANCZOS)) for k in range(4)]) for x in range(4)]) for y in range(3)])   # only seen from afar: near.py makes the close ones
    Image.fromarray(sheet).save(f'look/{name}.webp', quality=84, alpha_quality=90, method=5, exact=True); s = exr(f'{RAW}/{name}_sun.exr')[..., 3]; shade.paste(Image.fromarray(byte(s)), (n % 4 * tile, n // 4 * tile))
    out['trees'][name] = {'size': info['size'], 'tall': info['tall'], 'wide': info['wide'], 'gain': gain, 'slot': n}; el, sun = info['el'], info['sun']
shade.save('look/shade.png', optimize=True); out['sun'] = [sun[0], sun[2], -sun[1]]

# Sky, turned so its sun stands where trees.py put it. The sun itself becomes a separate light of the same strength
import subprocess
def hdr(p):   # Radiance file reader
    b = open(p, 'rb').read(); i = b.index(b'\n\n') + 2; j = b.index(b'\n', i); q = b[i:j].split(); h, w = int(q[1]), int(q[3]); d = np.frombuffer(b, 'u1', offset=j + 1); img = np.zeros((h, w, 4), 'u1'); p = 0
    for y in range(h):
        assert d[p] == 2 and d[p + 1] == 2; p += 4
        for c in range(4):
            x = 0
            while x < w:
                n = int(d[p]); p += 1
                if n > 128: img[y, x:x + n - 128, c] = d[p]; p += 1; x += n - 128
                else: img[y, x:x + n, c] = d[p:p + n]; p += n; x += n
    return img[..., :3].astype('f4') * np.ldexp(1., img[..., 3].astype(int) - 136)[..., None].astype('f4')
A = hdr(SKY); h, w = A.shape[:2]; y, x = np.unravel_index(A.sum(-1).argmax(), (h, w)); theta = math.atan2(sun[1], sun[0]); A = np.roll(A, round(w * (.5 - theta / 2 / math.pi)) - x, 1); x = round(w * (.5 - theta / 2 / math.pi)) % w
lat = (.5 - (np.arange(h) + .5) / h) * math.pi; lon = (np.arange(w) + .5) / w * 2 * math.pi; area = (math.pi / h) * (2 * math.pi / w) * np.cos(lat)[:, None]; sl, so = lat[y], lon[x]; ang = np.arccos(np.clip(np.sin(lat)[:, None] * math.sin(sl) + np.cos(lat)[:, None] * math.cos(sl) * np.cos(lon - so)[None], -1, 1)); ring = np.median(A[(ang > .05) & (ang < .07)], 0); disc = ang < .05
power = ((np.maximum(A - ring, 0) * area[..., None])[disc]).sum(0); B = A.copy(); B[disc] = np.minimum(B[disc], ring); up = lat > 0; sky_e = (B[up] * area[up][..., None] * np.sin(lat[up])[:, None, None]).sum((0, 1)); total = sky_e + power * math.sin(sl)
B[~up] = np.array([.055, .072, .024]) * total / math.pi   # light bounced off the grass
out['power'] = [float(p) for p in power]; print('sun', power.round(2), 'sky', sky_e.round(2), 'sun height', round(math.degrees(sl)))
small = B.reshape(128, h // 128, 256, w // 256, 3).mean((1, 3)); json.dump(base64.b64encode(np.dstack([small, np.ones((128, 256))]).astype('<f2')[::-1].tobytes()).decode(), open('look/light.json', 'w'))
top = A[:h // 2 + h // 64]; g = float(np.percentile(top.max(-1), 98.5)); out['skyGain'] = g; out['skyRows'] = top.shape[0] / h; Image.fromarray(byte(srgb(top / g))).save('look/sky.jpg', quality=88)

# Ground: brightness is evened out so the aerial photo sets the colour and these add the detail
def flat(src, dst, size=1024):
    a = lin(np.asarray(Image.open(src).convert('RGB').resize((size, size), Image.LANCZOS)) / 255.); b = np.stack([nd.gaussian_filter(a[..., k], size / 9, mode='wrap') for k in range(3)], -1); a = a / b * .22; Image.fromarray(byte(srgb(a))).save(dst, quality=86)
def find(*k): return next(os.path.join(r, f) for r, _, fs in os.walk(TEX) for f in sorted(fs) if all(q.lower() in (r + '/' + f).lower() for q in k))
for name, key in (('grass', 'Grass004'), ('road', 'asphalt_04'), ('floor', 'forest_leaves_03'), ('pad', 'Concrete048')):
    flat(find(key, 'color.jpg') if key[0].isupper() else find(key, 'diff'), f'look/{name}.jpg'); Image.open(find(key, 'normalgl') if key[0].isupper() else find(key, 'nor_gl')).convert('RGB').resize((1024, 1024), Image.LANCZOS).save(f'look/{name}_n.jpg', quality=84)
json.dump(out, open('look/look.json', 'w')); print({k: (round(v['gain'], 3), round(v['size'], 1)) for k, v in out['trees'].items()}); print(sum(os.path.getsize('look/' + f) for f in os.listdir('look')) // 1024, 'KB')
