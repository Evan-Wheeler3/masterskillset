"""Shapes with bevelled edges, true normals and texture coordinates in metres. Game axes: x east, y up, z towards the open side of the bay."""
import numpy as np
from math import *
V = lambda *a: np.array(a, float)
def unit(v): return v / (np.linalg.norm(v) + 1e-12)
def frame(d, up=None):
    """a rotation whose third column is d"""
    d = unit(np.asarray(d, float)); u = V(0, 1, 0) if up is None else up
    if abs(d @ u) > .98: u = V(1, 0, 0)
    x = unit(np.cross(u, d)); return np.stack([x, np.cross(d, x), d], 1)
def yaw(a): return np.array([[cos(a), 0, sin(a)], [0, 1, 0], [-sin(a), 0, cos(a)]])
def pitch(a): return np.array([[1, 0, 0], [0, cos(a), -sin(a)], [0, sin(a), cos(a)]])
I3 = np.eye(3)
# layers of the texture stack
PLATE, RIVET, DECK, FOIL, SOLAR, FLOOR, PAINT, CORR, CRINKLE = range(9); TILE = [4., 3., 1.5, 2.5, 4., 6., 3., 3., 3.5]
class Kit:
    def __init__(s): s.P, s.N, s.T, s.K, s.F = [], [], [], [], []; s.n = 0; s.lv = 0; s.sort = 'solid'; s.use(PLATE, (.6, .6, .6))
    # k: layer, tint (display colour), metal, roughness factor, glow
    def use(s, layer, tint, metal=0., rough=1., glow=0.): s.k = (layer, *tint, metal, rough, glow); return s
    def add(s, P, N, T, F, thin=0):
        P = np.asarray(P, float); T = np.asarray(T, float) / TILE[int(s.k[0])]; T = T - np.floor(T.min(0)); s.P.append(P); s.N.append(np.asarray(N, float)); s.T.append(T); s.K.append(np.tile((*s.k, s.lv, len(s.K), thin), (len(P), 1))); s.F.append(np.asarray(F, int) + s.n); s.n += len(P)
    def quad(s, a, b, c, d, uv=None):
        P = np.array([a, b, c, d], float); n = unit(np.cross(P[1] - P[0], P[3] - P[0])); M = frame(n); T = P @ M[:, :2] if uv is None else uv; s.add(P, np.tile(n, (4, 1)), T, [[0, 1, 2], [0, 2, 3]])
    def box(s, c, h, ch=.03, M=I3, skip=()):
        c = np.asarray(c, float); h = np.asarray(h, float); ch = min(ch, h.min() * .45); P, N, T, F = [], [], [], []; ids = {}
        for a in range(3):
            b, d = (a + 1) % 3, (a + 2) % 3
            for sg in (1, -1):
                n = np.zeros(3); n[a] = sg; q = []
                for u, v in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                    p = np.zeros(3); p[a] = sg * h[a]; p[b] = u * (h[b] - ch); p[d] = v * (h[d] - ch); ids[(a, sg, (sg if 0 == a else u if 0 == b else v), (sg if 1 == a else u if 1 == b else v), (sg if 2 == a else u if 2 == b else v))] = len(P); q.append(len(P)); w = M @ p + c; P.append(w); N.append(M @ n); T.append((p[b] + c[b], p[d] + c[d]) if a != 1 else (p[d] + c[d], p[b] + c[b]))
                if a == 0: pass
                if (a, sg) in skip: continue
                f = [[q[0], q[1], q[2]], [q[0], q[2], q[3]]]; F += f if sg > 0 else [x[::-1] for x in f]
        if ch > .004:
            def tri(i): 
                p = [P[j] for j in i]; m = N[i[0]] + N[i[1]] + N[i[2]]; F.append(list(i) if np.cross(p[1] - p[0], p[2] - p[0]) @ m > 0 else list(i[::-1]))
            for a in range(3):
                b, d = (a + 1) % 3, (a + 2) % 3
                for u in (1, -1):
                    for v in (1, -1):
                        if (b, u) in skip or (d, v) in skip: continue
                        k = lambda ax, sg, e: ids[(ax, sg, *[e if i == a else u if i == b else v for i in range(3)])]
                        q = [k(b, u, -1), k(b, u, 1), k(d, v, 1), k(d, v, -1)]; tri((q[0], q[1], q[2])); tri((q[0], q[2], q[3]))
            for x in (1, -1):
                for y in (1, -1):
                    for z in (1, -1):
                        if (0, x) in skip or (1, y) in skip or (2, z) in skip: continue
                        tri((ids[(0, x, x, y, z)], ids[(1, y, x, y, z)], ids[(2, z, x, y, z)]))
        s.add(P, N, T, F)
    def beam(s, a, b, w, h=None, ch=.02, up=None, ends=True): a, b = map(lambda q: np.asarray(q, float), (a, b)); d = b - a; s.box((a + b) / 2, (w, h or w, np.linalg.norm(d) / 2), ch, frame(d, up), () if ends else ((2, 1), (2, -1)))
    def ibeam(s, a, b, w, h, t=.05, up=None):
        a, b = map(lambda q: np.asarray(q, float), (a, b)); M = frame(b - a, up); L = np.linalg.norm(b - a) / 2; c = (a + b) / 2
        for e in (1, -1): s.box(c + M[:, 1] * e * (h - t), (w, t, L), .015, M)
        s.box(c, (t * .7, h - 2 * t, L), 0, M, ((1, 1), (1, -1)))
    def lathe(s, prof, seg=24, c=(0, 0, 0), M=I3, a0=0., a1=2 * pi, sides=None):
        """prof: radius and height pairs, turned about the y axis of M; flat between pairs, round about the axis"""
        c = np.asarray(c, float); A = np.linspace(a0, a1, seg + 1); L = 0
        for (r0, y0), (r1, y1) in zip(prof, prof[1:]):
            l = hypot(r1 - r0, y1 - y0)
            if l < 1e-6: continue
            nr, ny = (y1 - y0) / l, (r0 - r1) / l; P, N, T, F = [], [], [], []; R = max(r0, r1)
            for i, t in enumerate(A):
                ca, sa = cos(t), sin(t)
                for r, y, q in ((r0, y0, L), (r1, y1, L + l)): P.append(M @ V(ca * r, y, sa * r) + c); N.append(M @ V(ca * nr, ny, sa * nr)); T.append((t * R, q) if abs(ny) < .9 else (ca * r, sa * r))
            for i in range(seg):
                j = i * 2
                if r0 > 1e-6: F.append([j, j + 1, j + 2])
                if r1 > 1e-6: F.append([j + 1, j + 3, j + 2])
            s.add(P, N, T, F, seg <= 8); L += l
    def rod(s, a, b, r, seg=6, caps=False):
        a, b = map(lambda q: np.asarray(q, float), (a, b)); d = b - a; L = np.linalg.norm(d); M = frame(d); M = np.stack([M[:, 0], M[:, 2], -M[:, 1]], 1); s.lathe(([(0, 0)] if caps else []) + [(r, 0), (r, L)] + ([(0, L)] if caps else []), seg, a, M)
    def pipe(s, pts, r, seg=8, bend=None):
        """a pipe through points, with round corners and clamps"""
        pts = [np.asarray(p, float) for p in pts]; bend = bend or r * 3; Q = [pts[0]]
        for a, b, c in zip(pts, pts[1:], pts[2:]):
            u, v = unit(a - b), unit(c - b); k = min(bend, np.linalg.norm(a - b) * .45, np.linalg.norm(c - b) * .45)
            for t in np.linspace(0, 1, 6): Q.append((1 - t) ** 2 * (b + u * k) + 2 * t * (1 - t) * b + t * t * (b + v * k))
        Q.append(pts[-1]); M = frame(Q[1] - Q[0]); x = M[:, 0]; P, N, T, F = [], [], [], []; L = 0
        for i, p in enumerate(Q):
            d = unit((Q[min(i + 1, len(Q) - 1)] - Q[max(i - 1, 0)])); x = unit(x - d * (x @ d)); y = np.cross(d, x)
            if i: L += np.linalg.norm(p - Q[i - 1])
            for j in range(seg + 1): t = j / seg * 2 * pi; n = x * cos(t) + y * sin(t); P.append(p + n * r); N.append(n); T.append((t * r, L))
        for i in range(len(Q) - 1):
            for j in range(seg): a = i * (seg + 1) + j; b = a + seg + 1; F += [[a, a + 1, b], [a + 1, b + 1, b]]
        s.add(P, N, T, F, seg <= 8)
    def truss(s, a, b, w, bays, chord=.12, web=.06, up=None, flat=False):
        a, b = map(lambda q: np.asarray(q, float), (a, b)); M = frame(b - a, up); C = [M[:, 0] * x * w + M[:, 1] * y * w for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        for c in C: s.beam(a + c, b + c, chord, chord, .02, ends=False)
        for i in range(bays + 1):
            p = a + (b - a) * i / bays
            for j in range(4): s.rod(p + C[j], p + C[(j + 1) % 4], web, 5)
            if i < bays:
                q = a + (b - a) * (i + 1) / bays
                for j in range(4): s.rod((p if i % 2 else q) + C[j], (q if i % 2 else p) + C[(j + 1) % 4], web, 5)
    def rail(s, pts, h=1.1, step=1.5, r=.03):
        """handrail along a line of points"""
        for a, b in zip(pts, pts[1:]):
            a, b = map(lambda q: np.asarray(q, float), (a, b)); n = max(1, round(np.linalg.norm(b - a) / step)); up = V(0, h, 0)
            for i in range(n + 1): p = a + (b - a) * i / n; s.rod(p, p + up, r, 5)
            for k in (1., .55): s.rod(a + up * k, b + up * k, r * (1 if k == 1 else .75), 6)
            s.beam(a + V(0, .08, 0), b + V(0, .08, 0), .012, .08, 0)
    def text(s, txt, size, c, M, weight='Bold'):
        import bpy
        cu = bpy.data.curves.new('t', 'FONT'); cu.body = txt; cu.size = size; cu.align_x = 'CENTER'; cu.align_y = 'CENTER'; cu.resolution_u = 3; cu.font = bpy.data.fonts.load(f'/usr/share/fonts/opentype/inter/Inter-{weight}.otf', check_existing=True); o = bpy.data.objects.new('t', cu); bpy.context.collection.objects.link(o); me = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); me.calc_loop_triangles()
        L = np.array([v.co[:] for v in me.vertices]); F = [list(t.vertices) for t in me.loop_triangles]; P = L @ M.T + np.asarray(c, float); s.add(P, np.tile(M[:, 2], (len(P), 1)), L[:, :2], F); bpy.data.objects.remove(o)
    def arrays(s): return tuple(np.concatenate(x) for x in (s.P, s.N, s.T, s.K, s.F))
