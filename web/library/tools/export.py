"""geo.pkl + bake/*.npy -> raw/ (scene.json, mesh.bin) and out/tex/*.webp. Blender (x,y,z) becomes three.js (x,z,-y); v is flipped."""
import sys,os,json,pickle,numpy as np,pyoidn
import scene
from PIL import Image
from scipy.ndimage import distance_transform_edt
os.makedirs('raw',exist_ok=True);os.makedirs('out/tex',exist_ok=True);g=pickle.load(open('geo.pkl','rb'))
M=16.;enc=lambda a:np.uint8(np.clip(np.cbrt(np.clip(a,0,None)/M),0,1)*255+.5)
sw=lambda a:np.stack([a[...,0],a[...,2],-a[...,1]],-1)
blob=[];off=0
def put(a,st):
    global off
    b=np.ascontiguousarray(a).tobytes();o=off;blob.append(b);off+=len(b);p=(-off)%4;blob.append(b'\0'*p);off+=p;return dict(o=o,n=len(a),s=st)
def geom(v,n,uv,t,day,night,uv1=None):
    u,ix=np.unique(t.ravel(),return_inverse=True);v,n,uv=sw(v[u]),sw(n[u]),uv[u].copy();uv[:,1]=1-uv[:,1];lo,hi=v.min(0),v.max(0);sc=float((hi-lo).max())or 1.
    fl=np.floor(uv.min(0));ul=uv.min(0)-0*fl;us=float((uv.max(0)-ul).max())or 1.
    P=np.zeros((len(u),4),'u2');P[:,:3]=np.round((v-lo)/sc*65535);N=np.zeros((len(u),4),'i1');N[:,:3]=np.round(n*127);d=dict(lo=lo.tolist(),sc=sc,ul=ul.tolist(),us=us,p=put(P,8),n=put(N,4),u=put(np.uint16(np.round((uv-ul)/us*65535)),4))
    if uv1 is not None: w=uv1[u].copy();w[:,1]=1-w[:,1];d['u1']=put(np.uint16(np.round(np.clip(w,0,1)*65535)),4)
    else:
        for k,a in(('d',day),('k',night)): c=np.zeros((len(u),4),'u1');c[:,:3]=enc(a[u]);d[k]=put(c,4)
    d['i']=put(ix.astype('u4'),4);return d
def L(n):
    p=f'bake/{n}.npy'
    if not os.path.exists(p) and '--partial' in sys.argv: return np.load('bake/sky.npy')*.6 if n=='night' else np.ones((1024,1024,3),'f4')
    return np.load(p)
# ---- meshes
A=scene.patches(g['ARCH'],2048);B=scene.patches(g['VTX']);out=[]
for i,n in enumerate(A['names']): out.append(dict(mat=n,lm=1,**geom(A['v']+A['x']*.003,A['n'],A['uv'],A['t'][A['mi']==i],0,0,A['uv1'])))
pd,pn=L('props_ind')+L('props_sky'),L('props_night');k=len(B['v'])
def smooth(v,t,a,it=2):          # light over a scanned mesh is noisy per vertex: average along edges, and let lit neighbours fill the probes that sat inside something
    e=np.concatenate([t[:,[0,1]],t[:,[1,2]],t[:,[2,0]]]);_,w=np.unique(np.round(v,4),axis=0,return_inverse=True);w=w.ravel();m=w.max()+1;ok=(a.sum(1)>2e-5)*1.;c=np.bincount(w,ok,m)[:,None];b=np.stack([np.bincount(w,a[:,j]*ok,m) for j in range(3)],1)/np.maximum(c,1);g_=np.minimum(c,1);e=w[e]
    for i in range(it+6):
        s=b*g_*2;n=g_*2
        for x,y in((0,1),(1,0)): s+=np.stack([np.bincount(e[:,x],(b*g_)[e[:,y],j],m) for j in range(3)],1);n+=np.bincount(e[:,x],g_[e[:,y],0],m)[:,None]
        q=s/np.maximum(n,1e-9);b=q if i<it else np.where(g_>0,b,q);g_=np.maximum(g_,n>0)
    b=np.where(g_>0,b,a[ok>0].mean(0)*.5 if ok.any() else .02);return b[w]
