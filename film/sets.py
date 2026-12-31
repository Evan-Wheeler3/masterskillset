"""Sets: dry sea exterior w/ lighthouse, lamp room, living room, boats, water."""
from lib import *
from lib import _n
LAMP=Vector((0,0,11.35)); DECK=10.2; JZ=.42; SEA=0.0
def H(x,y):
    x=np.asarray(x,float);y=np.asarray(y,float); r=np.hypot(x,y)
    d=fbm(x*.035,y*.055,3,2)*2.0+fbm(x*.16,y*.22,3,5)*.45
    h=-1.75+d*np.clip((r-6)/25,.25,1)
    w=x*.30+y*1.9+2.2*vnoise(x*.22,y*.22,9)*2
    h=h+.055*np.sin(w*1.9)*np.clip(1.2-r/120,0,1)
    h=np.minimum(h,-.75+.02*r*0)   # keep all below the old waterline
    return h+1.6*np.exp(-(r/5.2)**4)
def terrain(patch=None):
    m=mat('sand',srgb('#b89f83'),srgb('#8f7c6c'),rough=.93,bump=.55,scale=1.4,fine=26,stretch=(.6,1.6,1))
    R=np.concatenate([np.linspace(0,40,190),40*np.exp(np.linspace(.02,2.75,120))]); S=300
    A=np.linspace(0,2*pi,S,endpoint=False); rr,aa=np.meshgrid(R,A,indexing='ij'); x=rr*np.cos(aa);y=rr*np.sin(aa); z=H(x,y)
    grid('terrain',x,y,z,m,wrap=True)
    if patch:
        x0,x1,y0,y1,n=patch; gx,gy=np.meshgrid(np.linspace(x0,x1,n),np.linspace(y0,y1,n),indexing='ij'); grid('patch',gx,gy,H(gx,gy)+.012+.01*fbm(gx*3,gy*5,3,4),m)
def grid(name,x,y,z,m,wrap=False,attr=None):
    a,b=x.shape; me=bpy.data.meshes.new(name); v=np.stack([x,y,z],-1).reshape(-1,3).astype('f4')
    i=np.arange(a-1)[:,None]; j=np.arange(b if wrap else b-1)[None]; j2=(j+1)%b
    q=np.stack([i*b+j,(i+1)*b+j,(i+1)*b+j2,i*b+j2],-1).reshape(-1,4).astype('i4')
    me.vertices.add(len(v)); me.vertices.foreach_set('co',v.ravel()); me.loops.add(q.size); me.loops.foreach_set('vertex_index',q.ravel())
    me.polygons.add(len(q)); me.polygons.foreach_set('loop_start',np.arange(len(q),dtype='i4')*4); me.polygons.foreach_set('use_smooth',[True]*len(q))
    if attr: me.attributes.new(attr,'FLOAT','POINT')
    me.update(); me.validate(); return link(bpy.data.objects.new(name,me),m)

# ---------- materials shared ----------
def M():
    return dict(wood=mat('wood',srgb('#6e5138'),srgb('#4a3423'),rough=.75,bump=.6,scale=5,stretch=(1,9,9),fine=30),
      grey=mat('grey',srgb('#8a8378'),srgb('#5f5a53'),rough=.9,bump=.8,scale=4,stretch=(1,9,9),fine=30),
      white=mat('white',srgb('#e6dfd0'),srgb('#cfc5b2'),rough=.75,bump=.45,scale=3,fine=22), red=mat('red',srgb('#a8362a'),srgb('#8a2a22'),rough=.65,bump=.45,scale=3,fine=22),
      stone=mat('stone',srgb('#5b5a5e'),srgb('#3f4046'),rough=.9,bump=.8,scale=2.5,fine=16), iron=mat('iron',srgb('#23282c'),srgb('#3a3530'),rough=.5,metal=.5,bump=.3,scale=8),
      rust=mat('rust',srgb('#7a4326'),srgb('#3f2a22'),rough=.85,bump=.7,scale=3.5,fine=24), rope=mat('rope',srgb('#b39a6c'),srgb('#8a7449'),rough=.95,bump=.9,scale=30),
      brass=mat('brass',srgb('#c79a45'),rough=.28,metal=1.), sail=mat('sail',srgb('#eee3c8'),srgb('#dccfae'),rough=.9,bump=.4,scale=6,fine=40),
      hullred=mat('hullred',srgb('#c23a2b'),srgb('#a52c20'),rough=.5,bump=.4,scale=4,stretch=(.6,4,9),fine=30,coat=.2), bone=mat('bone',srgb('#d9cfba'),srgb('#b5a88f'),rough=.8,bump=.6,scale=6))

def lantern(parent=None,loc=(0,0,0),s=1.,color=(1,.55,.18),strength=14,name='lan'):
    m=M(); r=empty(name,parent); r.location=loc; r.scale=(s,)*3
    cyl(.07,.03,m['iron'],(0,0,0),parent=r); cyl(.075,.025,m['iron'],(0,0,.17),parent=r); lathe([(.06,.195),(.045,.23),(.012,.25),(0,.25)],m['iron'],16,parent=r)
    for i in range(4): a=pi/4+i*pi/2; cyl(.006,.15,m['iron'],(.06*math.cos(a),.06*math.sin(a),.025),parent=r,seg=6)
    torus(.045,.005,m['iron'],(0,0,.29),(pi/2,0,0),r,24,6)
    g=lathe([(0,.04),(.028,.055),(.034,.08),(.022,.12),(0,.155)],emat(name+'g',color,strength),16,parent=r); g.visible_shadow=False
    return r
