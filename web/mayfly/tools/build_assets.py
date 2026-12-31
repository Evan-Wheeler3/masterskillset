#!/usr/bin/env python3
"""Fetch the open-licensed models Mayfly uses and bake them into web/mayfly/assets/.

  pip install numpy pillow trimesh fast-simplification scipy
  python3 web/mayfly/tools/build_assets.py [--cache DIR]

Props lose their textures: each face takes the average texture colour under it, which gives models from
different makers one faceted look, and lets every prop share one material. Fish keep their texture.
Writes props.bin + pack.json (geometry), fish/*.webp and credits.json.
"""
import argparse, concurrent.futures as cf, io, json, time, urllib.error, urllib.parse, urllib.request
from pathlib import Path
import numpy as np, trimesh, fast_simplification
from PIL import Image

OUT = Path(__file__).resolve().parent.parent / 'assets'
HF = 'https://huggingface.co/datasets/codepawl/%s-glb/resolve/main/'
G, Q, K, F = 'google-poly', 'quaternius', 'kenney', 'world-fish'
# name: (dataset, id ending, target size in metres, 'h' height or 'l' longest side, max triangles[, options])
PROPS = {
 'pine': (G, 'fct73jif5jn', 11, 'h', 900), 'fir': (G, '5med-ighudj', 8, 'h', 400), 'elm': (G, '68ool4zl6co', 10, 'h', 1000),
 'willow': (G, '2acu5nrddyl', 8, 'h', 700), 'weeping': (G, '74-fuswed0e', 7.5, 'h', 800), 'maple': (G, '8off21t6nma', 8, 'h', 900),
 'birch': (G, 'b0bzj34bn-k', 9, 'h', 422), 'cabin': (G, 'dtsrda0oz0a', 6.2, 'h', 2400), 'lodge': (G, 'f7uccd5iyz0', 7, 'h', 3400),
 'canoe': (G, '4zccrgliqw3', 4.6, 'l', 900), 'rowboat': (G, 'dt1yhb5ayxd', 3.6, 'l', 1900),
 'cattail': (G, '9vck81sipve', 1.7, 'h', 260), 'cattail2': (G, '9ut74bmprrl', 1.5, 'h', 420), 'lotus': (G, '0--gjmekeob', .9, 'l', 500), 'lilypad': (G, '8xhs2js0ma-', .8, 'l', 120),
 'boulder': (G, '3jql0qtape-', 1.6, 'l', 200), 'boulder2': (G, 'd1mdvth-0ly', 2.4, 'h', 344), 'rocks': (G, '72q1fqbxvo7', 2.2, 'l', 500),
 'fern': (G, 'dsvcenk5g4f', 1.1, 'l', 520), 'stump': (G, 'esfongb0uwl', .7, 'h', 348),
 'fox': (G, '10u8fypc5br', 1.05, 'l', 980), 'mallard': (G, 'frsli6b6vid', .55, 'l', 656), 'duck': (G, '6hpauucfiab', .5, 'h', 700), 'otter': (G, 'djw3jeuwxq-', 1.0, 'l', 900),
 'bear': (G, '56ym-pyvnel', 1.9, 'l', 666), 'rabbit': (G, '9obtrvyusmt', .42, 'l', 500), 'frog': (G, 'cwynyiba6we', .16, 'l', 500), 'deer': (G, 'fuo4aicd8xr', 1.75, 'h', 836),
 'doe': (G, '0tjzk22c46s', 1.4, 'h', 648), 'butterfly': (G, '2zwywktvnfg', .14, 'l', 300), 'eagle': (G, 'd7cslvshuly', .9, 'h', 499), 'owl': (G, 'eoao21aozhj', .4, 'h', 500),
 'raccoon': (G, '2iyorwfng3-', .75, 'l', 700), 'turtle': (G, '0sylqo1dcfu', .4, 'l', 600),
 'net': (G, '6xrmxau-l7e', 1.0, 'l', 2200), 'hook': (G, '3xxrfd2brcq', .1, 'l', 700), 'bridge': (G, 'ccxrfigivil', 14, 'l', 2408),
 'lantern': (G, '9ymvn5hmiv8', .5, 'h', 900), 'picnic': (G, '7-b-vmz3qtu', 1.9, 'l', 900), 'hammock': (G, '8hpfk72jhlo', 3.4, 'l', 138), 'rocker': (G, '5rajphauq1u', 1.15, 'h', 1210),
 'birdhouse': (G, 'asip36y3k0t', .4, 'h', 700), 'signpost': (G, '1o4a7kyqb5j', 1.6, 'h', 214), 'feather': (G, '5v3m-9ilkc-', .3, 'l', 360), 'basket': (G, 'awbghxxig8y', .55, 'l', 900),
 'telescope': (G, 'diskmlgkihr', 1.5, 'h', 900), 'campcar': (G, 'aidmjn8uoma', 4.6, 'l', 3000),
 'rod1': (Q, 'cutefish/FishingRod_Lvl1', 2.7, 'l', 400), 'rod2': (Q, 'cutefish/FishingRod_Lvl2', 2.7, 'l', 600), 'rod3': (Q, 'cutefish/FishingRod_Lvl3', 2.8, 'l', 910),
 'rod4': (Q, 'cutefish/FishingRod_Lvl4', 2.9, 'l', 910), 'rod5': (Q, 'cutefish/FishingRod_Lvl5', 3.0, 'l', 1174),
 'plug': (Q, 'cutefish/Lure_3', .1, 'l', 872), 'worm': (Q, 'cutefish/Worm', .08, 'l', 240),
 'dock': (Q, 'cutefish/Dock_Long', 7.5, 'l', 1688), 'dockwide': (Q, 'cutefish/Dock_Wide', 6, 'l', 1688),
 'tent': (Q, 'survival/Tent', 2.1, 'h', 788), 'bonfire': (Q, 'survival/Bonfire', 1.1, 'l', 616), 'log': (Q, 'survival/WoodLog', .8, 'l', 202), 'pan': (Q, 'survival/Pan', .62, 'l', 246),
 'pot': (Q, 'survival/Pot', .4, 'l', 326), 'backpack': (Q, 'survival/Backpack', .55, 'h', 900), 'crate': (Q, 'medievalvillage/Crate', .75, 'h', 784), 'cauldron': (Q, 'medievalvillage/Cauldron', .9, 'h', 1238),
 'market': (Q, 'medievalvillage/MarketStand_1', 2.7, 'h', 1548), 'cart': (Q, 'medievalvillage/Cart', 2.4, 'h', 2660), 'gazebo': (Q, 'medievalvillage/Gazebo', 3.6, 'h', 698), 'fence': (Q, 'medievalvillage/Fence', 2.4, 'l', 208),
 'well': (Q, 'medievalvillage/Well', 2.6, 'h', 1870), 'mushroom': (Q, 'ultimatecrops/Mushroom_4', .35, 'h', 400), 'coop': (Q, 'farmbuildings/ChickenCoop', 2.4, 'h', 948), 'windmill': (Q, 'farmbuildings/TowerWindmill', 14, 'h', 5000),
 'workbench': (K, 'survival-kit/workbench', 1.0, 'h', 236), 'firepit': (K, 'survival-kit/campfire-pit', 1.3, 'l', 305), 'bucket': (K, 'survival-kit/bucket', .45, 'h', 68),
 'planks': (K, 'survival-kit/resource-planks', 1.0, 'l', 72), 'logpile': (K, 'nature-kit/log_stack', 1.2, 'l', 184), 'redshroom': (K, 'nature-kit/mushroom_redGroup', .4, 'l', 144),
 'flowerP': (K, 'nature-kit/flower_purpleA', .45, 'h', 76), 'flowerR': (K, 'nature-kit/flower_redC', .4, 'h', 78), 'flowerY': (K, 'nature-kit/flower_yellowA', .4, 'h', 76),
 'rackpole': (K, 'survival-kit/campfire-fishing-stand', 1.3, 'h', 100), 'plate': (Q, 'junkfood/none', 1, 'h', 1),
}
PROPS.pop('plate'); PROPS['crayfish'] = (G, '3y2cocx0ilr', .2, 'l', 700)
for t in 'pine fir elm willow weeping maple birch'.split(): PROPS[t + '_lo'] = (*PROPS[t][:4], 150)   # distant trees
FISH = '''salmo_trutta oncorhynchus_mykiss salvelinus_alpinus thymallus_thymallus oncorhynchus_nerka salmo_salar hucho_hucho rutilus_rutilus perca_fluviatilis esox_lucius
lepomis_macrochirus micropterus_salmoides amia_calva cyprinus_carpio silurus_glanis lepisosteus_osseus polyodon_spathula huso_huso carassius_auratus channa_argus dicentrarchus_labrax
scleropages_formosus melanotaenia_boesemani danio_rerio oreochromis_niloticus neoceratodus_forsteri'''.split()

