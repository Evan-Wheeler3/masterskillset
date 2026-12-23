#!/usr/bin/env python3
"""Film finish: haze, bloom, anamorphic streak, tone curve, grain. grade.py in.exr depth.exr out.png"""
import sys,bpy,numpy as np
from PIL import Image
def load(p):
    i=bpy.data.images.load(p); i.colorspace_settings.name='Non-Color'; w,h=i.size; b=np.empty(w*h*4,'f4'); i.pixels.foreach_get(b); return b.reshape(h,w,4)[::-1,:,:3].copy()
import os
a,z=load(os.path.abspath(sys.argv[1])),load(os.path.abspath(sys.argv[2])); H,W,_=a.shape; s=W/2560
def gauss(im,sx,sy):                                # FFT blur, mirrored horizontally padded
    py,px=int(min(H,3*sy)),int(min(W,3*sx)); q=np.pad(im,((py,py),(px,px),(0,0))); h,w=q.shape[:2]
    fy,fx=np.fft.fftfreq(h)[:,None],np.fft.rfftfreq(w)[None]; k=np.exp(-2*np.pi**2*((fy*sy)**2+(fx*sx)**2))[...,None]
    return np.fft.irfft2(np.fft.rfft2(q,axes=(0,1))*k,s=(h,w),axes=(0,1))[py:py+H,px:px+W].clip(0).astype('f4')
L=a@np.array([.2126,.7152,.0722],'f4')
# where the sun is
m=(L>300)&(z[...,1]<.02); yy,xx=np.mgrid[:H,:W]
if m.any(): sy,sx=yy[m].mean(),xx[m].mean()
else: sy,sx=H*.4,W*.76
print('sun',sx/W,sy/H,m.sum())
d=np.hypot(xx-sx,yy-sy)/W
# dust haze: grows with distance, warm near the sun, cool away from it
hz=z[...,0]
near=np.exp(-d/.16)[...,None]
air=np.array([.018,.027,.045],'f4')*(1-near)+np.array([.21,.14,.092],'f4')*near
a=a*(1-hz[...,None]*.75)+air*hz[...,None]
# glow of levitated dust hugging the horizon
hy=np.exp(-np.clip(sy-yy,0,None)/(H*.13))*np.exp(-d/.20); a+=(hy*(1-z[...,1]))[...,None]*np.array([.15,.085,.045],'f4')
c=np.minimum(a,140.); hi=np.clip(c-1.0,0,None)
bl=sum(w*gauss(hi,r*s,r*s) for r,w in((4,.10),(14,.07),(45,.05),(140,.045),(420,.05)))
st=np.clip(c-25,0,None)*np.exp(-(d/.03)**2)[...,None]; streak=gauss(st,300*s,1.6*s)*np.array([.35,.62,1.0],'f4')*.09+gauss(st,90*s,1.1*s)*np.array([.9,.85,.8],'f4')*.06
rng=0; x=np.minimum(a,60)+bl+streak
r2=((xx/W-.5)**2+((yy/H-.5)*H/W)**2)[...,None]; x=x*(1-.95*r2)
x*=float(sys.argv[4]) if len(sys.argv)>4 else 1.25
# filmic curve on luminance-preserving mix
def aces(v): return np.clip(v*(2.51*v+.03)/(v*(2.43*v+.59)+.14),0,1)
desat=x.mean(-1,keepdims=True); k=np.clip(np.log2(np.maximum(x.max(-1,keepdims=True),1e-4))/6,0,.75); x=x*(1-k)+desat*k
y=aces(x*.8)
# teal shadows, warm highlights
l=y.mean(-1,keepdims=True); y=y+(1-l)**3*np.array([-.004,.004,.013],'f4')+l*(1-l)*np.array([.035,.004,-.03],'f4')
y=np.where(y<=.0031308,12.92*y.clip(0),1.055*np.clip(y,1e-6,1)**(1/2.4)-.055)
g=np.random.default_rng(1).normal(0,1,(H,W,1)).astype('f4'); g=.6*g+.6*gauss(np.abs(g)*0+g+3,.8*max(s,.4),.8*max(s,.4))-1.8; y=y+g*.006*(1-.6*l)
Image.fromarray((y.clip(0,1)*255+.5).astype('u1')).save(sys.argv[3])
