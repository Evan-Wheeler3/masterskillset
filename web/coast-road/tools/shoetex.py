from PIL import Image,ImageDraw,ImageFilter
import numpy as np
L=lambda n,k:np.asarray(Image.open(f'sh/{n}_{k}.png').convert('RGB')).astype(np.float32)
def clone(a,b,src): # fill box b (x0,y0,x1,y1 in 1024 px) from the same-size box at src, soft edges
    x0,y0,x1,y1=b;sx,sy=src;h,w=y1-y0,x1-x0;m=np.zeros((h,w));m[3:-3,3:-3]=1;m=np.asarray(Image.fromarray((m*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(2)))/255.;m=m[...,None];a[y0:y1,x0:x1]=a[y0:y1,x0:x1]*(1-m)+a[sy:sy+h,sx:sx+w]*m
def flat(a,b,c): x0,y0,x1,y1=b;a[y0:y1,x0:x1]=np.array(c)+(a[y0:y1,x0:x1].mean(-1,keepdims=True)*0)
def save(n,d,nr,r,mask):
    lin=(np.clip(d,0,255)/255)**2.2;w=mask.clip(0,1);print(n,'key',np.round((lin.mean(-1)*w).sum()/max(1,w.sum()),4))
    Image.fromarray(np.clip(d,0,255).astype(np.uint8)).save(f'game/t/k_{n}_d.jpg',quality=84)
    Image.fromarray(np.clip(nr,0,255).astype(np.uint8)).resize((512,512),Image.LANCZOS).save(f'game/t/k_{n}_n.jpg',quality=84)
    rr=np.asarray(Image.fromarray(r[...,1].clip(0,255).astype(np.uint8)).resize((512,512)));mm=np.asarray(Image.fromarray((mask.clip(0,1)*255).astype(np.uint8)).resize((512,512)))
    Image.fromarray(np.dstack([rr,mm,mm*0])).save(f'game/t/k_{n}_m.jpg',quality=88)
def game(n):
    b=open(f'game/s/{n}.bin','rb').read();v,k=np.frombuffer(b,np.uint32,2);a=np.frombuffer(b,np.int16,v*8,8).reshape(v,8);p=a[:,:3]/32767*.2;u=np.frombuffer(b,np.uint16,v*8,8).reshape(v,8)[:,6:8]/65535.;u=np.c_[u[:,0],1-u[:,1]];return p,u,np.frombuffer(b,np.uint16,k,8+v*16).reshape(-1,3)
def paint(d,n,name,test,col,pad=2): # recolour the triangles whose middle passes the test
    p,u,t=game(name);m=Image.new('L',(1024,1024));g=ImageDraw.Draw(m)
    for q in t:
        if test(*p[q].mean(0)):g.polygon([tuple(x*1024) for x in u[q]],fill=255)
    m=np.asarray(m.filter(ImageFilter.MaxFilter(pad*2+1)))[...,None]/255.
    if col is not None:d[:]=d*(1-m)+np.array(col,float)*m
    n[:]=n*(1-m)+np.array([128,128,255.])*m
def bleed(name,*A): # push the edge colours out into the gaps between the pieces
    V=np.fromfile(f'sh/{name}.V',np.float32).reshape(-1,2);I=np.fromfile(f'sh/{name}.I',np.uint32).reshape(-1,3);m=Image.new('L',(1024,1024));g=ImageDraw.Draw(m)
    for q in I:g.polygon([tuple(x*1024) for x in V[q]],fill=255)
    m0=np.asarray(m.filter(ImageFilter.MinFilter(3)))>0
    for a in A:
        m=m0.copy();a[~m]=0
        for _ in range(24):
            w=np.zeros(m.shape);c=np.zeros(a.shape)
            for dy,dx in((0,1),(1,0),(0,-1),(-1,0),(1,1),(-1,-1),(1,-1),(-1,1)):r=np.roll(m,(dy,dx),(0,1));w+=r;c+=np.roll(a,(dy,dx),(0,1))*r[...,None]
            new=(~m)&(w>0);a[new]=(c[new]/w[new][:,None]);m|=new
S=lambda a,b,x:np.clip((x-a)/(b-a),0,1)
# canvas low: dye the red cloth
d,n,r=L('low','map'),L('low','nrm'),L('low','rgh');save('low',d,n,r,S(30,70,d[...,0]-np.maximum(d[...,1],d[...,2])))
# canvas high: no ankle badge, no labels, plain sole
d,n,r=L('high','map'),L('high','nrm'),L('high','rgh')
for a in(d,n):
    clone(a,(742,454,866,574),(340,800));clone(a,(578,898,662,1024),(340,790));clone(a,(56,440,120,650),(90,150))
s=d[280:350,250:940];l=s.mean(-1);med=np.asarray(Image.fromarray(s.astype(np.uint8)).filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.MaxFilter(9))).astype(float);m=S(200,140,l)[...,None]*(np.arange(70)[:,None,None]>6);d[280:350,250:940]=s*(1-m)+med*m
s=d[660:750,310:800];l=s.mean(-1);med=np.asarray(Image.fromarray(s.astype(np.uint8)).filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.MaxFilter(9))).astype(float);m=(S(200,140,l)*(np.arange(90)[:,None]<66))[...,None];d[660:750,310:800]=s*(1-m)+med*m
paint(d,n,'high',lambda x,y,z:z<-.128 and y<.045,(222,221,214));bleed('high',d,n);lum=d.mean(-1);blue=d[...,2]-d[...,0];save('high',d,n,r,S(75,45,lum)*S(-6,4,blue))
# skate: every orange or bright blue mark becomes the suede around it
d,n,r=L('skate','map'),L('skate','nrm'),L('skate','rgh');o=S(18,45,d[...,0]-d[...,2]*.9-20)*S(25,60,d.max(-1)-d.min(-1));b=S(45,80,d[...,2]-d[...,0])*S(120,160,d[...,2]);m=np.maximum(o,b);m=np.asarray(Image.fromarray((m*255).astype(np.uint8)).filter(ImageFilter.MaxFilter(15)).filter(ImageFilter.GaussianBlur(1.5)))/255.
rng=np.random.default_rng(1);base=np.array([46,48,66.])*(.85+.3*rng.random(d.shape[:2]))[...,None];d=d*(1-m[...,None])+base*m[...,None];flatn=np.array([128,128,255.]);n=n*(1-m[...,None])+flatn*m[...,None]
lum=d.mean(-1);save('skate',d,n,r,S(105,75,lum)*S(-4,6,d[...,2]-d[...,0]))
# derby
d,n,r=L('derby','map'),L('derby','nrm'),L('derby','rgh')
for a in(d,n):clone(a,(560,270,790,390),(420,560) if 0 else (430,585))
bleed('derby',d,n);save('derby',d,n,r,S(20,45,d[...,0]-d[...,2]))
# winter slipper
d,n,r=L('winter','map'),L('winter','nrm'),L('winter','rgh')
for a in(d,n):clone(a,(292,866,332,932),(400,700))
bleed('winter',d,n);save('winter',d,n,r,S(0,14,d[...,2]-d[...,0])*S(12,30,d.mean(-1)))
d,n,r=L('flip','map'),L('flip','nrm'),L('flip','rgh');paint(d,n,'flip',lambda x,y,z:abs(x)<.055 and -.125<z<-.02 and y>.018,None);save('flip',d,n,r,S(20,60,d[...,1]-d[...,0]))

