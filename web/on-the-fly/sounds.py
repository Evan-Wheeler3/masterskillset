#!/usr/bin/env python3
"""Make the sounds of On the Fly. Needs numpy and ffmpeg.

  FREESOUND_TOKEN=... python3 web/on-the-fly/sounds.py     # a free API key from freesound.org/apiv2/apply

Recordings are cut from Freesound clips that are all CC0 (credits.json lists the people who made them). The music, a sly
pizzicato tune in two layers, calm and tense, is calculated here. Loops are written a little longer than their
length so the page can play any window of exactly that length without a click.
"""
import json, os, subprocess, sys, time, urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import numpy as np

HERE = Path(__file__).resolve().parent
RAW, OUT, SR = HERE.parent.parent / "downloads/on-the-fly/sounds", HERE / "build", 32000
RAW.mkdir(parents=True, exist_ok=True); OUT.mkdir(exist_ok=True)
# name: (Freesound id, start, end, loudness, loop?); without a start, the loudest moment (or the second, third...) and a length
CUTS = {
    "buzz": (570997, 3.0, 6.6, .5, 1), "smack": (522920, 0, .55, .95, 0), "whoosh": (682174, 0, .5, .7, 0), "slap": (235335, None, .4, .9, 0),
    "say1": (131652, .55, 2.95, .8, 0), "say2": (157564, 5.1, 8.5, .8, 0), "mumble1": (680092, .25, 3.0, .7, 0), "mumble2": (680092, 5.9, 8.2, .7, 0), "mumble3": (680092, 8.8, 10.9, .7, 0),
    "ugh": (801010, 0, 1, .75, 0), "grunt1": (427972, .7, 1.4, .7, 0), "grunt2": (427972, 2.05, 2.8, .7, 0), "grunt3": (427972, 6.7, 7.5, .8, 0), "laugh": (166150, 0, 2.8, .8, 0), "yawn": (272030, 0, 1.7, .6, 0),
    "vase": (194684, .2, 3.2, .95, 0), "birds": (608154, 1, 21, .35, 1), "crickets": (129678, 1, 11, .3, 1), "window": (757653, .2, 2.1, .8, 0), "slurp": (447388, 2.1, 4.8, .8, 0),
    "munch": (235905, .3, 4.3, .7, 1), "tv": (243379, 0, 15.3, .5, 1), "static": (35291, 0, .5, .5, 0), "splat": (445109, 0, .4, .95, 0), "thud": (429129, 0, 1.0, .9, 0), "tick": (323626, 1, 9, .4, 1),
    "chime": (438313, 0, 7, .6, 0), "snore": (684528, 0, 3, .5, 0), "step1": (208878, None, .4, .6, 0), "step2": (208878, None, .4, .6, 1),
}


def get(url):
    head = {"User-Agent": "curl/8"}
    if "/apiv2/" in url and os.environ.get("FREESOUND_TOKEN"): head["Authorization"] = "Token " + os.environ["FREESOUND_TOKEN"]
    for i in range(6):
        try: return urllib.request.urlopen(urllib.request.Request(url, headers=head), timeout=30).read()
        except OSError:
            if i == 5: raise
            time.sleep(1.5 + i)


def fetch(i):
    f, meta = RAW / f"{i}.mp3", RAW / f"{i}.json"
    if not (f.exists() and meta.exists()):
        d = json.loads(get(f"https://freesound.org/apiv2/sounds/{i}/?fields=id,name,license,username,previews,url"))
        if "publicdomain/zero" not in d["license"]: raise SystemExit(f"{i} is no longer CC0: {d['license']}")
        f.write_bytes(get(d["previews"]["preview-hq-mp3"])); meta.write_text(json.dumps(d))
    return json.loads(meta.read_text())


