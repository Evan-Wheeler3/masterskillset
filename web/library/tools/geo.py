"""Builds the drowned library as numpy meshes. Blender axes: x along the hall, y across, z up. Saves geo.pkl."""
import numpy as np,bpy,glob,json,math,pickle,sys,time
from scipy.ndimage import gaussian_filter as gf
rng=np.random.default_rng(11);A=np.array;pi=math.pi
T0=time.time()
def say(*a): print(f'[{time.time()-T0:.0f}s]',*a,flush=True)
# ---------------------------------------------------------------- patches (quads in a grid, each one a light-map chart)
SC=dict(floor=2.4,stone=2.6,plaster=3.,wood=1.3,shelf=1.1,parquet=1.7,marble=2.4,brick=1.4,soil=1.6,rock=2.,gold=1.,carpet=1.6,iron=1.)
ARCH=[];VTX=[]      # (mat,P,uv,chart dims or None)
def arc(P,ax):
    d=np.linalg.norm(np.diff(P,axis=ax),axis=2);d=d.mean(1-ax);return np.r_[0,np.cumsum(d)]
def patch(P,mat,hint,lm=True,dens=1.,proj=True,uvs=None):
    P=np.asarray(P,float);m,n=P.shape[:2]
    du=P[:,1:]-P[:,:-1];dv=P[1:]-P[:-1];N=np.cross(du[:-1]+du[1:],dv[:,:-1]+dv[:,1:]);c=(P[1:,1:]+P[:-1,:-1])/2
    h=hint(c) if callable(hint) else np.broadcast_to(A(hint,float),c.shape)
    if (N*h).sum()<0:
        P=P[:,::-1]
        if uvs is not None: uvs=uvs[:,::-1]*A([1,1.])
        N=-N[:,::-1]
    u,v=arc(P,1),arc(P,0);lu,lv=np.meshgrid(u,v)
    an=np.abs(N.reshape(-1,3).sum(0));flat=an.max()>.985*np.linalg.norm(N.reshape(-1,3),axis=1).sum()
    if uvs is not None: uv=uvs
    elif proj and flat:
        k=an.argmax();s=np.sign(N.reshape(-1,3).sum(0)[k]);uv={0:np.dstack([s*P[...,1],P[...,2]]),1:np.dstack([-s*P[...,0],P[...,2]]),2:np.dstack([s*P[...,0],P[...,1]])}[k]/SC[mat]
    else: uv=np.dstack([lu,lv])/SC[mat]
    if mat=='shelf' and v[-1]>u[-1]: uv=np.dstack([uv[...,1],-uv[...,0]])
    if lm: ARCH.append((mat,P,uv,np.dstack([lu/max(u[-1],1e-6),lv/max(v[-1],1e-6)]),(max(u[-1],.02)*dens,max(v[-1],.02)*dens)))
    else: VTX.append((mat,P,uv))
def quad(a,b,c,d,mat,hint,sub=9.,**k):       # a b / d c corners, bilinear
    a,b,c,d=map(A,(a,b,c,d));n=max(1,math.ceil(np.linalg.norm(b-a)/sub));m=max(1,math.ceil(np.linalg.norm(d-a)/sub))
    s,t=np.meshgrid(np.linspace(0,1,n+1),np.linspace(0,1,m+1));s,t=s[...,None],t[...,None]
    patch((a*(1-s)+b*s)*(1-t)+(d*(1-s)+c*s)*t,mat,hint,**k)
def box(lo,hi,mat,skip='',sub=9.,R=None,**k):
    lo,hi=A(lo,float),A(hi,float);c=(lo+hi)/2
    for ax,nm in enumerate('xyz'):
        for s,sn in((-1,'-'),(1,'+')):
            if sn+nm in skip: continue
            i,j=[q for q in range(3) if q!=ax];p=np.empty((4,3));p[:,ax]=hi[ax] if s>0 else lo[ax]
            for q,(e,f) in enumerate(((0,0),(1,0),(1,1),(0,1))): p[q,i]=(lo,hi)[e][i];p[q,j]=(lo,hi)[f][j]
            h=np.zeros(3);h[ax]=s
            if R is not None: p=(p-R[1])@R[0].T+R[1];h=R[0]@h
            quad(*p,mat,h,sub=sub,**k)
def sweep(path,side,depth,prof,mat,closed=True,inside=None,**k):
    """prof: points (a along side, b along depth). path Kx3, side Kx3 or 3, depth Kx3 or 3"""
    path=A(path,float);side=np.broadcast_to(A(side,float),path.shape);depth=np.broadcast_to(A(depth,float),path.shape);pr=A(prof,float)
    if closed: pr=np.r_[pr,pr[:1]]
    P=path[None]+pr[:,0][:,None,None]*side[None]+pr[:,1][:,None,None]*depth[None]
    pc=pr[:-1].mean(0) if inside is None else A(inside,float);cen=path+pc[0]*side+pc[1]*depth;cc=(cen[1:]+cen[:-1])/2
    patch(P,mat,lambda c:c-cc[None],proj=False,**k)
def lathe(c,prof,mat,n=16,sx=1,**k):
    a=np.linspace(0,2*pi,n+1);pr=A(prof,float);c=A(c,float)
    P=np.dstack([c[0]+pr[:,0:1]*np.cos(a)*sx,c[1]+pr[:,0:1]*np.sin(a)*sx,c[2]+np.repeat(pr[:,1:2],n+1,1)])
    patch(P,mat,lambda q:(q-A([c[0],c[1],0]))*A([1,1,0])+1e-9,proj=False,**k)
# ---------------------------------------------------------------- the hall
HX,HY=17.,8.5;GY=5.2;GZ=4.6;WZ=10.;RISE=5.
def vault(y): return WZ+RISE*np.sqrt(np.clip(1-(np.asarray(y)/HY)**2,0,1))
SX=.945*math.cos(math.radians(36)); 
SUN=A([math.cos(math.radians(35))*math.cos(math.radians(17)),math.cos(math.radians(35))*math.sin(math.radians(17)),math.sin(math.radians(35))])
quad((-HX,-HY,0),(HX,-HY,0),(HX,HY,0),(-HX,HY,0),'floor',(0,0,1),sub=2)
BAY=np.arange(-12,13,4.)
W2,WS,WT=.85,5.9,8.35    # side windows: half width, sill, spring
for s in(-1,1):
    n=(0,-s,0);y=s*HY
    quad((-HX,y,0),(HX,y,0),(HX,y,WS),(-HX,y,WS),'stone',n,sub=4,dens=.5)
    ed=[-HX]+[q for x in BAY for q in(x-W2,x+W2)]+[HX]
    for a,b in zip(ed[::2],ed[1::2]): quad((a,y,WS),(b,y,WS),(b,y,WZ+.1),(a,y,WZ+.1),'stone',n,sub=4)
    for x in BAY:
        t=np.linspace(pi,0,17);top=np.c_[x+W2*np.cos(t),0*t+y,WT+W2*np.sin(t)]
        P=A([top,np.c_[top[:,0],top[:,1],0*t+WZ+.1]]);patch(P,'stone',n)
        out=np.r_[[[x-W2,y,WS]],top,[[x+W2,y,WS]]];o2=out+A([0,s*.7,0])
        patch(A([out,o2]),'stone',lambda c:A([x,0,8])*A([1,0,1])-c*A([1,0,1]),proj=False)
        quad((x-W2,y,WS),(x+W2,y,WS),(x+W2,y+s*.7,WS+.12),(x-W2,y+s*.7,WS+.12),'stone',(0,0,1))
        sd=np.r_[[[-1,0,0]],np.c_[np.cos(t),0*t,np.sin(t)],[[1,0,0]]]
        sweep(out,sd,n,[(0,-.02),(0,.05),(.05,.09),(.16,.09),(.20,.05),(.26,.05),(.26,-.02)],'marble',closed=False,inside=(.13,-.02))
        box((x-W2-.35,y-.16 if s>0 else y,WS-.16),(x+W2+.35,y if s>0 else y+.16,WS),'marble')
        # iron glazing bars, some gone
        yy=y+s*.45
        for q in(-.42,0,.42): 
            zt=WT+math.sqrt(W2**2-q*q)
            if rng.random()>.12: box((x+q-.014,yy-.02,WS),(x+q+.014,yy+.02,zt),'iron',lm=False,sub=1)
        for z in np.arange(WS+.45,WT+.6,.45):
            h=W2 if z<WT else math.sqrt(max(W2**2-(z-WT)**2,0))
            if rng.random()>.15: box((x-h,yy-.02,z-.012),(x+h,yy+.02,z+.012),'iron',lm=False,sub=1)
        for i in range(4):
            for j in range(7):
                a,b=x-W2+i*.425,x-W2+(i+1)*.425;z0=WS+j*.45;z1=z0+.45
                if rng.random()<.3 or (z0>WT and max(abs(a-x),abs(b-x))>math.sqrt(max(W2**2-(z1-WT)**2,0))+.1): continue
                quad((a,yy,z0),(b,yy,z0),(b,yy,z1),(a,yy,z1),'pane',n,lm=False,uvs=(np.array([[[0,0],[1,0]],[[0,1],[1,1]]])+A([rng.integers(4),rng.integers(4)]))/4.)
    # cornice
    xs=np.linspace(-HX,HX,18);pth=np.c_[xs,0*xs+y,0*xs+WZ]
    sweep(pth,(0,0,1),n,[(-.62,0),(-.62,.06),(-.5,.10),(-.40,.10),(-.34,.18),(-.2,.20),(-.12,.34),(0,.40),(.08,.40),(.08,0)],'plaster',closed=False,inside=(-.2,-.1))
    sweep(pth,(0,0,1),n,[(-.40,.098),(-.415,.125),(-.40,.15),(-.375,.155),(-.35,.14),(-.34,.11)],'gold',closed=False,inside=(-.38,.1),lm=False)
    for x in np.arange(-16.6,17,.4): box((x-.07,min(y-s*.19,y-s*.32),WZ-.2),(x+.07,max(y-s*.19,y-s*.32),WZ-.09),'plaster',lm=False,skip='+z')
