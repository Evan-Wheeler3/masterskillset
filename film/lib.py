"""Core toolkit: geometry, materials, fog, sky, puppets. Everything is procedural."""
import bpy, math, numpy as np
from mathutils import Vector, Matrix, Euler
pi=math.pi
def lerp(a,b,t): return a+(b-a)*t
def clamp(x,a=0.,b=1.): return max(a,min(b,x))
def ease(t,a=0.,b=1.):
    if b==a: return float(t>=b)
    x=clamp((t-a)/(b-a)); return x*x*x*(x*(x*6-15)+10)
def eout(t,a=0.,b=1.):
    x=clamp((t-a)/(b-a)); return 1-(1-x)**3
def back(t,a,b,s=1.7):
    x=clamp((t-a)/(b-a)); x-=1; return x*x*((s+1)*x+s)+1
def key(t,*ks):
    """key(t,(t0,v0),(t1,v1)..) eased keyframes; scalars or tuples"""
    if t<=ks[0][0]: return ks[0][1]
    for (a,va),(b,vb) in zip(ks,ks[1:]):
        if t<=b:
            e=ease(t,a,b)
            if isinstance(va,(tuple,list)): return tuple(lerp(p,q,e) for p,q in zip(va,vb))
            return lerp(va,vb,e)
    return ks[-1][1]
def srgb(h):
    h=h.lstrip('#'); c=[int(h[i:i+2],16)/255 for i in (0,2,4)]
    return tuple(x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4 for x in c)
def wob(t,s=0.,f=1.):
    return (math.sin(t*2.1*f+s*7.3)+.6*math.sin(t*3.7*f+s*3.1+1)+.35*math.sin(t*7.9*f+s*5.7+2))/1.95

# ---------- noise ----------
_rng=np.random.RandomState(7); _P=np.concatenate([_rng.permutation(256)]*3); _G=_rng.rand(256)*2-1
def vnoise(x,y,seed=0):
    x=np.asarray(x,float)+seed*17.31; y=np.asarray(y,float)+seed*9.17
    xi=np.floor(x).astype(int); yi=np.floor(y).astype(int); xf=x-xi; yf=y-yi
    u=xf*xf*xf*(xf*(xf*6-15)+10); v=yf*yf*yf*(yf*(yf*6-15)+10)
    def g(a,b): return _G[_P[(_P[a&255]+b)&255]]
    return (g(xi,yi)*(1-u)+g(xi+1,yi)*u)*(1-v)+(g(xi,yi+1)*(1-u)+g(xi+1,yi+1)*u)*v
def fbm(x,y,o=4,seed=0):
    s=0;a=1;f=1;n=0
    for i in range(o): s=s+a*vnoise(np.asarray(x)*f,np.asarray(y)*f,seed+i); n+=a; a*=.5; f*=2.03
    return s/n

# ---------- scene ----------
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    MATS.clear()
MATS={}
def coll(): return bpy.context.scene.collection

def _n(nt,t,x=0,y=0,**k):
    n=nt.nodes.new(t); n.location=(x,y)
    for a,b in k.items(): setattr(n,a,b)
    return n
def fog_group():
    g=bpy.data.node_groups.get('FOG')
    if g: return g
    g=bpy.data.node_groups.new('FOG','ShaderNodeTree')
    g.interface.new_socket('S',in_out='INPUT',socket_type='NodeSocketShader')
    g.interface.new_socket('S',in_out='OUTPUT',socket_type='NodeSocketShader')
    I=_n(g,'NodeGroupInput'); O=_n(g,'NodeGroupOutput')
    cd=_n(g,'ShaderNodeCameraData'); L=g.links.new
    off=_n(g,'ShaderNodeMath',operation='SUBTRACT'); off.name='start'; off.inputs[1].default_value=5; off.use_clamp=False
    L(cd.outputs['View Distance'],off.inputs[0])
    mx=_n(g,'ShaderNodeMath',operation='MAXIMUM'); mx.inputs[1].default_value=0; L(off.outputs[0],mx.inputs[0])
    m=_n(g,'ShaderNodeMath',operation='MULTIPLY'); m.name='dens'; m.inputs[1].default_value=-.0; L(mx.outputs[0],m.inputs[0])
    ex=_n(g,'ShaderNodeMath',operation='EXPONENT'); L(m.outputs[0],ex.inputs[0])
    iv=_n(g,'ShaderNodeMath',operation='SUBTRACT'); iv.inputs[0].default_value=1; L(ex.outputs[0],iv.inputs[1])
    lp=_n(g,'ShaderNodeLightPath'); mm=_n(g,'ShaderNodeMath',operation='MAXIMUM'); L(lp.outputs['Is Camera Ray'],mm.inputs[0]); L(lp.outputs['Is Glossy Ray'],mm.inputs[1])
    f=_n(g,'ShaderNodeMath',operation='MULTIPLY'); L(iv.outputs[0],f.inputs[0]); L(mm.outputs[0],f.inputs[1])
    e=_n(g,'ShaderNodeEmission'); e.name='col'; mix=_n(g,'ShaderNodeMixShader')
    L(f.outputs[0],mix.inputs[0]); L(I.outputs[0],mix.inputs[1]); L(e.outputs[0],mix.inputs[2]); L(mix.outputs[0],O.inputs[0])
    return g
