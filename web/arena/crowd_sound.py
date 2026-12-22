#!/usr/bin/env python3
"""Make the voice of the crowd and the horns out of nothing but numbers. Needs numpy, scipy and ffmpeg.

Hundreds of simple voices (a buzzing throat, shaped by the resonances of an open mouth) are mixed in a big stone bowl.
Writes crowd_hum, crowd_roar, crowd_gasp and horns (.mp3) to web/arena/build/.
"""
import subprocess
from pathlib import Path
import numpy as np
from scipy.signal import fftconvolve, lfilter

OUT, SR, rng = Path(__file__).resolve().parent / "build", 24000, np.random.default_rng(5)
VOWEL = {"a": ((760, 1), (1220, .6), (2600, .25), (3400, .1)), "o": ((480, 1), (860, .5), (2500, .1)), "e": ((520, 1), (1850, .5), (2550, .3)), "u": ((340, 1), (750, .3), (2300, .06))}


def mouth(x, vowel, size=1):
    y = 0
    for f, g in VOWEL[vowel]: f *= size; w, q = 2 * np.pi * f / SR, np.exp(-np.pi * (70 + f * .07) / SR); y = y + lfilter([g * (1 - q)], [1, -2 * q * np.cos(w), q * q], x)
    return y


def voice(dur, pitch, vowel, bend=0., rough=.25):
    n = int(dur * SR); t = np.arange(n) / SR; wob = np.cumsum(rng.normal(0, 1, n // 400 + 2)); wob = np.interp(np.arange(n), np.arange(len(wob)) * 400, wob) * .008
    f = pitch * (1 + bend * np.sin(np.pi * t / dur)) * (1 + wob + .012 * np.sin(2 * np.pi * rng.uniform(4.5, 6.5) * t)); ph = np.cumsum(f) / SR; x = 1 - 2 * (ph % 1); x = np.diff(x, prepend=0) * .5 + x * .5 + rng.normal(0, rough, n)
    a = np.minimum(1, t / rng.uniform(.05, .2)) * np.minimum(1, (dur - t) / rng.uniform(.1, .4)); return mouth(x, vowel, rng.uniform(.92, 1.15)) * a


def bowl(x, secs=1.7, wet=.5):
    n = int(secs * SR); ir = rng.normal(0, 1, n) * np.exp(-np.arange(n) / SR * 3.4 / secs * 2); ir = lfilter([.35], [1, -.65], ir); ir /= np.sqrt((ir ** 2).sum()); return x * (1 - wet) + fftconvolve(x, ir)[: len(x)] * wet


def save(x, name, rate="56k", level=.82):
    x = x / np.percentile(np.abs(x), 99.9) * level; x = np.tanh(x * 1.1); p = subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "f32le", "-ar", str(SR), "-ac", "1", "-i", "-", "-b:a", rate, str(OUT / f"{name}.mp3")], input=x.astype("<f4").tobytes(), check=True); print(name, (OUT / f"{name}.mp3").stat().st_size // 1000, "KB")


pitch = lambda: rng.choice([rng.uniform(110, 190), rng.uniform(190, 330)], p=[.72, .28])
n = int(12 * SR); hum = np.zeros(n + 3 * SR)  # talk and scattered shouts, joined end to start
for _ in range(1500): v = voice(rng.uniform(.12, .5), pitch(), rng.choice(list("aeou")), rng.uniform(-.15, .2)); i = rng.integers(0, n); hum[i: i + len(v)] += v * rng.uniform(.2, 1) ** 2
for _ in range(38): v = voice(rng.uniform(.4, 1.1), pitch() * 1.5, rng.choice(list("aeo")), rng.uniform(.1, .35)); i = rng.integers(0, n); hum[i: i + len(v)] += v * rng.uniform(.5, 1.3)
hum[: 3 * SR] += hum[n:]; hum = np.concatenate([hum[:n]] * 2); save(bowl(hum, wet=.65)[n:], "crowd_hum", "48k", .6)
n = 6 * SR; roar = np.zeros(n + 2 * SR)
for _ in range(620): d = rng.uniform(1.2, 3.8); v = voice(d, pitch() * rng.uniform(1.25, 1.9), rng.choice(list("aaaeo")), rng.uniform(.05, .3), .4); i = int(abs(rng.normal(0, .35)) * SR + rng.uniform(0, .2) * SR); hum = roar[i: i + len(v)]; roar[i: i + len(v)] += v[: len(hum)] * rng.uniform(.3, 1)
for _ in range(16): f = rng.uniform(1500, 2600); m = int(rng.uniform(.3, .8) * SR); t = np.arange(m) / SR; i = rng.integers(0, 4 * SR); roar[i: i + m] += np.sin(2 * np.pi * np.cumsum(f * (1 + .35 * np.sin(np.pi * t / t[-1]))) / SR) * np.sin(np.pi * t / t[-1]) * .16
t = np.arange(len(roar)) / SR; save((bowl(roar, 2.2, .55) * np.minimum(1, np.maximum(0, (6.4 - t) / 3)))[: int(6.4 * SR)], "crowd_roar", "64k")
gasp = np.zeros(3 * SR)
for _ in range(420): v = voice(rng.uniform(.6, 1.3), pitch() * rng.uniform(1, 1.4), rng.choice(list("oou")), rng.uniform(.1, .22), .35); i = int((abs(rng.normal(0, .09)) + .02) * SR); gasp[i: i + len(v)] += v * rng.uniform(.3, 1)
save(bowl(gasp, 1.8, .5)[: int(2.6 * SR)], "crowd_gasp")
horn = np.zeros(int(4.6 * SR))
for at, dur, f in ((0, .34, 196), (.38, .2, 196), (.6, .2, 196), (.84, .75, 293.7), (1.66, .3, 246.9), (2.0, 1.9, 293.7)):
    for k, det in ((1, 1), (1, 1.006), (.5, .994), (1.5, 1.002)):
        m = int(dur * SR); t = np.arange(m) / SR; a = np.minimum(1, t / .05) * np.minimum(1, (dur - t) / .12); ph = 2 * np.pi * np.cumsum(f * k * det * (1 - .03 * np.exp(-t / .03)) * (1 + .004 * np.sin(2 * np.pi * 5 * t))) / SR
        x = sum(np.sin(ph * h) / h ** (1.9 - .9 * a) for h in range(1, 13)); i = int(at * SR); horn[i: i + m] += x * a * (.7 if k != 1 else 1)
save(bowl(horn, 2.2, .45), "horns")
