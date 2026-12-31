import numpy as np,json,sys
from PIL import Image
n=sys.argv[1];ex=float(sys.argv[2]) if len(sys.argv)>2 else 1.0
w,h=json.load(open(n+'.json'));a=np.fromfile(n+'.f32',np.float32).reshape(h,w,4)[::-1,:,:3].copy();a=np.nan_to_num(a,nan=0,posinf=40)
def blur(x,s):
    f=np.exp(-2*(np.pi*s)**2*(np.fft.fftfreq(h)[:,None]**2+np.fft.rfftfreq(w)[None]**2))[...,None]
    return np.fft.irfft2(np.fft.rfft2(x,axes=(0,1))*f,s=(h,w),axes=(0,1))
k=w/1920;hi=np.minimum(np.maximum(a-.9,0),14);bl=sum(blur(hi,s*k)*c for s,c in[(3,.10),(11,.07),(38,.05),(110,.035)])
a=a+bl+.045*(blur(a,16*k)-a);a=np.maximum(a,0)*ex
# slight barrel + chromatic aberration, like a small action camera
yy,xx=np.mgrid[0:h,0:w].astype(np.float32);u=(xx-w/2)/(w/2);v=(yy-h/2)/(w/2);r2=u*u+v*v
def samp(ch,g):
    s=(1+.055*r2+g*r2)/(1+.055*1.316+.0012);X=np.clip(u*s*w/2+w/2,0,w-1.01);Y=np.clip(v*s*w/2+h/2,0,h-1.01);i=X.astype(int);j=Y.astype(int);f=X-i;t=Y-j
    return (ch[j,i]*(1-f)+ch[j,i+1]*f)*(1-t)+(ch[j+1,i]*(1-f)+ch[j+1,i+1]*f)*t
a=np.stack([samp(a[...,0],.0011),samp(a[...,1],0),samp(a[...,2],-.0011)],-1);a*=(1-.30*np.clip(r2,0,1.3)**1.5)[...,None]
# filmic (ACES fit)
M=np.array([[.59719,.35458,.04823],[.076,.90834,.01566],[.0284,.13383,.83777]]);O=np.array([[1.60475,-.53108,-.07367],[-.10208,1.10813,-.00605],[-.00327,-.07276,1.07602]])
x=a@M.T;x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.4329510)+.238081);x=np.clip(x@O.T,0,1)
l=x@np.array([.3,.59,.11]);x=l[...,None]+(x-l[...,None])*.92
x=np.clip(x,0,1)**(1/2.2);x=x+(np.array([-.006,.001,.012])*(1-l[...,None])+np.array([.012,.004,-.010])*l[...,None])
x=x+.22*(x-blur(x,1.0*k));rng=np.random.default_rng(1);g=blur(rng.normal(size=(h,w,1)),.55)*.021;x=x+g*(1-.5*l[...,None])
Image.fromarray((np.clip(x,0,1)*255+.5).astype(np.uint8)).save(n+'.png')
