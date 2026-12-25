# flora atlas 1024: [0,0] ivy leaf, [1,0] lily pad, [0,1] lotus petal | koi, [1,1] grass; and blossom.png: 4 jacaranda panicles rendered in Cycles
import numpy as np,bpy,math
from PIL import Image,ImageDraw,ImageFilter
from scipy.ndimage import gaussian_filter as gf
N=512;y,x=np.mgrid[:N,:N]/N*2-1.;y=-y;rg=np.random.default_rng(3)
def nz(s,seed): n=gf(np.random.default_rng(seed).standard_normal((N,N)),s);return n/n.std()
out=np.zeros((1024,1024,4))
# ivy: base of the leaf at (0,-.8)
yy=y+.45;a=np.arctan2(x,yy);r=np.hypot(x,yy);lob=.62+.52*np.exp(-(a/.33)**2)+.30*np.exp(-((np.abs(a)-1.15)/.30)**2)+.12*np.exp(-((np.abs(a)-2.15)/.35)**2)-.42*np.exp(-((np.abs(a)-3.14)/.28)**2)
al=np.clip((lob*.98-r)*60,0,1);v=np.zeros((N,N))
for t in(0,1.15,-1.15,2.1,-2.1): d=np.abs(np.sin(a-t))*r+(np.cos(a-t)<0)*9;v=np.maximum(v,np.exp(-(d/(.018*(1.3-r).clip(.2)))**2))
c=np.array([.13,.27,.07])*(1+.18*nz(30,1)+.08*nz(4,2))[...,None];c=c*(1-v[...,None]*.6)+np.array([.50,.60,.30])*v[...,None]*.6;c*=(.75+.35*r)[...,None]
stem=(np.abs(x)<.018)&(y<-.40)&(y>-1);al=np.maximum(al,stem);out[:N,:N]=np.dstack([c,al])
# lily pad
r=np.hypot(x,y);a=np.arctan2(y,x);al=np.clip((.95+.012*np.sin(a*9)-r)*80,0,1)*np.clip((np.abs(a)-.13*(r<2))*r*60-1,0,1);v=np.exp(-((np.abs((a/(2*np.pi)*22)%1-.5))*2*np.pi*r/22/.013)**2)*np.clip(1.1-r,0,1)
c=np.array([.15,.33,.10])*(1+.16*nz(40,5)+.05*nz(5,6))[...,None];c=c*(1-.45*v[...,None])+np.array([.42,.58,.25])*.45*v[...,None];rim=np.clip((r-.80)/.15,0,1)**2;c=c*(1-rim[...,None]*.6)+np.array([.40,.13,.09])*rim[...,None]*.6
out[:N,N:]=np.dstack([c,al])
# lotus petal, left half of cell (0,1): u across, v from base to tip
u=(np.mgrid[:N,:N][1]%256)/255*2-1;t=1-np.mgrid[:N,:N][0]/511.
w=np.sin(np.clip(t,0,1)**.75*np.pi)**.7*.95;al=np.clip((w-np.abs(u))*40,0,1);c=np.array([1,.93,.90])*(1-t[...,None]**1.5)+np.array([.93,.45,.62])*t[...,None]**1.5;c*=(1-.10*np.abs(np.sin(u*24))*(t<.9))[...,None]
P=np.dstack([c,al]);
# koi skin, right half: v along the body
pal=nz(26,8)+.3*nz(9,9);k=np.where((pal>.15)[...,None],np.array([.92,.26,.04]),np.array([.95,.91,.84]));k=np.where((nz(18,10)>1.5)[...,None],np.array([.06,.05,.06]),k);sc=.93+.07*np.cos(np.mgrid[:N,:N][1]*.55)*np.cos(np.mgrid[:N,:N][0]*.55);k=k*sc[...,None]
cell=P.copy();cell[:,256:]=np.dstack([k,np.ones((N,N))])[:,256:];out[N:,:N]=cell
# grass / stem green, opaque gradient
g=1-np.mgrid[:N,:N][0]/511.;c=np.array([.10,.17,.04])*(1-g[...,None])+np.array([.42,.50,.16])*g[...,None];c*=(1+.1*nz(12,12))[...,None];out[N:,N:]=np.dstack([c,np.ones((N,N))])
# bleed colour under the cut-out edge
rgb=out[...,:3]*out[...,3:];w=out[...,3].copy();acc=rgb.copy();ww=w.copy()
for s in(2,6,20): acc+=np.dstack([gf(rgb[...,i],s) for i in range(3)])*.02;ww+=gf(w,s)*.02
rgb=acc/np.maximum(ww,1e-5)[...,None];rgb=np.where(out[...,3:]>.99,out[...,:3],rgb)
Image.fromarray(np.uint8(np.clip(np.dstack([rgb,out[...,3]]),0,1)*255)).save('tex/flora.png')
# ---- blossoms
bpy.ops.wm.read_factory_settings(use_empty=True);S=bpy.context.scene;S.render.engine='CYCLES';S.cycles.samples=48;S.cycles.use_denoising=False;S.render.film_transparent=True;S.render.resolution_x=S.render.resolution_y=1024;S.view_settings.view_transform='Standard'
def bell():
    vs=[];fs=[];cs=[];nr,na=7,20
    for i in range(nr):
        t=i/(nr-1);
        for j in range(na):
            a=2*np.pi*j/na;lobe=.5+.5*np.cos(5*a);R=.05+.10*t**.6+(.17*(t-.72)/.28*(.45+.55*lobe) if t>.72 else 0);z=t*.62-(.10*max(0,t-.8)/.2*lobe)
            vs.append((R*np.cos(a),R*np.sin(a),z));q=min(1,t*1.3);cs.append((.30+.10*(1-q)+.08*lobe*t,.20+.10*(1-q)+.05*lobe*t,.72+.05*t,1))
    for i in range(nr-1):
        for j in range(na): fs.append((i*na+j,i*na+(j+1)%na,(i+1)*na+(j+1)%na,(i+1)*na+j))
    return np.array(vs),np.array(fs),np.array(cs)
