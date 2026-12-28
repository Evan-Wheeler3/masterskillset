#!/usr/bin/env python3
"""Skies: the upper half of each HDR panorama as an ordinary picture (stored on a curve, so highlights survive), plus sun and haze colours."""
import json
import bpy, numpy as np
from PIL import Image
from pathlib import Path
from scipy.ndimage import gaussian_filter
H = Path(__file__).resolve().parent; OUT = {}
TOP = 6.0  # brightest value kept; look.js undoes the curve
for key, name, aim in (("noon", "rustig_koppie_puresky", .9), ("dusk", "wasteland_clouds_puresky", .62), ("dawn", "qwantani_sunrise_puresky", .55)):
    i = bpy.data.images.load(str(H / f"downloads/sky/{name}.hdr")); w, h = i.size; a = np.empty(w * h * 4, "f"); i.pixels.foreach_get(a); a = a.reshape(h, w, 4)[::-1, :, :3]; up = a[: h // 2 + 8]
    lum = gaussian_filter(up @ np.array([.2126, .7152, .0722]), 3); y, x = np.unravel_index(lum.argmax(), lum.shape); el, az = (.5 - (y + .5) / h) * np.pi, ((x + .5) / w - .5) * 2 * np.pi
    b = up[int(h * .12):int(h * .48)]; k = aim * .5 / np.median(b @ np.array([.2126, .7152, .0722])); up = up * k
    sun = up[max(0, y - 12):y + 13, max(0, x - 12):x + 13].reshape(-1, 3); sc = np.clip(sun, 0, None).mean(0); sc = sc / sc.max()
    hz = up[int(h * .465):int(h * .497)].mean(0); hz = gaussian_filter(np.concatenate([hz] * 3), (w / 40, 0))[w:2 * w][:: w // 64][:64]
    v = (np.clip(up, 0, TOP) / TOP) ** (1 / 2.4); im = Image.fromarray((np.clip(v + (np.random.rand(*v.shape) - .5) / 255, 0, 1) * 255).round().astype("u1")); im = im.resize((4096, 1024), Image.LANCZOS, box=(0, 0, w, h / 2)); im.save(H / f"build/sky_{key}.jpg", quality=88, subsampling=0)
    OUT[key] = {"el": float(el), "az": float(az), "sun": [round(float(c), 3) for c in sc], "haze": [[round(float(c), 3) for c in q] for q in hz], "top": TOP}; print(key, round(np.degrees(el), 1), round(np.degrees(az), 1), OUT[key]["sun"], np.round(hz.mean(0), 2))
json.dump(OUT, open(H / "build/sky.json", "w"))
