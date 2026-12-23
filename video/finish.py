#!/usr/bin/env python3
"""Turn the rendered frames into the finished film: morning mist, sun rays, glow, colour, and the sound.

  pip install OpenEXR opencv-python-headless scipy pyoidn
  python3 video/finish.py frames --out film.mp4 [--sound mix.wav]
  python3 video/finish.py frames --stills          # only write a JPEG next to each EXR
"""
import argparse
import os
import subprocess
import sys
from multiprocessing import Pool
from pathlib import Path

import cv2
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
import timeline as T  # noqa: E402

FAR = 80.0  # metres at mist = 1, as set in creek.py


def read(path):
    import OpenEXR
    ch = {k: c.pixels for part in OpenEXR.File(str(path), separate_channels=True).parts for k, c in part.channels.items()}
    pick = lambda end: next(np.asarray(v, np.float32) for k, v in ch.items() if k.endswith(end))
    return np.dstack([pick("Combined." + c) for c in "RGB"]), pick("Mist.Z")


def clean(mist, rgb):
    """Cycles does not denoise the mist pass; do it here, guided by the finished picture."""
    import pyoidn
    guide = np.clip(rgb / (rgb + .25), 0, 1).astype(np.float32)
    m = np.repeat(mist[..., None], 3, 2)
    return np.clip(pyoidn.denoise(np.ascontiguousarray(m), albedo=np.ascontiguousarray(guide), normal=np.zeros_like(guide), hdr=True)[..., 0], 0, 1)


def lens(t, w, h):
    """The direction each pixel looks in, and where the sun is on the picture (may lie outside it)."""
    p, aim, *_ = T.camera(t)
    f = (aim - p) / np.linalg.norm(aim - p)
    r = np.cross(f, (0, 0, 1))
    r /= np.linalg.norm(r)
    u = np.cross(r, f)
    k = T.SENSOR / T.LENS / 2
    X, Y = np.meshgrid((np.arange(w) + .5) / w * 2 - 1, 1 - (np.arange(h) + .5) / h * 2)
    d = f + X[..., None] * k * r + Y[..., None] * k * h / w * u
    d /= np.linalg.norm(d, axis=2, keepdims=True)
    s = T.SUN
    z = s @ f
    sun = ((s @ r) / z / k * .5 + .5) * w, (.5 - (s @ u) / z / (k * h / w) * .5) * h
    return p, d.astype(np.float32), sun if z > .05 else None


def blur(im, sigma):
    """Wide blurs are done on a small copy."""
    k = max(1, int(sigma / 3))
    small = cv2.resize(im, None, fx=1 / k, fy=1 / k, interpolation=cv2.INTER_AREA) if k > 1 else im
    small = cv2.GaussianBlur(small, (0, 0), sigma / k)
    return cv2.resize(small, (im.shape[1], im.shape[0]), interpolation=cv2.INTER_CUBIC) if k > 1 else small