# end walls
ys=np.linspace(-HY,HY,35)
quadk=dict(sub=4)
def endwall(x,n):
    P=A([np.c_[0*ys+x,ys,0*ys+z] for z in(0,3,6,9)]+[np.c_[0*ys+x,ys,vault(ys)+.05]]);patch(P,'stone',n)
endwall(-HX,(1,0,0))
R,ZS,ZT=3.6,1.6,8.4
for s in(-1,1):
    yy=np.linspace(R,HY,10)*s;patch(A([np.c_[0*yy+HX,yy,0*yy+z] for z in(0,3,6,8.4)]+[np.c_[0*yy+HX,yy,vault(yy)+.05]]),'stone',(-1,0,0))
quad((HX,-R,0),(HX,R,0),(HX,R,ZS),(HX,-R,ZS),'stone',(-1,0,0))
t=np.linspace(pi,0,33);top=np.c_[0*t+HX,R*np.cos(t),ZT+R*np.sin(t)];patch(A([top,np.c_[top[:,0],top[:,1],vault(top[:,1])+.05]]),'stone',(-1,0,0))
out=np.r_[[[HX,-R,ZS]],top,[[HX,R,ZS]]];patch(A([out,out+A([.8,0,0])]),'stone',lambda c:A([0,0,8])-c*A([0,1,1]),proj=False)
quad((HX,-R,ZS),(HX,R,ZS),(HX+.8,R,ZS+.1),(HX+.8,-R,ZS+.1),'stone',(0,0,1))
sd=np.r_[[[0,-1,0]],np.c_[0*t,np.cos(t),np.sin(t)],[[0,1,0]]]
sweep(out,sd,(-1,0,0),[(0,-.02),(0,.10),(.08,.16),(.20,.16),(.26,.08),(.34,.08),(.40,.14),(.52,.14),(.56,.06),(.56,-.02)],'marble',closed=False,inside=(.3,-.02))
box((HX-.28,-R-.7,ZS-.24),(HX,R+.7,ZS),'marble')
# tracery: moulded bars
mp=lambda w,d:[(-w,d*.35),(-w*.35,-d),(w*.35,-d),(w,d*.35),(w,d),(-w,d)]
XG=HX+.42
def bar(P,S,w=.12,d=.17): sweep(P,S,(1,0,0),mp(w,d),'stone')
for y in(-1.2,1.2): bar([(XG,y,z) for z in np.linspace(ZS,7.6,6)],(0,1,0))
for yc in(-2.4,0,2.4):
    a=np.linspace(0,pi,17);bar(np.c_[0*a+XG,yc+1.2*np.cos(a),7.6+1.2*np.sin(a)],np.c_[0*a,np.cos(a),np.sin(a)],.10,.15)
a=np.linspace(0,2*pi,41);bar(np.c_[0*a+XG,1.52*np.cos(a),10.2+1.52*np.sin(a)],np.c_[0*a,np.cos(a),np.sin(a)],.12,.17)
o3=np.r_[[[XG,-R+.06,ZS]],np.c_[0*t+XG,(R-.06)*np.cos(t),ZT+(R-.06)*np.sin(t)],[[XG,R-.06,ZS]]];bar(o3,sd,.08,.15)
# ---------------------------------------------------------------- galleries
BX=np.arange(-14,15,4.)
for s in(-1,1):
    y0,y1=s*GY,s*HY
    quad((-HX,y0,GZ),(HX,y0,GZ),(HX,y1,GZ),(-HX,y1,GZ),'parquet',(0,0,1),sub=3)
    ex=np.r_[-HX,BX,HX]
    for a,b in zip(ex[:-1],ex[1:]):
        quad((a,y0,GZ-.4),(b,y0,GZ-.4),(b,y1,GZ-.4),(a,y1,GZ-.4),'shelf',(0,0,-1),sub=3)
    for x in BX: box((x-.13,min(y0,y1),GZ-.62),(x+.13,max(y0,y1),GZ-.4),'shelf',skip='+z +y -y')
    for f in(.36,.68): yy=y0+(y1-y0)*f;box((-HX,yy-.06,GZ-.5),(HX,yy+.06,GZ-.4),'shelf',skip='+z +x -x',sub=3)
    xs=np.linspace(-HX,HX,18);pth=np.c_[xs,0*xs+y0,0*xs+GZ]
    sweep(pth,(0,0,1),(0,-s,0),[(-.75,-.3),(-.75,.16),(-.55,.16),(-.53,.20),(-.45,.20),(-.30,.22),(-.20,.30),(-.10,.32),(0,.32),(.03,.30),(.03,-.1)],'marble',closed=False,inside=(-.3,-.1))
    sweep(pth+A([0,s*.3,0]),(0,0,1),(0,s,0),[(-.75,0),(-.40,0)],'marble',closed=False,inside=(-.5,-1))
    sweep(pth,(0,0,1),(0,-s,0),[(-.415,.20),(-.42,.235),(-.39,.25),(-.36,.24),(-.345,.21)],'gold',closed=False,inside=(-.38,.2),lm=False)
    for x in BX:       # columns
        b=.42;c=(x,y0,0);box((x-b,y0-b,0),(x+b,y0+b,.42),'marble',skip='-z')
        pr=[(.40,.42),(.42,.47),(.40,.53),(.345,.56),(.35,.62),(.36,.65),(.33,.69),(.30,.72)]+[(.30-.045*(q**1.8),.72+q*2.5) for q in np.linspace(0,1,6)[1:]]
        lathe(c,pr,'marble',n=20)
        lathe(c,[(.255,3.21),(.29,3.23),(.29,3.27),(.255,3.29),(.26,3.36),(.30,3.50),(.37,3.62),(.40,3.66)],'gold',n=20,lm=False)
        for q in range(12):     # leaves of the capital
            a=q*pi/6;d=A([math.cos(a),math.sin(a),0]);e=A([-d[1],d[0],0]);base=A(c)+A([0,0,3.29]);hh=[.0,.12,.24,.30,.27];rr=[.262,.285,.34,.42,.45];ww=[.055,.075,.07,.045,.01]
            hh=[h*(1.05 if q%2 else .8) for h in hh]
            P=A([[base+d*(r+.012)+e*w*k+A([0,0,h])-d*abs(k)*.02 for k in(-1,0,1)] for r,h,w in zip(rr,hh,ww)]);patch(P,'gold',lambda c:np.broadcast_to(d,c.shape),lm=False,proj=False)
        box((x-.41,y0-.41,3.66),(x+.41,y0+.41,3.86),'marble',skip='')
    # transverse wall brackets under the vault ribs
    for x in np.arange(-14,15,4.):
        yy=s*HY;box((x-.28,min(yy,yy-s*.12),GZ),(x+.28,max(yy,yy-s*.12),WZ-.6),'marble',skip='-z +z')
# balustrade
BAL=[(.055,0),(.055,.05),(.03,.07),(.028,.13),(.05,.24),(.058,.33),(.045,.45),(.024,.56),(.024,.62),(.045,.66),(.045,.70),(.03,.72),(.03,.76)]
RAIL=[(-.05,0),(-.075,.02),(-.085,.06),(-.06,.10),(0,.115),(.06,.10),(.085,.06),(.075,.02),(.05,0)]
def balus(a,b,step=.27,ends=True):
    a,b=A(a,float),A(b,float);L=np.linalg.norm((b-a)[:2]);d=(b-a)/L;h=A([-d[1],d[0],0]);n=int(L/step)
    for i in range(n): p=a+(b-a)*(i+.5)/n;lathe(p+A([0,0,.05]),BAL,'gold',n=7,lm=False)
    K=max(2,int(L/1.2)+1);pp=a+(b-a)*np.linspace(0,1,K)[:,None]
    sweep(pp+A([0,0,.80]),h,(0,0,1),RAIL,'wood',lm=False);sweep(pp,h,(0,0,1),[(-.07,0),(-.07,.05),(.07,.05),(.07,0)],'marble',closed=False,inside=(0,-.1),lm=False)