def fog(color,dens,start=5):
    g=fog_group(); g.nodes['start'].inputs[1].default_value=start; g.nodes['dens'].inputs[1].default_value=-dens
    g.nodes['col'].inputs[0].default_value=(*color,1)

def mat(name,color=(.5,.5,.5),color2=None,rough=.6,metal=0.,bump=.0,scale=6.,kind='noise',stretch=(1,1,1),emit=0.,emitc=None,sheen=0.,coat=0.,sss=0.,nofog=False,contrast=(.35,.65),fine=0.):
    if name in MATS: return MATS[name]
    m=bpy.data.materials.new(name); MATS[name]=m
    try: m.use_nodes=True
    except Exception: pass
    nt=m.node_tree; nt.nodes.clear(); L=nt.links.new
    out=_n(nt,'ShaderNodeOutputMaterial'); b=_n(nt,'ShaderNodeBsdfPrincipled'); b.name='B'
    b.inputs['Base Color'].default_value=(*color,1); b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal
    if sheen: b.inputs['Sheen Weight'].default_value=sheen
    if coat: b.inputs['Coat Weight'].default_value=coat; b.inputs['Coat Roughness'].default_value=.15
    if sss: b.inputs['Subsurface Weight'].default_value=sss; b.inputs['Subsurface Radius'].default_value=(.05,.02,.01)
    if emit: b.inputs['Emission Color'].default_value=(*(emitc or color),1); b.inputs['Emission Strength'].default_value=emit
    if color2 or bump:
        tc=_n(nt,'ShaderNodeTexCoord'); mp=_n(nt,'ShaderNodeMapping'); mp.inputs['Scale'].default_value=stretch; L(tc.outputs['Object'],mp.inputs[0])
        if kind=='wave':
            tx=_n(nt,'ShaderNodeTexWave'); tx.inputs['Scale'].default_value=scale; tx.inputs['Distortion'].default_value=5; tx.inputs['Detail'].default_value=2; tx.inputs['Detail Scale'].default_value=.6
        else:
            tx=_n(nt,'ShaderNodeTexNoise'); tx.inputs['Scale'].default_value=scale; tx.inputs['Detail'].default_value=3
        L(mp.outputs[0],tx.inputs['Vector']); fac=tx.outputs[0] if kind!='wave' else tx.outputs['Fac']
        if color2:
            r=_n(nt,'ShaderNodeValToRGB'); r.color_ramp.elements[0].position=contrast[0]; r.color_ramp.elements[1].position=contrast[1]
            r.color_ramp.elements[0].color=(*color,1); r.color_ramp.elements[1].color=(*color2,1); L(fac,r.inputs[0]); L(r.outputs[0],b.inputs['Base Color'])
        if bump:
            bp=_n(nt,'ShaderNodeBump'); bp.inputs['Strength'].default_value=bump; bp.inputs['Distance'].default_value=.05; h=fac
            if fine:
                n2=_n(nt,'ShaderNodeTexNoise'); n2.inputs['Scale'].default_value=fine; n2.inputs['Detail'].default_value=1; L(tc.outputs['Object'],n2.inputs['Vector'])
                ad=_n(nt,'ShaderNodeMath',operation='MULTIPLY_ADD'); ad.inputs[1].default_value=.35; L(n2.outputs[0],ad.inputs[0]); L(fac,ad.inputs[2]); h=ad.outputs[0]
            L(h,bp.inputs['Height']); L(bp.outputs[0],b.inputs['Normal'])
    if nofog: L(b.outputs[0],out.inputs[0])
    else:
        g=_n(nt,'ShaderNodeGroup'); g.node_tree=fog_group(); L(b.outputs[0],g.inputs[0]); L(g.outputs[0],out.inputs[0])
    if emit:
        try: m.cycles.emission_sampling='NONE'
        except Exception: pass
    return m
