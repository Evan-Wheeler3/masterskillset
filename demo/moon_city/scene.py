#!/usr/bin/env python3
"""Moon city at sunrise. scene.py --width 1200 --samples 32 --out draft"""
import bpy,math,random,argparse,sys,os
import numpy as np
from mathutils import Vector as V,Matrix
HERE=os.path.dirname(os.path.abspath(__file__)); DL=os.path.join(HERE,'../../assets/downloads/moon_city')
ap=argparse.ArgumentParser(); ap.add_argument('--width',type=int,default=1000); ap.add_argument('--samples',type=int,default=32)
ap.add_argument('--src',default=DL); ap.add_argument('--astro',default=os.path.join(DL,'astro.blend')); ap.add_argument('--out',default='draft'); ap.add_argument('--crop',type=float,nargs=4)
A=ap.parse_args(); SRC=os.path.abspath(A.src); random.seed(7); rng=np.random.default_rng(7)
bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene; col=sc.collection
SUN_AZ,SUN_EL=math.radians(17.5),math.radians(3.6)      # azimuth from +Y towards +X
SUN=V((math.sin(SUN_AZ)*math.cos(SUN_EL),math.cos(SUN_AZ)*math.cos(SUN_EL),math.sin(SUN_EL)))
def link(o): col.objects.link(o); return o
LATER=[]                                       # heavy meshes join the scene last: operators re-evaluate everything
import time; T0=time.time()
def tick(s): print('TICK',s,round(time.time()-T0,1),flush=True)
_inst={}
def inst(key,make,m,loc,scale=(1,1,1),rot=(0,0,0)):
    if key not in _inst:
        make(); o=bpy.context.object; _inst[key]=o.data; o.data.materials.append(m); bpy.data.objects.remove(o)
    o=link(bpy.data.objects.new(key,_inst[key])); o.location=loc; o.scale=scale; o.rotation_euler=rot; return o
# ---------- materials
def mat(name,base=(.5,.5,.5),rough=.5,metal=0,em=None,es=0):
    m=bpy.data.materials.new(name); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value=(*base,1); b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal
    if em: b.inputs['Emission Color'].default_value=(*em,1); b.inputs['Emission Strength'].default_value=es
    return m
def img(p,colour=False):
    i=bpy.data.images.load(p,check_existing=True); i.colorspace_settings.name='sRGB' if colour else 'Non-Color'; return i
def find(aid,k):
    d=f'{SRC}/{aid}'; return next(f'{d}/{f}' for f in os.listdir(d) if f.startswith(k))