def newel(p,h=1.05,mat='marble',b=.13):
    x,y,z=p;box((x-b,y-b,z),(x+b,y+b,z+h),mat,lm=False,sub=.5,skip='-z');box((x-b-.04,y-b-.04,z+h),(x+b+.04,y+b+.04,z+h+.07),mat,lm=False)
SOL=[]     # solids for walking: (x,y,rx,ry,z0,z1)
for s in(-1,1):
    ed=[-13.9]+list(BX[1:])+[16.9]
    for a,b in zip(ed[:-1],ed[1:]):
        if a==2 and s>0: balus((a+.13,s*(GY-.12),GZ),(a+1.5,s*(GY-.12),GZ));continue     # broken gap
        balus((a+.13,s*(GY-.12),GZ),(b-.13,s*(GY-.12),GZ))
    for x in ed: newel((x,s*(GY-.12),GZ))
    SOL.append((1.5,s*(GY-.12),15.6,.12,GZ,GZ+1.2))
# ---------------------------------------------------------------- stairs: flight up to a landing, then left and right
ST=dict(x0=-10.4,x1=-14.0,w=1.6,zl=2.3)
for i in range(12):
    x=-10.4-i*.3;z=(i+1)*2.3/12;box((-14.,-1.6,z-2.3/12-.001),(x,1.6,z),'marble',skip='-z -x +y -y');
    for s in(-1,1): quad((-14,s*1.6,z-2.3/12),(x,s*1.6,z-2.3/12),(x,s*1.6,z),(-14,s*1.6,z),'stone',(0,s,0))
    sweep([(x-.3,0,z+.006),(x+.028,0,z+.006),(x+.03,0,z-2.3/12+.01)],(0,1,0),(0,0,0),[(-.95,0),(.95,0)],'carpet',closed=False,inside=(0,0),lm=False) if 0 else None
box((-17,-1.6,2.1),(-14,1.6,2.3),'marble',skip='-z -x +y -y')
for s in(-1,1):
    quad((-14,s*1.6,0),(-14,s*5.2,0),(-14,s*5.2,2.3),(-14,s*1.6,2.3),'stone',(1,0,0),sub=1.3)
    for i in range(12):
        y=1.6+i*.3;z=2.3+(i+1)*2.3/12;a,b=sorted((s*y,s*5.2));sk='-z -x '+('+y' if s>0 else '-y')
        box((-17,a,z-2.3/12-.001),(-14,b,z),'marble',skip=sk)
# carpet runner: central flight, landing, both side flights
pts=[(-10.36,0.02)]+[q for i in range(12) for q in((-10.4-i*.3+.012,(i)*2.3/12+.02),(-10.4-i*.3+.012,(i+1)*2.3/12+.012))]+[(-16.2,2.312)]
p=A([(x,0,z) for x,z in pts]);L=np.r_[0,np.cumsum(np.linalg.norm(np.diff(p,axis=0),axis=1))]
uv=np.dstack([np.repeat(A([[0],[.25],[.5],[.75],[1]]),len(p),1),np.repeat(L[None]/1.6,5,0)])
patch(np.stack([p+A([0,q,0]) for q in(-.95,-.48,0,.48,.95)]),'carpet',lambda c:np.broadcast_to(A([.5,0,1.]),c.shape),uvs=uv,lm=False)
for s in(-1,1):
    pts=[(.95,2.314)]+[q for i in range(12) for q in((1.6+i*.3-.012,2.3+i*2.3/12+.014),(1.6+i*.3-.012,2.3+(i+1)*2.3/12+.012))]+[(5.35,4.612)]
    p=A([(-15.5,s*y,z) for y,z in pts]);L=np.r_[0,np.cumsum(np.linalg.norm(np.diff(p,axis=0),axis=1))]
    uv=np.dstack([np.repeat(A([[0],[.25],[.5],[.75],[1]]),len(p),1),np.repeat(L[None]/1.6,5,0)])
    patch(np.stack([p+A([q,0,0]) for q in(-.7,-.35,0,.35,.7)]),'carpet',lambda c:np.broadcast_to(A([0,-s*.5,1.]),c.shape),uvs=uv,lm=False)
    balus((-10.55,s*1.5,.1),(-13.9,s*1.5,2.3+.1));newel((-10.45,s*1.5,0),1.25,b=.17);newel((-14.0,s*1.5,2.3),1.05)
    balus((-14.1,s*1.65,2.4),(-14.1,s*4.95,4.6));newel((-14.1,s*5.08,4.6))
    SOL+=[(-12.3,s*1.5,1.9,.12,0,4),(-14.05,s*3.3,.12,1.8,0,6)]
# ---------------------------------------------------------------- vault: coffers, ribs and the hole
th=np.linspace(0,pi,2001);cy,cz=HY*np.cos(th),RISE*np.sin(th);sl=np.r_[0,np.cumsum(np.hypot(np.diff(cy),np.diff(cz)))];TL=sl[-1]
def S(x,q,d):          # d outward
    a=np.interp(q,sl,th);y,z=HY*np.cos(a),RISE*np.sin(a);n=np.stack([0*a,y/HY**2,z/RISE**2],-1);n/=np.linalg.norm(n,axis=-1,keepdims=True)
    return np.stack(np.broadcast_arrays(x,y,WZ+z),-1)+n*np.asarray(d)[...,None]
nzg=gf(np.random.default_rng(5).standard_normal((400,400)),9);nzg/=nzg.std()
nz2=gf(np.random.default_rng(6).standard_normal((400,400)),2.2);nz2/=nz2.std()
def holeF(x,q):
    y=q-TL/2;i=np.clip(((x+17)*10).astype(int),0,339);j=np.clip((q*10).astype(int),0,399);return ((x-2.9)/6.3)**2+(y/4.9)**2-1+.20*nzg[i,j]+.09*nz2[i,j]
def cdepth(s,t): d=np.minimum(np.minimum(s,1-s),np.minimum(t,1-t));return np.interp(d,[0,.09,.10,.115,.20,.215,.23,.5],[0,0,-.03,.10,.10,.14,.26,.26])
kn=A([0,.09,.10,.115,.20,.215,.23,.5,.77,.785,.80,.885,.90,.91,1.]);NQ=10;cq=TL/NQ
def rosette(x,q):
    c=S(A(x),A(q),A(.25));o=S(A(x),A(q),A(0.));n=(o-c)/np.linalg.norm(o-c);e=A([1.,0,0]);f=np.cross(n,e)
    a=np.linspace(0,2*pi,17)
    P=A([[c+(e*math.cos(w)+f*math.sin(w))*r*(1+.16*math.cos(8*w)*(r>.06))+n*h for w in a] for r,h in((.23,0),(.20,.05),(.13,.045),(.10,.03),(.07,.08),(.012,.10))]);patch(P,'gold',lambda c:np.broadcast_to(n,c.shape),lm=False,proj=False)
for ix in range(17):
    for iq in range(NQ):
        x0,q0=-17+ix*2,iq*cq;s,t=np.meshgrid(np.linspace(0,1,17),np.linspace(0,1,17));f=holeF(x0+2*s,q0+cq*t)
        if (f<0).all(): continue
        if (f>0).all():
            s,t=np.meshgrid(kn,kn);P=S(x0+2*s,q0+cq*t,cdepth(s,t));patch(P,'plaster',lambda c:A([0,0,9.])-c*A([0,1,1]),proj=False,dens=.75);rosette(x0+1,q0+cq/2);continue
        K=16;g=np.linspace(0,1,K+1);s,t=np.meshgrid(g,g);X,Q=x0+2*s,q0+cq*t
        j=lambda a,b:.05*np.sin(a*37.1+b*51.7+3*np.sin(b*23+a*11));edge=np.abs(holeF(X,Q))<.35
        Xj=X+j(X,Q)*edge*((s>0)&(s<1)|(np.abs(X)<99));Qj=Q+j(Q+5,X)*edge*((t>0)&(t<1)|True)
        lo=S(Xj,Qj,cdepth(s,t));hi=S(Xj,Qj,.42+.05*np.sin(X*19+Q*13));keep=holeF((X[1:,1:]+X[:-1,:-1])/2,(Q[1:,1:]+Q[:-1,:-1])/2)>0
        gx=lambda i,jj:(holeF(A([x0+2*(jj+.5)/K]),A([q0+cq*(i+.5)/K]))[0]>0)
        # chart is the whole cell; missing quads are flagged with nan later
        ARCH.append(('plaster',lo,np.dstack([X,Q])/3.,np.dstack([s,t]),(2.,cq),keep,(A([0,0,9.]))))
        for i in range(K):
            for jj in range(K):
                if not keep[i,jj]: continue
                for (a,b),(di,dj) in((((i,jj),(i,jj+1)),(-1,0)),(((i+1,jj),(i+1,jj+1)),(1,0)),(((i,jj),(i+1,jj)),(0,-1)),(((i,jj+1),(i+1,jj+1)),(0,1))):
                    if not gx(i+di,jj+dj):
                        cc=(lo[i,jj]+lo[i+1,jj+1])/2;mid=(lo[a]+lo[b])/2;ln=np.linalg.norm(lo[a]-lo[b])
                        patch(A([[lo[a],lo[b]],[(lo[a]+hi[a])/2+rng.normal(0,.02,3),(lo[b]+hi[b])/2+rng.normal(0,.02,3)],[hi[a],hi[b]]]),'brick',(mid-cc),lm=False,uvs=A([[[mid[0]+mid[1],k],[mid[0]+mid[1]+ln,k]] for k in(0,.2,.4)])/1.4)
