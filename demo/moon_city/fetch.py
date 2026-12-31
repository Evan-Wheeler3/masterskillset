#!/usr/bin/env python3
"""Download the moon city's sources (about 240 MB) into assets/downloads/moon_city/. No account needed. Credits: README.md."""
import json, pathlib, time, urllib.error, urllib.request
from concurrent.futures import ThreadPoolExecutor

OUT = pathlib.Path(__file__).resolve().parents[2] / 'assets/downloads/moon_city'
UA = {'User-Agent': 'asset-downloader/1.0'}
OBJAVERSE = 'https://huggingface.co/datasets/allenai/objaverse/resolve/main/glbs/'
MODELS = {'anim': '000-147/8fe5c8d3365e4d87bb7bc253d53a64e1', 'cityPD': '000-110/b353532235bb4c45afeac578187c9be1',
          'tower': '000-060/c271103cd2f84ed3992baeda6416bbb0', 'fbuild2': '000-154/8cb99bb8e540450eb11c2bddeac1343a',
          'neon': '000-045/52977a33319d403b82857e4512ea3486', 'concept': '000-086/ef51819f82974cf7805659058d5b4f59',
          'freeship': '000-007/20a3bf99baf943f2887cb586b5195224'}


def get(url):
    for attempt in range(6):
        try:
            return urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=90).read()
        except urllib.error.HTTPError as e:
            if e.code != 429 or attempt == 5:
                raise
            time.sleep(20)  # the site is asking us to slow down


def save(job):
    url, rel = job
    f = OUT / rel
    if not f.exists():
        data = get(url)
        f.parent.mkdir(parents=True, exist_ok=True)
        f.write_bytes(data)
        print('saved', rel)


jobs = [(f'{OBJAVERSE}{p}.glb', f'glb/{n}.glb') for n, p in MODELS.items()]
jobs += [(f'https://raw.githubusercontent.com/mrdoob/three.js/master/examples/textures/planets/{f}', f'earth/{f}')
         for f in ('earth_atmos_2048.jpg', 'earth_clouds_1024.png', 'earth_lights_2048.png')]
for a in ('moon_dusted_02', 'moon_footprints_01'):
    d = json.loads(get('https://api.polyhaven.com/files/' + a))
    for k in ('Diffuse', 'nor_gl', 'Displacement'):
        e = 'png' if k == 'Displacement' else 'jpg'
        jobs.append((d[k]['4k'][e]['url'], f'{a}/{k}.{e}'))
for i in range(1, 8):
    a = f'moon_rock_0{i}'
    g = json.loads(get('https://api.polyhaven.com/files/' + a))['gltf']['2k']['gltf']
    jobs += [(g['url'], f'{a}/{a}.gltf')] + [(v['url'], f'{a}/{k}') for k, v in g['include'].items()]
with ThreadPoolExecutor(6) as ex:
    list(ex.map(save, jobs))