def ground(name,aid,scale,tint=1.0,far=None,nstr=1.0):
    m=bpy.data.materials.new(name); m.use_nodes=True; nt=m.node_tree; b=nt.nodes['Principled BSDF']; L=nt.links.new; N=nt.nodes.new
    tc=N('ShaderNodeTexCoord')
    def t(k,s,c=False,a=aid):
        mp=N('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(s,s,s); L(tc.outputs['Object'],mp.inputs[0])
        n=N('ShaderNodeTexImage'); n.image=img(find(a,k),c); L(mp.outputs[0],n.inputs[0]); return n.outputs[0]
    c=t('Diffuse',scale,True); h=N('ShaderNodeHueSaturation'); h.inputs['Saturation'].default_value=.35; h.inputs['Value'].default_value=tint; L(c,h.inputs['Color'])
    out=h.outputs[0]
    nm=N('ShaderNodeNormalMap'); nm.inputs['Strength'].default_value=nstr; L(t('nor_gl',scale),nm.inputs['Color']); nrm=nm.outputs[0]
    if far:                                                   # break up tiling, add mid-scale relief
        no=N('ShaderNodeTexNoise'); no.inputs['Scale'].default_value=far; no.inputs['Detail'].default_value=12; no.inputs['Roughness'].default_value=.62; L(tc.outputs['Object'],no.inputs['Vector'])
        bu=N('ShaderNodeBump'); bu.inputs['Distance'].default_value=.25/far; bu.inputs['Strength'].default_value=.55; L(no.outputs[0],bu.inputs['Height']); L(nrm,bu.inputs['Normal']); nrm=bu.outputs[0]
        r=N('ShaderNodeMapRange'); r.inputs[1].default_value=.3;r.inputs[2].default_value=.7;r.inputs[3].default_value=.65;r.inputs[4].default_value=1.2; L(no.outputs[0],r.inputs[0])
        mx=N('ShaderNodeMix'); mx.data_type='RGBA'; mx.blend_type='MULTIPLY'; mx.inputs[0].default_value=1; L(out,mx.inputs[6]); L(r.outputs[0],mx.inputs[7]); out=mx.outputs[2]
    L(out,b.inputs['Base Color']); L(nrm,b.inputs['Normal']); b.inputs['Roughness'].default_value=.95; b.inputs['Specular IOR Level'].default_value=.15
    return m
# ---------- terrain
P=np.random.default_rng(3).permutation(512); G=np.random.default_rng(4).uniform(-1,1,(512,2))
def noise(x,y):
    xi,yi=np.floor(x).astype(int),np.floor(y).astype(int); fx,fy=x-xi,y-yi
    u,v=fx*fx*fx*(fx*(fx*6-15)+10),fy*fy*fy*(fy*(fy*6-15)+10)
    def g(a,b): k=P[(P[(xi+a)&511]+yi+b)&511]; return G[k,0]*(fx-a)+G[k,1]*(fy-b)
    return (g(0,0)*(1-u)+g(1,0)*u)*(1-v)+(g(0,1)*(1-u)+g(1,1)*u)*v
def fbm(x,y,o=6,ridge=False):
    s=0;a=1;t=0
    for i in range(o):
        n=noise(x*2**i+i*17.3,y*2**i-i*9.1); n=(1-2.2*np.abs(n))**1 if ridge else n*1.6
        s=s+a*n;t+=a;a*=.5
    return s/t
def craters(x,y,n,box,rmin,rmax,seed,depth=.22,polar=False):
    r=np.random.default_rng(seed); h=np.zeros_like(x)
    for _ in range(n):
        R=rmin*(rmax/rmin)**(r.random()**2.2); cx=r.uniform(box[0],box[1]); cy=r.uniform(box[2],box[3])
        if x.size>9:                                        # only touch the rows and columns near this crater
            jj=np.where((np.hypot(x,y).min(1)<math.hypot(cx,cy)+2.4*R)&(np.hypot(x,y).max(1)>math.hypot(cx,cy)-2.4*R))[0] if not polar else np.where(abs(rr[:,0]-math.hypot(cx,cy))<2.4*R)[0]
            if not len(jj): continue
            q=slice(jj[0],jj[-1]+1); xq,yq,hq=x[q],y[q],h[q]
        else: xq,yq,hq=x,y,h
        d2=(xq-cx)**2+(yq-cy)**2; k=d2<(2.4*R)**2
        if not k.any(): continue
        d=np.sqrt(d2[k])/R
        hq[k]+=R*depth*np.where(d<1,1.25*d*d-1.0,.25*np.exp(-(d-1)*3.2))
    return h
def grid(name,x,y,z,m):
    ny,nx=x.shape; me=bpy.data.meshes.new(name); co=np.stack([x,y,z],-1).reshape(-1,3).astype('f4')
    i=np.arange((ny-1)*(nx-1)); r,c=i//(nx-1),i%(nx-1); a=r*nx+c; f=np.stack([a,a+1,a+nx+1,a+nx],-1).astype('i4')
    me.vertices.add(len(co)); me.vertices.foreach_set('co',co.ravel()); me.loops.add(f.size); me.loops.foreach_set('vertex_index',f.ravel())
    me.polygons.add(len(f)); me.polygons.foreach_set('loop_start',np.arange(0,f.size,4,dtype='i4')); me.update(); me.polygons.foreach_set('use_smooth',np.ones(len(f),bool))
    me.materials.append(m); o=bpy.data.objects.new(name,me); LATER.append(o); return o
FLOOR=-165.
def valley(x,y):
    r=np.hypot(x,y); az=np.degrees(np.arctan2(x,y))
    h=FLOOR+10*fbm(x/900,y/900,5)+1.2*fbm(x/60,y/60,4)
    h+=craters(x,y,420,(-5500,5500,250,9500),9,330,11,polar=x.size>9)
    w=np.clip((r-5200)/4200,0,1); w=w*w*(3-2*w)
    dip=1-.60*np.exp(-((az-17.5)/7.5)**2)                     # saddle where the sun comes up
    big=.55+.75*(fbm(x/3800+4.2,y/3800+1.7,3)+.5)
    return h+w*(np.clip(fbm(x/2600,y/2600,8,True)*1150*big+90,40,None))*dip
nr,na=1500,1500
rr=np.geomspace(60,16000,nr)[:,None]; aa=np.radians(np.linspace(-42,42,na))[None,:]
X_,Y_=rr*np.sin(aa),rr*np.cos(aa); Zv=valley(X_,Y_)
far=ground('far','moon_dusted_02',1/38,.95,far=1/45); grid('valley',X_,Y_,Zv,far)
def height(x,y): return float(valley(np.array([[x]],float),np.array([[y]],float))[0,0])
# near ledge: real displaced regolith
from PIL import Image
def dispmap(aid):
    i=bpy.data.images.load(find(aid,'Displacement'),check_existing=True); i.colorspace_settings.name='Non-Color'; w,h=i.size; b=np.empty(w*h*4,'f4'); i.pixels.foreach_get(b); d=b.reshape(h,w,4)[...,0]; return d-d.mean()
D1=dispmap('moon_footprints_01'); 
def samp(D,x,y,s):
    h,w=D.shape; u,v=(x*s%1)*w,(y*s%1)*h; i,j=np.floor(u).astype(int),np.floor(v).astype(int); a,b=u-i,v-j
    return (D[j%h,i%w]*(1-a)+D[j%h,(i+1)%w]*a)*(1-b)+(D[(j+1)%h,i%w]*(1-a)+D[(j+1)%h,(i+1)%w]*a)*b
nx,ny=1700,1700
t=np.linspace(0,1,ny)[:,None]; ys=1.2+14*t**1.4; xs=np.linspace(-1,1,nx)[None,:]*(1.5+ys*.75)
Xn=np.broadcast_to(xs,(ny,nx)).copy(); Yn=np.broadcast_to(ys,(ny,nx)).copy()
edge=9.35+.9*fbm(Xn/3,Xn*0+2.3,4)+.05*Xn
lz=.10*fbm(Xn/2.2,Yn/2.2,4)+craters(Xn,Yn,60,(-8,12,2,13),.10,.75,5,.17)*np.clip((np.hypot(Xn+1.2,Yn-7.2)-.8)/.8,0,1)
lz+=samp(D1,Xn,Yn,1/2.2)*.11
drop=np.clip(Yn-edge,0,None); lz-=drop**1.6*1.6; lz+=.12*np.exp(-((Yn-edge)/.6)**2)
near=ground('near','moon_footprints_01',1/2.2,1.0,nstr=.8); grid('ledge',Xn,Yn,lz,near)
def ledge(x,y):
    j=int(np.argmin(abs(ys[:,0]-y))); i=int(np.argmin(abs(Xn[j]-x))); return float(lz[j,i])
tick('terrain')
# ---------- rocks
ROCK=[]
for k in range(1,8):
    a=f'moon_rock_0{k}'; before=set(sc.objects); bpy.ops.import_scene.gltf(filepath=f'{SRC}/{a}/{a}.gltf')
    for o in set(sc.objects)-before:
        if o.type=='MESH':
            me=o.data; me.transform(o.matrix_world); c=np.array([v.co for v in me.vertices]); mid=(c.max(0)+c.min(0))/2; s=1/np.ptp(c,0).max()
            me.transform(Matrix.Scale(s,4)@Matrix.Translation(-V(mid))); ROCK.append(me)
        bpy.data.objects.remove(o)
def rock(x,y,z,s):
    o=link(bpy.data.objects.new('rock',random.choice(ROCK))); o.location=(x,y,z); o.scale=(s,s,s*random.uniform(.7,1)); o.rotation_euler=(random.uniform(-.4,.4),random.uniform(-.4,.4),random.uniform(0,6.3))
for _ in range(330):
    y=random.uniform(3.2,10.4); x=random.uniform(-.2*y,.62*y); s=.02*(1/(random.random()+.03))**.75
    if math.hypot(x+1.1,y-7.2)<.9+s: continue
    rock(x,y,ledge(x,y)+s*.12,min(s,.34))
for x,y,s in((3.1,8.3,.62),(3.75,8.9,.4),(4.9,9.2,.95),(1.5,9.4,.26),(.35,9.6,.2),(2.3,6.7,.22)): rock(x,y,ledge(x,y)+s*.16,s)
# ---------- the building on the left
hull=mat('hull',(.17,.178,.195),.42,.0); hull2=mat('hull_dark',(.045,.05,.06),.38,0); gap=mat('gap',(.01,.01,.012),.6)
warm=mat('warm',(0,0,0),.5,0,(1,.50,.17),1.5); cyan=mat('cyan',(0,0,0),.5,0,(.10,.62,1),3.2); orange=mat('orange',(.75,.16,.03),.45)
for m,s in((hull,.55),(hull2,.5)):                             # worn, dusty surface from scanned metal
    nt=m.node_tree; b=nt.nodes['Principled BSDF']; tc=nt.nodes.new('ShaderNodeTexCoord'); mp=nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(s,)*3; nt.links.new(tc.outputs['Object'],mp.inputs[0])
    base=b.inputs['Base Color'].default_value[:3]
    n=nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=2.2; n.inputs['Detail'].default_value=9; nt.links.new(tc.outputs['Object'],n.inputs['Vector'])
    n2=nt.nodes.new('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value=38; n2.inputs['Detail'].default_value=6; nt.links.new(tc.outputs['Object'],n2.inputs['Vector'])
    r=nt.nodes.new('ShaderNodeMapRange'); r.inputs[1].default_value=.35;r.inputs[2].default_value=.7;r.inputs[3].default_value=.66;r.inputs[4].default_value=.8; b.inputs['Specular IOR Level'].default_value=.06; nt.links.new(n.outputs[0],r.inputs[0]); nt.links.new(r.outputs[0],b.inputs['Roughness'])
    # regolith dust climbing up from the ground
    sx=nt.nodes.new('ShaderNodeSeparateXYZ'); g=nt.nodes.new('ShaderNodeNewGeometry'); nt.links.new(g.outputs['Position'],sx.inputs[0])
    d=nt.nodes.new('ShaderNodeMapRange'); d.inputs[1].default_value=0;d.inputs[2].default_value=1.0;d.inputs[3].default_value=1.1;d.inputs[4].default_value=0; nt.links.new(sx.outputs[2],d.inputs[0])
    mu=nt.nodes.new('ShaderNodeMath'); mu.operation='MULTIPLY'; nt.links.new(d.outputs[0],mu.inputs[0]); nt.links.new(n.outputs[0],mu.inputs[1])
    mx=nt.nodes.new('ShaderNodeMix'); mx.data_type='RGBA'; mx.inputs[6].default_value=(*base,1); mx.inputs[7].default_value=(.22,.21,.20,1); nt.links.new(mu.outputs[0],mx.inputs[0]); nt.links.new(mx.outputs[2],b.inputs['Base Color'])
    bu=nt.nodes.new('ShaderNodeBump'); bu.inputs['Strength'].default_value=.12; bu.inputs['Distance'].default_value=.004; nt.links.new(n2.outputs[0],bu.inputs['Height']); nt.links.new(bu.outputs[0],b.inputs['Normal'])
def box(x0,x1,y0,y1,z0,z1,m,bev=.012,seg=3):
    me=bpy.data.meshes.new('b'); v=[(x,y,z) for x in(x0,x1) for y in(y0,y1) for z in(z0,z1)]
    me.from_pydata(v,[],[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)]); me.materials.append(m); o=link(bpy.data.objects.new('b',me))
    if bev: k=o.modifiers.new('b','BEVEL'); k.width=bev; k.segments=seg; me.shade_smooth()
    if bev: k.harden_normals=True
    return o
def tube(pts,r,m,cyc=False):
    cu=bpy.data.curves.new('t','CURVE'); cu.dimensions='3D'; cu.bevel_depth=r; cu.bevel_resolution=6; sp=cu.splines.new('POLY'); sp.points.add(len(pts)-1); sp.use_cyclic_u=cyc
    for i,p in enumerate(pts): sp.points[i].co=(*p,1)
    cu.materials.append(m); return link(bpy.data.objects.new('t',cu))
WX,END=-1.72,8.25                                              # wall plane, far corner
box(-9,WX-.06,-1,END-.06,-1,9,gap,0)
bays=[(END,6.42),(6.36,4.55),(4.49,3.05),(2.99,1.5),(1.44,-.2)]
rows=[(-.5,.42),(.46,1.02),(1.06,2.30),(2.44,3.4),(3.46,5.2),(5.26,7.5)]
for bi,(y1,y0) in enumerate(bays):
    for ri,(z0,z1) in enumerate(rows):
        if bi in(1,3) and ri==2: continue                      # windows
        dark=ri==1 or (ri==3 and bi%2==0) or (bi==2 and ri==2)
        box(WX-.2,WX-(.018 if dark else 0),y0,y1,z0,z1,hull2 if dark else hull,.02)
        if not dark and ri in(0,3,4):
            for yy in(y0+.09,y1-.09):
                for zz in(max(z0,.1)+.09,z1-.09):
                    inst('bolt',lambda:bpy.ops.mesh.primitive_cylinder_add(vertices=16,radius=.017,depth=.012),hull2,(WX+.003,yy,zz),rot=(0,math.pi/2,0))
box(WX-.1,WX-.012,-.2,END-.03,2.345,2.395,cyan,0)              # light line round the building
for bi in(1,3):                                                # glowing windows with frames and mullions
    y1,y0=bays[bi]; box(WX-.24,WX-.20,y0,y1,1.06,2.3,warm,0)
    for a,b_,c,d in((y0,y0+.07,1.06,2.3),(y1-.07,y1,1.06,2.3),(y0,y1,1.06,1.12),(y0,y1,2.24,2.3),((y0+y1)/2-.02,(y0+y1)/2+.02,1.06,2.3)): box(WX-.2,WX+.012,a,b_,c,d,hull2,.012)
    box(WX-.13,WX-.12,y0,y1,1.06,2.3,mat('pane',(.9,.95,1),.03),0).data.materials[0].node_tree.nodes['Principled BSDF'].inputs['Transmission Weight'].default_value=1
# corner column with a vertical light, canopy, pipes, rail
box(WX-.35,WX+.07,END-.02,END+.20,-1,9,hull2,.03); box(WX+.066,WX+.074,END+.075,END+.105,.35,8.5,cyan,0)
box(-6,WX+1.25,5.2,END+.35,3.62,3.80,hull,.04); box(-6,WX+1.29,5.16,END+.39,3.66,3.74,hull2,.02); box(WX+.35,WX+1.0,5.7,END-.1,3.60,3.63,warm,0)
for i,yy in enumerate((5.6,7.1)): tube([(WX,yy,3.05),(WX+1.05,yy,3.62)],.028,hull2)
for i in range(3): tube([(WX+.05,-.2,.62+.10*i),(WX+.05,4.7,.62+.10*i),(WX+.05,4.85,.55+.10*i),(WX+.05,4.85,-.5)],.026,[orange,hull,hull2][i])
box(WX,WX+.05,4.62,4.80,1.25,1.62,hull2,.012); box(WX+.05,WX+.054,4.65,4.77,1.42,1.58,cyan,0)
def text(s,y,z,size,m):
    cu=bpy.data.curves.new('tx','FONT'); cu.body=s; cu.size=size; cu.extrude=.002; cu.materials.append(m); o=link(bpy.data.objects.new('tx',cu)); o.matrix_world=Matrix.Translation((WX+.004,y,z))@Matrix(((0,0,1,0),(1,0,0,0),(0,1,0,0),(0,0,0,1)))
text('07',6.12,3.62,.5,orange)
tick('building')
# ---------- figure
with bpy.data.libraries.load(os.path.abspath(A.astro)) as (f,t_): t_.objects=[o for o in f.objects if o.startswith('suit_')]
AY,YAW=7.15,math.radians(90+12)                                # faces +X, turned a little to the sun
R=Matrix.Rotation(YAW,4,'Z'); bpy.context.view_layer.update()
suits=[o for o in t_.objects]; pts=np.array([R@v.co for o in suits if o.type=='MESH' for v in o.data.vertices])
AX=WX-pts[:,0].min()+.004; gz=max(ledge(AX+dx,AY+dy) for dx in(.1,.2,.3,.4) for dy in(-.1,0,.1,.2))
print('ASTRO',AX,gz)
for o in suits: link(o); o.matrix_world=Matrix.Translation((AX,AY,gz-.025))@R@o.matrix_world
for m in bpy.data.materials:
    if m.name.startswith('suit_glow'): m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value=2.6
tick('figure')
# ---------- city
def glb(n):
    before=set(sc.objects); bpy.ops.import_scene.gltf(filepath=f'{SRC}/glb/{n}.glb'); bpy.context.view_layer.update()
    new=set(sc.objects)-before; r=[(o.name,o.data.copy(),o.matrix_world.copy()) for o in new if o.type=='MESH' and 'Icosphere' not in o.name]
    for _,me,w in r: me.transform(w)
    for o in new: bpy.data.objects.remove(o)
    return r
def norm(ms):                                                   # base at 0, height 1
    c=np.concatenate([np.array([v.co for v in m.vertices]) for m in ms]); lo,hi=c.min(0),c.max(0)
    for m in ms: m.transform(Matrix.Scale(1/(hi[2]-lo[2]),4)@Matrix.Translation((-(lo[0]+hi[0])/2,-(lo[1]+hi[1])/2,-lo[2])))
    return ms
KIT={n:norm([m for _,m,_ in glb(n)]) for n in('tower','fbuild2','neon','concept')}
import re,collections
gr=collections.defaultdict(list)
for n,me,_ in glb('cityPD'):
    if n.startswith('building'): gr[re.match(r'building(\.\d+)?',n)[0]].append(me)
CITY=[norm(v) for v in gr.values()]; print('CITY',len(CITY))
def setem(prefix,c,s):
    for m in bpy.data.materials:
        if m.name.startswith(prefix) and m.node_tree:
            b=next((n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED'),None)
            if b: b.inputs['Emission Strength'].default_value=s; 
            if b and c and not b.inputs['Emission Color'].links: b.inputs['Emission Color'].default_value=(*c,1)
setem('windows_lit1',(1,.50,.17),1.0); setem('windows_lit2',(.30,.80,1),.9); setem('windows_lit4',(1,.70,.34),1.0)
setem('02_-_Default',None,.55); setem('Glass',(.12,.7,1),1.6); setem('Red_light',(.12,.7,1),1.6); setem('Blue_light',(1,.08,.04),3); setem('Material.005',(.2,.7,1),.8)
def recol(prefix,c,r=.45,me=.3):
    for m in bpy.data.materials:
        if m.name.startswith(prefix): b=m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(*c,1); b.inputs['Roughness'].default_value=r; b.inputs['Metallic'].default_value=me
recol('metal1',(.42,.44,.48)); recol('metal3',(.62,.62,.62)); recol('metal4',(.35,.33,.34)); recol('dark',(.03,.035,.045),.25,.5)
# scatter of lit windows on the untextured towers
nb=bpy.data.materials.get('Scene_-_Root')
def windows(m,sc_):
    nt=m.node_tree; b=next(n for n in nt.nodes if n.type=='BSDF_PRINCIPLED'); L=nt.links.new; N=nt.nodes.new
    g=N('ShaderNodeNewGeometry'); vm=N('ShaderNodeVectorMath'); vm.operation='MULTIPLY'; vm.inputs[1].default_value=(1/3.6,1/3.6,1/4.4); L(g.outputs['Position'],vm.inputs[0])
    fl=N('ShaderNodeVectorMath'); fl.operation='FLOOR'; L(vm.outputs[0],fl.inputs[0]); fr=N('ShaderNodeVectorMath'); fr.operation='FRACTION'; L(vm.outputs[0],fr.inputs[0])
    wn=N('ShaderNodeTexWhiteNoise'); L(fl.outputs[0],wn.inputs[0]); on=N('ShaderNodeMath'); on.operation='GREATER_THAN'; on.inputs[1].default_value=.88; L(wn.outputs[0],on.inputs[0])
    s=N('ShaderNodeSeparateXYZ'); L(fr.outputs[0],s.inputs[0]); z=N('ShaderNodeMath'); z.operation='GREATER_THAN'; z.inputs[1].default_value=.58; L(s.outputs[2],z.inputs[0])
    nz=N('ShaderNodeSeparateXYZ'); L(g.outputs['Normal'],nz.inputs[0]); ab=N('ShaderNodeMath'); ab.operation='ABSOLUTE'; L(nz.outputs[2],ab.inputs[0]); lt=N('ShaderNodeMath'); lt.operation='LESS_THAN'; lt.inputs[1].default_value=.3; L(ab.outputs[0],lt.inputs[0])
    a=N('ShaderNodeMath'); a.operation='MULTIPLY'; L(on.outputs[0],a.inputs[0]); L(z.outputs[0],a.inputs[1]); c=N('ShaderNodeMath'); c.operation='MULTIPLY'; L(a.outputs[0],c.inputs[0]); L(lt.outputs[0],c.inputs[1])
    e=N('ShaderNodeMath'); e.operation='MULTIPLY'; e.inputs[1].default_value=sc_; L(c.outputs[0],e.inputs[0]); L(e.outputs[0],b.inputs['Emission Strength'])
    cr=N('ShaderNodeValToRGB'); cr.color_ramp.elements[0].color=(1,.45,.14,1); cr.color_ramp.elements[1].color=(.35,.75,1,1); cr.color_ramp.elements[0].position=.6; cr.color_ramp.elements[1].position=.95; L(wn.outputs[1],cr.inputs[0]); L(cr.outputs[0],b.inputs['Emission Color'])
for n in('Scene_-_Root','Metal_main'):
    m=bpy.data.materials.get(n)
    if m: windows(m,1.5)
if nb: b=nb.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(.34,.35,.37,1)
def put(ms,x,y,h,rot=None,wide=1,sink=.01):
    z=height(x,y); a=random.uniform(0,6.3) if rot is None else rot
    for me in ms:
        o=link(bpy.data.objects.new('city',me)); o.location=(x,y,z-h*sink); o.scale=(h*wide,h*wide,h); o.rotation_euler=(0,0,a)
def pol(az,r): a=math.radians(az); return r*math.sin(a),r*math.cos(a)
used=[]
def place(ms,az,r,h,wide=1,rot=None): x,y=pol(az,r); used.append((x,y,h*.22*wide)); put(ms,x,y,h,rot,wide)
tick('kit')
# landmarks
place(KIT['tower'],7.0,1500,370,1,2.4); place(KIT['fbuild2'],11.8,2100,520,.9); place(KIT['tower'],-2.0,2150,350,1,.6); place(KIT['fbuild2'],2.6,2700,560,.85)
place(KIT['neon'],23.4,1500,200,.8,.5); place(KIT['concept'],14.6,2700,330,.8,.3); place(KIT['neon'],-6.4,1750,230,.8,3.6); place(KIT['tower'],26.8,2300,330,1,1.2); place(KIT['concept'],-4.6,3000,360,.8,.9); place(KIT['fbuild2'],21.8,3300,480,.9)
DOMES=[(2.4,1230,92),(11.0,1180,70),(16.8,1400,120),(-4.2,1300,72),(21.0,1130,58)]
for az,r,R_ in DOMES: x,y=pol(az,r); used.append((x,y,R_*1.05))
n=0
for _ in range(6000):
    az=random.gauss(8,9.5); r=random.uniform(1350,3900)
    if not -14<az<30: continue
    x,y=pol(az,r); h=random.uniform(35,105)*(1.0+1.7*math.exp(-((az-6)/7)**2)*math.exp(-((r-2500)/800)**2)*random.random())
    if 15.6<az<20.4: h=min(h,r*.03+20)
    w=h*.16+9
    if any((x-a)**2+(y-b)**2<(1.25*w+c)**2 for a,b,c in used): continue
    used.append((x,y,w)); put(random.choice(CITY),x,y,h,wide=random.uniform(.9,1.3)); n+=1
    if n>=230: break
print('BUILDINGS',n)
tick('city')
# glass domes: garden and small towers inside
gl=bpy.data.materials.new('dome'); gl.use_nodes=True; nt=gl.node_tree; nt.nodes.clear(); N=nt.nodes.new
o_,mx,tr,gs,fn=N('ShaderNodeOutputMaterial'),N('ShaderNodeMixShader'),N('ShaderNodeBsdfTransparent'),N('ShaderNodeBsdfGlossy'),N('ShaderNodeLayerWeight')
tr.inputs[0].default_value=(.80,.90,.95,1); gs.inputs['Roughness'].default_value=.08; fn.inputs[0].default_value=.35
nt.links.new(fn.outputs['Fresnel'],mx.inputs[0]); nt.links.new(tr.outputs[0],mx.inputs[1]); nt.links.new(gs.outputs[0],mx.inputs[2]); nt.links.new(mx.outputs[0],o_.inputs[0])
rib=mat('rib',(.5,.52,.55),.35,.8); garden=mat('garden',(.05,.16,.04),.9,0,(.25,.75,.30),.02); ringm=mat('ring',(.5,.5,.52),.4,.3)
def prim(m,**k): o=bpy.context.object; o.data.materials.clear(); o.data.materials.append(m); return o
for az,r,R_ in DOMES:
    x,y=pol(az,r); z=height(x,y)-2
    bpy.ops.mesh.primitive_uv_sphere_add(segments=96,ring_count=48,radius=R_,location=(x,y,z)); o=prim(gl); o.scale=(1,1,.62); o.data.shade_smooth()
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=4,radius=R_*1.004,location=(x,y,z)); o=prim(rib); o.scale=(1,1,.62); w=o.modifiers.new('w','WIREFRAME'); w.thickness=R_*.012
    bpy.ops.mesh.primitive_cylinder_add(vertices=96,radius=R_*1.05,depth=9,location=(x,y,z+3)); prim(ringm)
    bpy.ops.mesh.primitive_torus_add(major_radius=R_*1.055,minor_radius=.7,major_segments=96,location=(x,y,z+6)); prim(cyan)
    bpy.ops.mesh.primitive_cylinder_add(vertices=64,radius=R_*.97,depth=1,location=(x,y,z+8)); prim(garden)
    for _ in range(46):                                         # tree canopies
        a,q=random.uniform(0,6.28),R_*.9*math.sqrt(random.random()); s=random.uniform(2.2,5)
        inst('canopy_ball',lambda:bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2,radius=1),garden,(x+q*math.cos(a),y+q*math.sin(a),z+9+s*.6),(s,s,s))
    for _ in range(7):
        a,q=random.uniform(0,6.28),R_*.55*random.random(); hh=R_*random.uniform(.25,.5)
        for me in random.choice(CITY): o=link(bpy.data.objects.new('in',me)); o.location=(x+q*math.cos(a),y+q*math.sin(a),z+8); o.scale=(hh,hh,hh)
    l=bpy.data.lights.new('d','POINT'); l.energy=R_*R_*9; l.color=(1,.78,.5); l.shadow_soft_size=R_*.1; o=link(bpy.data.objects.new('d',l)); o.location=(x,y,z+R_*.5)
# lit roads winding through the city
road=mat('road',(0,0,0),.5,0,(1,.55,.2),1.6); road2=mat('road2',(0,0,0),.5,0,(.3,.75,1),1.4)
def drape(pts,r,m): tube([(x,y,height(x,y)+2.2) for x,y in pts],r,m)
for k,(a0,a1,r0,r1) in enumerate(((-12,29,1290,1420),(-13,28,1850,1700),(-12,30,2450,2700),(4.5,5,900,3800),(13.3,13.2,900,3800),(19,18.5,900,3800),(-3.4,-.5,1000,3600))):
    q=[pol(a0+(a1-a0)*t+.9*math.sin(5*t+k),r0+(r1-r0)*t+25*math.sin(7*t+k)) for t in np.linspace(0,1,110)]
    drape(q,1.3,road if k%3 else road2); drape([(x+9,y+7) for x,y in q],.8,road)
# landing pads and beacons
beacon=mat('beacon',(0,0,0),.5,0,(1,.06,.03),14)
for a,b_,h in((7.0,1500,371),(2.6,2700,561),(11.8,2100,521),(-2.0,2150,351),(14.6,2700,331),(26.8,2300,331)):
    x,y=pol(a,b_); bpy.ops.mesh.primitive_uv_sphere_add(segments=12,ring_count=8,radius=1.5,location=(x,y,height(x,y)+h)); prim(beacon)
tick('domes+roads')
# ---------- ships
eng=mat('engine',(0,0,0),.5,0,(.35,.7,1),60)
ship=[m for _,m,_ in glb('freeship')]; c=np.concatenate([np.array([v.co for v in m.vertices]) for m in ship]); lo,hi=c.min(0),c.max(0)
for m in ship: m.transform(Matrix.Scale(1/(hi-lo).max(),4)@Matrix.Translation(-V((lo+hi)/2)))
for m in ship:
    for mm in m.materials:
        b=mm and next((n for n in mm.node_tree.nodes if n.type=='BSDF_PRINCIPLED'),None)
        if b: b.inputs['Emission Strength'].default_value=6
def fly(az,el,r,s,yaw,pitch=0,roll=0):
    x,y=pol(az,r); z=1.4+r*math.tan(math.radians(el)); 
    for m in ship: o=link(bpy.data.objects.new('ship',m)); o.location=(x,y,z); o.scale=(s,)*3; o.rotation_euler=(pitch,roll,yaw)
    bpy.context.view_layer.update(); M=o.matrix_world
    for sx in(-.085,.085):
        q=M@V((sx,-.44,0)); k=inst('engine',lambda:bpy.ops.mesh.primitive_uv_sphere_add(segments=16,ring_count=8,radius=1),eng,q,(s*.022,s*.05,s*.016),(pitch,roll,yaw))
fly(18.5,8.2,210,14,math.radians(-62),.06,.25); fly(21.5,6.6,700,20,math.radians(-62),.03,.1)
# ---------- sky: Earth, sun, stars
def dirv(az,el): a,e=math.radians(az),math.radians(el); return V((math.sin(a)*math.cos(e),math.cos(a)*math.cos(e),math.sin(e)))
ED=60000; ER=ED*math.tan(math.radians(2.55)); epos=dirv(-3.6,7.9)*ED
bpy.ops.mesh.primitive_uv_sphere_add(segments=256,ring_count=128,radius=ER,location=epos); e=bpy.context.object; e.data.shade_smooth(); e.rotation_euler=(math.radians(-20),math.radians(23),math.radians(200))
m=bpy.data.materials.new('earth'); m.use_nodes=True; nt=m.node_tree; b=nt.nodes['Principled BSDF']; N=nt.nodes.new; L=nt.links.new
def ti(p,c): n=N('ShaderNodeTexImage'); n.image=img(f'{SRC}/earth/{p}',c); return n
d,cl,li=ti('earth_atmos_2048.jpg',True),ti('earth_clouds_1024.png',False),ti('earth_lights_2048.png',True)
mx=N('ShaderNodeMix'); mx.data_type='RGBA'; L(cl.outputs[0],mx.inputs[0]); L(d.outputs[0],mx.inputs[6]); mx.inputs[7].default_value=(.9,.93,1,1); dk=N('ShaderNodeMix'); dk.data_type='RGBA'; dk.inputs[6].default_value=(.0,.0,.0,1); L(mx.outputs[2],dk.inputs[7]); L(dk.outputs[2],b.inputs['Base Color']); b.inputs['Roughness'].default_value=.8; b.inputs['Specular IOR Level'].default_value=.1
g=N('ShaderNodeNewGeometry'); dt=N('ShaderNodeVectorMath'); dt.operation='DOT_PRODUCT'; dt.inputs[1].default_value=SUN; L(g.outputs['Normal'],dt.inputs[0])
nr_=N('ShaderNodeMapRange'); nr_.inputs[1].default_value=.10;nr_.inputs[2].default_value=-.12;nr_.inputs[3].default_value=0;nr_.inputs[4].default_value=1; L(dt.outputs['Value'],nr_.inputs[0])
dr=N('ShaderNodeMapRange'); dr.inputs[1].default_value=-.15; dr.inputs[2].default_value=.05; dr.inputs[3].default_value=.14; L(dt.outputs['Value'],dr.inputs[0]); L(dr.outputs[0],dk.inputs[0]); wm=N('ShaderNodeMix'); wm.data_type='RGBA'; wm.blend_type='MULTIPLY'; wm.inputs[0].default_value=1; L(li.outputs[0],wm.inputs[6]); wm.inputs[7].default_value=(1,.62,.28,1); L(wm.outputs[2],b.inputs['Emission Color'])
em=N('ShaderNodeMath'); em.operation='MULTIPLY'; em.inputs[1].default_value=1.3; L(nr_.outputs[0],em.inputs[0]); L(em.outputs[0],b.inputs['Emission Strength'])
# atmosphere shell: blue where the limb faces the sun
bpy.ops.mesh.primitive_uv_sphere_add(segments=256,ring_count=128,radius=ER*1.022,location=epos); at=bpy.context.object; at.data.shade_smooth()
am=bpy.data.materials.new('air'); am.use_nodes=True; nt=am.node_tree; nt.nodes.clear(); N=nt.nodes.new; L=nt.links.new
g=N('ShaderNodeNewGeometry'); dt=N('ShaderNodeVectorMath'); dt.operation='DOT_PRODUCT'; dt.inputs[1].default_value=SUN; L(g.outputs['Normal'],dt.inputs[0])
r1=N('ShaderNodeMapRange'); r1.inputs[1].default_value=.02;r1.inputs[2].default_value=.45; L(dt.outputs['Value'],r1.inputs[0])
dv=N('ShaderNodeVectorMath'); dv.operation='DOT_PRODUCT'; L(g.outputs['Normal'],dv.inputs[0]); L(g.outputs['Incoming'],dv.inputs[1])
cr=N('ShaderNodeValToRGB'); E_=cr.color_ramp.elements; E_[0].position=0;E_[0].color=(0,0,0,1);E_[1].position=1;E_[1].color=(.03,.03,.03,1); q=E_.new(.20);q.color=(1,1,1,1); q=E_.new(.5);q.color=(.18,.18,.18,1); L(dv.outputs['Value'],cr.inputs[0])
mu=N('ShaderNodeMath'); mu.operation='MULTIPLY'; L(r1.outputs[0],mu.inputs[0]); L(cr.outputs[0],mu.inputs[1]); mu2=N('ShaderNodeMath'); mu2.operation='MULTIPLY'; mu2.inputs[1].default_value=2.0; L(mu.outputs[0],mu2.inputs[0])
ee,tr,ad,oo=N('ShaderNodeEmission'),N('ShaderNodeBsdfTransparent'),N('ShaderNodeAddShader'),N('ShaderNodeOutputMaterial'); ee.inputs[0].default_value=(.16,.42,1,1); L(mu2.outputs[0],ee.inputs[1]); L(ee.outputs[0],ad.inputs[0]); L(tr.outputs[0],ad.inputs[1]); L(ad.outputs[0],oo.inputs[0]); at.data.materials.append(am); at.visible_shadow=False
e.data.materials.append(m)
# visible sun disc (drawn larger in the grade by glare)
bpy.ops.mesh.primitive_uv_sphere_add(segments=48,ring_count=24,radius=70000*math.tan(math.radians(.42)),location=SUN*70000); s=prim(mat('sun',(0,0,0),1,0,(1,.86,.66),900)); s.visible_shadow=False; s.visible_diffuse=False; s.visible_glossy=True
l=bpy.data.lights.new('sun','SUN'); l.energy=9; l.angle=math.radians(.53); l.color=(1,.84,.66); o=link(bpy.data.objects.new('sun',l)); o.rotation_euler=SUN.to_track_quat('Z','Y').to_euler()
# soft earthshine from the upper left, behind the camera, plus a weak bounce
l=bpy.data.lights.new('fill','SUN'); l.energy=.30; l.angle=.7; l.color=(.45,.64,1); o=link(bpy.data.objects.new('fill',l)); o.rotation_euler=V((.45,-.7,.75)).to_track_quat('Z','Y').to_euler()
l=bpy.data.lights.new('canopy','AREA'); l.energy=5; l.size=.6; l.size_y=1.9; l.shape='RECTANGLE'; l.color=(1,.62,.32); o=link(bpy.data.objects.new('canopy',l)); o.location=(WX+.68,7.1,3.58)
l=bpy.data.lights.new('bounce','AREA'); l.energy=14; l.size=1.6; l.color=(1,.80,.62); o=link(bpy.data.objects.new('bounce',l)); o.location=(1.1,4.3,2.7); o.rotation_euler=(V((1.1,4.3,2.7))-V((-1.1,7.2,1.2))).to_track_quat('Z','Y').to_euler(); o.visible_camera=False
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; nt=w.node_tree; N=nt.nodes.new; L=nt.links.new; bg=nt.nodes['Background']
tc=N('ShaderNodeTexCoord'); vo=N('ShaderNodeTexVoronoi'); vo.inputs['Scale'].default_value=210; L(tc.outputs['Generated'],vo.inputs['Vector'])
st=N('ShaderNodeMapRange'); st.inputs[1].default_value=.055;st.inputs[2].default_value=.0;st.inputs[3].default_value=0;st.inputs[4].default_value=1; L(vo.outputs['Distance'],st.inputs[0])
sp=N('ShaderNodeSeparateColor'); L(vo.outputs['Color'],sp.inputs[0]); pw=N('ShaderNodeMath'); pw.operation='POWER'; pw.inputs[1].default_value=9; L(sp.outputs[0],pw.inputs[0]); a=N('ShaderNodeMath'); a.operation='MULTIPLY'; L(pw.outputs[0],a.inputs[0]); L(st.outputs[0],a.inputs[1])
a2=N('ShaderNodeMath'); a2.operation='MULTIPLY'; a2.inputs[1].default_value=9; L(a.outputs[0],a2.inputs[0])
lp=N('ShaderNodeLightPath'); a3=N('ShaderNodeMath'); a3.operation='MULTIPLY'; L(a2.outputs[0],a3.inputs[0]); L(lp.outputs['Is Camera Ray'],a3.inputs[1]); bg.inputs[0].default_value=(.85,.92,1,1); L(a3.outputs[0],bg.inputs[1])
# ---------- camera
cam=bpy.data.cameras.new('cam'); co=link(bpy.data.objects.new('cam',cam)); sc.camera=co; cam.lens=33; cam.sensor_width=36; cam.clip_end=200000; cam.clip_start=.05
co.location=(0,0,1.72); co.rotation_euler=(dirv(3.2,-1.5)).to_track_quat('-Z','Y').to_euler()
cam.dof.use_dof=True; cam.dof.focus_distance=7.4; cam.dof.aperture_fstop=5.6
for o in LATER: link(o)
tick('ready')
# ---------- render
sc.render.engine='CYCLES'; cy=sc.cycles; cy.samples=A.samples; cy.use_adaptive_sampling=True; cy.adaptive_threshold=.012; cy.use_denoising=True; cy.denoiser='OPENIMAGEDENOISE'; cy.max_bounces=6; cy.transparent_max_bounces=24; cy.sample_clamp_indirect=6; cy.use_light_tree=True
sc.render.resolution_x=A.width; sc.render.resolution_y=round(A.width/2.39/2)*2; sc.render.resolution_percentage=100
if A.crop: r=sc.render; r.use_border=True; r.border_min_x,r.border_max_x,r.border_min_y,r.border_max_y=A.crop
sc.render.image_settings.file_format='OPEN_EXR'; sc.render.image_settings.color_depth='32'
vl=bpy.context.view_layer; vl.use_pass_z=True
sc.render.filepath=os.path.abspath(A.out+'.exr'); sc.view_settings.view_transform='Standard'
# depth is written by a second, one-sample render so no compositor setup is needed
import time; t0=time.time(); print('SETUP',time.process_time()); bpy.ops.render.render(write_still=True); print('RENDER',time.time()-t0)
mm=bpy.data.materials.new('depth'); mm.use_nodes=True; nt=mm.node_tree; nt.nodes.clear(); cd=nt.nodes.new('ShaderNodeCameraData'); ee=nt.nodes.new('ShaderNodeEmission'); oo=nt.nodes.new('ShaderNodeOutputMaterial'); # red: haze amount, green: 1 for anything closer than the mountains; averaged per pixel, so edges stay smooth
def mth(op,a,b=None):
    n=nt.nodes.new('ShaderNodeMath'); n.operation=op
    for i,v in enumerate((a,b)):
        if v is None: continue
        if isinstance(v,(int,float)): n.inputs[i].default_value=v
        else: nt.links.new(v,n.inputs[i])
    return n.outputs[0]
D=cd.outputs['View Distance']; hz=mth('MULTIPLY',mth('SUBTRACT',1,mth('EXPONENT',mth('MULTIPLY',D,-1/27000))),mth('LESS_THAN',D,30000)); cc=nt.nodes.new('ShaderNodeCombineColor'); nt.links.new(hz,cc.inputs[0]); nt.links.new(mth('LESS_THAN',D,4500),cc.inputs[1]); nt.links.new(cc.outputs[0],ee.inputs[0]); nt.links.new(ee.outputs[0],oo.inputs[0])
vl.material_override=mm; cy.samples=32; cy.use_denoising=False; cy.use_adaptive_sampling=False; cam.dof.use_dof=False; at.hide_render=True; nt=w.node_tree
for l_ in list(bg.inputs[1].links): nt.links.remove(l_)
bg.inputs[1].default_value=0; sc.render.filepath=os.path.abspath(A.out+'_z.exr'); bpy.ops.render.render(write_still=True)