RIBQ=np.linspace(0,TL,41)
for x in np.arange(-14,15,4.):
    q=np.linspace(0,TL,81);y=q-TL/2;ok=holeF(0*q+x,q)>-.02
    if x==6: ok[:]=True
    if x==2: ok|=(y<-1.6)
    if x==-2: ok|=(y>2.4)
    i=0
    while i<81:
        if not ok[i]: i+=1;continue
        k=i
        while k+1<81 and ok[k+1]: k+=1
        if k-i>=2:
            qq=q[i:k+1:2] if (k-i)%2==0 else np.r_[q[i:k:2],q[k]];pth=S(0*qq+x,qq,0*qq);d=S(0*qq+x,qq,0*qq-1)-pth
            sweep(pth,(1,0,0),d,[(-.27,-.30),(-.27,.10),(-.22,.12),(-.20,.24),(.20,.24),(.22,.12),(.27,.10),(.27,-.30)],'plaster')
            for e,sg in((0,-1),(-1,1)):
                if 0<(i if e==0 else 80-k):
                    c=pth[e];patch(A([[c+A([-.27,0,0])-d[e]*.3,c+A([.27,0,0])-d[e]*.3],[c+A([-.27,0,0])+d[e]*.1,c+A([.27,0,0])+d[e]*.1],[c+A([-.2,0,0])+d[e]*.24,c+A([.2,0,0])+d[e]*.24]]),'brick',(pth[e]-pth[1 if e==0 else -2]),lm=False,proj=False)
        i=k+1
say('architecture',len(ARCH),len(VTX))
# ---------------------------------------------------------------- shelves and books
BOOKS=[]      # pos (bottom centre of the spine), quaternion wxyz, size (thickness, depth, height), tile
def quat(R):
    from mathutils import Matrix;return tuple(Matrix(R.tolist()).to_quaternion())
def Rz(a): c,s=math.cos(a),math.sin(a);return A([[c,-s,0],[s,c,0],[0,0,1.]])
def Ry(a): c,s=math.cos(a),math.sin(a);return A([[c,0,s],[0,1,0],[-s,0,c]])
def Rx(a): c,s=math.cos(a),math.sin(a);return A([[1.,0,0],[0,c,-s],[0,s,c]])
def book(p,R,sz,tile=None): BOOKS.append((tuple(p),quat(R),tuple(sz),int(rng.integers(32)) if tile is None else tile))
def shelf(xc,yw,s,w,z0,z1,n,dp=.34,fill=.93):      # against the wall at yw, opening towards -s
    yb,yf=yw-s*.02,yw-s*(dp+.04);lo,hi=min(yb,yf),max(yb,yf);k=dict(lm=False,sub=.55)
    for sx in(-1,1): box((xc+sx*w/2-.04,lo-(.03 if s>0 else 0),z0),(xc+sx*w/2+.04,hi+(.03 if s<0 else 0),z1),'shelf',skip='-z',**k)
    quad((xc-w/2,yw-s*.015,z0),(xc+w/2,yw-s*.015,z0),(xc+w/2,yw-s*.015,z1),(xc-w/2,yw-s*.015,z1),'shelf',(0,-s,0),lm=False,sub=.5)
    box((xc-w/2-.10,lo-(.09 if s>0 else 0),z1),(xc+w/2+.10,hi+(.09 if s<0 else 0),z1+.06),'shelf',**k)
    box((xc-w/2-.06,lo-(.05 if s>0 else 0),z1+.06),(xc+w/2+.06,hi+(.05 if s<0 else 0),z1+.12),'shelf',**k)
    box((xc-w/2,lo,z0),(xc+w/2,hi,z0+.10),'shelf',skip='-z +y' if s>0 else '-z -y',**k)
    H=(z1-z0-.10)/n
    for i in range(n):
        z=z0+.10+i*H
        if i: box((xc-w/2+.04,lo+.01,z-.028),(xc+w/2-.04,hi-.0,z),'shelf',skip='-x +x '+('+y' if s>0 else '-y'),**k)
        x=xc-w/2+.05;run=0
        while x<xc+w/2-.09:
            if run==0: run=int(rng.integers(4,16));tl=int(rng.integers(32));th0=rng.uniform(.026,.055);h0=rng.uniform(.62,.9);same=rng.random()<.45;gap=rng.random()<.14
            if gap: x+=rng.uniform(.08,.35);gap=False;lean=True;run=int(rng.integers(3,8));continue
            t=th0*rng.uniform(.9,1.1) if same else rng.uniform(.022,.062);h=(H-.05)*(h0*rng.uniform(.98,1.) if same else rng.uniform(.58,.94));d=min(dp-.03,h*rng.uniform(.68,.8));a=0
            if x+t>xc+w/2-.05: break
            if rng.random()<.03 and x+h*.3<xc+w/2-.1: a=rng.uniform(.10,.22)
            pr=rng.uniform(.012,.05) if rng.random()<.9 else rng.uniform(0,.01)
            yf2=yw-s*(dp+.03)+s*pr;R=Rz(0 if s>0 else pi)
            if a: R=Ry(-a if s>0 else a)@R;x+=h*math.sin(a)*.98
            book((x+t/2,yf2,z+.002),R,(t,d,h),tl if same else None);x+=t+.0015;run-=1
SHX=[-12,-8,-4,0,4,8,12]
for s in(-1,1):
    for x in SHX: shelf(x,s*HY,s,3.5,.45,4.05,8)
    for x in np.arange(-14,15,4.): shelf(x,s*(HY-.12),s,1.9 if abs(x)<14 else 1.7,GZ,8.7,9)
    SOL+=[(0,s*HY,17,.45,0,4.2),(0,s*HY,17,.55,GZ,9)]
say('books',len(BOOKS))
# ---------------------------------------------------------------- island
G=121;gx=np.linspace(-6.5,6.5,G);IX,IY=np.meshgrid(gx,gx);IC=A([1.4,0.]);r=np.hypot(IX,IY*1.12);nn=np.random.default_rng(8)
n1=gf(nn.standard_normal((G,G)),9);n1/=n1.std();n2=gf(nn.standard_normal((G,G)),2.4);n2/=n2.std()
IH=1.02*np.exp(-(r/3.0)**2.4)*(1+.18*n1)+.045*n2*np.exp(-(r/4)**4)+.16*np.exp(-((r-3.6)/1.)**2)*(1+.6*n1)-.02;IH=np.where(r>5.6,np.minimum(IH,-.03),IH)
IH=IH-.05*np.clip(r-4.3,0,2)
ISL=dict(c=IC.tolist(),half=6.5,n=G,h=IH)
def ground(x,y):
    i=(x-IC[0]+6.5)/13*(G-1);j=(y-IC[1]+6.5)/13*(G-1)
    if not(0<=i<G-1 and 0<=j<G-1): return 0.
    a,b=int(i),int(j);u,v=i-a,j-b;return max(0,(IH[b,a]*(1-u)+IH[b,a+1]*u)*(1-v)+(IH[b+1,a]*(1-u)+IH[b+1,a+1]*u)*v)
P=np.dstack([IX+IC[0],IY+IC[1],IH]);patch(P,'soil',(0,0,1),lm=False,uvs=np.dstack([IX,IY])/1.6)
def chunk(c,sz,R,mat,seed):         # a broken slab: lumpy box
    r=np.random.default_rng(seed);n=5;s,t=np.meshgrid(np.linspace(-1,1,n),np.linspace(-1,1,n))
    bump=lambda p:p*(1+.10*np.sin(p@A([5.1,3.3,7.7])+seed)[...,None]+.07*np.sin(p@A([-9.,8,4])+seed*2)[...,None])
    for ax in range(3):
        for sg in(-1,1):
            i,j=[q for q in range(3) if q!=ax];p=np.empty((n,n,3));p[...,ax]=sg;p[...,i]=s;p[...,j]=t;h=np.zeros(3);h[ax]=sg
            patch((bump(p)*A(sz)/2)@R.T+A(c),mat if ax!=2 or sg<0 else mat,R@h,lm=False,proj=False)
