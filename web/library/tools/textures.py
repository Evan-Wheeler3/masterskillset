import numpy as np
from PIL import Image,ImageDraw,ImageFilter
from scipy.ndimage import gaussian_filter as gf, map_coordinates
rng=np.random.default_rng(7)
def noise(h,w,s,oct=5,seed=0,ax=(1,1)):
    r=np.random.default_rng(seed);o=np.zeros((h,w));a=1
    for k in range(oct):
        n=gf(r.standard_normal((h,w)),(s*ax[0]/2**k,s*ax[1]/2**k),mode='wrap');o+=a*n/n.std();a*=.55
    return o/o.std()
def nrm(h,k): 
    dx=(np.roll(h,-1,1)-np.roll(h,1,1))*k;dy=(np.roll(h,-1,0)-np.roll(h,1,0))*k
    n=np.dstack([-dx,dy,np.ones_like(h)]);return n/np.linalg.norm(n,axis=2,keepdims=True)
def save(a,p,q=90): Image.fromarray(np.uint8(np.clip(a,0,1)*255+.5)).save(p,quality=q)
def lin(c): return np.array(c)**2.2
# ---- marble: warm white, grey and gold veins, tileable
S=1024;y,x=np.mgrid[:S,:S];wx=noise(S,S,90,5,1)*26;wy=noise(S,S,90,5,2)*26
def vein(seed,s,w):
    n=noise(S,S,s,4,seed);n=map_coordinates(n,[y+wy,x+wx],order=1,mode='wrap');return np.exp(-(n/w)**2)