def emat(name,color,strength,additive=False,attr=None,facing=False,sample=False):
    """emissive material; additive = glows over what's behind"""
    if name in MATS: return MATS[name]
    m=bpy.data.materials.new(name); MATS[name]=m
    try: m.use_nodes=True
    except Exception: pass
    nt=m.node_tree; nt.nodes.clear(); L=nt.links.new
    out=_n(nt,'ShaderNodeOutputMaterial'); e=_n(nt,'ShaderNodeEmission'); e.name='E'; e.inputs[0].default_value=(*color,1)
    v=_n(nt,'ShaderNodeValue'); v.name='S'; v.outputs[0].default_value=strength; s=v.outputs[0]
    if attr:
        a=_n(nt,'ShaderNodeAttribute',attribute_name=attr); mu=_n(nt,'ShaderNodeMath',operation='MULTIPLY'); L(s,mu.inputs[0]); L(a.outputs['Fac'],mu.inputs[1]); s=mu.outputs[0]
    if facing:
        ge=_n(nt,'ShaderNodeNewGeometry'); vm=_n(nt,'ShaderNodeVectorMath',operation='DOT_PRODUCT'); L(ge.outputs['Normal'],vm.inputs[0]); L(ge.outputs['Incoming'],vm.inputs[1])
        ab=_n(nt,'ShaderNodeMath',operation='ABSOLUTE'); L(vm.outputs['Value'],ab.inputs[0]); pw=_n(nt,'ShaderNodeMath',operation='POWER'); pw.inputs[1].default_value=facing; L(ab.outputs[0],pw.inputs[0])
        mu=_n(nt,'ShaderNodeMath',operation='MULTIPLY'); L(s,mu.inputs[0]); L(pw.outputs[0],mu.inputs[1]); s=mu.outputs[0]
    L(s,e.inputs[1])
    if additive:
        t=_n(nt,'ShaderNodeBsdfTransparent'); ad=_n(nt,'ShaderNodeAddShader'); L(t.outputs[0],ad.inputs[0]); L(e.outputs[0],ad.inputs[1]); L(ad.outputs[0],out.inputs[0])
    else: L(e.outputs[0],out.inputs[0])
    if not sample: m.cycles.emission_sampling='NONE'
    return m
def setS(m,v): m.node_tree.nodes['S'].outputs[0].default_value=v

# ---------- objects ----------
def link(o,m=None,parent=None):
    coll().objects.link(o)
    if m is not None: o.data.materials.append(m)
    if parent: o.parent=parent
    return o
def mesh(name,v,f,m=None,smooth=True,parent=None):
    me=bpy.data.meshes.new(name); me.from_pydata([tuple(map(float,p)) for p in v],[],[tuple(map(int,q)) for q in f])
    if smooth: me.polygons.foreach_set('use_smooth',[True]*len(me.polygons))
    me.update(); return link(bpy.data.objects.new(name,me),m,parent)
def empty(name='e',parent=None):
    o=bpy.data.objects.new(name,None); coll().objects.link(o)
    if parent: o.parent=parent
    return o
def bevel(o,w=.02,seg=2):
    b=o.modifiers.new('b','BEVEL'); b.width=w; b.segments=seg; b.limit_method='ANGLE'; return o