def coffer_chunk(c,R,sc=1.):      # a whole coffer that fell
    s,t=np.meshgrid(kn,kn);P=np.dstack([(s-.5)*2,(t-.5)*cq,-cdepth(s,t)])*sc;patch(P@R.T+A(c),'plaster',R@A([0,0,1.]),lm=False,proj=False)
    e=lambda x:x@R.T+A(c)
    for (a,b,h) in((-1,None,(-1,0,0)),(1,None,(1,0,0)),(None,-1,(0,-1,0)),(None,1,(0,1,0))):
        w=np.linspace(-1,1,9);j=.05*np.sin(w*9)
        pp=np.stack([np.c_[(0*w+a if a else w),(0*w+b if b else w)*cq/2,0*w]*sc,np.c_[(0*w+a+j*a if a else w),(0*w+b+j*b if b else w)*cq/2,0*w-.2]*sc,np.c_[(0*w+a-j if a else w),(0*w+b-j if b else w)*cq/2,0*w-.42]*sc]);patch(e(pp),'brick',R@A(h),lm=False,proj=False)
    q=np.stack([[(-1,-cq/2,-.42),(1,-cq/2,-.42)],[(-1,cq/2,-.42),(1,cq/2,-.42)]])*sc;patch(e(q),'brick',R@A([0,0,-1.]),lm=False)
coffer_chunk((5.6,-2.9,.42),Rz(.5)@Rx(.42)@Ry(-.25),.92);coffer_chunk((-3.4,2.4,.36),Rz(2.2)@Rx(.30)@Ry(.34),.8);coffer_chunk((4.9,3.1,.30),Rz(-.5)@Rx(-.5)@Ry(.2),.62)
for k in range(46):
    a=rng.uniform(0,2*pi);rr=rng.uniform(2.6,6.2);x,y=IC[0]+rr*math.cos(a),rr*math.sin(a)*.85;sz=rng.uniform(.16,.5,3)*A([1.2,1,.6]);chunk((x,y,ground(x,y)+sz[2]*.2),sz,Rz(rng.uniform(0,6))@Rx(rng.normal(0,.35))@Ry(rng.normal(0,.35)),rng.choice(['brick','plaster','stone','marble']),k)
SOL+=[(5.6,-2.9,.8,.7,0,1.2),(-3.4,2.4,.6,.6,0,1.1),(IC[0],0,.75,.75,0,5)]
for x in BX: SOL+=[(x,GY,.42,.42,0,4.2),(x,-GY,.42,.42,0,4.2)]
# ---------------------------------------------------------------- scanned props
PROP={}    # mat -> list of (v,n,uv,t)
MATS={}
def load(i,tris=None,skip=(),only=None):
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)
    bpy.ops.import_scene.gltf(filepath=glob.glob(f'dl/{i}/*.gltf')[0]);out={}
    obs=[o for o in bpy.data.objects if o.type=='MESH' and not any(s in o.name for s in skip) and (only is None or any(s in o.name for s in only))];tot=sum(len(o.data.polygons) for o in obs)
    for o in obs:
        if tris and tris<tot: m=o.modifiers.new('d','DECIMATE');m.ratio=tris/tot
        e=o.evaluated_get(bpy.context.evaluated_depsgraph_get());m=e.to_mesh();m.calc_loop_triangles();mw=np.array(o.matrix_world)
        v=np.empty(len(m.vertices)*3,'f');m.vertices.foreach_get('co',v);v=v.reshape(-1,3)@mw[:3,:3].T+mw[:3,3]
        lt=np.empty(len(m.loop_triangles)*3,'i');m.loop_triangles.foreach_get('loops',lt);lv=np.empty(len(m.loops),'i');m.loops.foreach_get('vertex_index',lv)
        cn=np.empty(len(m.loops)*3,'f');m.corner_normals.foreach_get('vector',cn);cn=cn.reshape(-1,3)@np.linalg.inv(mw[:3,:3]);cn/=np.linalg.norm(cn,axis=1,keepdims=True)+1e-9
        uv=np.empty(len(m.loops)*2,'f');m.uv_layers[0].data.foreach_get('uv',uv);uv=uv.reshape(-1,2);mi=np.empty(len(m.loop_triangles),'i');m.loop_triangles.foreach_get('material_index',mi)
        for k in np.unique(mi):
            l=lt.reshape(-1,3)[mi==k].ravel();key=np.c_[lv[l],np.round(cn[l]*40),np.round(uv[l]*4096)].astype('i');_,f,inv=np.unique(key,axis=0,return_index=True,return_inverse=True)
            mt=o.data.materials[k];nm=mt.name.split('.')[0]
            if nm not in MATS:
                d={}
                for n in mt.node_tree.nodes:
                    if n.type=='TEX_IMAGE' and n.image:
                        q=bpy.path.abspath(n.image.filepath);b=q.lower();d['nor' if 'nor' in b.split('/')[-1] else 'diff' if 'diff' in b or 'col' in b.split('/')[-1] else 'arm']=q
                MATS[nm]=d
            out.setdefault(nm,[]).append((v[lv[l]][f],cn[l][f],uv[l][f],inv.reshape(-1,3)))
        e.to_mesh_clear()
    vv=np.concatenate([q[0] for l in out.values() for q in l]);return dict(m=out,lo=vv.min(0),hi=vv.max(0))
CACHE={}
def put(i,p,a=0.,s=1.,tris=None,R=None,skip=(),only=None,solid=False,origin=None,ren=None):
    k=(i,tris,skip,only and tuple(only))
    if k not in CACHE: CACHE[k]=load(i,tris,skip,only)
    d=CACHE[k];M=Rz(a) if R is None else Rz(a)@R;o=A([(d['lo'][0]+d['hi'][0])/2,(d['lo'][1]+d['hi'][1])/2,d['lo'][2]]) if origin is None else A(origin)
    mn,mx=A([1e9]*3),A([-1e9]*3)
    for nm,l in d['m'].items():
        for v,n,uv,t in l:
            w=((v-o)*s)@M.T+A(p);mn,mx=np.minimum(mn,w.min(0)),np.maximum(mx,w.max(0));PROP.setdefault((ren or {}).get(nm,nm),[]).append((w,n@M.T,uv,t))
    if solid: SOL.append(((mn[0]+mx[0])/2,(mn[1]+mx[1])/2,(mx[0]-mn[0])/2,(mx[1]-mn[1])/2,mn[2],mx[2]))
    return mn,mx
NIGHT=[]   # (x,y,z,power) lamps; FLAME: sprites
FLAME=[]
def candle(p,pw=1.): FLAME.append(tuple(p)+(pw,));NIGHT.append((p[0],p[1],p[2]+.05,pw))
def candelabrum(p,a=0,k=3,s=1.):
    nm=f'brass_candleholder_0{k}';mn,mx=put('brass_candleholders',p,a,s,only=(nm,),tris={3:11000,2:5000,1:1500}[k]);d=[q for kk,q in CACHE.items() if kk[0]=='brass_candleholders' and kk[3]==(nm,)][0]
    if 'fl' not in d:          # flame cards say where the wicks are
        fl=[q for q in d['m'].pop('brass_candleholders_flame')];v=np.concatenate([q[0] for q in fl]);c=[]
        for w in v:
            for g in c:
                if np.linalg.norm((np.mean(g,0)-w)[:2])<.035: g.append(w);break
            else: c.append([w])
        d['fl']=[np.r_[np.mean(g,0)[:2],np.min(g,0)[2]] for g in c];d['o']=A([(d['lo'][0]+d['hi'][0])/2,(d['lo'][1]+d['hi'][1])/2,d['lo'][2]]);PROP.pop('brass_candleholders_flame',None)
    for f in d['fl']: candle(((f-d['o'])*s)@Rz(a).T+A(p),1.)
put('jacaranda_tree',(0,0,0)) if 0 else None
# the ship under the vault, on two chains
put('dutch_ship_medium',(-6.6,0,7.1),pi+.12,.235,tris=38000)
for x in(-8.6,-4.9): box((x-.012,-.012,9.2),(x+.012,.012,vault(0)),'iron',lm=False,sub=1,skip='-z +z')
SHIPLAMP=None
def plinth(x,y,b,h,z=0.):
    box((x-b,y-b,z),(x+b,y+b,z+.14),'marble',lm=False,sub=.4,skip='-z');box((x-b*.86,y-b*.86,z+.14),(x+b*.86,y+b*.86,z+h-.12),'marble',lm=False,sub=.4,skip='-z +z');box((x-b,y-b,z+h-.12),(x+b,y+b,z+h),'marble',lm=False,sub=.4);SOL.append((x,y,b,b,z,z+h+1))
for s in(-1,1):
    plinth(-9.7,s*3.05,.62,1.0);put('horse_statue_01',(-9.7,s*3.05,1.0),-pi/2+s*.18 if 0 else (-pi/2 if s>0 else pi/2)-s*.5,9.5,tris=11000)
    plinth(14.9,s*4.55 if 0 else s*4.35,.0001,.0001) if 0 else None
    put('gothic_statue',(15.1,s*5.05,.0),-pi/2 if 0 else (-pi/2),2.15,tris=13000,solid=True)