v=np.clip(vein(3,120,.045)*.9+vein(4,60,.03)*.45,0,1)*np.clip(.55+.45*noise(S,S,120,2,9),0,1)
g=vein(5,100,.018)*np.clip(noise(S,S,100,2,10),0,1)
c=np.array([.86,.835,.79])*(1+.035*noise(S,S,60,5,6))[...,None]
c=c*(1-v[...,None]*.6)+v[...,None]*.6*np.array([.42,.41,.42]);c=c*(1-g[...,None]*.7)+g[...,None]*.7*np.array([.66,.47,.24])
save(c,'tex/marble_diff.png');r=.16+.1*v+.03*noise(S,S,20,3,8);save(np.dstack([np.ones_like(r),r,0*r]),'tex/marble_arm.png')
save(nrm(noise(S,S,60,5,11)*.4-v*.5,.25)*.5+.5,'tex/marble_nor.png')
# ---- book spines: 32 designs, 128 x 512 each, in a 2048 x 1024 atlas; plus page block strip in alpha-free area
L=np.asarray(Image.open('dl/brown_leather/diff.jpg').convert('L').resize((512,512)))/255.;L=L/L.mean()
W,H=2048,1024;col=np.zeros((H,W,3));hgt=np.zeros((H,W));met=np.zeros((H,W));rough=np.full((H,W),.55)
pal=[(.30,.09,.07),(.16,.20,.13),(.12,.16,.26),(.33,.19,.09),(.20,.10,.06),(.42,.30,.17),(.24,.07,.10),(.10,.10,.11),(.10,.22,.22),(.46,.38,.27),(.36,.13,.06),(.17,.13,.23)]
for i in range(32):
    X,Y=(i%16)*128,(i//16)*512;r=np.random.default_rng(100+i);base=np.array(pal[i%12])*r.uniform(.8,1.25)
    im=Image.new('L',(128,512),0);d=ImageDraw.Draw(im);lab=Image.new('L',(128,512),0);dl=ImageDraw.Draw(lab)
    nb=r.integers(3,7);ys=np.linspace(40,472,nb+1);ribs=np.zeros(512);yy=np.arange(512)
    style=i%4
    for k in ys:
        ribs+=np.exp(-((yy-k)/7.)**2)
        for o in((-12,12) if style<3 else (-13,-9,9,13)): d.line([(0,k+o),(128,k+o)],fill=255,width=2)
    li=1 if nb>3 else 0;a,b=ys[li]+17,ys[li+1]-17;dl.rectangle([0,a,128,b],fill=255)
    if style!=1:
        d.rectangle([14,a+5,113,b-5],outline=255,width=2)
    n=max(1,int((b-a-24)//13));
    for q in range(n):                       # title lettering, illegible on purpose
        w=r.integers(24,42);xx=64-w;yy0=a+13+q*13
        while xx<64+w: ww=r.integers(3,8);d.rectangle([xx,yy0,xx+ww-1,yy0+6],fill=230);xx+=ww+3
    for k in range(nb):                      # ornament in the other panels
        if k==li: continue
        cy=(ys[k]+ys[k+1])/2;s=min(26,(ys[k+1]-ys[k])/2-18)
        if s<6: continue
        m=(i//4+k*(style==2))%4
        if m==0:
            for t in np.linspace(0,2*np.pi,9)[:-1]: px,py=64+np.cos(t)*s*.62,cy+np.sin(t)*s*.62;d.ellipse([px-s*.3,py-s*.3,px+s*.3,py+s*.3],outline=255,width=2)
            d.ellipse([64-4,cy-4,68,cy+4],fill=255)
        elif m==1: d.polygon([(64,cy-s),(64+s,cy),(64,cy+s),(64-s,cy)],outline=255,width=2);d.polygon([(64,cy-s*.5),(64+s*.5,cy),(64,cy+s*.5),(64-s*.5,cy)],fill=255)
        elif m==2:
            for sx in(-1,1):
                for sy in(-1,1): d.arc([64+sx*s*.5-s*.5,cy+sy*s*.5-s*.5,64+sx*s*.5+s*.5,cy+sy*s*.5+s*.5],0,360,fill=255,width=2)
        else: d.line([(64,cy-s),(64,cy+s)],fill=255,width=3);d.line([(64-s,cy),(64+s,cy)],fill=255,width=3);d.ellipse([64-s*.5,cy-s*.5,64+s*.5,cy+s*.5],outline=255,width=2)
    gold=np.asarray(im)/255.;label=np.asarray(lab)/255.
    wear=np.clip(noise(512,128,14,5,300+i)*.5+.62,0,1);gold=gf(gold,.6)*np.clip(wear*1.4-.1,0,1)
    if i%8==5: gold*=.15
    lea=L[:, (i*37)%384:(i*37)%384+128]
    lc=np.array(pal[(i*5+3)%12])*(.9 if i%3 else .5)
    b=base*(1-label[...,None]*.85)+lc*label[...,None]*.85
    shade=1-.35*(np.abs(np.linspace(-1,1,128))**3)[None]
    scuff=np.clip(noise(512,128,10,5,500+i)-1.1,0,1)+ribs[:,None]*np.clip(noise(512,128,8,4,700+i)-.2,0,1)*.35
    cc=b*lea[...,None]*(1+.12*noise(512,128,40,4,900+i))[...,None]*shade[...,None]
    cc=cc*(1-scuff[...,None]*.6)+scuff[...,None]*.6*np.array([.45,.33,.22])
    cc=cc*(1-gold[...,None])+gold[...,None]*np.array([.83,.62,.27])
    sl=np.s_[Y:Y+512,X:X+128];col[sl]=cc;met[sl]=gold;rough[sl]=np.clip(.62-.27*gold+.08*(lea-1)*3,.2,1);hgt[sl]=ribs[:,None]*3.2+lea*.8-gold*.35
save(col,'tex/spine_diff.png');save(np.dstack([np.ones_like(met),rough,met]),'tex/spine_arm.png');save(nrm(hgt,.55)*.5+.5,'tex/spine_nor.png')
# ---- stained glass: a sun over the sea. 7.2 m x 10.4 m
PX=150;W,H=int(7.2*PX),int(10.4*PX);Z,Yy=np.mgrid[:H,:W];zz=1.6+10.4-(Z+.5)/PX;yy=(Yy+.5)/PX-3.6   # wall coordinates
wob=noise(H,W,60,3,21)*.05;z2=zz+wob*.5;y2=yy+noise(H,W,60,3,22)*.03
cx,cz=0,5.9;R=np.hypot(y2-cx,z2-cz);A=np.arctan2(z2-cz,y2-cx)
rings=np.array([0,.55,.95,1.5,2.1,2.8,3.6,4.5,5.5,6.6,8.]);ri=np.searchsorted(rings,R)-1;ri=np.clip(ri,0,9)
sec=np.array([1,12,12,24,24,36,36,48,48,60])[ri];off=(ri%2)*.5
aa=(A/(2*np.pi)*sec+off);ai=np.floor(aa)%sec
ident=ri*1000+ai;frac=np.abs(aa-np.round(aa))*2*np.pi*R/sec
edge=np.minimum.reduce([np.abs(R[...,None]-rings[None,None]).min(-1),np.where(ri>0,frac,9)])
# sea: wave bands below z=4.1
sea0=3.75+.16*np.sin(y2*2.6);sea=z2<sea0
wv=(z2+.17*np.abs(np.sin(y2*2.1+np.floor((sea0-z2)/.42)*1.7)));bi=np.floor(wv/.42);bx=np.floor((y2+bi*.37)/.8)
fr=np.minimum(np.abs(wv/.42-np.round(wv/.42))*.42,np.abs((y2+bi*.37)/.8-np.round((y2+bi*.37)/.8))*.8)
ident=np.where(sea,50000+bi*100+bx,ident);edge=np.where(sea,np.minimum(fr,np.abs(z2-sea0)),np.minimum(edge,np.abs(z2-sea0)))
h=lambda k:np.modf(np.abs(np.sin(ident*12.9898+k*78.233)*43758.5453))[0]
stops=np.array([[1,.86,.45],[1,.72,.20],[1,.55,.10],[.98,.36,.09],[.85,.17,.12],[.62,.12,.30],[.30,.14,.50],[.12,.20,.60],[.07,.27,.62],[.05,.20,.50]])
t=np.clip(R/6.6*9+(h(1)-.5)*1.6,0,8.999);k0=t.astype(int);f=(t-k0)[...,None];sky=stops[k0]*(1-f)+stops[k0+1]*f
rays=((ai%2)==0)&(ri>=2)&(ri<=5);sky=np.where(rays[...,None],sky*.35+np.array([1,.80,.36])*.65,sky)
ss=np.array([[.04,.36,.44],[.05,.22,.50],[.10,.50,.46],[.20,.62,.56],[.03,.15,.36]]);sc=ss[(h(2)*5).astype(int)%5]
glint=np.exp(-(y2/.7)**2)[...,None]*(h(4)>.35)[...,None];sc=sc*(1-.75*glint)+np.array([1,.66,.22])*.75*glint
c=np.where(sea[...,None],sc,sky)*(.72+.5*h(3))[...,None]
def lancet(yc): d=np.abs(yy-yc);return np.where(zz<7.6,d,np.hypot(yy-yc,zz-7.6))
bd=np.minimum.reduce([lancet(-2.4),lancet(0),lancet(2.4)]);m=(bd>.86)&(bd<1.06)
u=np.floor((zz)/.30);pal2=np.where(((u%2)==0)[...,None],np.array([.62,.05,.06]),np.array([.05,.13,.48]));c=np.where(m[...,None],pal2*(.8+.4*h(5))[...,None],c)
edge=np.where(m,np.abs(zz/.30-np.round(zz/.30))*.30,edge);edge=np.minimum(edge,np.minimum(np.abs(bd-.86),np.abs(bd-1.06)))
q=np.hypot(yy,zz-10.2);an=np.arctan2(zz-10.2,yy);inr=q<1.5;pet=.95+.38*np.abs(np.cos(an*4))
rc=np.where((q<.38)[...,None],np.array([1,.83,.4]),np.where((q<pet)[...,None],np.where((np.floor((an/(2*np.pi)*8+.5))%2==0)[...,None],np.array([.80,.12,.22]),np.array([.95,.42,.10])),np.array([.06,.20,.58])))
re=np.minimum.reduce([np.abs(q-.38),np.abs(q-pet)*.8,np.where(q>.38,np.abs(an/(2*np.pi)*8+.5-np.round(an/(2*np.pi)*8+.5))*2*np.pi*q/8,9)])
c=np.where(inr[...,None],rc*(.85+.2*noise(H,W,40,3,23))[...,None],c);edge=np.where(inr,re,edge)
c=c*np.clip(1+.10*noise(H,W,30,5,24)+.05*noise(H,W,4,3,25),.3,1.5)[...,None]
lead=np.clip((edge-.011)/.008,0,1)
bars=np.minimum.reduce([np.abs(zz-k) for k in np.arange(2.6,8,1.05)]);lead=np.minimum(lead,np.clip((bars-.016)/.008,0,1))
save(np.dstack([np.clip(c,0,1)**(1/2.2)*lead[...,None]]),'tex/window.png')
# ---- old window panes 512
P=512;n=noise(P,P,40,4,31);pid=(np.mgrid[:P,:P]//128);hh=np.modf(np.abs(np.sin(pid[0]*7.1+pid[1]*3.7+1)*437.5))[0]
c=np.array([.80,.84,.74])*(.8+.25*hh)[...,None]*(1+.06*n)[...,None];c[...,2]*=(1-.15*hh);save(c,'tex/pane.png')
# ---- velvet runner: deep red with a gold border, u across
V=np.asarray(Image.open('dl/velour_velvet/diff.jpg').convert('L').resize((512,512)))/255.;V/=V.mean()
u=np.abs(np.linspace(-1,1,512))[None].repeat(512,0);c=np.array([.34,.035,.05])*V[...,None];yv=np.mgrid[:512,:512][0]
b=((u>.80)&(u<.83))|((u>.92)&(u<.95))|(np.abs(np.hypot((u-.875)*8,((yv/64.)%1-.5)*4)-.32)<.1);c=np.where(b[...,None],np.array([.62,.43,.17])*V[...,None],c);save(c,'tex/carpet.png')