def get(url, cache):
    p = cache / urllib.parse.quote(url, safe='')[-180:]
    if not p.exists():
        for i in range(4):
            try: b = urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'asset-build/1.0'}), timeout=60).read(); break
            except urllib.error.HTTPError as e:
                if e.code != 429 or i == 3: raise
                wait = int(e.headers.get('Retry-After') or 0) or 30 * (i + 1); print('rate limited, waiting', wait, 's', flush=True); time.sleep(wait)
        p.write_bytes(b)
    return p.read_bytes()

def face_colors(m):
    n = len(m.faces); v = m.visual
    if hasattr(v, 'material'):
        mat = v.material; base = np.array(mat.baseColorFactor if mat.baseColorFactor is not None else [255] * 4, float)[:3]
        if base.max() <= 1: base = base * 255
        lin = (base / 255)
        im = getattr(mat, 'baseColorTexture', None)
        if im is not None and v.uv is not None:
            im = np.asarray(im.convert('RGB'), float) / 255; h, w = im.shape[:2]
            uv = v.uv[m.faces]; acc = np.zeros((n, 3))
            for b in ([1/3]*3, [.6,.2,.2], [.2,.6,.2], [.2,.2,.6]):
                p = np.einsum('k,nkj->nj', b, uv); x = (p[:, 0] % 1 * w).astype(int) % w; y = ((1 - p[:, 1]) % 1 * h).astype(int) % h
                acc += im[y, x] ** 2.2
            return acc / 4 * lin          # linear light
        return np.tile(lin, (n, 1))       # glTF factors are already linear
    c = m.visual.face_colors[:, :3] / 255.
    return np.tile(c[:1], (n, 1)) if len(c) != n else c ** 2.2