put('large_castle_door',(-16.9,0,2.3),pi/2,1.0,tris=9000)
sweep([(-17,-1.12,2.3)]+[(-17,-1.12,4.6)]+[(-17,1.12*math.cos(a),4.6+.72*math.sin(a)) for a in np.linspace(pi,0,13)[1:-1]]+[(-17,1.12,4.6),(-17,1.12,2.3)],[(0,-1,0),(0,-1,0)]+[(0,math.cos(a),math.sin(a)) for a in np.linspace(pi,0,13)[1:-1]]+[(0,1,0),(0,1,0)],(1,0,0),[(-.06,0),(-.06,.22),(.06,.28),(.18,.28),(.24,.18),(.34,.18),(.34,0)],'marble',closed=False,inside=(.1,0))
put('fancy_picture_frame_01',(-16.93,0,6.1),pi/2,7.6);put('fancy_picture_frame_02',(-16.86,-6.7,6.2),pi/2,2.6,tris=5000);put('fancy_picture_frame_02',(-16.86,6.7,6.2),pi/2,2.6,tris=5000)
# chandeliers
def chand(p,s,chain=True):
    d=load('Chandelier_03',9000) if ('Chandelier_03',9000,(),None) not in CACHE else CACHE[('Chandelier_03',9000,(),None)]
    CACHE[('Chandelier_03',9000,(),None)]=d;put('Chandelier_03',A(p)-A([0,0,1.04*s]),0,s,tris=9000)
    for q in range(6): a=q*pi/3;NIGHT.append((p[0]+.27*s*math.cos(a),p[1]+.27*s*math.sin(a),p[2]-.62*s,2.4))
    box((p[0]-.012,p[1]-.012,p[2]),(p[0]+.012,p[1]+.012,float(vault(p[1])) if p[2]>5 else GZ-.4),'iron',lm=False,sub=1,skip='-z +z')
chand((-12.2,0,10.4),2.3);chand((12.2,0,10.2),2.3)
# gallery furniture
F=GZ
def on(b): return b[1][2]
def pile(x,y,z,n,a=0.):
    for i in range(n): t,d,h=rng.uniform(.03,.06),rng.uniform(.15,.19),rng.uniform(.21,.27);book((x,y,z+t/2),Rz(a+rng.normal(0,.25))@A([[0,0,1.],[0,1,0],[-1,0,0]])@np.eye(3),(t,d,h));z+=t+.001
    return z
b=put('round_wooden_table_01',(-11.2,6.55,F),0,.85,solid=True);put('chess_set',(-11.2,6.5,on(b)-.0),.3,.9,tris=16000);candelabrum((-11.2+.3,6.95,on(b)),.4,2,.9)
put('ArmChair_01',(-12.5,6.5,F),pi/2,1.05,solid=True);put('ArmChair_01',(-9.95,6.6,F),-pi/2-.2,1.05,solid=True)
b=put('gothic_coffee_table',(-7.6,-6.5,F),0,.95,tris=7000,solid=True);candelabrum((-7.6,-6.4,on(b)),0,3,1.);pile(-7.95,-6.35,on(b),5);pile(-7.2,-6.7,on(b),3,1);put('brass_goblets',(-7.55,-6.85,on(b)),.5,.8,tris=6000)
put('Sofa_01',(-7.6,-7.65,F),0,1.1,solid=True);put('ArmChair_01',(-6.0,-6.3,F),-pi/2-.3,1.05,solid=True)
b=put('GothicCommode_01',(8,7.65,F),0,1.05,tris=3800,solid=True);put('seadogs_compass',(7.7,7.5,on(b)),.4,1.6,tris=5000);put('vintage_oil_lamp',(8.35,7.6,on(b)),0,1.,skip=('flame',));NIGHT.append((8.35,7.6,on(b)+.55,1.6));FLAME.append((8.35,7.6,on(b)+.50,1.2));pile(8.0,7.55,on(b),4)
put('vintage_grandfather_clock_01',(16.45,7.4,F),-pi/2,1.05,solid=True);put('GothicCabinet_01',(16.35,-7.2,F),-pi/2,1.,tris=9000,solid=True)
b=put('WoodenTable_01',(4,-6.6,F),0,1.25,solid=True);candelabrum((4.6,-6.6,on(b)),0,1,1.);candelabrum((3.4,-6.5,on(b)),.8,2,1.);pile(4.1,-6.5,on(b),6);pile(3.7,-6.75,on(b),2,.6);put('antique_ceramic_vase_01',(3.12,-6.75,on(b)),0,.8,tris=4000)
put('dining_chair_02',(4,-5.95,F),pi+.25,1.,tris=6000,solid=True)
put('treasure_chest',(12.1,-7.35,F),.1,1.15,tris=8000,solid=True);put('wooden_ladder',(-3.6,7.45,F),pi/2,1.3,solid=True)
for x,s in((2,1),(10,-1),(-2,-1)): plinth(x+2.0-2,s*(GY+.5),.17,1.05,F);put('marble_bust_01',(x,s*(GY+.5),F+1.05),(-pi/2 if s>0 else pi/2)+pi/2*0+ (0 if s>0 else pi),1.25,tris=5000)
for x,y,n in((-4.9,7.3,6),(-2.1,7.25,4),(.8,7.3,8),(1.2,7.25,5),(13.2,7.3,7),(-1.2,-7.3,7),(7.1,-7.35,9),(7.5,-7.3,4),(14.5,-7.2,5)): pile(x,y,F+.002,n,rng.uniform(0,6))
put('ceramic_vase_03',(14.3,6.9,F),0,1.4,tris=3000)
# candles along the rail, on newels and stairs
for x in(-10,-2,6,14): 
    for s in(-1,1): candelabrum((x,s*(GY-.12),F+1.12),0,1,.8)
for s in(-1,1): candelabrum((-10.45,s*1.5,1.32),.3,2,1.15);candelabrum((-13.3 if 0 else -14.0,s*1.5,3.42),.3,1,1.)
# floating candles
for k in range(16):
    while True:
        x,y=rng.uniform(-9,15),rng.uniform(-4.4,4.4)
        if math.hypot(x-IC[0],y)>5. and abs(y)>.7: break
    lathe((x,y,.255),[(.0,.0),(.07,.01),(.095,.05),(.085,.055),(.05,.045),(.045,.05),(.045,.10),(.0,.105)],'wax',n=10,lm=False) if 'wax' in SC or SC.setdefault('wax',1.) else None
    candle((x,y,.36),.8)
say('props',{k:sum(len(q[3]) for q in v) for k,v in PROP.items()})
# rocks, ferns, plants
def scat(i,n,rlo,rhi,smin,smax,tris=None,only=None,sink=.0,tilt=.15,mask=None):
    for q in range(n):
        for _ in range(50):
            a=rng.uniform(0,2*pi);rr=rng.uniform(rlo,rhi);x,y=IC[0]+rr*math.cos(a),rr*math.sin(a)*.9
            if mask is None or mask(x,y): break
        ss=rng.uniform(smin,smax);put(i,(x,y,ground(x,y)-sink*ss),rng.uniform(0,6.28),ss,tris=tris,R=Rx(rng.normal(0,tilt)),only=only[q%len(only)] if only else None)
scat('rock_moss_set_01',7,2.2,4.4,.28,.55,tris=1300,only=[('rock01',),('rock03',),('rock05',),('rock06',)],sink=.45)
scat('rock_moss_set_02',5,2.0,4.6,.3,.6,tris=1200,sink=.35,only=[('rock07',),('rock08',),('rock09',)])
scat('fern_02',22,1.1,3.5,1.1,2.1,only=[('fern_02_b',),('fern_02_c',),('fern_02_a',),('fern_02_d',)])
scat('periwinkle_plant',16,1.,3.4,1.5,2.4,tris=900,only=[('_01_',),('_02_',),('_03_',)])
put('root_cluster_01',(1.2,0,.45),.8,.5,tris=9000) if 0 else None
say('plants')
# ---------------------------------------------------------------- the jacaranda
z=np.load('tree.npz');v,t,uv,mi=z['v'],z['t'],z['uv'],z['mi']
from scipy.sparse import coo_matrix;from scipy.sparse.csgraph import connected_components as cc
TS=.60;TO=A([1.4,0,.80]);TR=Rz(2.1)
def deci(V,T,UV,n):
    m=bpy.data.meshes.new('q');u,inv=np.unique(np.round(V[T].reshape(-1,3),4),axis=0,return_inverse=True);inv=inv.reshape(-1,3);ok=(inv[:,0]!=inv[:,1])&(inv[:,1]!=inv[:,2])&(inv[:,0]!=inv[:,2]);inv=inv[ok];UV=UV[ok];_,fi=np.unique(np.sort(inv,1),axis=0,return_index=True);inv=inv[fi];UV=UV[fi]
    m.vertices.add(len(u));m.vertices.foreach_set('co',u.ravel().astype('f'));m.loops.add(len(inv)*3);m.loops.foreach_set('vertex_index',inv.ravel().astype('i'));m.polygons.add(len(inv));m.polygons.foreach_set('loop_start',np.arange(0,len(inv)*3,3,dtype='i'));l=m.uv_layers.new(name='u');m.update();l.data.foreach_set('uv',UV.ravel().astype('f'));m.shade_smooth()
    o=bpy.data.objects.new('q',m);bpy.context.scene.collection.objects.link(o);d=o.modifiers.new('d','DECIMATE');d.ratio=n/len(inv);e=o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh();e.calc_loop_triangles()
    a=np.empty(len(e.vertices)*3,'f');e.vertices.foreach_get('co',a);lt=np.empty(len(e.loop_triangles)*3,'i');e.loop_triangles.foreach_get('loops',lt);lv=np.empty(len(e.loops),'i');e.loops.foreach_get('vertex_index',lv);cn=np.empty(len(e.loops)*3,'f');e.corner_normals.foreach_get('vector',cn);uu=np.empty(len(e.loops)*2,'f');e.uv_layers[0].data.foreach_get('uv',uu)
    a,cn,uu=a.reshape(-1,3),cn.reshape(-1,3),uu.reshape(-1,2);key=np.c_[lv[lt],np.round(uu[lt]*4096)].astype('i');_,f,i2=np.unique(key,axis=0,return_index=True,return_inverse=True);bpy.data.objects.remove(o)
    return a[lv[lt]][f],cn[lt][f],uu[lt][f],i2.reshape(-1,3)
