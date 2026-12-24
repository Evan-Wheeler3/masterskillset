import json,urllib.request,os,sys
from concurrent.futures import ThreadPoolExecutor
H={'User-Agent':'asset-fetch'}
def rd(u):return urllib.request.urlopen(urllib.request.Request(u,headers=H),timeout=300).read()
J=[]
def add(u,p):J.append((u,p))
for i,r in [('overcast_soil_puresky','8k'),('industrial_sunset_puresky','4k'),('belfast_sunset_puresky','4k')]:
    f=json.loads(rd(f'https://api.polyhaven.com/files/{i}'));add(f['hdri'][r]['hdr']['url'],f'a/{i}.hdr')
for i,r in [('asphalt_02','4k'),('gravelly_sand','2k'),('aerial_grass_rock','2k'),('rock_face_03','4k'),('rocky_trail','2k')]:
    f=json.loads(rd(f'https://api.polyhaven.com/files/{i}'))
    for k,n in [('Diffuse','d'),('nor_gl','n'),('Rough','r'),('AO','o')]:
        if k in f:add(f[k][r]['jpg']['url'],f'a/{i}_{n}.jpg')
for i in ['grass_medium_02','namaqualand_rocks_01','namaqualand_stones_01','boulder_01','rock_moss_set_01','coast_land_rocks_02','namaqualand_cliff_02','wild_rooibos_bush','mountainside']:
    f=json.loads(rd(f'https://api.polyhaven.com/files/{i}'))
    g=f['gltf']['1k' if 'grass' in i or 'stones' in i else '2k']['gltf'];add(g['url'],f'a/{i}/{i}.gltf')
    for k,v in g['include'].items():add(v['url'],f'a/{i}/{k}')
def go(j):
    u,p=j;os.makedirs(os.path.dirname(p),exist_ok=True)
    if not os.path.exists(p):
        b=rd(u);open(p,'wb').write(b)
with ThreadPoolExecutor(8) as x:list(x.map(go,J))
import glob
for p in glob.glob('a/*/*.gltf'):
    g=json.load(open(p));A=g['accessors']
    print(p,[(m['name'],sum(A[q['indices']]['count']//3 for q in m['primitives']),A[m['primitives'][0]['attributes']['POSITION']]['min'],A[m['primitives'][0]['attributes']['POSITION']]['max']) for m in g['meshes']][:12])