def boat(parent=None,s=1.,sail=True,name='boat',lan=True):
    """red sailboat, unit length ~1, forward +X, waterline z=0. Same design for toy and real boat."""
    m=M(); r=empty(name,parent); r.scale=(s,)*3
    h=hull(1.,.42,.17,m['hullred'],r,th=.018); h.location=(0,0,.10)
    P=[];n=24
    for sd in (1,-1):
        pts=[]
        for i in range(n+1):
            q=i/n; w=.21*(.55+.45*math.sin(min(q/.45,1)*pi/2)) if q<.45 else .21*max(0,1-((q-.45)/.55)**2.6)
            pts.append(((q-.5)+(.10*(q-.6)/.4 if q>.6 else 0),sd*(max(w,.004)+.006),.10+.0595*((q-.4)/.6)**2*(1.6 if q>.4 else 1)+.004))
        tube(pts,.0125,m['sail'],8,r)
    for x in (-.28,-.02,.2): box((.07,.36 if x<.1 else .27,.014),m['wood'],(x,0,.065),parent=r,bev=.004)
    lathe([(0,0),(.012,0),(.008,.98),(0,.98)],m['wood'],12,(.10,0,-.03),r)
    cy=cyl(.007,.52,m['wood'],(.10,0,.20),(0,-pi/2,0),parent=r,seg=10)
    out=dict(root=r)
    if sail:
        n=14;v=[];f=[]
        for i in range(n+1):
            for j in range(n+1):
                a=i/n;b=j/n; x=.092-(1-a)*b*.50; z=.215+a*.68; v.append((x,.10*math.sin(pi*b*.9)*math.sin(pi*(.12+.8*a))*(1-a)**.4,z))
        for i in range(n):
            for j in range(n): f.append((i*(n+1)+j,i*(n+1)+j+1,(i+1)*(n+1)+j+1,(i+1)*(n+1)+j))
        so=mesh('sail',v,f,m['sail'],True,r); so.modifiers.new('s','SOLIDIFY').thickness=.006; out['sail']=so
        v2=[(.108,0,.80),(.50,0,.16),(.12,.0,.22)]
        jb=mesh('jib',[(.108,0,.80),(.31,.03,.48),(.50,0,.17),(.30,.055,.19),(.12,.03,.22),(.12,.03,.5)],[(0,1,5),(1,2,3),(1,3,5),(5,3,4)],m['sail'],True,r); jb.modifiers.new('s','SOLIDIFY').thickness=.006; out['jib']=jb
        p=mesh('pen',[(.10,0,.955),(.10,0,.905),(-.03,.015,.93)],[(0,1,2)],m['hullred'],False,r); p.modifiers.new('s','SOLIDIFY').thickness=.005; out['pen']=p
        tube([(.108,0,.82),(.56,0,.17)],.0022,m['rope'],6,r); tube([(.092,0,.93),(-.47,0,.13)],.0022,m['rope'],6,r)
    if lan: out['lan']=lantern(r,(.42,0,.24),.32,(1,.16,.05),20,name+'lan')
    return out
def wreck(loc,rot,L=9,seed=1,masts=2,ma='grey',sail=False):
    m=M(); r=empty('wreck'); r.location=loc; r.rotation_euler=rot
    hull(L,L*.30,L*.17,m[ma],r,th=.12,sheer=.5,full=.5); b=box((L*.72,L*.25,.08),m['grey'],(-L*.06,0,-L*.035),parent=r)
    for i in range(3): tube([((q-.5)*L*(.99),sd*L*.151*((.55+.45*math.sin(min(q/.45,1)*pi/2)) if q<.45 else max(0,1-((q-.45)/.55)**2.6))*(1.0-.05*i),-L*.02-i*L*.028+.5*L*.17*(1.6 if q>.4 else 1)*((q-.4)/.6)**2*(1-.25*i)) for sd in (1,) for q in np.linspace(0.02,.93,22)],.05,m['wood'],6,r)
    box((L*.2,L*.2,L*.11),m['white'],(-L*.28,0,L*.03),parent=r); box((L*.23,L*.23,.08),m[ma],(-L*.28,0,L*.09),parent=r)
    rs=np.random.RandomState(seed)
    for i in range(masts):
        x=L*(.16-.30*i); h=L*rs.uniform(.6,.85); lathe([(0,0),(.09,0),(.05,h),(0,h)],m['wood'],10,(x,0,-.3),r)
        cyl(.045,L*.34,m['wood'],(x,-L*.17,h*.72),(-pi/2+rs.uniform(-.12,.12),0,0),parent=r,seg=8)
        for sd in (1,-1): tube([(x,0,h*.9),(x-.5,sd*L*.13,0)],.012,m['rope'],5,r)
    return r
def ribs(loc,rot,L=14,n=11):
    m=M(); r=empty('ribs'); r.location=loc; r.rotation_euler=rot
    tube([(q,0,.02*(q-L/2)**2*.4) for q in np.linspace(0,L,12)],.22,m['grey'],8,r)
    for i in range(n):
        x=L*(i+.6)/n; w=1.9*math.sin(pi*(i+1.3)/(n+1.6))**.6; h=2.8*(.8+.2*math.sin(i*2.1))
        for sd in (1,-1):
            k=1. if (i*7+int(sd))%5 else .6; tube([(x,sd*w*math.sin(u*pi*.62),h*(1-math.cos(u*pi*.62))/1.35) for u in np.linspace(0,k,12)],.15,m['grey'],7,r,r1=.08)
    return r