def comps(k):
    f=t[mi==k];u,inv=np.unique(np.round(v[f].reshape(-1,3),4),axis=0,return_inverse=True);inv=inv.reshape(-1,3);g=coo_matrix((np.ones(len(inv)*2),(np.r_[inv[:,0],inv[:,1]],np.r_[inv[:,1],inv[:,2]])),shape=(len(u),)*2);return f,cc(g,False)[1][inv[:,0]]
def tre(q,nm): V,N,U,T=q;PROP.setdefault(nm,[]).append((V*TS@TR.T+TO,N@TR.T,U,T))
TD='dl/jacaranda_tree/textures/jacaranda_tree_%s_%s_1k.jpg'
for nm in('trunk','branches'): MATS['tree_'+nm]={k:TD%(nm,j) for k,j in(('diff','diff'),('nor','nor_gl'),('arm','arm'))}
MATS['tree_leaves']={'diff':'tex/fronds.png'};MATS['blossom']={'diff':'tex/blossom.png'}
tre(deci(v,t[mi==1],uv[mi==1],20000),'tree_trunk')
f,l=comps(0);ub=uv[mi==0];sz=np.bincount(l);big=np.argsort(-sz);say('branch comps',sz[big[:12]])
nb=int((sz>400).sum());sel=np.isin(l,big[:nb]);tre(deci(v,f[sel],ub[sel],26000),'tree_branches')
tw=rng.choice(big[nb:],1800,replace=False);sel=np.isin(l,tw);tre(deci(v,f[sel],ub[sel],22000),'tree_branches')
f,l=comps(2);ul=uv[mi==2];o=np.argsort(l,kind='stable');f,l,ul=f[o],l[o],ul[o];st=np.searchsorted(l,np.arange(l.max()+2));nl=l.max()+1;pm=rng.permutation(nl)
cen=A([v[f[st[i]]].mean(0) for i in range(nl)]);mid=A([0,0,11.])
LV=[];LN=[];LU=[];LT=[];k0=0
for i in pm[:7600]:
    a,b=st[i],st[i+1];p=v[f[a:b]].reshape(-1,3);u=ul[a:b].reshape(-1,2);M=np.c_[np.ones(len(u)),u,u[:,0]**2,u[:,0]*u[:,1]];c,*_=np.linalg.lstsq(M,p,rcond=None);lo,hi=u.min(0),u.max(0)
    U,W=np.meshgrid(np.linspace(lo[0],hi[0],4),[lo[1],hi[1]]);g=np.c_[U.ravel(),W.ravel()];q=np.c_[np.ones(8),g,g[:,0]**2,g[:,0]*g[:,1]]@c;m0=q.mean(0);q=m0+(q-m0)*1.55
    n=np.cross(q[3]-q[0],q[4]-q[0]);n/=np.linalg.norm(n)+1e-9;sp=(m0-mid)/np.linalg.norm(m0-mid);n=n if n@sp>0 else -n;n=n*.5+sp*.6;n/=np.linalg.norm(n)
    LV.append(q);LN.append(np.repeat(n[None],8,0));LU.append(g);LT+=[(k0+j,k0+j+1,k0+j+5) for j in range(3)]+[(k0+j,k0+j+5,k0+j+4) for j in range(3)];k0+=8
tre((np.concatenate(LV),np.concatenate(LN),np.concatenate(LU),A(LT)),'tree_leaves')
LV=[];LN=[];LU=[];LT=[];k0=0
for i in pm[7600:7600+8200]:      # blossom panicles: two crossed cards, leaning outwards
    c=cen[i];sp=(c-mid)/np.linalg.norm(c-mid);up=A([0,0,1.])+sp*rng.uniform(.2,.9)+rng.normal(0,.25,3);up/=np.linalg.norm(up);e=np.cross(up,rng.normal(0,1,3));e/=np.linalg.norm(e);h=rng.uniform(.62,1.05);w=h*.92;tl=rng.integers(4);u0,v0=(tl%2)/2,(0 if tl>1 else .5)
    for d in(e,np.cross(up,e)):
        q=A([c-d*w/2-up*h*.1,c+d*w/2-up*h*.1,c+d*w/2+up*h*.9,c-d*w/2+up*h*.9]);n=sp*.8+up*.4;n/=np.linalg.norm(n);LV.append(q);LN.append(np.repeat(n[None],4,0));LU.append(A([[u0,v0],[u0+.5,v0],[u0+.5,v0+.5],[u0,v0+.5]]));LT+=[(k0,k0+1,k0+2),(k0,k0+2,k0+3)];k0+=4
tre((np.concatenate(LV),np.concatenate(LN),np.concatenate(LU),A(LT)),'blossom')
say('tree')
# ---------------------------------------------------------------- ivy, lilies, grass (all one 'flora' texture)
MATS['flora']={'diff':'tex/flora.png'};LV=[];LN=[];LU=[];LT=[];k0=0
def add(V,N,U,T):
    global k0;LV.append(A(V,float));LN.append(A(N,float));LU.append(A(U,float));LT.append(A(T)+k0);k0+=len(V)
def leaf(p,n,up,s):
    n=n/np.linalg.norm(n);up=up-n*(up@n);up/=np.linalg.norm(up)+1e-9;e=np.cross(up,n);b=n*s*.16
    V=[p-e*s/2-up*s*0+b*-1,p+n*0,p+e*s/2+b*-1,p+e*s/2+up*s+b*-1,p+up*s,p-e*s/2+up*s+b*-1];U=[(.0,.5),(.25,.5),(.5,.5),(.5,1),(.25,1),(0,1)]
    add(V,[n-e*.35,n,n+e*.35,n+e*.35,n,n-e*.35],U,[(0,1,4),(0,4,5),(1,2,3),(1,3,4)])
def vine(P,nrmf,dens=16,s0=.085,s1=.16,stem=.007):
    P=A(P);sg=np.r_[0,np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=1))];L=sg[-1];K=max(3,int(L/.16));w=np.linspace(0,L,K);C=np.stack([np.interp(w,sg,P[:,i]) for i in range(3)],1)
    tan=np.gradient(C,axis=0);tan/=np.linalg.norm(tan,axis=1,keepdims=True);a=np.cross(tan,A([.3,.9,.2]));a/=np.linalg.norm(a,axis=1,keepdims=True);b=np.cross(tan,a);V=[];N=[]
    for j in range(3): an=j*2*pi/3;d=a*math.cos(an)+b*math.sin(an);V.append(C+d*stem);N.append(d)
    add(np.concatenate(V),np.concatenate(N),np.repeat([[.75,.05]],3*K,0),[q for j in range(3) for i in range(K-1) for q in((j*K+i,((j+1)%3)*K+i,((j+1)%3)*K+i+1),(j*K+i,((j+1)%3)*K+i+1,j*K+i+1))])
    for q in range(int(L*dens)):
        x=rng.uniform(0,L);p=A([np.interp(x,sg,P[:,i]) for i in range(3)]);n=nrmf(p)+rng.normal(0,.45,3);leaf(p+n/np.linalg.norm(n)*rng.uniform(.01,.07),n,A([0,0,-1.])+rng.normal(0,.45,3),rng.uniform(s0,s1)*(1.15-.5*x/L))
def walk(p,n,step):    # meander
    P=[A(p,float)];w=rng.normal(0,1,3)
    for i in range(n): w=w*.8+rng.normal(0,.5,3);P.append(P[-1]+A(step)+w*A([.03,.03,.012]))
    return P
