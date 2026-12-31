"""Packs the scanned materials into one tall picture each for colour and for relief. Usage: pack.py <folder with downloads> <out folder>"""
import sys, numpy as np
from PIL import Image
from hangar import PROPS
src, out = sys.argv[1:3]; S = 1024
def pic(p, size=S, mode='RGB'): return np.asarray(Image.open(p).convert(mode).resize((size, size), Image.LANCZOS), np.float32) / 255
def even(a, mid=.735, keep=.12, gain=1.):  # neutral grey with its own wear, so that a tint decides the colour
    g = a.mean(2); g = (g - g.mean()) * gain + mid; d = a - a.mean(2, keepdims=True); return np.clip(g[..., None] + (d - d.mean((0, 1))) * keep, .05, 1)
def flat(n, k): v = n * 2 - 1; v[..., :2] *= k; v /= np.linalg.norm(v, axis=2, keepdims=True); return v * .5 + .5
A, B = [], []; acg = lambda k, m: f'{src}/acg/{k}_{m}.jpg'; ph = lambda k, m: f'{src}/tex/{k}_{m}.jpg'
scr = pic(ph('blue_metal_plate', 'rough'), mode='L')
def add(c, n, r): A.append(np.broadcast_to(c, (S, S, 3))); B.append(np.dstack([n[..., 0], n[..., 1], np.clip(r, .04, 1)]))
wear = pic(ph('hangar_concrete_floor', 'diff')).mean(2); wear = (wear - wear.mean()) / wear.std()
add(np.clip(even(pic(acg('MetalPlates009', 'diff'))) + wear[..., None] * .022, 0, 1), pic(acg('MetalPlates009', 'nor')), pic(acg('MetalPlates009', 'rough'), mode='L') * .5 + .32 + wear * .05)
add(even(pic(acg('MetalPlates001', 'diff')), gain=.8), pic(acg('MetalPlates001', 'nor')), pic(acg('MetalPlates001', 'rough'), mode='L') * .8 + .15)
add(even(pic(acg('DiamondPlate008D', 'diff')), gain=1.1), pic(acg('DiamondPlate008D', 'nor')), pic(acg('DiamondPlate008D', 'rough'), mode='L') * .8 + .12)
add(pic(acg('Foil002', 'diff')), pic(acg('Foil002', 'nor')), pic(acg('Foil002', 'rough'), mode='L') * .8 + .1)
add(pic(acg('SolarPanel003', 'diff')), pic(acg('SolarPanel003', 'nor')), pic(acg('SolarPanel003', 'rough'), mode='L') * .7 + .1)
f = pic(ph('hangar_concrete_floor', 'diff')); add(even(f, gain=1.5, keep=.6), flat(pic(ph('hangar_concrete_floor', 'nor')), .7), pic(ph('hangar_concrete_floor', 'rough'), mode='L') + .1)
p = pic(ph('blue_metal_plate', 'diff')); lum = p.mean(2); rub = np.clip((lum - lum.mean()) / lum.std() - 1.7, 0, 2) * .07; add(np.clip(.735 + wear[..., None] * .028 - rub[..., None] + (np.random.default_rng(1).random((S, S, 1)) - .5) * .012, 0, 1), flat(pic(ph('hangar_concrete_floor', 'nor')), .35), .46 + wear * .05 + rub * .8)
add(even(pic(acg('CorrugatedSteel005', 'diff')), gain=.8), pic(acg('CorrugatedSteel005', 'nor')), pic(acg('CorrugatedSteel005', 'rough'), mode='L') * .7 + .25)
add(even(pic(acg('Foil003', 'diff')), gain=.5, mid=.735), pic(acg('Foil003', 'nor')), pic(acg('Foil003', 'rough'), mode='L') * .6 + .35)
import glob
for q in range(0, 12, 4):
    a, b = np.zeros((S, S, 3), np.float32), np.zeros((S, S, 3), np.float32)
    for i, (name, *_) in enumerate(PROPS[q:q + 4]):
        t = lambda m: [x for x in sorted(glob.glob(f'{src}/mod/{name}/textures/*_{m}_1k.*'))][0]; y, x = i // 2 * 512, i % 2 * 512; arm = pic(t('arm'), 512); n = pic(t('nor_gl'), 512); a[y:y + 512, x:x + 512] = pic(t('diff'), 512) * (.35 + .65 * arm[..., :1]); b[y:y + 512, x:x + 512] = np.dstack([n[..., 0], n[..., 1], arm[..., 1]])
    A.append(a); B.append(b)
for n, L in (('a', A), ('n', B)):
    L = [Image.fromarray((np.clip(x, 0, 1) * 255 + .5).astype('uint8')) for x in L]
    for i, x in enumerate(L): x.save(f'{out}/{n}{i}.png')
print('layers', len(A))