def buoy(loc,rot,s=1.):
    m=M(); r=empty('buoy'); r.location=loc; r.rotation_euler=rot; r.scale=(s,)*3
    lathe([(0,-.5),(.3,-.45),(.55,-.1),(.6,.1),(.5,.25),(0,.3)],m['rust'],28,parent=r); torus(.585,.05,m['red'],(0,0,.02),parent=r)
    for i in range(4): a=i*pi/2; tube([(.4*math.cos(a),.4*math.sin(a),.25),(.13*math.cos(a),.13*math.sin(a),1.3)],.03,m['iron'],6,r)
    torus(.14,.03,m['iron'],(0,0,1.3),parent=r); torus(.27,.02,m['iron'],(0,0,.75),parent=r)
    b=empty('bell',r); b.location=(0,0,1.2); lathe([(0,0),(.05,-.01),(.09,-.12),(.15,-.24),(.14,-.24),(.07,-.1),(0,-.03)],m['brass'],20,parent=b); r['bell']=b.name
    return r,b
def props(seed=4,near=(0,-14),n=60,R=26):
    """shells, stones, starfish, coral scattered around a point"""
    m=M(); rs=np.random.RandomState(seed); star=mat('star',srgb('#c4663c'),srgb('#a14a2e'),rough=.8,bump=.6,scale=14); cor=mat('coral',srgb('#c98b7a'),srgb('#9c6a66'),rough=.9,bump=.6,scale=9)
    for i in range(n):
        a=rs.uniform(0,2*pi);q=R*math.sqrt(rs.rand()); x=near[0]+q*math.cos(a);y=near[1]+q*math.sin(a)
        if math.hypot(x,y)<6 or (abs(y)<1.3 and 0<x<14): continue
        z=float(H(x,y)); k=rs.rand()
        if k<.55: rock(rs.uniform(.08,.42),m['stone'],(x,y,z),i,(1,rs.uniform(.7,1.2),rs.uniform(.5,.8)),sub=2)
        elif k<.72:
            v=[(0,0,.05)];sz=rs.uniform(.12,.26)
            for j in range(10): b=j*pi/5; e=1 if j%2==0 else .36; v.append((e*math.cos(b),e*math.sin(b),0.02))
            o=mesh('st',[(p[0]*sz,p[1]*sz,p[2]) for p in v],[(0,j+1,(j+1)%10+1) for j in range(10)],star,True); o.location=(x,y,z+.02); o.rotation_euler=(0,0,a)
        elif k<.9:
            r=empty('cor'); r.location=(x,y,z-.03); r.scale=(rs.uniform(.5,1.4),)*3
            for j in range(6):
                b=rs.uniform(0,2*pi); l=rs.uniform(.3,.7); tube([(0,0,0),(.12*math.cos(b),.12*math.sin(b),l*.5),(.25*math.cos(b+.5),.25*math.sin(b+.5),l)],.045,cor,7,r,r1=.025)
        else: torus(.16,.05,m['bone'],(x,y,z+.03),(rs.uniform(-.4,.4),.3,a))
def anchor(loc,rot,s=1.):
    m=M(); r=empty('anchor'); r.location=loc; r.rotation_euler=rot; r.scale=(s,)*3
    cyl(.07,1.9,m['rust'],(0,0,0),parent=r,seg=12); torus(.17,.04,m['rust'],(0,0,2.05),(pi/2,0,0),r); cyl(.05,1.1,m['rust'],(-.55,0,1.65),(0,pi/2,0),parent=r,seg=10)
    tube([(.85*math.sin(u),0,.75-.78*math.cos(u)) for u in np.linspace(-1.35,1.35,20)],.075,m['rust'],8,r)
    for sd in (1,-1): box((.3,.22,.05),m['rust'],(sd*.80,0,.60),(0,sd*.9,0),r)

