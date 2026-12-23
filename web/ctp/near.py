# Makes the light 3D trees shown close up, from the same grown meshes trees.py photographs, so a tree keeps its shape as you walk up to it.
#   python3 near.py <grown folder> <ez-tree folder> <trees.py output> [leaf cards per tree]        Needs: pip install numpy pillow scipy fast-simplification
# How much sun and sky reaches each leaf is worked out here once, so the phone never has to.
import json, math, os, sys
import numpy as np, fast_simplification
from PIL import Image
from scipy import ndimage as nd
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
GROWN, EZ, RAW = [os.path.abspath(a) for a in sys.argv[1:4]]; MANY = int(sys.argv[4]) if len(sys.argv) > 4 else 2600; os.chdir(os.path.dirname(os.path.abspath(__file__)))
look = json.load(open('look/look.json')); SUN = np.array(look['sun']); SUN /= np.linalg.norm(SUN); rng = np.random.default_rng(4); L = f'{EZ}/src/lib/assets'; out = {}; raw = bytearray()
KIND = {'oak1': 'oak', 'oak2': 'oak', 'oak3': 'oak', 'ash1': 'ash', 'ash2': 'ash', 'pine': 'pine'}
def dirs(n): i = np.arange(n) + .5; y = i / n; a = i * 2.39996; r = np.sqrt(1 - y * y); return np.c_[r * np.cos(a), y, r * np.sin(a)]
for name, leaf in KIND.items():
    h = json.load(open(f'{GROWN}/{name}.json')); b = open(f'{GROWN}/{name}.bin', 'rb').read(); get = lambda k, t: np.frombuffer(b, t, h[k][1], h[k][0])
    wp, wi, wu = get('woodp', 'f4').reshape(-1, 3), get('woodi', 'u4').reshape(-1, 3), get('wooduv', 'f4').reshape(-1, 2); lp, lu = get('leafp', 'f4').reshape(-1, 4, 3), get('leafuv', 'f4').reshape(-1, 4, 2)
    lo, hi = min(wp[:, 1].min(), lp[..., 1].min()), max(wp[:, 1].max(), lp[..., 1].max()); k = look['trees'][name]['tall'] / (hi - max(lo, 0)); wp, lp = wp * k, lp * k
    # How thick the leaves are in each half metre, then how much gets through from the sun and from the whole sky
    cell = .5; c = lp.mean(1); area = np.linalg.norm(np.cross(lp[:, 1] - lp[:, 0], lp[:, 3] - lp[:, 0]), axis=1); o = c.min(0) - 1; n = np.ceil((c.max(0) + 1 - o) / cell).astype(int); D = np.zeros(n); np.add.at(D, tuple(((c - o) / cell).astype(int).T), area * .1); D = nd.gaussian_filter(D, .8) / cell ** 3
    def through(p, d): t = np.arange(.3, 14, cell)[:, None, None]; q = ((p + t * d - o) / cell - .5); return np.exp(-.42 * cell * nd.map_coordinates(D, q.reshape(-1, 3).T, order=1).reshape(len(t), -1).sum(0))
    def light(p): return through(p, SUN), np.mean([through(p, d) for d in dirs(14)], 0)
    # Fewer, larger leaf cards, outer ones first: the inside is mostly hidden
    mid = np.array([0, c[:, 1].mean(), 0]); sky = light(c)[1]; w = .25 + sky; pick = rng.choice(len(lp), min(MANY, len(lp)), replace=False, p=w / w.sum()); grow = min(1.9, math.sqrt(len(lp) / len(pick)) * .82); q = c[pick, None] + (lp[pick] - c[pick, None]) * grow; qs, qk = light(q.reshape(-1, 3)); out_n = c[pick] - mid; out_n /= np.linalg.norm(out_n, axis=1)[:, None]; face = np.cross(q[:, 1] - q[:, 0], q[:, 3] - q[:, 0]); face /= np.linalg.norm(face, axis=1)[:, None] + 1e-9; face *= np.sign((face * out_n).sum(1))[:, None] + 1e-9; nn = face * .55 + out_n * .6; nn /= np.linalg.norm(nn, axis=1)[:, None]
    # Wood: only branches thick enough to see, with fewer sides
    m = coo_matrix((np.ones(len(wi) * 2), (np.r_[wi[:, 0], wi[:, 1]], np.r_[wi[:, 1], wi[:, 2]])), shape=(len(wp),) * 2); _, comp = connected_components(m, directed=False); size = np.bincount(comp, minlength=comp.max() + 1); ext = np.zeros(comp.max() + 1); tri = wp[wi]; ta = np.linalg.norm(np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0]), axis=1) / 2; np.add.at(ext, comp[wi[:, 0]], ta); keep = np.argsort(-ext)[:46 if leaf != 'pine' else 30]; f = wi[np.isin(comp[wi[:, 0]], keep)]; used, f = np.unique(f, return_inverse=True); p2, f2 = fast_simplification.simplify(wp[used].astype('f4'), f.reshape(-1, 3).astype('i4'), target_count=1300)
    n2 = np.zeros_like(p2); fn = np.cross(p2[f2[:, 1]] - p2[f2[:, 0]], p2[f2[:, 2]] - p2[f2[:, 0]]); [np.add.at(n2, f2[:, i], fn) for i in range(3)]; n2 /= np.linalg.norm(n2, axis=1)[:, None] + 1e-9; ws, wk = light(p2); wuv = np.c_[(np.arctan2(p2[:, 0], p2[:, 2]) / 6.2832 * 2) % 1, (p2[:, 1] / 2.2) % 1]
    # x y z in cm, picture position, normal, sun, sky, wood or leaf. 16 bytes a corner
    P = np.r_[p2, q.reshape(-1, 3)]; V = np.zeros(len(P), dtype=[('p', '<i2', 3), ('w', '<i2'), ('n', 'i1', 3), ('_', 'i1'), ('u', 'u1', 2), ('l', 'u1', 2)]); V['p'] = np.round(P * 100); V['w'] = np.r_[np.ones(len(p2)), np.zeros(len(q) * 4)]; V['n'] = np.round(np.r_[n2, np.repeat(nn, 4, 0)] * 127); V['u'] = np.round(np.clip(np.r_[wuv, lu[pick].reshape(-1, 2)], 0, 1) * 255); V['l'] = np.round(np.clip(np.r_[np.c_[ws, wk], np.c_[qs, qk]], 0, 1) * 255)
    I = np.r_[f2.ravel(), (np.arange(len(q))[:, None] * 4 + len(p2) + [0, 1, 2, 0, 2, 3]).ravel()].astype('<u2'); assert len(P) < 65536; out[name] = {'at': len(raw), 'v': len(V), 'i': len(I), 'leaf': leaf}; raw += V.tobytes() + I.tobytes(); raw += b'\0' * (-len(raw) % 4)
    print(name, len(lp), 'leaf cards ->', len(q), 'grown', round(grow, 2), 'wood', len(wi), '->', len(f2), 'sun', qs.mean().round(2), 'sky', qk.mean().round(2))
open('look/near.bin', 'wb').write(raw); look['near'] = out; json.dump(look, open('look/look.json', 'w'))
for leaf in ('oak', 'ash', 'pine'):
    a = np.asarray(Image.open(f'{L}/leaves/{leaf}_color.png').convert('RGBA').resize((512, 512), Image.LANCZOS)).astype(float); al = a[..., 3]; idx = nd.distance_transform_edt(al < 128, return_distances=False, return_indices=True); Image.fromarray(np.dstack([a[..., :3][tuple(idx)], al]).astype('u1')).save(f'look/leaf_{leaf}.webp', quality=82, alpha_quality=85, method=5, exact=True)
Image.open(f'{L}/bark/oak_color_1k.jpg').convert('RGB').resize((512, 512), Image.LANCZOS).save('look/bark.jpg', quality=80)
print(len(raw) // 1024, 'KB', {f: os.path.getsize('look/' + f) // 1024 for f in os.listdir('look') if f[:4] in ('leaf', 'bark')})