def add(n,v,nr,uv,t,d,kn):
    if n in('blossom','tree_leaves','flora'): d,kn=smooth(v,t,d,2),smooth(v,t,kn,2)
    else: d,kn=smooth(v,t,d,1),smooth(v,t,kn,1)
    out.append(dict(mat=n,**geom(v,nr,uv,t,d,kn)))
for i,n in enumerate(B['names']): t=B['t'][B['mi']==i];add(n,B['v'],B['n'],B['uv'],t,pd[:k],pn[:k])
for n,l in g['PROP'].items():
    if n=='brass_candleholders_flame': continue
    V,N,U,T=[],[],[],[];q=0
    for v,nr,uv,t in l: V.append(v);N.append(nr);U.append(uv);T.append(np.asarray(t)+q);q+=len(v)
    N=np.concatenate(N);N/=np.linalg.norm(N,axis=1,keepdims=True)+1e-9;add(n,np.concatenate(V),N,np.concatenate(U),np.concatenate(T),pd[k:k+q],pn[k:k+q]);k+=q
assert k==len(pd)
# ---- books, grouped by shelf
bd=(L('books_ind')+L('books_sky')).reshape(-1,4,3).mean(1);bn=L('books_night').reshape(-1,4,3).mean(1);p,R,s=scene.bookmesh(g['BOOKS']);fb=np.where(np.abs(R[:,2,2])<.6)[0]
for a in(bd,bn): a[fb]=np.maximum(a[fb],a[len(p):])
bd,bn=bd[:len(p)],bn[:len(p)];tl=np.array([b[3] for b in g['BOOKS']]);C=np.array([[1,0,0],[0,0,1],[0,-1,0.]]);key=np.floor((p[:,0]+18)/6)*4+(p[:,1]>0)*2+(p[:,2]>4.5);o=np.argsort(key,kind='stable')
Mx=np.einsum('ij,njk,lk->nil',C,R,C)*s[:,None,[0,2,1]];mat=np.zeros((len(p),12),'f4');mat[:,:9]=Mx.transpose(0,2,1).reshape(-1,9);mat[:,9:]=sw(p);a=np.zeros((len(p),8),'u1');a[:,:3]=enc(bd);a[:,3]=tl;a[:,4:7]=enc(bn);a[:,7]=np.random.default_rng(1).integers(0,255,len(p));ks,st=np.unique(key[o],return_index=True)
books=dict(m=put(mat[o],48),a=put(a[o],8),groups=[[int(x),int(y)] for x,y in zip(st,np.r_[st[1:],len(p)]-st)])
open('raw/mesh.bin','wb').write(b''.join(blob))
# ---- light maps
def oidn(a):
    a=np.ascontiguousarray(a.astype('f4'));b=np.zeros_like(a)
    with pyoidn.Device() as dev:
        dev.commit();f=pyoidn.Filter(dev,'RTLightmap');f.set_image('color',a,pyoidn.OIDN_FORMAT_FLOAT3);f.set_image('output',b,pyoidn.OIDN_FORMAT_FLOAT3);f.commit();f.execute();e=dev.get_error()
        if e: print('oidn',e)
        f.release()
    return np.maximum(b,0)
def fill(a):                     # spread light into the gutters between charts; dark texels inside a chart stay dark
    k=A['mask'] if len(a)==2048 else A['mask'].reshape(1024,2,1024,2).min((1,3));m=(k==0)|((k==2)&(a.sum(-1)<=1e-7));i=distance_transform_edt(m,return_distances=False,return_indices=True);return a[i[0],i[1]]