def load(b, limit, simplify=True):
    s = trimesh.load(io.BytesIO(b), file_type='glb'); V, C, W = [], [], []
    ms = s.dump() if isinstance(s, trimesh.Scene) else [s]
    ms = [m for m in ms if isinstance(m, trimesh.Trimesh) and len(m.faces)]; tot = sum(len(m.faces) for m in ms)
    for m in ms:
        col = face_colors(m); tri = m.triangles
        if simplify and tot > limit * 1.05 and len(m.faces) > 40:
            w = trimesh.Trimesh(m.vertices, m.faces, process=False); w.merge_vertices(merge_tex=True, merge_norm=True)
            v, f = fast_simplification.simplify(np.asarray(w.vertices, np.float32), np.asarray(w.faces, np.int32), target_reduction=max(0., min(.97, 1 - limit / tot)))
            if len(f):
                from scipy.spatial import cKDTree
                col = col[cKDTree(tri.mean(1)).query(v[f].mean(1))[1]]; tri = v[f]
        V.append(tri); C.append(col)
    return np.concatenate(V), np.concatenate(C)

def main():
    a = argparse.ArgumentParser(); a.add_argument('--cache', default='/tmp/mayfly-cache'); a = a.parse_args()
    cache = Path(a.cache); cache.mkdir(parents=True, exist_ok=True); (OUT / 'fish').mkdir(parents=True, exist_ok=True)
    meta = {d: [json.loads(l) for l in get(HF % d + 'metadata.jsonl', cache).decode().splitlines()] for d in (G, Q, K, F)}
    ref = {}
    for n, p in PROPS.items():
        hit = [x for x in meta[p[0]] if x['id'].lower().endswith(p[1].lower())]
        if not hit: print('missing', n, p[1]); continue
        ref[n] = hit[0]
    fmeta = {x['id']: x for x in meta[F]}
    with cf.ThreadPoolExecutor(3) as ex:
        raw = dict(zip(ref, ex.map(lambda n: get(HF % PROPS[n][0] + urllib.parse.quote(ref[n]['files']['engine']), cache), ref)))
        fraw = dict(zip(FISH, ex.map(lambda i: get(HF % F + fmeta[i]['files']['engine'], cache), FISH)))
    blob = bytearray(); pack = {'props': {}, 'fish': {}}
    def put(arr):
        while len(blob) % 4: blob.append(0)
        o = len(blob); blob.extend(arr.tobytes()); return o
    for n, b in raw.items():
        _, _, size, mode, lim = PROPS[n]; tri, col = load(b, lim)
        lo, hi = tri.reshape(-1, 3).min(0), tri.reshape(-1, 3).max(0); ext = hi - lo
        s = size / (ext[1] if mode == 'h' else ext.max()); mid = (lo + hi) / 2; tri = (tri - [mid[0], lo[1], mid[2]]) * s
        r = np.abs(tri).max(); q = np.round(tri / r * 32767).astype('<i2').reshape(-1, 3)
        c = np.repeat(np.clip(col, 0, 1) ** (1 / 2.2) * 255, 3, 0).astype('u1')
        pack['props'][n] = {'n': len(q), 'r': float(r), 'p': put(q), 'c': put(c), 'size': [round(float(x * s), 3) for x in ext]}
    for i, b in fraw.items():
        s = trimesh.load(io.BytesIO(b), file_type='glb'); m = max(s.dump(), key=lambda m: len(m.faces)); im = m.visual.material.baseColorTexture
        ext = m.vertices.max(0) - m.vertices.min(0)
        im = im.convert('RGBA' if 'A' in im.getbands() else 'RGB'); im.thumbnail((640, 640)); im.save(OUT / 'fish' / f'{i}.webp', quality=84)
        d = {'len': fmeta[i]['max_length_cm'], 'ext': [round(float(x), 4) for x in ext], 'alpha': m.visual.material.alphaMode}
        for lod, t in (('hi', 6500), ('lo', 900)):
            f0 = np.asarray(m.faces, np.int32); v0 = np.asarray(m.vertices, np.float32)
            w = trimesh.Trimesh(v0, f0, process=False); w.merge_vertices(merge_tex=True, merge_norm=True)
            v, f = fast_simplification.simplify(np.asarray(w.vertices, np.float32), np.asarray(w.faces, np.int32), target_reduction=1 - t / len(f0))
            from scipy.spatial import cKDTree
            # Fish skins are painted side-on, so the nearest original corner keeps the right texture point
            corner = v[f].reshape(-1, 3); cen = np.repeat(v[f].mean(1), 3, 0); pull = corner * .97 + cen * .03
            idx = cKDTree(v0).query(pull)[1]; uv = m.visual.uv[idx]; nn = m.vertex_normals[idx]
            key = np.concatenate([np.round(corner, 5), np.round(uv, 4)], 1); _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
            P = corner[first]; r = float(np.abs(P).max())
            d[lod] = {'v': len(first), 'i': len(inv.ravel()), 'r': r, 'p': put(np.round(P / r * 32767).astype('<i2')), 'u': put((np.clip(uv[first], 0, 1) * 65535).astype('<u2')), 'nr': put(np.round(nn[first] * 127).astype('i1')), 'x': put(inv.ravel().astype('<u2'))}
        pack['fish'][i] = d
    (OUT / 'props.bin').write_bytes(blob); (OUT / 'pack.json').write_text(json.dumps(pack, separators=(',', ':')))
    cred = {}
    for n, x in ref.items(): cred.setdefault((x['authors'], x['license']), []).append(x['title'])
    (OUT / 'credits.json').write_text(json.dumps([{'by': k[0], 'license': k[1], 'models': sorted(set(v))} for k, v in cred.items()], indent=1, ensure_ascii=False))
    print(len(pack['props']), 'props', len(pack['fish']), 'fish', len(blob) // 1024, 'KB')
    for n, p in pack['props'].items(): print(n, p['n'] // 3, p['size'], end=' | ')
    for n, p in pack['fish'].items(): print(n, p['ext'], p['alpha'], p['hi']['i'] // 3, p['lo']['i'] // 3)
if __name__ == '__main__': main()
