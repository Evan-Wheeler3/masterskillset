#!/usr/bin/env python3
"""Mix the film's sound from nature recordings: only water, birds and wings. All are CC0 from Freesound.

  python3 video/sound.py mix.wav      # needs scipy and ffmpeg; downloads the recordings once
"""
import subprocess
import sys
import urllib.request
from pathlib import Path

import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt

sys.path.insert(0, str(Path(__file__).resolve().parent))
import timeline as T  # noqa: E402

RATE = 48000
KEEP = Path(__file__).resolve().parent.parent / "assets/downloads/sound"
SOUNDS = {  # name: Freesound id, file, by
    "birds": (346713, "346/346713_1050391", "kvgarlic"), "far_birds": (427769, "427/427769_1050391", "kvgarlic"),
    "fall": (698306, "698/698306_9250976", "Nox_Sound"), "creek": (721616, "721/721616_12565192", "SduggySounds"),
    "splash": (321490, "321/321490_5485024", "dslrguide"), "plop": (538143, "538/538143_5442309", "asherkaye2"),
    "drop": (792927, "792/792927_71257", "qubodup"), "bee": (512663, "512/512663_8829909", "Robak1974"), "wings": (398487, "398/398487_7399650", "Wakerone")}
N = T.SECONDS * RATE
clock = np.arange(N) / RATE


def load(name):
    f = KEEP / f"{name}.mp3"
    if not f.exists():
        KEEP.mkdir(parents=True, exist_ok=True)
        with urllib.request.urlopen(f"https://cdn.freesound.org/previews/{SOUNDS[name][1]}-hq.mp3", timeout=60) as r:
            f.write_bytes(r.read())
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(f), "-ar", str(RATE), "-ac", "2", "-f", "f32le", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, 2).astype(np.float64)


def cut(x, kind, f):
    return sosfilt(butter(2, f, kind, fs=RATE, output="sos"), x, axis=0)


def level(x, db):
    return x / np.sqrt((x ** 2).mean() + 1e-12) * 10 ** (db / 20)


def pan(x, p):
    """p: -1 left .. 1 right."""
    a = (np.clip(p, -1, 1) + 1) * np.pi / 4
    return np.stack([x.mean(1) * np.cos(a), x.mean(1) * np.sin(a)], 1) * 1.2


def heard(where, reach):
    """Loudness and side of something at where(t), from the camera, for every sample."""
    ts = np.arange(0, T.SECONDS + .05, .05)
    g, s = [], []
    for t in ts:
        q = where(t)
        if q is None:
            g.append(0), s.append(0)
            continue
        p, aim, *_ = T.camera(t)
        d, f = np.asarray(q) - p, aim - p
        r = np.array([f[1], -f[0], 0]) / np.hypot(f[0], f[1])
        g.append(reach / (reach + np.linalg.norm(d))), s.append(d @ r / np.linalg.norm(d))
    return np.interp(clock, ts, g), np.interp(clock, ts, s)


def put(mix, x, at, peak_db, side=0.0):
    """Lay a short sound so that its loudest moment falls at `at` seconds."""
    x = pan(x, side)
    k = np.abs(x).max(1)
    x = x / k.max() * 10 ** (peak_db / 20)
    i = int(at * RATE) - int(k.argmax())
    a, b = max(0, i), min(N, i + len(x))
    mix[a:b] += x[a - i:b - i]


def main():
    out = np.zeros((N, 2))
    s = lambda a, b: T.smooth(a, b, clock)[:, None]
    # birds first; they stay all the way through and come forward again at the end
    out += cut(level(load("birds")[int(24 * RATE):][:N], -29), "highpass", 900) * (s(0, .8) * (1 - .35 * s(5, 8) + .3 * s(18, 20)))
    out += cut(level(load("far_birds")[int(30 * RATE):][:N], -34), "highpass", 700) * s(0, .5)
    # the waterfall grows as we find it and sinks behind us as we go down to the creek
    g, side = heard(lambda t: (T.creek_x(7.2), 7.2, .4), 4.0)
    out += pan(level(load("fall")[RATE:][:N], -21), side * .6) * g[:, None] * (.15 + .85 * s(1.5, 6)) * (1 - .35 * s(9, 13))
    out += cut(level(load("creek")[RATE:][:N], -31), "highpass", 180) * (.25 + .75 * s(6, 13)) * s(.5, 3)
    put(out, cut(load("bee")[:int(4 * RATE)], "highpass", 90), 10.15, -19, .45)
    # the dragonfly: a dry rustle that follows it
    w = load("wings")[int(.15 * RATE):int(.75 * RATE)]
    n = len(w)
    hann = np.hanning(n)[:, None]
    rustle = np.zeros((N + n, 2))
    for i in range(0, N, n // 2):
        rustle[i:i + n] += w * hann
    where = lambda t: None if T.dragonfly(t) is None else T.dragonfly(t)[0]
    g, side = heard(where, .25)
    out += pan(cut(level(rustle[:N], -21), "highpass", 160), side) * (g ** 1.6)[:, None]
    for i, (t, *_) in enumerate(T.SKIM):
        put(out, load("drop"), t + .02, -27 + 2 * i, -.4 + .3 * i)
    put(out, load("splash"), T.BREAK + .03, -9, -.05)
    put(out, load("plop"), T.ENTER + .05, -6, -.12)
    put(out, load("splash"), T.ENTER + .08, -7, -.1)
    out *= s(0, .4) * (1 - s(T.SECONDS - 1.1, T.SECONDS))
    out = np.tanh(out / np.abs(out).max() * .95) * .82
    path = Path(sys.argv[1] if len(sys.argv) > 1 else "mix.wav")
    wavfile.write(path, RATE, (out * 32767).astype(np.int16))
    for a in range(0, T.SECONDS, 3):
        print(f"{a:2d}-{a + 3:2d} s  {20 * np.log10(np.sqrt((out[a * RATE:(a + 3) * RATE] ** 2).mean())):.1f} dB")


if __name__ == "__main__":
    main()