def rays(src, sun, steps=48, reach=.62):
    """Smear what is bright away from the sun."""
    h, w = src.shape[:2]
    k = 4
    s = cv2.resize(src, (w // k, h // k), interpolation=cv2.INTER_AREA)
    X, Y = np.meshgrid(np.arange(w // k, dtype=np.float32), np.arange(h // k, dtype=np.float32))
    cx, cy = np.float32(sun[0] / k), np.float32(sun[1] / k)
    out, total = np.zeros_like(s), 0
    for i in range(steps):
        f = np.float32(1 - reach * (i + .5) / steps)
        g = .965 ** i
        out += g * cv2.remap(s, cx + (X - cx) * f, cy + (Y - cy) * f, cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT)
        total += g
    return cv2.resize(cv2.GaussianBlur(out / total, (0, 0), 1.5), (w, h), interpolation=cv2.INTER_CUBIC)


def curve(x):
    """Filmic curve with a soft shoulder."""
    a, b, c, d, e = 2.51, .03, 2.43, .59, .14
    x = x * .62
    return np.clip((x * (a * x + b)) / (x * (c * x + d) + e), 0, 1)


def develop(rgb, mist, t):
    h, w = mist.shape
    rgb = np.clip(np.nan_to_num(rgb), 0, 60)
    p, d, sun = lens(t, w, h)
    toward = np.clip(d @ T.SUN.astype(np.float32), 0, 1)
    dist = np.clip(mist, 0, 1) * FAR
    # mist lies low and thins out with height; the path through it is integrated exactly
    H, thick = 4.0, .022 - .004 * float(T.smooth(6, 13, t))
    dz = np.where(np.abs(d[..., 2]) < 1e-3, 1e-3, d[..., 2])
    depth = thick * np.exp(-max(p[2], 0) / H) * (1 - np.exp(-np.clip(dz * dist / H, -4, 30))) / (dz / H) + .0035 * dist
    veil = 1 - np.exp(-np.clip(depth, 0, 6))
    rgb = np.where(dist[..., None] > 60, rgb.mean(2, keepdims=True) * np.array([1.08, 1.0, .86]), rgb)
    veil = np.maximum(veil, .72 * T.smooth(45, 80, dist))  # open sky glows through the mist instead of showing blue
    glow = np.array([.105, .150, .125]) + toward[..., None] ** 4 * np.array([.42, .29, .13]) + toward[..., None] ** 40 * np.array([1.3, .85, .36])
    out = rgb * (1 - veil[..., None]) + glow * veil[..., None]
    if sun:
        near = float(np.exp(-(max(0, abs(sun[0] / w - .5) - .5) ** 2 + max(0, abs(sun[1] / h - .5) - .5) ** 2) / .5))
        sky = np.clip(rgb.mean(2) - .22, 0, 1.6)[..., None] * np.array([1.0, .80, .50]) * T.smooth(9, 26, dist)[..., None]
        out = out + rays(sky.astype(np.float32), sun) * .95 * near
    out = out.astype(np.float32)
    hot = np.clip(out - 1.1, 0, 6)
    out += .10 * blur(hot, w * .004) + .07 * blur(hot, w * .016) + .05 * blur(hot, w * .05)
    out = out * (.94 + .06 * blur(np.ones((8, 8, 1), np.float32), 1).mean())
    lum = out @ np.array([.21, .72, .07], np.float32)
    out = lum[..., None] + (out - lum[..., None]) * 1.10
    out *= np.array([1.05, 1.0, .92])
    c = curve(np.clip(out, 0, None) * 1.9)
    c = np.where(c <= .0031308, 12.92 * c, 1.055 * c ** (1 / 2.4) - .055)
    c = c * .985 + np.array([.013, .012, .016])  # slightly lifted blacks, like an old photograph
    X, Y = np.meshgrid(np.linspace(-1, 1, w), np.linspace(-1, 1, h))
    c *= (1 - .16 * np.clip(X ** 2 * .8 + Y ** 2 * .7, 0, 2) ** 1.4)[..., None]
    fade = float(T.smooth(0, .9, t) * (1 - T.smooth(T.SECONDS - .8, T.SECONDS - .04, t)))
    c *= fade
    c += np.random.default_rng(int(t * 1000)).normal(0, .0045, (h, w, 1))
    return (np.clip(c, 0, 1) * 255 + .5).astype(np.uint8)


def one(job):
    path, out, show = job
    if not out.exists() or show:
        cv2.setNumThreads(1)
        rgb, mist = read(path)
        mist = clean(mist, rgb)
        t = int(path.stem) / T.FPS
        cv2.imwrite(str(out), develop(rgb, mist, max(t, 1) if show else t)[..., ::-1], [cv2.IMWRITE_JPEG_QUALITY, 97])
    return out


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("frames", type=Path)
    p.add_argument("--out", type=Path, default=Path("film.mp4"))
    p.add_argument("--sound", type=Path)
    p.add_argument("--stills", action="store_true")
    a = p.parse_args()
    files = sorted(a.frames.glob("[0-9]*.exr"))
    if a.stills:
        with Pool(min(4, len(files))) as pool:
            print(*pool.map(one, [(f, f.with_suffix(".jpg"), True) for f in files]), sep="\n")
        return
    have = [int(f.stem) for f in files]
    if have != list(range(T.FRAMES)):
        sys.exit(f"frames missing: {sorted(set(range(T.FRAMES)) - set(have))[:20]}")
    done = a.frames / "developed"
    done.mkdir(exist_ok=True)
    with Pool(os.cpu_count()) as pool:
        pool.map(one, [(f, done / (f.stem + ".jpg"), False) for f in files], chunksize=4)
    cmd = ["ffmpeg", "-y", "-v", "error", "-framerate", str(T.FPS), "-i", str(done / "%04d.jpg")]
    if a.sound:
        cmd += ["-i", str(a.sound), "-c:a", "aac", "-b:a", "256k"]
    cmd += ["-vf", "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p", "-c:v", "libx264", "-crf", "16", "-preset", "slow",
            "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-movflags", "+faststart", str(a.out)]
    subprocess.run(cmd, check=True)
    print(a.out)


if __name__ == "__main__":
    main()