def webp(a,n,q): Image.fromarray(a[::-1]).save(f'out/tex/{n}.webp',quality=q,method=5)
E={'day':fill(L('ind')+L('sky')),'night':fill(L('night'))}
for k_,a in E.items():
    a=oidn(a);webp(np.uint8(np.clip(np.cbrt(a/5),0,1)*255+.5),'lm_'+k_,95);r=[]
    for i in range(3): r.append(oidn(fill(L(f'ind{i}')+L(f'sky{i}') if k_=='day' else L(f'night{i}'))) @ np.array([.3,.59,.11]))
    r=np.stack(r,-1);r=r/np.maximum(r.mean(-1,keepdims=True),1e-4);webp(np.uint8(np.clip(r/2.5,0,1)*255+.5),'lm_'+k_+'_dir',88)
# ---- textures
mats={};done={}
def tex(path,kind,size):
    n=os.path.basename(path).split('.')[0]
    if n in('diff','nor','arm'): n=path.split('/')[-2]+'_'+n
    n=n.replace('_1k','').replace('_gl','')
    if n not in done:
        im=Image.open(path);im=im.convert('RGBA' if im.mode=='RGBA' else 'RGB');w,h=im.size
        if '_rough' in path: r=im.convert('L');im=Image.merge('RGB',(Image.new('L',im.size,255),r,Image.new('L',im.size,0)))      # some scans only have a roughness map
        f=min(1,size/max(w,h));im=im.resize((max(1,round(w*f)),max(1,round(h*f))),Image.LANCZOS);im.save(f'out/tex/{n}.webp',quality={'diff':84,'nor':84,'arm':76}[kind],method=5);done[n]=1
    return n
BIG={'gothic_statue','floor','stone','plaster','marble','parquet','shelf','flora','blossom','tree_leaves','horse_statue_01'}
for m in {o['mat'] for o in out}:
    s=scene.SURF.get(m) or g['MATS'][m];d={k:v for k,v in s.items() if k in('color','rough','metal')}
    for k in('diff','nor','arm'):
        if k in s and not(m.endswith('_glass')): d[k]=tex(s[k],k,1024 if m in BIG or m in scene.SURF else 512)
    mats[m]=d
for k in('diff','nor','arm'): tex(f'tex/spine_{k}.png',k,2048 if k!='arm' else 1024)
tex('tex/window.png','diff',1600);tex(g['MATS']['flame']['diff'],'diff',256)
# ---- sky: HDRI upper half, same cube-root code, turned so the glow is towards +x
import bpy
im=bpy.data.images.load(os.path.abspath('dl/belfast_sunset_puresky/belfast_sunset_puresky.hdr'));w,h=im.size;a=np.empty(w*h*4,'f');im.pixels.foreach_get(a);a=a.reshape(h,w,4)[::-1,:,:3];a=a[:h//2];col=a.mean(0).sum(1);pk=int(np.argmax(np.convolve(np.r_[col,col],np.ones(200),'same')[200:200+w]))+200;a=np.roll(a,w//2-pk%w,1)
a=np.minimum(a,np.quantile(a,.995));a=a/a.mean()*2.6;Image.fromarray(enc(a)).resize((1536,384),Image.LANCZOS).save('out/tex/sky.webp',quality=88)
isl=g['ISL'];f=lambda q:np.round(q,3).tolist()
json.dump(dict(M=M,meshes=out,books=books,mats=mats,solids=[f([float(v) for v in q]) for q in g['SOL']],flames=[f([a,c,-b,d]) for a,b,c,d in g['FLAME']],island=dict(c=isl['c'],half=isl['half'],n=isl['n'],h=f(isl['h'].ravel())),sun=f(sw(g['SUN'])),pads=[f([a,-b,c]) for a,b,c in g['PADS']]),open('raw/scene.json','w'))
print('meshes',len(out),'verts',sum(o['p']['n'] for o in out),'tris',sum(o['i']['n'] for o in out)//3,'raw MB',off/1e6)