# slide sandal: two sheets side by side, brand mark painted out
A=[np.asarray(Image.open(f'sh/slide.{i}.map.png').convert('RGB').resize((512,1024),Image.LANCZOS)).astype(np.float32) for i in(0,1)];A[0][800:960,400:512]=[17,17,17];d=np.concatenate(A,1);n=np.concatenate([np.asarray(Image.open(f'sh/slide.{i}.nrm.png').convert('RGB').resize((512,1024),Image.LANCZOS)).astype(np.float32) for i in(0,1)],1);r=np.concatenate([np.asarray(Image.open(f'sh/slide.{i}.rgh.png').convert('RGB').resize((128,256))).astype(np.float32) for i in(0,1)],1)
n[800:960,400:512]=[128,128,255];br=S(8,22,d[...,0]-d[...,2]);d=d*(1-br[...,None])+17*br[...,None];save('slide',d,n,r,S(60,30,d.mean(-1)))
# bare foot, painted from above: skin, warmer toes, knuckles and heel, pale nails
p,u,t=game('foot');H=np.zeros((1024,1024),np.float32)-1;order=np.argsort([p[q][:,1].mean() for q in t]);im=Image.new('F',(1024,1024),-1);g=ImageDraw.Draw(im)
for i in order:g.polygon([tuple(x*1024) for x in u[t[i]]],fill=float(p[t[i]][:,1].mean()))

rng=np.random.default_rng(3)
def nz(k):return np.asarray(Image.fromarray((rng.random((k,k))*255).astype(np.uint8)).resize((1024,1024),Image.BICUBIC)).astype(np.float32)/255-.5
d=np.zeros((1024,1024,3),np.float32)+np.array([214,166,138.]);d*=(1+.10*nz(9)+.07*nz(40)+.05*nz(200))[...,None]
yy,xx=np.mgrid[0:1024,0:1024].astype(np.float32);n=np.zeros((1024,1024,3),np.float32)+np.array([128,128,255.]);n[...,0]+=14*nz(300)+10*nz(700);n[...,1]+=14*nz(300)+10*nz(700);r=np.zeros((1024,1024,3),np.float32)+150
T=[(410,890,52,46),(511,876,28,34),(570,862,26,32),(616,832,24,30),(658,779,24,28)]
for x,y,a,b in T:
    q=((xx-x)/(a*1.5))**2+((yy-y+20)/(b*2.4))**2;k=np.exp(-q*1.2)[...,None]*.30;d=d*(1-k)+np.array([205,120,100.])*k
    for off in(-62,-74) if a>40 else(-52,-60):k=(np.exp(-((yy-y-off-.004*(xx-x)**2)/2.6)**2)*np.exp(-((xx-x)/(a*.6))**2)*.35)[...,None];d*=1-k*.6
    q=(np.abs((xx-x)/(a*.60))**2.6+np.abs((yy-y-b*.05)/(b*.62))**2.6);k=np.clip((1.05-q)*9,0,1)[...,None];rim=np.exp(-((q-1.08)/.13)**2)[...,None]
    nail=np.array([232,188,172.])*(1+.05*np.sin(xx/2.3))[...,None];tip=np.clip((yy-y-b*.38)/5,0,1)[...,None];nail=nail*(1-tip*.7)+np.array([240,226,212.])*tip*.7;d=d*(1-k)+nail*k;d*=1-rim*.28;r[...,1]=r[...,1]*(1-k[...,0])+70*k[...,0]
k=np.exp(-(((yy-120)/110)**2))[...,None]*.25;d=d*(1-k)+np.array([200,125,105.])*k
for x0 in(440,520,580,625): # tendons
    k=(np.exp(-((xx-x0+(yy-600)*(.05*(x0-520)/60))/9)**2)*np.exp(-((yy-590)/120)**2)*.07)[...,None];d*=1+k
save('foot',d,n,r,np.ones((1024,1024),np.float32))
