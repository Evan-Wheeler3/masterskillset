import json,sys,urllib.request,os,re
from concurrent.futures import ThreadPoolExecutor
def go(i):
    try:
        d=json.load(urllib.request.urlopen(urllib.request.Request(f'https://freesound.org/apiv2/sounds/{i}/?fields=id,name,username,license,duration,description,tags,previews,bitdepth,type',headers={'Authorization':'Token x'}),timeout=25))
        p=f'snd/raw/{i}.mp3'
        if not os.path.exists(p):
            open(p,'wb').write(urllib.request.urlopen(urllib.request.Request(d['previews']['preview-hq-mp3'],headers={'User-Agent':'Mozilla/5.0'}),timeout=50).read())
        json.dump({k:d[k] for k in('id','name','username','license')},open(f'snd/raw/{i}.json','w'))
        return f"{i} by {d['username']} | {d['name'][:50]} | {d['license'][-25:]} | {os.path.getsize(p)//1000}KB | {re.sub('<[^>]+>|\\s+',' ',d['description'])[:330]} | {','.join(d['tags'][:12])}"
    except Exception as e: return f'{i} ERR {e}'
import time
for i in sys.argv[1:]:
    if os.path.exists(f'snd/raw/{i}.mp3'): continue
    x=go(i); print(x,flush=True)
    if 'ERR' in x: print('stopping'); break
    time.sleep(2.5)
