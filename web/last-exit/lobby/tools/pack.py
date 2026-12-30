"""Cuts a VRM down to what the game draws: python3 -I pack.py in.vrm out.vrm keepMaterialRegex keepSpringRegex texSize"""
import json,struct,sys,re,io
import numpy as np
from PIL import Image
src,dst,keep,spr,TS=sys.argv[1:6];TS=int(TS);keep=re.compile(keep);spr=re.compile(spr)
d=open(src,'rb').read();n=struct.unpack('<I',d[12:16])[0];g=json.loads(d[20:20+n]);B=d[28+n:]
CT={5121:np.uint8,5123:np.uint16,5125:np.uint32,5126:np.float32,5120:np.int8,5122:np.int16};NC={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}
def acc(i):
    a=g['accessors'][i];v=g['bufferViews'][a['bufferView']];t=np.dtype(CT[a['componentType']]);k=NC[a['type']];off=v.get('byteOffset',0)+a.get('byteOffset',0);st=v.get('byteStride',0) or t.itemsize*k
    r=np.frombuffer(B,np.uint8,(a['count']-1)*st+t.itemsize*k,off)
    return np.lib.stride_tricks.as_strided(r,(a['count'],t.itemsize*k),(st,1)).copy().view(t).reshape(a['count'],k)
bv,ac,out=[],[],bytearray()
def view(b,stride=0,target=0):
    while len(out)%4: out.append(0)
    v={'buffer':0,'byteOffset':len(out),'byteLength':len(b)}
    if stride: v['byteStride']=stride
    if target: v['target']=target
    out.extend(b);bv.append(v);return len(bv)-1
def put(a,ty,norm=False,target=34962,mm=False):
    a=np.ascontiguousarray(a);w=a.shape[1]*a.itemsize;st=0
    if w%4: p=np.zeros((len(a),(4-w%4)),np.uint8);b=np.hstack([a.view(np.uint8).reshape(len(a),w),p]);st=b.shape[1];raw=b.tobytes()
    else: raw=a.tobytes()
    if ty=='SCALAR': raw=a.tobytes();st=0
    c={v:k for k,v in CT.items()}[a.dtype.type];o={'bufferView':view(raw,st,target),'componentType':c,'count':len(a),'type':ty}
    if norm: o['normalized']=True
    if mm: o['min']=a.min(0).tolist();o['max']=a.max(0).tolist()
    ac.append(o);return len(ac)-1
V=g['extensions']['VRM'];grp=V['blendShapeMaster']['blendShapeGroups'];want=('blink','angry','a','o','joy','sorrow','surprised','fun')
grp=[x for x in grp if x.get('presetName','').lower() in want or x['name'].lower() in want];used={}
for x in grp:
    for b in x['binds']: used.setdefault(b['mesh'],set()).add(b['index'])
remap={};mats=set()
for mi,m in enumerate(g['meshes']):
    P=[p for p in m['primitives'] if keep.search(g['materials'][p['material']]['name'])]
    if not P: P=m['primitives'][:1];P=[{**P[0],'_empty':1}]
    by={}
    for p in P: by.setdefault(p['material'],[]).append(p)
    A=P[0]['attributes'];I={k:np.concatenate([acc(p['indices'])[:,0].astype(np.int64) for p in v]) if not v[0].get('_empty') else acc(v[0]['indices'])[:3,0].astype(np.int64)*0 for k,v in by.items()}
    u=np.unique(np.concatenate(list(I.values())));rm=np.zeros(acc(A['POSITION']).shape[0],np.int64);rm[u]=np.arange(len(u))
    pos=acc(A['POSITION'])[u].astype(np.float32);nor=acc(A['NORMAL'])[u];uv=acc(A['TEXCOORD_0'])[u].astype(np.float32)
    at={'POSITION':put(pos,'VEC3',mm=True),'NORMAL':put(np.clip(np.round(nor*127),-127,127).astype(np.int8),'VEC3',True)}
    at['TEXCOORD_0']=put(np.round(uv*65535).astype(np.uint16),'VEC2',True) if uv.min()>=0 and uv.max()<=1 else put(uv,'VEC2')
    if 'JOINTS_0' in A:
        j=acc(A['JOINTS_0'])[u];w=acc(A['WEIGHTS_0'])[u].astype(np.float64);w=w/np.maximum(w.sum(1,keepdims=True),1e-9);at['JOINTS_0']=put(j.astype(np.uint8 if j.max()<256 else np.uint16),'VEC4');at['WEIGHTS_0']=put(np.round(w*65535).astype(np.uint16),'VEC4',True)
    T=P[0].get('targets');tk=sorted(used.get(mi,[]));remap[mi]={o:i for i,o in enumerate(tk)};tg=[{'POSITION':put(acc(T[o]['POSITION'])[u].astype(np.float32),'VEC3',mm=True)} for o in tk] if T else None
    m['primitives']=[]
    for k,i in I.items():
        q=rm[i];q=q.astype(np.uint16 if len(u)<65535 else np.uint32).reshape(-1,1);e={'attributes':at,'indices':put(q,'SCALAR',target=34963),'material':k,'mode':4};mats.add(k)
        if tg: e['targets']=tg
        m['primitives'].append(e)
    m.pop('weights',None);m.pop('extras',None)
