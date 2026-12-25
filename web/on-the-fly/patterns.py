"""Draw Grandpa's wallpaper and Persian rug. Used by build.py; returns pictures as Pillow images."""
import numpy as np
from PIL import Image, ImageDraw, ImageFilter


def grain(size, seed, soft):
    n = np.random.default_rng(seed).random((size[1], size[0]))
    im = np.asarray(Image.fromarray((n * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(soft)), np.float32)
    return (im - im.mean()) / (im.std() + 1e-6)


def petal(d, cx, cy, ang, length, width, fill):
    t = np.linspace(0, np.pi, 24); w = np.sin(t) ** .8 * width; x = (1 - np.cos(t)) / 2 * length
    pts = np.concatenate([np.stack([x, w], 1), np.stack([x, -w], 1)[::-1]]); c, s = np.cos(ang), np.sin(ang)
    d.polygon([(cx + a * c - b * s, cy + a * s + b * c) for a, b in pts], fill=fill)


def wallpaper(n=1024):
    """A repeating damask: sage ground, broad tonal stripes, cream sprays offset by half a repeat."""
    k = 2; N = n * k; im = Image.new("RGB", (N, N), (142, 154, 126)); d = ImageDraw.Draw(im)
    for i in range(4):
        x = i * N // 4
        if i % 2: d.rectangle((x, 0, x + N // 4, N), fill=(134, 147, 119))
        for o, w, c in ((0, 5, (190, 182, 146)), (16, 2, (170, 168, 134))): d.rectangle((x + o, 0, x + o + w, N), fill=c)
    cream, gold, leaf, rose = (212, 204, 172), (188, 164, 108), (104, 122, 92), (172, 108, 92)
    def spray(cx, cy, s):
        for q in (1, -1):
            for t in np.linspace(0, 1, 60):  # stems
                x = cx + q * s * .33 * np.sin(t * 2.6); y = cy + s * (.62 - t * 1.05); r = s * .012 * (1.3 - t); d.ellipse((x - r, y - r, x + r, y + r), fill=leaf)
            for t, L in ((.15, .3), (.35, .34), (.55, .3), (.75, .24), (.92, .18)):
                x = cx + q * s * .33 * np.sin(t * 2.6); y = cy + s * (.62 - t * 1.05)
                petal(d, x, y, -np.pi / 2 + q * 1.0, s * L, s * L * .2, leaf); petal(d, x, y, -np.pi / 2 - q * .9, s * L * .7, s * L * .16, cream)
        for r, c, m in ((.27, cream, 8), (.2, rose, 8), (.12, cream, 6)):
            for i in range(m): petal(d, cx, cy - s * .12, i * 2 * np.pi / m + r * 3, s * r, s * r * .34, c)
        d.ellipse((cx - s * .05, cy - s * .17, cx + s * .05, cy - s * .07), fill=gold)
        petal(d, cx, cy - s * .42, -np.pi / 2, s * .3, s * .07, gold)
    for i in range(4):
        for j in (-1, 0, 1, 2): spray((i + .5) * N / 4 + 4, (j + (.75 if i % 2 else .25)) * N / 2, N * .105)
    im = im.resize((n, n), Image.LANCZOS); a = np.asarray(im, np.float32); g = grain((n, n), 1, .7) * 2.2 + grain((n, n), 2, 14) * 1.6
    return Image.fromarray(np.clip(a + g[..., None], 0, 255).astype(np.uint8))


def rug(w=1024, h=1280):
    """Red field, navy border, a medallion and rows of small flowers; drawn once for the whole rug."""
    k = 2; W, H = w * k, h * k; navy, red, cream, gold, teal, dark = (28, 36, 62), (128, 28, 30), (208, 188, 148), (180, 128, 62), (58, 104, 104), (74, 14, 20)
    im = Image.new("RGB", (W, H), navy); d = ImageDraw.Draw(im); box = lambda m, c: d.rectangle((m, m, W - m, H - m), fill=c)
    def bloom(x, y, s, a, b, c, m=8, turn=0):
        for i in range(m): petal(d, x, y, turn + i * 2 * np.pi / m, s, s * .27, a)
        for i in range(m): petal(d, x, y, turn + (i + .5) * 2 * np.pi / m, s * .62, s * .17, b)
        d.ellipse((x - s * .17, y - s * .17, x + s * .17, y + s * .17), fill=c)
    box(26, cream); box(38, red); box(70, gold); box(78, navy); M = 270
    for side in range(2):
        L = H if side else W; n = 11 if side else 9
        for i in range(n):
            u = 175 + (L - 350) * i / (n - 1)
            for v in (175, (W if side else H) - 175):
                x, y = (v, u) if side else (u, v)
                bloom(x, y, 62, *((red, cream, gold) if i % 2 else (teal, gold, cream)))
                if i < n - 1:
                    g = (L - 350) / (n - 1) / 2; x2, y2 = (x, y + g) if side else (x + g, y)
                    for q in range(4): petal(d, x2, y2, q * np.pi / 2 + np.pi / 4, 40, 9, cream if q % 2 else gold)
    box(M, gold); box(M + 8, cream); box(M + 22, dark); box(M + 34, red)
    rng = np.random.default_rng(6); step = 118
    for j, y in enumerate(range(M + 95, H - M - 60, step)):
        for i, x in enumerate(range(M + 95 + (j % 2) * step // 2, W - M - 60, step)):
            bloom(x, y, 30, *[(cream, gold, teal), (navy, cream, gold), (teal, cream, dark)][(i + j) % 3], m=6, turn=.3)
    cx, cy = W / 2, H / 2
    for s, c in ((1, gold), (.97, navy), (.84, cream), (.82, dark), (.66, gold), (.64, teal), (.46, cream), (.44, red)):
        t = np.linspace(0, 2 * np.pi, 400); q = 1 + .09 * np.cos(t * 12); d.polygon([(cx + a, cy + b) for a, b in zip(np.cos(t) * 470 * s * q, np.sin(t) * 640 * s * q)], fill=c)
    for i in range(16):
        a = i * np.pi / 8; bloom(cx + np.cos(a) * 425, cy + np.sin(a) * 580, 40, cream, red, gold); bloom(cx + np.cos(a + .2) * 262, cy + np.sin(a + .2) * 356, 34, gold, navy, cream)
    bloom(cx, cy, 185, cream, gold, navy, 12); bloom(cx, cy, 92, red, teal, cream, 8)
    im = im.resize((w, h), Image.LANCZOS); a = np.asarray(im, np.float32)
    knots = (np.indices((h, w)).sum(0) % 2 - .5) * 9; wear = grain((w, h), 3, 40) * 6 + grain((w, h), 4, 1) * 5
    return Image.fromarray(np.clip(a + (knots + wear)[..., None], 0, 255).astype(np.uint8))