# ---------- lighthouse ----------
def lighthouse(windows=True):
    m=M(); out={}
    rock(4.6,m['stone'],(0,0,-1.6),3,(1.05,1.0,.62),amp=.30,sub=5)
    for i,(a,q,s) in enumerate([(.5,4.4,1.3),(1.6,4.6,1.5),(2.6,4.5,1.7),(3.6,4.7,1.2),(4.5,4.8,1.6),(5.5,4.7,1.2),(5.95,5.6,.6),(4.0,5.9,.7)]): rock(s,m['stone'],(q*math.cos(a),q*math.sin(a),-1.2),i+10,(1,1,.85),sub=4)
    cyl(2.7,.5,m['stone'],(0,0,1.0),r2=2.6,seg=40)
    rad=lambda z:2.15-.075*(z-1.4)-.32*(1-math.exp(-(z-1.4)*.5))
    zs=[1.4,3.1,4.8,6.5,8.2,9.75]
    for i,(a,b) in enumerate(zip(zs,zs[1:])):
        lathe([(rad(z),z) for z in np.linspace(a,b,10)],m['white' if i%2==0 else 'red'],64)
        torus(rad(b)+.0,.022,m['white'],(0,0,b),seg=64,s2=6)
    lathe([(rad(9.7),9.6),(1.75,9.9),(2.45,10.02),(2.5,10.06),(2.5,10.16),(2.44,DECK),(0,DECK)],m['stone'],64)
    for i in range(20):
        a=2*pi*i/20; cyl(.022,.62,m['iron'],(2.38*math.cos(a),2.38*math.sin(a),DECK),seg=8)
    for z,r in ((.62,.03),(.34,.016)): torus(2.38,r,m['iron'],(0,0,DECK+z),seg=72,s2=8)
    # lantern room
    lathe([(1.62,DECK),(1.62,DECK+.34),(1.66,DECK+.36),(1.66,DECK+.41),(1.5,DECK+.41),(1.5,DECK)],m['red'],64)
    for i in range(10):
        a=2*pi*(i+.5)/10; cyl(.032,1.62,m['iron'],(1.58*math.cos(a),1.58*math.sin(a),DECK+.4),seg=8,name=f'mull{i}')
    lathe([(1.5,DECK+2.0),(1.75,DECK+1.98),(1.8,DECK+2.04),(1.6,DECK+2.22),(1.0,DECK+2.75),(.4,DECK+3.05),(.18,DECK+3.12),(0,DECK+3.12)],m['red'],64); lathe([(0,DECK+2.02),(1.6,DECK+2.02)],m['wood'],48)
    sph(.2,m['brass'],(0,0,DECK+3.28)); cyl(.025,1.0,m['iron'],(0,0,DECK+3.4),seg=8)
    v=empty('vane'); v.location=(0,0,DECK+4.2); box((.9,.02,.05),m['iron'],parent=v); mesh('arrow',[(.45,0,.12),(.45,0,-.12),(.68,0,0),(-.45,0,.02),(-.7,0,.2),(-.7,0,-.18)],[(0,1,2),(3,4,5)],m['iron'],False,v); out['vane']=v
    # door + steps toward +X
    box((.12,.95,1.75),m['stone'],(rad(2.2)+.02,0,2.25)); box((.12,.72,1.5),mat('door',srgb('#2f5d62'),srgb('#244a50'),rough=.6,bump=.5,scale=4,stretch=(9,9,1)),(rad(2.2)+.07,0,2.18)); sph(.04,m['brass'],(rad(2.2)+.15,-.24,2.1))
    for i in range(6): box((.42,1.2-.0*i,.26),m['stone'],(2.75+i*.36,0,1.3-i*.21),bev=.03)
    # windows spiralling
    out['win']=[]
    for i in range(6):
        z=2.9+i*1.12; a=-1.15+.42*(i%2)-.25; r=rad(z); e=empty('w'); e.location=(r*math.cos(a),r*math.sin(a),z); e.rotation_euler=(0,.09,a)
        box((.16,.52,.72),m['stone'],(0,0,0),parent=e,bev=.03); wm=emat(f'win{i}',(1,.52,.16),0.02); box((.05,.34,.54),wm,(.07,0,0),parent=e,bev=0); box((.03,.03,.54),m['iron'],(.10,0,0),parent=e,bev=0); box((.03,.34,.03),m['iron'],(.10,0,0),parent=e,bev=0); out['win'].append((wm,Vector((math.cos(a)*(r+.35),math.sin(a)*(r+.35),z))))
    # jetty
    for i in range(38): box((.21,1.35+.06*math.sin(i*5.1),.055),m['wood'],(4.75+i*.235,.02*math.sin(i*3.3),JZ-.03),(0,0,.015*math.sin(i*7)),bev=.01)
    for y in (-.5,.5): box((9.,.12,.12),m['wood'],(9.1,y,JZ-.12))
    for i in range(6):
        for y in (-.68,.68): x=5.3+i*1.62; cyl(.085,2.9,m['grey'],(x,y,-2.2),seg=12); torus(.095,.02,m['rope'],(x,y,.5),seg=16,s2=6)
    # coil, crate, rope to rowboat
    for i in range(4): torus(.2-.012*i,.028,m['rope'],(12.2,-.4,JZ+.03+.05*i),seg=24,s2=6)
    tube([(13.4,-.68,.55),(13.9,-1.1,-.5),(14.3,-1.6,-1.2),(14.8,-1.9,-1.25)],.022,m['rope'],6)
    return out
