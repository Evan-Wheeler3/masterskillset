#!/usr/bin/env python3
"""Download the free gladiators into downloads/fighters/ (about 70 MB, not in Git). No account needed.

They come from Objaverse, a public collection of Sketchfab models: https://huggingface.co/datasets/allenai/objaverse
All five are CC Attribution 4.0: commercial use is allowed, and the artist must be credited.
"""
import pathlib, time, urllib.error, urllib.request

BASE = 'https://huggingface.co/datasets/allenai/objaverse/resolve/main/glbs/'
FIGHTERS = {
    'stylized-gladiator_count_zero': '000-124/3e1879586d17416d8dcb54494047d62b',
    'gladiator_andywoodhead': '000-102/6d87963667a344e2859c96081d570254',
    'celt_andywoodhead': '000-044/f727e3ecfe5642fdb85a2def36d57539',
    'roman_andywoodhead': '000-031/a488272c15cc4aa5898c28e5141e939d',
    'hoplomachus_davidgwork': '000-104/3cd1e1a6a87749df82161fbed96d50f7',
}
out = pathlib.Path(__file__).resolve().parent.parent / 'downloads' / 'fighters'
out.mkdir(parents=True, exist_ok=True)
for name, path in FIGHTERS.items():
    file = out / f'{name}.glb'
    if file.exists():
        print('have', file.name); continue
    for attempt in range(6):
        try:
            data = urllib.request.urlopen(BASE + path + '.glb', timeout=90).read(); break
        except urllib.error.HTTPError as e:
            if e.code != 429 or attempt == 5: raise
            time.sleep(20)  # the site is asking us to slow down
    assert data[:4] == b'glTF', f'{name}: not a GLB file'
    file.write_bytes(data); print('saved', file.name, f'{len(data) / 1e6:.1f} MB')
