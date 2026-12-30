"""Grade: exposure -> bloom -> AgX-style tonemap -> colour grade -> vignette/grain."""
import numpy as np, os
os.environ['OPENCV_IO_ENABLE_OPENEXR']='1'
import cv2
cv2.setNumThreads(1)
A=np.array([[.842479062253094,.0784335999999992,.0792237451477643],[.0423282422610123,.878468636469772,.0791661274605434],[.0423756549057051,.0784336,.879142973793104]],'f4')
B=np.array([[1.19687900512017,-.0980208811401368,-.0990297440797205],[-.0528968517574562,1.15190312990417,-.0989611768448433],[-.0529716355144438,-.0980434501171241,1.15107367264116]],'f4')
def agx(x,sat=1.18,pw=1.12):
    x=np.maximum(x,0)@A.T; x=np.clip((np.log2(np.maximum(x,1e-10))+12.47393)/16.5,0,1)
    x2=x*x;x4=x2*x2; x=15.5*x4*x2-40.14*x4*x+31.96*x4-6.868*x2*x+.4298*x2+.1191*x-.00232
    x=np.maximum(x,0)**pw; l=(x@np.array([.2126,.7152,.0722],'f4'))[...,None]; x=l+(x-l)*sat; return np.clip(x@B.T,0,1)
import OpenEXR
def load(p):
    with OpenEXR.File(p) as f: c=f.channels(); return (c["RGB"].pixels if "RGB" in c else np.stack([c[k].pixels for k in "RGB"],-1)).astype("f4")
def grade(x,W=1920,HH=804,ev=0.,bloom=.10,seed=0,grain=.012,warm=0.,sat=1.18,vig=.28,lift=(0,0,0)):
    x=np.nan_to_num(np.clip(x,0,200))*2.**ev; h,w=x.shape[:2]; b=np.zeros_like(x); s=np.minimum(x,18)
    lum=s.max(-1,keepdims=True); s=s*np.clip((lum-.55)/1.2,0,1); lo=cv2.resize(s,(w//2,h//2),interpolation=cv2.INTER_AREA); acc=0
    for sg,k in ((3,.45),(10,.32),(32,.23)): acc=acc+k*cv2.GaussianBlur(lo,(0,0),sg)
    x=x+bloom*2.2*cv2.resize(acc,(w,h),interpolation=cv2.INTER_LINEAR)
    if (w,h)!=(W,HH):
        l=np.log1p(x*8); l=cv2.resize(l,(W,HH),interpolation=cv2.INTER_CUBIC); bl=cv2.GaussianBlur(l,(0,0),1.3); l=l+.55*np.clip(l-bl,-.12,.12); x=np.maximum(np.expm1(l)/8,0)
    yy,xx=np.mgrid[-1:1:HH*1j,-1:1:W*1j].astype('f4'); x=x*(1-vig*np.clip((xx*xx*.75+yy*yy*.55),0,1.4)**1.5)[...,None]
    if warm: x=x*np.array([1+warm,1,1-warm],'f4')
    y=agx(x,sat); y=y+np.array(lift,'f4')*(1-y)**3
    if grain:
        r=np.random.RandomState(seed); g=cv2.GaussianBlur(r.randn(HH,W).astype('f4'),(0,0),.8)*1.6; l=y.mean(-1); y=y+(g*grain*(.35+1.3*np.sqrt(np.clip(l*(1-l),0,1))))[...,None]
    return np.clip(y,0,1)