class Lamp:
    """brazier lamp + rotating lens + beam"""
    def __init__(s,beam=True,room=True):
        m=M(); s.z=LAMP.z
        cyl(.34,.10,m['brass'],(0,0,DECK),seg=36); cyl(.13,.62,m['brass'],(0,0,DECK+.05),r2=.10,seg=24); torus(.14,.03,m['brass'],(0,0,DECK+.4),seg=30)
        lathe([(0,DECK+.62),(.14,DECK+.62),(.30,DECK+.72),(.40,DECK+.86),(.42,DECK+.86),(.33,DECK+.70),(.15,DECK+.585),(0,DECK+.58)],m['brass'],48); lathe([(0,DECK+.79),(.345,DECK+.79)],mat('oil',(.02,.012,.004),rough=.05,coat=1.),40)
        s.lens=empty('lens'); s.lens.location=(0,0,DECK+1.12)
        gl=mat('glass',(.75,.9,.92),rough=.05,coat=1.); gm=bpy.data.materials.get('lensglass')
        if not gm:
            gm=bpy.data.materials.new('lensglass'); nt=gm.node_tree
            if nt is None: gm.use_nodes=True; nt=gm.node_tree
            nt.nodes.clear(); L=nt.links.new; o=_n(nt,'ShaderNodeOutputMaterial'); t=_n(nt,'ShaderNodeBsdfTransparent'); t.inputs[0].default_value=(.93,.98,.97,1); g=_n(nt,'ShaderNodeBsdfGlossy'); g.inputs['Roughness'].default_value=.08; g.inputs[0].default_value=(1,.95,.85,1)
            lw=_n(nt,'ShaderNodeLayerWeight'); lw.inputs[0].default_value=.35; mx=_n(nt,'ShaderNodeMixShader'); L(lw.outputs['Facing'],mx.inputs[0]); L(t.outputs[0],mx.inputs[1]); L(g.outputs[0],mx.inputs[2]); L(mx.outputs[0],o.inputs[0])
        for sd in (0,pi):
            e=empty('p',s.lens); e.rotation_euler=(0,0,sd)
            for k in range(5): torus(.07+.085*k,.028,gm,(0,.60-.012*k*k*.5,0),(pi/2,0,0),e,40,8)
            torus(.46,.022,m['brass'],(0,.50,0),(pi/2,0,0),e,48,8); cyl(.018,.36,m['brass'],(0,.50,-.80),parent=e,seg=8)
        torus(.50,.02,m['brass'],(0,0,-.80),(0,0,0),s.lens,48,8)
        s.fl=Flame(.40,name='lampf'); s.fl.root.location=(0,0,DECK+.80)
        s.pt=light('POINT',(0,0,DECK+1.15),0,(1,.56,.22),.14)
        s.beams=[]
        if beam:
            n=48; k=26; L=95.
            for sd in (0,pi):
                v=[];f=[];at=[]
                for j in range(k+1):
                    u=(j/k)**1.6
                    for i in range(n): a=2*pi*i/n; r=.38+u*L*.052; v.append((r*math.cos(a),.9+u*L,r*math.sin(a))); at.append(math.exp(-u*3.0)*(1-u)*min(1,.25+j/4))
                for j in range(k):
                    for i in range(n): f.append((j*n+i,(j+1)*n+i,(j+1)*n+(i+1)%n,j*n+(i+1)%n))
                o=mesh('beam',v,f,emat('beam',(1,.72,.38),.0,True,'fall',2.2)); q=o.data.attributes.new('fall','FLOAT','POINT'); q.data.foreach_set('value',at)
                for p in ('visible_diffuse','visible_shadow','visible_transmission','visible_volume_scatter'): setattr(o,p,False)
                sp=light('SPOT',(0,0,LAMP.z),0,(1,.70,.38),.25,spot=.20,blend=.7); s.beams.append((o,sp,sd))
            s.halo=sph(1.,emat('halo',(1,.6,.25),0,True,None,3.5),(0,0,LAMP.z),seg=32); s.halo.scale=(2.6,)*3; s.halo.visible_diffuse=False; s.halo.visible_shadow=False
    def update(s,t,power=1.,ang=0.,h=1.,beam=1.,room=1.,w=1.):
        f=flick(t)*power; s.fl.update(t,h,w,.35*getattr(s,'br',1.)+.65*min(power,1.5)*getattr(s,'br',1.)); [setattr(q[0],'hide_render',power<.004 or h<.02) for q in s.fl.o]
        s.pt.data.energy=55*f*room; s.lens.rotation_euler=(0,0,ang); s.pt.hide_render=power<.003
        caz=getattr(s,'az',None); hal=getattr(s,'hal',1.); mk=1.
        for o,sp,sd in s.beams:
            a=ang+sd; o.location=(0,0,LAMP.z); o.rotation_euler=(-.055,0,a); o.rotation_mode='ZXY' if False else 'XYZ'
            o.rotation_mode='QUATERNION'; o.rotation_quaternion=(Matrix.Rotation(a,4,'Z')@Matrix.Rotation(-getattr(s,'tilt',.07),4,'X')).to_quaternion()
            o.hide_render=beam*power<.004; sp.data.energy=52000*beam*f*getattr(s,'sp',1.); sp.hide_render=beam*power<.004
            d=Matrix.Rotation(a,4,'Z')@Vector((0,1,-.16)); aim(sp,Vector(sp.location)+d)
        if caz is not None:
            dd=min(abs((ang+q-caz+pi)%(2*pi)-pi) for q in (0,pi)); mk=.06+.94*ease(dd,.45,1.25)
        mk*=getattr(s,'bk',1.)
        if s.beams: setS(MATS['beam'],.8*beam*f*mk); setS(MATS['halo'],.55*min(1.6,f)*min(1,beam*1.)); s.halo.hide_render=beam*power<.004 or hal<=0

# ---------- sky furniture ----------
NIGHT=[(-.2,srgb('#1a2f44')),(-.01,srgb('#2f5268')),(.05,srgb('#274761')),(.25,srgb('#142a48')),(.6,srgb('#0a1630')),(1,srgb('#060d20'))]
DUSK=[(-.2,srgb('#a8685a')),(-.01,srgb('#f0a673')),(.06,srgb('#e58d74')),(.22,srgb('#8d6d8c')),(.5,srgb('#3f4f7d')),(1,srgb('#1f2c55'))]
DAWN=[(-.2,srgb('#c9a79a')),(-.01,srgb('#ffd9a8')),(.06,srgb('#fbc3a0')),(.22,srgb('#b9b7c9')),(.5,srgb('#7fa3c4')),(1,srgb('#4b79ab'))]
DARK=[(z,tuple(c*.55 for c in q)) for z,q in NIGHT]
def mixsky(a,b,t): return [(z,tuple(lerp(p,q,t) for p,q in zip(c,d))) for (z,c),(_,d) in zip(a,b)]
def stars(n=900,strength=2.2,seed=5,R=700,milky=True):
    rs=np.random.RandomState(seed); v=[];f=[];
    for i in range(n):
        if milky and i<n*.55:
            a=rs.uniform(0,pi*2); w=rs.normal(0,.12); p=Vector((math.cos(a),math.sin(a)*.55+w,abs(math.sin(a))*.9+w*.5+.02))
        else: p=Vector((rs.normal(),rs.normal(),abs(rs.normal())*.9+.02))
        p.normalize()
        if p.z<.03: continue
        s=R*.00085*(.5+rs.exponential(.55)); c=p*R; a=p.cross(Vector((0,0,1))).normalized(); b=p.cross(a); k=len(v)
        for j in range(6): q=2*pi*j/6; v.append(c+a*s*math.cos(q)+b*s*math.sin(q))
        f.append(tuple(range(k,k+6)))
    o=mesh('stars',v,f,emat('starm',(.85,.92,1),strength),False)
    for p in ('visible_diffuse','visible_shadow','visible_transmission'): setattr(o,p,False)
    return o
