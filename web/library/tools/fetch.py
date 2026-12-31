"""fetch.py outdir res id... : Poly Haven models (gltf), textures (diff, nor_gl, arm) and hdris"""
import json,sys,urllib.request,pathlib,concurrent.futures as cf
UA={'User-Agent':'asset-fetch'}
def raw(u): return urllib.request.urlopen(urllib.request.Request(u,headers=UA),timeout=120).read()
def save(p,u):
    if not p.exists(): p.parent.mkdir(parents=True,exist_ok=True); p.write_bytes(raw(u))
def one(out,res,i):
    try:
        d=json.loads(raw("https://api.polyhaven.com/files/"+i)); o=pathlib.Path(out)/i
        if 'gltf' in d and res in d['gltf']:
            g=d['gltf'][res]['gltf']; save(o/f'{i}.gltf',g['url'])
            for k,x in g['include'].items():
                if '..' in k or k.startswith('/'): raise ValueError(k)
                save(o/k,x['url'])
        elif 'hdri' in d: save(o/f'{i}.hdr',d['hdri'][res]['hdr']['url'])
        elif 'blend' in d and 'Diffuse' not in d: save(o/f'{i}.blend',d['blend'][res]['blend']['url']); [save(o/k,x['url']) for k,x in d['blend'][res]['blend']['include'].items() if '..' not in k]
        else:
            for m,n in (('Diffuse','diff'),('nor_gl','nor'),('arm','arm'),('Displacement','disp')):
                if m in d: save(o/f'{n}.jpg',d[m][res]['jpg']['url'])
        return i,'ok'
    except Exception as e: return i,repr(e)
if __name__=='__main__':
    with cf.ThreadPoolExecutor(8) as e:
        for r in e.map(lambda i:one(sys.argv[1],sys.argv[2],i),sys.argv[3:]): print(*r)