def read(i):
    return np.frombuffer(subprocess.run(["ffmpeg", "-loglevel", "error", "-i", str(RAW / f"{i}.mp3"), "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout, "<f4").copy()


def save(x, name, rate="64k"):
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "f32le", "-ar", str(SR), "-ac", "1", "-i", "-", "-b:a", rate, str(OUT / f"{name}.mp3")], input=np.clip(x, -1, 1).astype("<f4").tobytes(), check=True)


def ring(x, n):
    """Cross-fade the end into the start, then add a quarter second of the start again."""
    k = min(int(.35 * SR), n // 4); y = x[:n].copy(); t = np.linspace(0, 1, k)
    if len(x) < n + k: n = len(x) - k; y = x[:n].copy()
    y[:k] = x[:k] * np.sqrt(t) + x[n:n + k] * np.sqrt(1 - t)
    return np.concatenate([y, y[: SR // 4]]), n / SR


# ---- Music: plucked strings (Karplus-Strong), a reedy clarinet and brushes
rng = np.random.default_rng(3); BPM = 104; BEAT = 60 / BPM; BARS = 16; N = int(BARS * 4 * BEAT * SR)
hz = lambda m: 440 * 2 ** ((m - 69) / 12)


def pluck(m, dur=.9, soft=.5):
    p = SR / hz(m); n = int(dur * SR); k = int(p); b = rng.uniform(-1, 1, k)
    for _ in range(int(2 + soft * 5)): b = (b + np.roll(b, 1)) / 2
    b -= b.mean(); y = np.zeros(n + k); y[:k] = b; damp = .5 * .5 ** (1 / (hz(m) * (.1 + 16 / m)))* 1
    for i in range(k, n + k, k - 1):
        j = min(k - 1, n + k - i); y[i:i + j] = (y[i - k:i - k + j] + np.concatenate([[y[i - k - 1] if i > k else 0], y[i - k:i - k + j - 1]])) * damp
    y = y[k:] if n > k else y; return y * np.exp(-np.arange(len(y)) / SR * 3) / (np.abs(y).max() + 1e-6)


def reed(m, dur):
    n = int(dur * SR); t = np.arange(n) / SR; f = hz(m) * (1 + .004 * np.sin(2 * np.pi * 5.2 * t) * np.minimum(1, t * 3)); ph = 2 * np.pi * np.cumsum(f) / SR
    return sum(a * np.sin(ph * h) for h, a in ((1, 1), (3, .42), (5, .16), (7, .07), (2, .05))) * np.minimum(1, t / .03) * np.minimum(1, (dur - t) / .07) * .5


def brush(dur, dark=.0):
    x = rng.normal(0, 1, int(dur * SR)); x = np.diff(x, prepend=0) if not dark else np.convolve(x, np.ones(12) / 12, "same"); return x * np.exp(-np.arange(len(x)) / SR * 5 / dur) * .3


def track(notes):
    x = np.zeros(N)
    for beat, y, g in notes:
        i = int(beat * BEAT * SR) % N; idx = (i + np.arange(len(y))) % N; np.add.at(x, idx, y * g)
    d = np.zeros(N)  # a small room
    for ms, g in ((23, .28), (37, .22), (61, .16), (97, .11), (149, .07)): d += np.roll(x, int(ms * SR / 1000)) * g
    return x + d


def music():
    chords = [50, 50, 46, 45, 50, 53, 46, 45, 43, 43, 50, 50, 46, 45, 50, 45]  # bass roots, D minor
    minor = {50, 43, 45}; calm, tense = [], []
    for bar, root in enumerate(chords):
        third = 3 if root in minor and root != 45 else 4; b = bar * 4
        for q, m in ((0, root), (1.5, root + 7), (2, root + 12), (3, root + 7)): calm.append((b + q, pluck(m - 12 if m > 52 else m, .9), .6))
        for q in (1, 3): [calm.append((b + q + .01 * i, pluck(root + 12 + iv, .4), .16)) for i, iv in enumerate((0, third, 7))]
        for q in np.arange(0, 4, .5): tense.append((b + q, pluck(root + 12 + (0, third, 7, 12, 7, third, 0, 1)[int(q * 2)], .3), .32))
        for q in np.arange(0, 4, .25): tense.append((b + q, brush(.09), .28 if q % 1 else .55))
        for q in (0, 2): tense.append((b + q, brush(.22, 1), 1.6))
        tense.append((b + 3.5, pluck(root + 23, .25), .3))
    tune = [(0, 74, .45), (.5, 77, .3), (1, 76, .3), (1.5, 74, .3), (2, 69, .8), (3.5, 68, .3), (4, 69, .45), (5, 74, .3), (5.5, 76, .3), (6, 77, 1.2),
            (8, 77, .45), (8.5, 79, .3), (9, 77, .3), (9.5, 74, .3), (10, 70, .8), (11.5, 74, .3), (12, 73, .45), (12.75, 76, .2), (13, 73, .3), (14, 69, 1.4)]
    tune2 = [(32, 79, .4), (32.5, 82, .3), (33, 81, .3), (33.5, 79, .3), (34, 74, .8), (36, 79, .3), (36.5, 78, .3), (37, 79, .3), (37.5, 82, .3), (38, 81, .5), (39, 77, .5), (40, 74, 1.6), (44, 69, .3), (44.5, 74, .3), (45, 77, .3), (46, 81, 1.2),
             (48, 82, .4), (48.5, 81, .3), (49, 79, .3), (49.5, 77, .3), (50, 74, .7), (52, 73, .4), (52.5, 74, .3), (53, 76, .3), (54, 69, .9), (56, 74, .3), (57, 74, .3), (58, 74, .8)]
    for off in (0, 16):
        for q, m, d in tune: calm.append((q + off, (reed(m - 12, d * BEAT * 1.3) if off else pluck(m, .5)), .2 if off else .34))
    for q, m, d in tune2: calm.append((q, reed(m - 12, d * BEAT * 1.3), .2)); tense.append((q, pluck(m, .4), .2))
    for name, notes in (("music_calm", calm), ("music_tense", tense)):
        x = track(notes); x = np.tanh(x / np.percentile(np.abs(x), 99.8) * .8) * .8; save(np.concatenate([x, x[: SR // 4]]), name, "80k")
    return N / SR


def main():
    with ThreadPoolExecutor(2) as pool: meta = dict(zip(CUTS, pool.map(fetch, [c[0] for c in CUTS.values()])))
    loops = {}
    for name, (i, a, b, level, loop) in CUTS.items():
        x = read(i)
        if a is None:  # step back a little from the peak
            y = np.abs(x)
            for _ in range(loop): q = y.argmax(); y[max(0, q - SR // 2): q + SR // 2] = 0
            a = max(0, y.argmax() / SR - .04); b += a; loop = 0
        x = x[int(a * SR):]; n = int((b - a) * SR)
        if loop:
            x, loops[name] = ring(x, n)
        else:
            x = x[:n]; k = min(len(x) // 4, int(.03 * SR)); x[-k:] *= np.linspace(1, 0, k); x[:60] *= np.linspace(0, 1, 60)
        peak = np.percentile(np.abs(x), 99.7); x = np.tanh(x / max(peak, 1e-4) * level * 1.1); save(x, name)
        print(f"{name:9} {len(x) / SR:5.1f} s  peak before {peak:.3f}")
    loops["music_calm"] = loops["music_tense"] = music()
    (OUT / "sounds.json").write_text(json.dumps(dict(names=[*CUTS, "music_calm", "music_tense"], loops=loops)))
    seen = {m["id"]: dict(name=m["name"], by=m["username"], url=m["url"]) for m in meta.values()}
    (HERE / "credits.json").write_text(json.dumps(dict(sounds=list(seen.values())), indent=1, ensure_ascii=False) + "\n")
    print("done", round(sum((OUT / f"{n}.mp3").stat().st_size for n in [*CUTS, "music_calm", "music_tense"]) / 1e6, 2), "MB")


if __name__ == "__main__":
    main()