def moon(d=(-.35,.8,.33),r=.032,strength=1.6,color=(1,.95,.82),R=690):
    p=Vector(d).normalized()*R; mm=emat('moonm',color,strength)
    o=lathe([(0,0),(R*r,0)],mm,48); o.location=p; o.rotation_mode='QUATERNION'; o.rotation_quaternion=p.to_track_quat('Z','Y')
    h=lathe([(R*r*q,0) for q in np.linspace(.9,5,24)],emat('moonh',color,.16*strength,True,'fall'),48); h.location=p*1.01; h.rotation_mode='QUATERNION'; h.rotation_quaternion=o.rotation_quaternion
    a=h.data.attributes.new('fall','FLOAT','POINT'); a.data.foreach_set('value',[((1-j/23)**2.6) for j in range(24) for i in range(48)])
    for q in (o,h):
        for k in ('visible_diffuse','visible_shadow','visible_transmission'): setattr(q,k,False)
    return o,h

# ---------- sea ----------
def seamat():
    m=mat('sea',srgb('#0d3540'),rough=.09,bump=.0,nofog=False); 
    if m.get('ok'): return m
    m['ok']=1; nt=m.node_tree; L=nt.links.new; b=nt.nodes['B']; b.inputs['IOR'].default_value=1.33; b.inputs['Specular IOR Level'].default_value=.8
    a=_n(nt,'ShaderNodeAttribute',attribute_name='foam'); tc=_n(nt,'ShaderNodeTexCoord'); mp=_n(nt,'ShaderNodeMapping'); mp.name='MP'; L(tc.outputs['Object'],mp.inputs[0])
    n=_n(nt,'ShaderNodeTexNoise'); n.inputs['Scale'].default_value=1.7; n.inputs['Detail'].default_value=5; L(mp.outputs[0],n.inputs['Vector'])
    n2=_n(nt,'ShaderNodeTexNoise'); n2.inputs['Scale'].default_value=7; n2.inputs['Detail'].default_value=3; L(mp.outputs[0],n2.inputs['Vector'])
    ad=_n(nt,'ShaderNodeMath',operation='ADD'); L(a.outputs['Fac'],ad.inputs[0]); L(n2.outputs[0],ad.inputs[1])
    r=_n(nt,'ShaderNodeMapRange'); r.inputs[1].default_value=.98; r.inputs[2].default_value=1.12; L(ad.outputs[0],r.inputs[0])
    mx=_n(nt,'ShaderNodeMix',data_type='RGBA'); mx.inputs[6].default_value=(*srgb('#0d3540'),1); mx.inputs[7].default_value=(*srgb('#dfeef0'),1); L(r.outputs[0],mx.inputs[0]); L(mx.outputs[2],b.inputs['Base Color'])
    rr=_n(nt,'ShaderNodeMapRange'); rr.inputs[3].default_value=.09; rr.inputs[4].default_value=.8; L(r.outputs[0],rr.inputs[0]); L(rr.outputs[0],b.inputs['Roughness'])
    bp=_n(nt,'ShaderNodeBump'); bp.inputs['Strength'].default_value=.5; bp.inputs['Distance'].default_value=.12; L(n.outputs[0],bp.inputs['Height']); L(bp.outputs[0],b.inputs['Normal'])
    return m
class Sea:
    def __init__(s,cx=0,cy=0,R=520,near=30,nr=170,na=360,amp=1.):
        r=np.concatenate([np.linspace(0,near,nr),near*np.exp(np.linspace(.02,math.log(R/near),70))]); a=np.linspace(0,2*pi,na,endpoint=False)
        rr,aa=np.meshgrid(r,a,indexing='ij'); s.x=cx+rr*np.cos(aa); s.y=cy+rr*np.sin(aa); s.fade=np.clip(1.25-rr/(near*3.5),.0,1); s.amp=amp
        s.T=H(s.x,s.y); s.o=grid('sea',s.x,s.y,s.x*0,seamat(),wrap=True,attr='foam')
        s.wv=[(.55,.22,.05,1.1),(-.35,.75,.045,1.35),(1.3,.6,.022,1.9),(.8,-1.5,.018,2.2),(2.6,1.2,.009,3.1),(-1.9,2.7,.008,3.5)]
    def hgt(s,x,y,t): return s.amp*sum(A*np.sin(a*x+b*y+w*t+i*1.7) for i,(a,b,A,w) in enumerate(s.wv))
    def update(s,t,level=0.,front=None,slope=.02,bob=1.,extra=None,fw=1.,foamk=.62):
        """front: y beyond which water exists (advancing toward -y); level reached behind it"""
        z=level+s.hgt(s.x,s.y,t)*s.fade*bob; foam=np.zeros_like(z)
        if front is not None:
            edge=front+2.5*fbm(s.x*.12,s.y*.02+t*.05,3,8)*2+.35*np.sin(s.x*1.7+t*.8)*.5
            d=s.y-edge; prof=1-np.exp(-np.clip(d,0,None)*slope*6); base=s.T-.06
            z=np.where(d<0,base,np.minimum(base+(1-np.exp(-np.clip(d,0,None)/.35))*.09+prof*(level-base)+.05*np.clip(d,0,None)/.6*np.exp(1-np.clip(d,0,None)/.6),z+.25)); foam=np.exp(-((d-.3*fw)/(.9*fw))**2)*foamk+np.exp(-np.clip(d,0,None)/6)*.36*(d>0)
        if extra is not None: z,foam=extra(s,z,foam,t)
        dp=z-s.T; foam=np.maximum(foam,np.where(dp>0,.84*min(foamk,.62)*np.exp(-np.clip(dp,0,None)/.10),0)); rk=np.hypot(s.x/1.05,s.y)-5.0+.5*np.sin(np.arctan2(s.y,s.x)*7)
        foam=np.maximum(foam,.55*np.exp(-(rk/.45)**2)*(.6+.4*math.sin(t*1.3)))
        v=np.stack([s.x,s.y,z],-1).astype('f4'); me=s.o.data; me.vertices.foreach_set('co',v.ravel()); me.attributes['foam'].data.foreach_set('value',foam.astype('f4').ravel()); me.update()
        n=seamat().node_tree.nodes['MP']; n.inputs['Location'].default_value=(t*.12,t*.09,t*.16)