def box(size,m,loc=(0,0,0),rot=(0,0,0),parent=None,bev=.015,name='box'):
    x,y,z=[s/2 for s in size]
    v=[(-x,-y,-z),(x,-y,-z),(x,y,-z),(-x,y,-z),(-x,-y,z),(x,-y,z),(x,y,z),(-x,y,z)]
    o=mesh(name,v,[(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],m,smooth=False,parent=parent)
    o.location=loc; o.rotation_euler=rot
    if bev: bevel(o,min(bev,min(size)*.4))
    return o
def lathe(prof,m,seg=48,loc=(0,0,0),parent=None,name='lathe',smooth=True,sq=(1,1)):
    v=[];f=[];n=len(prof)
    for r,z in prof:
        for i in range(seg):
            a=2*pi*i/seg; v.append((r*math.cos(a)*sq[0],r*math.sin(a)*sq[1],z))
    for j in range(n-1):
        for i in range(seg):
            k=(i+1)%seg; f.append((j*seg+i,j*seg+k,(j+1)*seg+k,(j+1)*seg+i))
    o=mesh(name,v,f,m,smooth,parent); o.location=loc; return o
def cyl(r,h,m,loc=(0,0,0),rot=(0,0,0),parent=None,r2=None,seg=24,name='cyl'):
    r2=r if r2 is None else r2; c=min(r,r2,h)*.12
    o=lathe([(0,0),(r-c,0),(r-c*.3,c*.3),(r,c),(r2,h-c),(r2-c*.3,h-c*.3),(r2-c,h),(0,h)],m,seg,loc,parent,name); o.rotation_euler=rot; return o
def sph(r,m,loc=(0,0,0),scale=(1,1,1),parent=None,name='sph',seg=24):
    n=seg//2; o=lathe([(r*math.sin(pi*j/n),-r*math.cos(pi*j/n)) for j in range(n+1)],m,seg,loc,parent,name); o.scale=scale; return o
def torus(R,r,m,loc=(0,0,0),rot=(0,0,0),parent=None,seg=48,s2=10,name='torus'):
    v=[];f=[]
    for i in range(seg):
        a=2*pi*i/seg
        for j in range(s2):
            b=2*pi*j/s2; q=R+r*math.cos(b); v.append((q*math.cos(a),q*math.sin(a),r*math.sin(b)))
    for i in range(seg):
        for j in range(s2): f.append((i*s2+j,((i+1)%seg)*s2+j,((i+1)%seg)*s2+(j+1)%s2,i*s2+(j+1)%s2))
    o=mesh(name,v,f,m,True,parent); o.location=loc; o.rotation_euler=rot; return o
def tube(pts,r,m,seg=8,parent=None,name='tube',r1=None):
    P=[Vector(p) for p in pts]; v=[];f=[]; n=len(P); up=Vector((0,0,1))
    for i,p in enumerate(P):
        d=(P[min(i+1,n-1)]-P[max(i-1,0)]).normalized(); a=d.cross(up)
        if a.length<.05: a=d.cross(Vector((1,0,0)))
        a.normalize(); b=d.cross(a); rr=r if r1 is None else lerp(r,r1,i/(n-1))
        for j in range(seg):
            q=2*pi*j/seg; v.append(p+a*rr*math.cos(q)+b*rr*math.sin(q))
    for i in range(n-1):
        for j in range(seg): f.append((i*seg+j,i*seg+(j+1)%seg,(i+1)*seg+(j+1)%seg,(i+1)*seg+j))
    f.append(tuple(range(seg))[::-1]); f.append(tuple((n-1)*seg+j for j in range(seg)))
    return mesh(name,v,f,m,True,parent)
def rock(r,m,loc,seed,scale=(1,1,1),amp=.35,sub=4,parent=None):
    import bmesh
    bm=bmesh.new(); bmesh.ops.create_icosphere(bm,subdivisions=sub,radius=1); me=bpy.data.meshes.new('rock')
    for v in bm.verts:
        c=v.co; n=float(fbm(c.x*1.3+c.z*.9+seed*3.3,c.y*1.3-c.z*.7+seed,4,seed)); n=round(n*7)/7*.6+n*.4
        v.co=c*(1+amp*n)*r
    bm.to_mesh(me); bm.free(); me.polygons.foreach_set('use_smooth',[False]*len(me.polygons))
    o=link(bpy.data.objects.new('rock',me),m,parent); o.location=loc; o.scale=scale; o.rotation_euler=(0,0,seed); return o
def hull(L,B,D,m,parent=None,n=28,k=10,sheer=.35,full=.55,transom=.55,th=.03,name='hull'):
    """bow at +X. returns object; gunwale at z=0 amidships, keel at -D"""
    v=[];f=[]
    def w(s): return B/2*(transom+(1-transom)*math.sin(min(s/.45,1)*pi/2)) if s<.45 else B/2*max(0,1-((s-.45)/.55)**2.6)
    for i in range(n+1):
        s=i/n; ws=max(w(s),.004*L); top=sheer*D*((s-.4)/.6)**2*(1.6 if s>.4 else 1.0); kz=-D+D*.35*max(0,(s-.7)/.3)**2
        for j in range(-k,k+1):
            u=abs(j)/k; y=ws*(u**full)*(1 if j>0 else -1); z=lerp(kz,top,u**1.7)
            x=(s-.5)*L+ (.10*L*u if s>.6 else 0)*((s-.6)/.4 if s>.6 else 0); v.append((x,y,z))
    q=2*k+1
    for i in range(n):
        for j in range(q-1): f.append((i*q+j,(i+1)*q+j,(i+1)*q+j+1,i*q+j+1))
    f.append(tuple(range(q)))
    o=mesh(name,v,f,m,True,parent); s=o.modifiers.new('s','SOLIDIFY'); s.thickness=th; s.offset=1; return o

# ---------- sky / lights / camera ----------
def sky(stops,light=1.,visible=1.,tint=None):
    """stops: [(z,color)] z in -1..1 of view dir"""
    w=bpy.data.worlds.get('W') or bpy.data.worlds.new('W'); bpy.context.scene.world=w
    try: w.use_nodes=True
    except Exception: pass
    nt=w.node_tree; nt.nodes.clear(); L=nt.links.new
    tc=_n(nt,'ShaderNodeTexCoord'); sp=_n(nt,'ShaderNodeSeparateXYZ'); L(tc.outputs['Generated'],sp.inputs[0])
    mr=_n(nt,'ShaderNodeMapRange'); mr.inputs[1].default_value=-.2; mr.inputs[2].default_value=1; L(sp.outputs[2],mr.inputs[0])
    r=_n(nt,'ShaderNodeValToRGB'); r.name='R'; el=r.color_ramp.elements; r.color_ramp.interpolation='EASE'
    while len(el)>1: el.remove(el[0])
    for i,(z,c) in enumerate(stops):
        e=el[0] if i==0 else el.new((z+.2)/1.2); e.position=(z+.2)/1.2; e.color=(*c,1)
    L(mr.outputs[0],r.inputs[0])
    lp=_n(nt,'ShaderNodeLightPath'); mx=_n(nt,'ShaderNodeMath',operation='MAXIMUM'); L(lp.outputs['Is Camera Ray'],mx.inputs[0]); L(lp.outputs['Is Glossy Ray'],mx.inputs[1])
    mi=_n(nt,'ShaderNodeMapRange'); mi.name='V'; mi.inputs[3].default_value=light; mi.inputs[4].default_value=visible; L(mx.outputs[0],mi.inputs[0])
    b=_n(nt,'ShaderNodeBackground'); L(r.outputs[0],b.inputs[0]); L(mi.outputs[0],b.inputs[1])
    o=_n(nt,'ShaderNodeOutputWorld'); L(b.outputs[0],o.inputs[0]); w.cycles.sampling_method='NONE'
    return w
def sky_set(stops=None,light=None,visible=None):
    nt=bpy.data.worlds['W'].node_tree
    if stops:
        for e,(z,c) in zip(nt.nodes['R'].color_ramp.elements,stops): e.color=(*c,1)
    if light is not None: nt.nodes['V'].inputs[3].default_value=light
    if visible is not None: nt.nodes['V'].inputs[4].default_value=visible
def light(kind,loc,power,color=(1,1,1),size=.2,rot=None,target=None,spot=None,blend=.3,name='L'):
    d=bpy.data.lights.new(name,kind); d.energy=power; d.color=color
    if kind=='SUN': d.angle=size
    elif kind=='AREA': d.size=size
    else: d.shadow_soft_size=size
    if spot: d.spot_size=spot; d.spot_blend=blend
    o=bpy.data.objects.new(name,d); coll().objects.link(o); o.location=loc
    if target is not None: aim(o,target)
    if rot: o.rotation_euler=rot
    return o
def aim(o,target,roll=0.):
    q=(Vector(target)-Vector(o.location)).to_track_quat('-Z','Y'); o.rotation_mode='QUATERNION'
    o.rotation_quaternion=q@Euler((0,0,roll)).to_quaternion()
def camera(lens=40,fstop=None):
    c=bpy.data.cameras.new('cam'); o=bpy.data.objects.new('cam',c); coll().objects.link(o); bpy.context.scene.camera=o
    c.sensor_width=36; c.lens=lens; c.clip_end=2000; c.clip_start=.02
    if fstop: c.dof.use_dof=True; c.dof.aperture_fstop=fstop
    return o
def cam(o,loc,tgt,lens=None,focus=None,roll=0.):
    o.location=loc; aim(o,tgt,roll)
    if lens: o.data.lens=lens
    if o.data.dof.use_dof: o.data.dof.focus_distance=(Vector(focus if focus is not None else tgt)-Vector(loc)).length
def seg_xf(o,a,b,r=1.):
    """place unit-height (z 0..1) object between a and b"""
    a=Vector(a);b=Vector(b);d=b-a; q=d.to_track_quat('Z','Y'); o.rotation_mode='QUATERNION'
    o.location=a; o.rotation_quaternion=q; o.scale=(r,r,d.length)

# ---------- fire ----------
class Flame:
    def __init__(s,size=1.,parent=None,color=(1,.42,.08),name='flame'):
        s.o=[];s.size=size; s.root=empty(name,parent)
        for i,(c,st,k) in enumerate([((1,.28,.03),5,1.),((1,.5,.1),10,.68),((1,.8,.4),22,.4)]):
            m=emat(f'{name}{i}',c,st,additive=(i==0),facing=1.2 if i==0 else False); n=22
            o=lathe([(.5*k*math.sin(pi*(j/n)**.6)*(1-(j/n))**.45,(j/n)*k*1.6) for j in range(n+1)],m,20,(0,0,.02*i),s.root); o.visible_shadow=False
            s.o.append((o,np.array([v.co[:] for v in o.data.vertices]),m,st))
    def update(s,t,h=1.,w=1.,bright=1.):
        s.root.scale=(s.size,)*3
        for i,(o,V,m,st) in enumerate(s.o):
            z=V[:,2]; P=V.copy(); a=z*z*.16
            P[:,0]=V[:,0]*w*(1+.18*np.sin(z*6-t*13+i))+a*np.sin(t*9-z*4)+a*.6*math.sin(t*4.1)
            P[:,1]=V[:,1]*w*(1+.18*np.sin(z*5-t*11+i+2))+a*np.cos(t*7.3-z*4)
            P[:,2]=z*h*(1+.12*math.sin(t*15+i)+.08*math.sin(t*23))
            o.data.vertices.foreach_set('co',P.ravel()); o.data.update(); o.hide_render=h<.02; setS(m,st*bright)
def flick(t,s=0.): return 1+.10*math.sin(t*17+s)+.07*math.sin(t*29+s*2)+.06*math.sin(t*41+1+s)

# ---------- puppets ----------
class Puppet:
    """Stop-motion puppet. forward = +Y local. Hand targets in body space or world."""
    def __init__(s,kind='keeper',scale=1.):
        s.kind=kind; s.sc=scale; K=kind=='keeper'
        c=srgb('#e0a11b') if K else srgb('#b3261e'); c2=srgb('#c4850f') if K else srgb('#8f1a16')
        coat=mat('coat'+kind,c,c2,rough=.42,bump=.35,scale=5,fine=60,coat=.25)
        dark=mat('boot',srgb('#1b2126'),srgb('#2c343a'),rough=.35,bump=.2,scale=9); skin=mat('skin'+kind,srgb('#d99a78') if K else srgb('#e0a887'),srgb('#c97f62') if K else srgb('#d8957a'),rough=.55,bump=.25,scale=7,fine=45,sss=.15)
        wool=mat('wool',srgb('#e9e4d8'),srgb('#c9c2b2'),rough=.95,bump=1.,scale=22,sheen=.4); hair=mat('hair',srgb('#4a2413'),srgb('#6b371c'),rough=.8,bump=.9,scale=14,stretch=(3,3,.5))
        brass=mat('brass',srgb('#c79a45'),rough=.28,metal=1.); eye=mat('eye',(.006,.006,.008),rough=.06,coat=1.); knit=mat('knit',srgb('#2d4a5c'),srgb('#1f3645'),rough=.9,bump=.8,scale=26,stretch=(1,1,3))
        s.root=empty(kind); s.body=empty('body',s.root); B=s.body
        lathe([(0,.17),(.24,.17),(.285,.155),(.29,.17),(.275,.30),(.235,.45),(.195,.58),(.165,.66),(.12,.70),(0,.71)],coat,40,(0,0,0),B,sq=(1,.86))
        torus(.284,.012,mat('trim'+kind,c2,rough=.5),(0,0,.165),(0,0,0),B).scale=(1,.86,1)
        for z in (.30,.41,.52): sph(.017,brass,(0,(.275-(z-.30)*.36)*.86+.004,z),(1,.6,1),B)
        tube([(.03,r*.86*.994+.001,z) for r,z in ((.289,.172),(.275,.30),(.235,.45),(.195,.58),(.165,.66))],.006,mat('trim'+kind),8,B)
        torus(.125,.045,knit,(0,.005,.70),(0,0,0),B)
        s.head=empty('head',s.body); H=s.head; s.neck=Vector((0,.01,.72))
        sph(.175,skin,(0,0,.14),(1,.94,1.02),H,seg=32)
        s.nose=sph(.052 if K else .03,mat('nose'+kind,srgb('#d07a5c') if K else srgb('#db8a6c'),rough=.5,sss=.2,bump=.15,scale=8),(0,.178,.125),(1,.95,.95),H)
        for sx in (-1,1): sph(.035,skin,(sx*.175,-.005,.13),(.5,1,1.2),H)
        s.eyes=[sph(.0235,eye,(sx*.064,.150,.168),(1,.7,1.15),H) for sx in (-1,1)]
        s.glint=[]
        for sx in (-1,1): s.glint.append(sph(.0058,emat('glint',(1,1,1),1.2),(sx*.064+.008,.1665,.179),(1,.5,1),H,seg=10))
        s.brows=[]
        for sx in (-1,1):
            e=empty('brow',H)
            if K:
                for i in range(5): sph(.019-.002*abs(i-2),wool,((i-2)*.017,-.0015*(i-2)**2,0),(1.1,.8,.8),e,seg=12)
            else: tube([(-.034,-.006,-.004),(0,0,.004),(.034,-.006,-.004)],.0065,hair,8,e)
            s.brows.append((e,sx))
        rs=np.random.RandomState(3)
        if K:
            for i in range(78):  # beard, felted puffs
                a=rs.uniform(-1.45,1.45); v=rs.rand(); r=.165-.05*v; z=.085-.19*v*(1-.35*abs(a)/1.45); r*= .98
                if abs(a)<.35 and v<.1: continue
                sph(rs.uniform(.030,.046),wool,(r*math.sin(a),r*math.cos(a)*.98+.012,z),(1,1,1.15),H,seg=12)
            for sx in (-1,1):
                for i in range(6): sph(.03-.0028*i,wool,(sx*(.012+.02*i),.178-.006*i-.0007*i*i,.088-.0035*i*i*.6),(1.15,.8,.85),H,seg=12)
            for i in range(26):
                a=rs.uniform(1.5,2*pi-1.5); sph(rs.uniform(.03,.045),wool,(.162*math.sin(a),.158*math.cos(a),rs.uniform(.06,.17)),(1,1,1),H,seg=12)
            v=[];f=[];sg=48;pr=[(0,.335),(.06,.332),(.12,.312),(.165,.27),(.186,.215),(.20,.20),(.25,.178),(.30,.155),(.30,.148),(.245,.168),(.185,.19)]
            for r,z in pr:
                for i in range(sg):
                    a=2*pi*i/sg; bk=max(0,-math.sin(a)); fr=max(0,math.sin(a)); ex=(r-.19) if r>.19 else 0
                    rr=r+ex*(.7*bk-.05*fr); zz=z-ex*(.75*bk-.55*fr)+.012*math.sin(3*a)*(ex>0); v.append((rr*math.cos(a),rr*math.sin(a),zz+.0))
            for j in range(len(pr)-1):
                for i in range(sg): k=(i+1)%sg; f.append((j*sg+i,j*sg+k,(j+1)*sg+k,(j+1)*sg+i))
            s.hat=mesh('hat',v,f,coat,True,H); s.hat.location=(0,-.012,.034); s.hat.rotation_euler=(.13,0,0); sb=s.hat.modifiers.new('s','SUBSURF'); sb.levels=1; sb.render_levels=1
        else:
            cap=lathe([(0,.334),(.08,.325),(.14,.29),(.180,.225),(.194,.15),(.194,.09),(.182,.03),(.15,-.01)],hair,40,(0,-.012,0),H)
            for vv in cap.data.vertices:
                x,y,z=vv.co
                if y>0 and z<.27:
                    k=clamp((.27-z)/.07); vv.co.y=lerp(y,min(y,.02),k); vv.co.x=x*(1+.03*k)
            for i in range(9):
                a=-1.2+i*.27; tube([(.05,.05,.335),(.10*math.sin(a)+.02,.135,.295),(.182*math.sin(a),.165*math.cos(a)+.006,.238-.022*abs(a)),(.192*math.sin(a),.170*math.cos(a)-.004,.215-.055*abs(a))],.024,hair,8,H,r1=.010)
            for i in range(9): sph(.043-.0022*i,hair,(.02*math.sin(i*1.9),-.185-.012*i,.06-.052*i),(1,.9,.85),H,seg=14)
            torus(.028,.012,coat,(0,-.292,-.40),(0,0,0),H)
            s.hood=torus(.15,.05,coat,(0,-.05,-.02),(.25,0,0),H)
        s.arm=[]
        for sx in (-1,1):
            up=lathe([(.0,0),(.06,.0),(.072,.12),(.062,.9),(.055,1.0),(0,1.02)],coat,18,parent=B); lo=lathe([(0,-.02),(.055,0),(.062,.3),(.072,.93),(.072,1),(.05,1.),(.045,.9)],coat,18,parent=B)
            jn=sph(.0575,coat,parent=B); sh=sph(.066,coat,(sx*.145,0,.60),parent=B)
            hd=empty('hand',B); sph(.052,skin,(0,0,.035),(.85,.7,1.05),hd); sph(.021,skin,(-sx*.0,.038,.02),(.8,1,1.5),hd)
            s.arm.append((up,lo,jn,hd,sx))
        s.leg=[]
        for sx in (-1,1):
            l=lathe([(.062,0),(.055,1.)],mat('trouser',srgb('#2b3440'),rough=.9),16,parent=s.root); ft=empty('foot',s.root)
            sph(.075,dark,(0,.035,.045),(.95,1.45,.72),ft); cyl(.068,.13,dark,(0,-.01,.03),parent=ft); box((.135,.225,.02),dark,(0,.035,.0),parent=ft,bev=.008)
            s.leg.append((l,ft,sx))
        s.set()
    def set(s,pos=(0,0,0),h=0.,lean=0.,side=0.,twist=0.,bob=0.,yaw=0.,pitch=0.,tilt=0.,L=None,R=None,Lw=None,Rw=None,blink=0.,brow=0.,sad=0.,walk=None,stride=.13,lift=.07,elbow=(1.,-.7,-.35),crouch=0.,wide=0.,sit=0.):
        """h heading (0 = +Y, CCW). walk=phase radians. brow up(+)/down, sad = inner brows up"""
        s.root.location=pos; s.root.rotation_euler=(0,0,h); s.root.scale=(s.sc,)*3
        legz=[(0,0),(0,0)]
        if walk is not None:
            bob+=.022*abs(math.sin(walk)); side+=.055*math.sin(walk); twist+=.10*math.cos(walk)
            legz=[(stride*math.cos(walk),max(0,-math.sin(walk))*lift),(-stride*math.cos(walk),max(0,math.sin(walk))*lift)]
        if sit: legz=[(.27*sit,.045*sit),(.25*sit,.045*sit)]; crouch=max(crouch,.15*sit)
        bz=bob-crouch
        MB=Matrix.Translation((0,0,bz))@Euler((-lean,side,twist),'XYZ').to_matrix().to_4x4(); s.body.matrix_basis=MB
        s.MW=Matrix.Translation(pos)@Matrix.Rotation(h,4,'Z')@Matrix.Scale(s.sc,4)@MB
        s.head.matrix_basis=Matrix.Translation(s.neck)@Euler((-pitch,tilt,yaw),'XYZ').to_matrix().to_4x4()
        for e in s.eyes: e.scale=(1+.12*blink,.7,max(.10,1.15*(1-blink)+.10*blink)*(1+.12*max(0,brow)))
        for g in s.glint: g.hide_render=blink>.5
        for e,sx in s.brows:
            e.location=(sx*.066,.164-.004*brow,.205+.013*min(brow,1.1)+.003*sad-.010*blink*.6); e.rotation_euler=(-.3,-sx*(-.32*sad+.12)*1. if True else 0,-sx*.35)
        inv=s.MW.inverted()
        for (up,lo,jn,hd,sx),T,Tw in zip(s.arm,(L,R),(Lw,Rw)):
            S=Vector((sx*.150,0,.60))
            if Tw is not None: T=inv@Vector(Tw)
            elif T is None:
                sw=(.09*math.cos(walk)*sx if walk is not None else 0); T=Vector((sx*.235,.05+sw,.33))
            T=Vector(T); l=.20; d=T-S; D=min(d.length,.398); d=d.normalized()*D if d.length>0 else Vector((0,0,-.1)); T=S+d
            hgt=math.sqrt(max(0,l*l-D*D/4)); pole=Vector((sx*elbow[0],elbow[1],elbow[2])); pole-=pole.project(d); pole.normalize()
            E=S+d/2+pole*hgt; seg_xf(up,S,E); seg_xf(lo,E,T); jn.location=E
            q=(T-E).to_track_quat('Z','Y'); hd.rotation_mode='QUATERNION'; hd.location=T; hd.rotation_quaternion=q
            hd['w']=1
            if sx<0: s.hl=T+ (T-E).normalized()*.04
            else: s.hr=T+(T-E).normalized()*.04
        for (l,ft,sx),(y,z) in zip(s.leg,legz):
            f=Vector((sx*(.095+wide),y,z+.012)); ft.location=f; ft.rotation_euler=(-z*3.5+sit*1.25,0,-sx*.12); seg_xf(l,f+Vector((0,-.01,.12)),(sx*.085,0,.30+bz))
    def smile(s,w=.036,z=.082,up=.013):
        p=[]
        for i in range(9):
            u=i/4-1; x=u*w; zz=z+up*u*u; p.append((x,.1645*math.sqrt(1-(x/.175)**2-((zz-.14)/.1785)**2)+.0005,zz))
        tube(p,.0042,mat('mouth',srgb('#6b2f28'),rough=.7),8,s.head)
    def hand(s,side='R',off=(0,0,0)): return s.MW@((s.hr if side=='R' else s.hl)+Vector(off))
    def show(s,v):
        def r(o):
            o.hide_render=not v
            for c in o.children: r(c)
        r(s.root)
def face(a,b): return math.atan2(-(b[0]-a[0]),b[1]-a[1])
def gait(d,sc=1.): return d/(.52*sc)*2*pi
def blinks(t,times):
    b=0
    for x in times: b=max(b,1-abs(t-x)/.11)
    return clamp(b)