for x in grp:
    for b in x['binds']: b['index']=remap[b['mesh']][b['index']]
    x['materialValues']=[]
V['blendShapeMaster']['blendShapeGroups']=grp
for s in g['skins']: s['inverseBindMatrices']=put(acc(s['inverseBindMatrices']).astype(np.float32),'MAT4',target=0)
imgs,texs,done=[],[],{}
for i,m in enumerate(g['materials']):
    t=m.get('pbrMetallicRoughness',{}).get('baseColorTexture');nm=m['name'];M={'name':nm,'pbrMetallicRoughness':{}}
    if i in mats and t:
        s=g['textures'][t['index']]['source']
        if s not in done:
            v=g['bufferViews'][g['images'][s]['bufferView']];im=Image.open(io.BytesIO(B[v.get('byteOffset',0):v.get('byteOffset',0)+v['byteLength']]));z=TS if re.search('CLOTH|Body',nm) else TS//2;im=im.convert('RGBA');im.thumbnail((z,z),Image.LANCZOS);o=io.BytesIO();im.save(o,'WEBP',quality=84,method=6);imgs.append({'mimeType':'image/webp','bufferView':view(o.getvalue())});texs.append({'source':len(imgs)-1});done[s]=len(texs)-1
        M['pbrMetallicRoughness']['baseColorTexture']={'index':done[s]}
    g['materials'][i]=M
V['materialProperties']=[{'name':m['name'],'shader':'VRM_USE_GLTFSHADER','renderQueue':2000,'floatProperties':{},'vectorProperties':{},'textureProperties':{},'keywordMap':{},'tagMap':{}} for m in g['materials']]
S=V['secondaryAnimation'];nn=g['nodes'];S['boneGroups']=[b for b in S['boneGroups'] if b['bones'] and any(spr.search(nn[k]['name']) for k in b['bones'])]
V['meta']['texture']=-1
g.update(images=imgs,textures=texs,samplers=[],accessors=ac,bufferViews=bv,buffers=[{'byteLength':0}]);g['textures']=[{**t} for t in texs];g.pop('samplers');g.pop('animations',None)
g['extensionsUsed']=['VRM','KHR_mesh_quantization','KHR_materials_unlit'][:2]
while len(out)%4: out.append(0)
g['buffers'][0]['byteLength']=len(out);J=json.dumps(g,separators=(',',':'),ensure_ascii=False).encode();J+=b' '*(-len(J)%4)
open(dst,'wb').write(struct.pack('<III',0x46546C67,2,28+len(J)+len(out))+struct.pack('<II',len(J),0x4E4F534A)+J+struct.pack('<II',len(out),0x004E4942)+bytes(out));print(dst,(28+len(J)+len(out))>>10,'KB prims',sum(len(m['primitives']) for m in g['meshes']),'springs',len(S['boneGroups']))