# ---------- living room ----------
WALL=2.55
def tallies(n0,vis=None,seed=2):
    """groups of five chalk strokes on the curved back wall; returns list of objects in order"""
    ch=mat('chalk',srgb('#3b4a52'),srgb('#54646c'),rough=1.,bump=.5,scale=40); rs=np.random.RandomState(seed); out=[]; i=0
    ang0=pi/2+.86
    rows=9
    while i<n0:
        g=i//5; k=i%5; row=g%rows; col=g//rows; z=1.80-row*.135; a=ang0-col*.105
        def P(da,dz): q=a-da/WALL; return ((WALL-.012)*math.cos(q),(WALL-.012)*math.sin(q),z+dz)
        j=lambda:rs.uniform(-.006,.006)
        if k<4: o=tube([P(.03+k*.034+j(),-.045+j()),P(.03+k*.034+j(),.045+j())],.0052,ch,5)
        else: o=tube([P(.005,-.035+j()),P(.165,.035+j())],.0052,ch,5)
        out.append(o); i+=1
    return out
def tally_pos(i):
    g=i//5; row=g%9; col=g//9; z=1.80-row*.135; a=pi/2+.86-col*.105-(.03+(i%5)*.034)/WALL; return Vector((WALL*math.cos(a),WALL*math.sin(a),z))