bv,bf,bc=bell();V=[];F=[];C=[];n0=0
from mathutils import Matrix,Vector
for p in range(4):
    ox,oz=(p%2)*2-1,1-(p//2)*2;ht=[1.75,1.6,1.3,1.8][p];rr=[.42,.5,.55,.36][p]
    for q in range([95,90,80,84][p]):
        t=rg.uniform(0,1);an=rg.uniform(0,6.28);rad=rr*(1-t*.75)*rg.uniform(.08,1);pos=Vector((ox+rad*math.cos(an),rad*math.sin(an),oz-.86+t*ht*.88))
        d=Vector((math.cos(an),math.sin(an),rg.uniform(-.9,.5))).normalized();m=d.to_track_quat('Z','Y').to_matrix();s=rg.uniform(.30,.46)*(1-.45*t);
        V.append((bv*s)@np.array(m).T+np.array(pos));F.append(bf+n0);b=rg.uniform(.75,1.25);cc=bc.copy();cc[:,:3]*=b;cc[:,0]*=rg.uniform(.85,1.3);C.append(cc);n0+=len(bv)
me=bpy.data.meshes.new('b');me.from_pydata(np.concatenate(V).tolist(),[],np.concatenate(F).tolist());ca=me.color_attributes.new('c','FLOAT_COLOR','POINT');ca.data.foreach_set('color',np.concatenate(C).ravel().astype('f'));me.shade_smooth()
m=bpy.data.materials.new('b');m.use_nodes=True;nt=m.node_tree;nt.nodes.clear();o=nt.nodes.new('ShaderNodeOutputMaterial');a=nt.nodes.new('ShaderNodeAttribute');a.attribute_name='c';d=nt.nodes.new('ShaderNodeBsdfDiffuse');t=nt.nodes.new('ShaderNodeBsdfTranslucent');mx=nt.nodes.new('ShaderNodeMixShader');mx.inputs[0].default_value=.45
for q in(d,t): nt.links.new(a.outputs['Color'],q.inputs['Color'])
nt.links.new(d.outputs[0],mx.inputs[1]);nt.links.new(t.outputs[0],mx.inputs[2]);nt.links.new(mx.outputs[0],o.inputs[0]);me.materials.append(m)
ob=bpy.data.objects.new('b',me);S.collection.objects.link(ob);w=bpy.data.worlds.new('w');S.world=w;w.use_nodes=True;w.node_tree.nodes['Background'].inputs[0].default_value=(1,1,1,1);w.node_tree.nodes['Background'].inputs[1].default_value=1.25
cd=bpy.data.cameras.new('c');cd.type='ORTHO';cd.ortho_scale=4;co=bpy.data.objects.new('c',cd);co.location=(0,-8,0);co.rotation_euler=(math.pi/2,0,0);S.collection.objects.link(co);S.camera=co
S.render.filepath='tex/blossom.png';bpy.ops.render.render(write_still=True)
im=np.asarray(Image.open('tex/blossom.png')).astype('f')/255;al=im[...,3];rgb=im[...,:3]*al[...,None];w=al.copy()
for s in(2,8,30): rgb=rgb+np.dstack([gf(im[...,i]*al,s) for i in range(3)])*.02;w=w+gf(al,s)*.02
rgb=np.where(al[...,None]>.98,im[...,:3],rgb/np.maximum(w,1e-5)[...,None]);Image.fromarray(np.uint8(np.clip(np.dstack([rgb,al]),0,1)*255)).save('tex/blossom.png')
