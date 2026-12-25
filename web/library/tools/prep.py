"""prep.py before|after: downloads that the asset packages leave out, leaf cut-outs, and recoloured woods. Run from the work folder."""
import io,json,os,sys,urllib.request
import numpy as np
from PIL import Image
from concurrent.futures import ThreadPoolExecutor
from fetch import raw
files=lambda i:json.loads(raw('https://api.polyhaven.com/files/'+i))
SURF='floor_tiles_06 marble_01 white_plaster_02 dark_wood wood_table_001 herringbone_parquet church_bricks_02 forest_ground_04 mossy_rock'.split()
SOUNDS=(343742,798842,853607,861369,633291)
def surface(d):
    j=files(d)
    for k,n in(('arm','arm'),('nor_gl','nor'),('Diffuse','diff')): open(f'dl/{d}/{n}.jpg','wb').write(raw(j[k]['1k']['jpg']['url']))
def cutout(a):                 # the glTF files leave the opacity maps out: put them into the colour maps
    asset,key,diff,out=a;r=files(asset)[key]['1k'];m=Image.open(io.BytesIO(raw((r.get('png') or r['jpg'])['url']))).convert('L');d=Image.open(f'dl/{asset}/textures/{diff}_1k.jpg').convert('RGB');d.putalpha(m.resize(d.size));d.save(f'tex/{out}.png')
def sound(i):
    u=json.loads(urllib.request.urlopen(urllib.request.Request(f'https://freesound.org/apiv2/sounds/{i}/',headers={'Authorization':'Token '+os.environ.get('FREESOUND_KEY','')}),timeout=60).read());assert 'zero' in u['license'] or 'Zero' in u['license'],u['license'];open(f'snd/{i}.mp3','wb').write(raw(u['previews']['preview-hq-mp3']))
if sys.argv[1]=='before':
    for d in('tex','snd','out/tex','out/snd'): os.makedirs(d,exist_ok=True)
    with ThreadPoolExecutor(6) as e: list(e.map(surface,SURF));list(e.map(cutout,[('fern_02','Alpha','fern_02_diff','fern_02'),('periwinkle_plant','opacity','periwinkle_plant_diff','periwinkle_plant'),('dutch_ship_medium','sails_alpha','dutch_ship_medium_sails_diff','dutch_ship_medium_sails')]));list(e.map(sound,SOUNDS))
else:
    a=np.asarray(Image.open('dl/dark_wood/diff.jpg').convert('RGB')).astype('f')/255;l=a.mean(2,keepdims=True);l=l/l.mean();Image.fromarray(np.uint8(np.clip(l**1.15*np.array([.36,.225,.14])*.62+a*.30,0,1)*255)).save('tex/shelf_diff.png')
    b=np.asarray(Image.open('tex/blossom.png')).astype('f')/255;Image.fromarray(np.uint8(np.dstack([np.clip(b[...,:3]**.8*np.array([1.12,1.02,1.02]),0,1),b[...,3]])*255)).save('tex/blossom.png')