def room(ntally=150,photo=None,toy=True,chair=True,sea=False,winlight=(.35,.5,.8)):
    m=M(); o={}
    pl=mat('plaster',srgb('#cfc6b1'),srgb('#b5ab95'),rough=.95,bump=.5,scale=2.2,fine=14)
    # curved wall, open to camera (-Y); window hole on right
    S=120; a0,a1=-.45,pi+.45; zs=[0,.95,1.75,2.7]; wa=(pi/2-.95,pi/2-.52)
    v=[];f=[]
    for z in zs:
        for i in range(S+1): a=lerp(a0,a1,i/S); v.append((WALL*math.cos(a),WALL*math.sin(a),z))
    for j in range(3):
        for i in range(S):
            a=lerp(a0,a1,(i+.5)/S)
            if j==1 and wa[0]<a<wa[1]: continue
            f.append((j*(S+1)+i,j*(S+1)+i+1,(j+1)*(S+1)+i+1,(j+1)*(S+1)+i))
    w=mesh('wall',v,f,pl); w.modifiers.new('s','SOLIDIFY').thickness=.22; w.modifiers['s'].offset=1
    lathe([(WALL,0),(WALL-.03,.0),(WALL-.03,.16),(WALL,.18)],m['wood'],96)
    am=sum(wa)/2; W=empty('win'); W.location=((WALL-.02)*math.cos(am),(WALL-.02)*math.sin(am),1.35); W.rotation_euler=(0,0,am-pi/2)
    for x in (-.56,0,.56): box((.05,.09,.84),m['wood'],(x,0,0),parent=W)
    for z in (-.42,0,.42): box((1.16,.08 if z==0 else .16,.05),m['wood'],(0,0,z),parent=W)
    o['window']=W
    for i in range(16): box((.33,5.6,.05),m['wood'],(-2.55+i*.34,0,-.03),bev=.012)
    rug=mat('rug',srgb('#8c3b32'),srgb('#6f2c28'),rough=1,bump=1.,scale=30,sheen=.3); lathe([(0,.012),(1.0,.012),(1.02,.0)],rug,64,(-.1,-.25,0)); lathe([(.72,.0145),(.84,.0145)],mat('rug2',srgb('#d6c39a'),rough=1,bump=1.,scale=30),64,(-.1,-.25,0))
    for y in (-.6,.7,1.9): box((5.4,.16,.18),m['wood'],(0,y,2.68))
    # table
    T=empty('table'); T.location=(.35,.55,0); o['table']=T
    lathe([(0,.62),(.52,.62),(.54,.64),(.54,.67),(.52,.685),(0,.685)],m['wood'],48,parent=T); cyl(.06,.62,m['wood'],parent=T); cyl(.26,.05,m['wood'],parent=T)
    cyl(.05,.085,mat('mug',srgb('#3d6b74'),srgb('#335a63'),rough=.3,coat=.6),(.2,-.18,.685),parent=T); torus(.032,.009,MATS['mug'],(.262,-.18,.73),(pi/2,0,0),T,20,8)
    o['book']=box((.26,.34,.035),mat('book',srgb('#39465a'),srgb('#2c3646'),rough=.7,bump=.4,scale=12),(-.22,-.05,.705),(0,0,.25),T); box((.245,.325,.026),m['sail'],(-.216,-.052,.706),(0,0,.25),T,bev=.002)
    o['tl']=lantern(T,(.08,.16,.685),1.0,name='roomlan')
    # chair
    if chair:
        C=empty('chair'); C.location=(-.62,.12,0); C.rotation_euler=(0,0,-1.2); o['chair']=C; o['cp']=[]
        cw=mat('chairw',srgb('#7b4f2c'),srgb('#5a381e'),rough=.6,bump=.5,scale=5,stretch=(5,5,1))
        o['cp'].append(box((.40,.40,.04),cw,(0,0,.36),parent=C))
        for x in (-.17,.17):
            for y in (-.17,.17): o['cp'].append(cyl(.022,.36 if y>0 else .85,cw,(x,y,0),parent=C,seg=12))
        for z in (.55,.68,.80): o['cp'].append(box((.36,.022,.06),cw,(0,-.17,z),parent=C))
    # stove
    s=empty('stove'); s.location=(-1.75,.75,0); s.rotation_euler=(0,0,.9); o['stove']=s
    lathe([(0,.18),(.27,.18),(.29,.22),(.27,.27),(.27,.72),(.30,.75),(.30,.79),(.0,.79)],m['iron'],36,parent=s); cyl(.07,2.0,m['iron'],(0,.05,.78),parent=s)
    for a in (.5,2.1,3.7,5.3): cyl(.025,.2,m['iron'],(.2*math.cos(a),.2*math.sin(a),0),parent=s,seg=8)
    for i in range(4): box((.20,.02,.018),emat('ember',(1,.25,.04),7),(0,-.268,.36+i*.05),parent=s,bev=0)
    box((.27,.03,.28),m['iron'],(0,-.250,.44),parent=s)
    k=empty('kettle',s); k.location=(0,-.03,.79); lathe([(0,0),(.11,0),(.12,.03),(.10,.12),(.04,.16),(0,.16)],m['brass'],28,parent=k); tube([(.10,0,.05),(.17,0,.10),(.20,0,.15)],.014,m['brass'],8,k); tube([(-.08,0,.13),(-.07,0,.22),(.07,0,.22),(.08,0,.13)],.008,m['iron'],8,k)
    # shelf with toy + photo
    A=pi/2-.18; sh=empty('shelf'); sh.location=((WALL-.14)*math.cos(A),(WALL-.14)*math.sin(A),.74); sh.rotation_euler=(0,0,A-pi/2); o['shelf']=sh
    box((1.05,.26,.04),m['wood'],parent=sh)
    for x in (-.4,.4): box((.035,.2,.14),m['wood'],(x,.02,-.085),(.0,0,0),sh)
    if toy:
        b=boat(sh,.44,name='toy',lan=False); b['root'].location=(.17,-.03,.09); b['root'].rotation_euler=(0,0,pi+.12); o['toy']=b
        for x in (-.09,.09): box((.025,.12,.05),m['wood'],(.17+x,-.03,.04),parent=sh)
    P=empty('photo',sh); P.location=(-.30,.01,.02); P.rotation_euler=(-.16,0,.10); o['photo']=P
    box((.34,.022,.27),m['wood'],(0,0,.145),parent=P); 
    pm=bpy.data.materials.new('photo'); nt=pm.node_tree
    if nt is None: pm.use_nodes=True; nt=pm.node_tree
    b=nt.nodes.get('Principled BSDF')
    if photo:
        tx=_n(nt,'ShaderNodeTexImage'); tx.image=bpy.data.images.load(photo); nt.links.new(tx.outputs[0],b.inputs['Base Color'])
    b.inputs['Roughness'].default_value=.35
    q=mesh('ph',[(-.142,-.0125,.037),(.142,-.0125,.037),(.142,-.0125,.253),(-.142,-.0125,.253)],[(0,1,2,3)],pm,False,P); uv=q.data.uv_layers.new(); uv.data.foreach_set('uv',[0,0,1,0,1,1,0,1])
    # oil barrel with tap and gauge
    Bx=empty('barrel'); Bx.location=(1.72,.85,.22); o['barrel']=Bx
    lathe([(0,0),(.26,0),(.30,.12),(.335,.38),(.30,.64),(.26,.76),(0,.76)],m['wood'],40,parent=Bx)
    for z,r in ((.06,.283),(.22,.322),(.54,.322),(.70,.283)): torus(r,.014,m['iron'],(0,0,z),parent=Bx,s2=6)
    for x in (-.2,.2): box((.09,.6,.2),m['wood'],(x,0,-.1),parent=Bx)
    tp=empty('tap',Bx); tp.location=(-.22,-.235,.14); tp.rotation_euler=(0,0,-.75); cyl(.02,.13,m['brass'],(0,0,0),(pi/2,0,0),tp); cyl(.014,.06,m['brass'],(0,-.11,-.055),parent=tp); o['taph']=box((.09,.012,.016),m['brass'],(0,-.08,.045),parent=tp,bev=.003); cyl(.008,.04,m['brass'],(0,-.08,.01),parent=tp); o['tap']=tp
    ga=1.45*pi; gx,gy=.345*math.cos(ga),.345*math.sin(ga); cyl(.019,.44,mat('gaugeglass',(.30,.36,.36),rough=.1,coat=1.),(gx,gy,.17),parent=Bx,seg=14); 
    for z in (.15,.60): cyl(.028,.03,m['brass'],(gx,gy,z),parent=Bx,seg=14)
    o['gauge']=lathe([(0,0),(.0215,0),(.0215,1),(0,1)],emat('amber',(1,.42,.05),2.2),14,(gx,gy,.18),Bx); o['gauge'].scale=(1,1,.2)
    # tallies
    o['tally']=tallies(ntally)
    # coat hook, porthole ring, bunk
    bk=empty('bunk'); bk.location=(-1.55,-.55,0); 
    o['key']=light('POINT',(.43,.71,.86),30,(1,.55,.24),.05); o['stl']=light('POINT',(-1.45,.35,.42),11,(1,.32,.08),.12); 
    o['winl']=light('AREA',(3.2*math.cos(am),3.2*math.sin(am),2.1),95,winlight,1.0,target=(-.3,-.2,.5)); o['fill']=light('AREA',(-1.2,-4.2,2.6),70,(.62,.66,.85),2.5,target=(0,.6,.9))
    return o
def oilcan(parent=None):
    m=M(); r=empty('can',parent); cp=mat('copper',srgb('#b56a3f'),rough=.3,metal=1.); lathe([(0,0),(.085,0),(.09,.01),(.09,.12),(.03,.19),(.02,.20),(0,.20)],cp,28,parent=r); tube([(.07,0,.06),(.14,0,.13),(.19,0,.23)],.013,cp,8,r,r1=.007); tube([(-.075,0,.03),(-.14,0,.07),(-.13,0,.15),(-.04,0,.175)],.008,cp,8,r); return r