for k in range(26):    # hanging from the rim of the hole
    a=rng.uniform(0,2*pi);q=TL/2+4.9*math.sin(a)*1.0;x=2.9+6.3*math.cos(a)
    for g in np.linspace(.8,1.5,30):
        xx,qq=2.9+6.3*math.cos(a)*g,TL/2+4.9*math.sin(a)*g
        if holeF(A([xx]),A([qq]))[0]>.03: break
    p=S(A(xx),A(qq),A(-.05));L=rng.uniform(1.2,4.8);o=A([2.9,0,11]);vine(walk(p,int(L/.25),(0,0,-.25)),lambda p:(p-A([p[0],p[1],0]))*0+A([rng.normal(),rng.normal(),.2]),dens=20)
for k in range(58):    # over the gallery edge
    s=rng.choice([-1,1]);x=rng.choice([rng.uniform(-6,9),rng.uniform(-13,16)]);L=rng.uniform(.7,2.6);y=s*(GY-.36)
    vine([(x,s*(GY+.1),GZ+.05),(x+.05,s*(GY-.2),GZ+.10),(x+.05,y,GZ+.02)]+[q for q in walk((x+.05,y,GZ-.1),int(L/.2),(0,0,-.2))],lambda p:A([0,-s,.15]),dens=26)
for x,s in((-2,1),(2,1),(2,-1),(6,-1),(-6,1),(6,1)):     # up the columns
    for j in range(3):
        a=rng.uniform(0,6);P=[]
        for z0 in np.arange(.1,rng.uniform(2.2,4.0),.15): a+=rng.normal(.16,.12);r0=.31 if z0>.72 else .5;P.append((x+r0*math.cos(a),s*GY+r0*math.sin(a),z0))
        vine(P,lambda p:p-A([x,s*GY,p[2]]),dens=24)
for s in(-1,1):        # on the long walls round the middle windows
    for k in range(18):
        x=rng.uniform(-6,10);P=walk((x,s*(HY-.03),rng.uniform(8.8,9.8)),int(rng.uniform(4,12)),(0,0,-.2));P=[A([p[0]+math.sin(i*.6+k)*.05,s*(HY-.14 if any(abs(p[0]-q)<1. for q in np.arange(-14,15,4.)) else HY-.03),p[2]]) for i,p in enumerate(P)]
        vine(P,lambda p:A([0,-s,.1]),dens=22)
for s in(-1,1):
    for k in range(9): vine(walk((HX-.03,s*rng.uniform(4.2,7.8),rng.uniform(7,9.5)),int(rng.uniform(5,16)),(0,0,-.2)),lambda p:A([-1,0,.1]),dens=22)
say('ivy',sum(map(len,LT)))
def pad(x,y,r,a,z=.284):
    n=12;an=np.linspace(.17,2*pi-.17,n);ro=[(.0,0),(.6,0),(1,.012)];V=[(x,y,z)]+[(x+r*q*math.cos(w+a),y+r*q*math.sin(w+a),z+h*(1+math.sin(3*w))) for q,h in ro[1:] for w in an];U=[(.75,.75)]+[(.75+.237*q*math.cos(w),.75+.237*q*math.sin(w)) for q,_ in ro[1:] for w in an]
    add(V,[(0,0,1)]*len(V),U,[(0,1+i,2+i) for i in range(n-1)]+[t for i in range(n-1) for t in((1+i,1+n+i,2+n+i),(1+i,2+n+i,2+i))])
def lotus(x,y,s,z=.30):
    for ring,(n,op,ln) in enumerate(((9,1.15,1.),(8,.80,.95),(7,.45,.85),(5,.18,.7))):
        for i in range(n):
            a=2*pi*(i+.5*(ring%2))/n+ring*.2;d=A([math.cos(a),math.sin(a),0]);e=A([-d[1],d[0],0]);V=[];N=[];U=[]
            for v_,(rr,hh) in((0.,(0,0)),(.35,(.36*math.sin(op),.34*math.cos(op)-.02)),(.7,(.70*math.sin(op),.68*math.cos(op)+.03)),(1.,(.90*math.sin(op),.95*math.cos(op)+.16))):
                for u_ in(-1,1): V.append(A([x,y,z])+(d*(rr*ln+.05)+A([0,0,hh*ln+.02])+e*u_*.20*ln+A([0,0,.05])*(v_>0)*(abs(u_)))*s);N.append(A([0,0,.8])-d*.4);U.append(((u_*.5+.5)*.25*.98+.0025,v_*.496+.002))
            add(V,N,U,[q for j in range(3) for q in((2*j,2*j+1,2*j+3),(2*j,2*j+3,2*j+2))])
PADS=[]
for k in range(15):
    while True:
        cxy=(rng.uniform(-9.5,15),rng.uniform(-4.2,4.2))
        if 4.7<math.hypot(cxy[0]-IC[0],cxy[1]) and abs(cxy[1]+.25*(cxy[0]+3))>1.1: break
    for j in range(rng.integers(5,12)):
        for _ in range(40):
            r=rng.uniform(.13,.30);x,y=cxy[0]+rng.normal(0,.55),cxy[1]+rng.normal(0,.5)
            if abs(y)<4.6 and ground(x,y)<.2 and all(math.hypot(x-a,y-b)>(r+c)*.93 for a,b,c in PADS): PADS.append((x,y,r));pad(x,y,r,rng.uniform(0,6.28));break
    if k%2==0 or k<5: lotus(cxy[0],cxy[1],rng.uniform(.26,.36))
for k in range(5200):       # grass on the island
    a=rng.uniform(0,2*pi);rr=4.1*math.sqrt(rng.uniform(.03,1));x,y=IC[0]+rr*math.cos(a),rr*math.sin(a)*.9;z0=ground(x,y)
    if z0<.24 or n1[min(G-1,int((y+6.5)/13*(G-1))),min(G-1,int((x-IC[0]+6.5)/13*(G-1)))]>.9: continue
    h=rng.uniform(.10,.34);d=A([math.cos(a*7+k),math.sin(a*7+k),0]);e=A([-d[1],d[0],0]);w=rng.uniform(.006,.012);b=A([x,y,z0-.02]);lx=.52+rng.uniform(0,.44)
    add([b-e*w,b+e*w,b+d*h*.18-e*w*.8+A([0,0,h*.6]),b+d*h*.18+e*w*.8+A([0,0,h*.6]),b+d*h*.55+A([0,0,h])],[A([0,0,1.])+d*.2]*5,[(lx,.02),(lx+.01,.02),(lx,.3),(lx+.01,.3),(lx,.48)],[(0,1,3),(0,3,2),(2,3,4)])
PROP['flora']=[(np.concatenate(LV),np.concatenate(LN)/np.linalg.norm(np.concatenate(LN),axis=1,keepdims=True),np.concatenate(LU),np.concatenate(LT))]
# floating books
for k in range(20):
    x,y=rng.uniform(-9,15),rng.uniform(-4.6,4.6)
    if math.hypot(x-IC[0],y)<5: continue
    t=.045;book((x,y,.27),Rz(rng.uniform(0,6))@Rx(rng.normal(0,.08))@A([[0,0,1.],[0,1,0],[-1,0,0]]),(t,.17,.24))
for k in range(70):    # heaps spilled at the foot of the shelves
    s=rng.choice([-1,1]);x=rng.choice(SHX)+rng.normal(0,.7);y=s*(7.55-abs(rng.normal(0,.35)));z0=.05+.30*math.exp(-((abs(y)-7.7)/.4)**2)*rng.uniform(.3,1)
    book((x,y,z0),Rz(rng.uniform(0,6))@Rx(rng.normal(0,.3))@Ry(pi/2+rng.normal(0,.35)),(rng.uniform(.03,.06),rng.uniform(.15,.19),rng.uniform(.21,.28)))
for k in('fern_02','periwinkle_plant','dutch_ship_medium_rigging','dutch_ship_medium_sails'):
    if glob.glob(f'tex/{k}.png'): MATS[k]['diff']=f'tex/{k}.png'
MATS['flame']={'diff':[q for q in glob.glob('dl/brass_candleholders/textures/*flame*') if 'diff' in q or 'emi' in q][0]}
pickle.dump(dict(ARCH=ARCH,VTX=VTX,PROP=PROP,MATS=MATS,BOOKS=BOOKS,SOL=SOL,NIGHT=NIGHT,FLAME=FLAME,ISL=ISL,SUN=SUN,PADS=PADS),open('geo.pkl','wb'))
say('done: prop tris',sum(len(q[3]) for l in PROP.values() for q in l),'vtx tris',sum((q[1].shape[0]-1)*(q[1].shape[1]-1)*2 for q in VTX),'arch tris',sum((q[1].shape[0]-1)*(q[1].shape[1]-1)*2 for q in ARCH),'books',len(BOOKS),'flames',len(FLAME),'lamps',len(NIGHT))
