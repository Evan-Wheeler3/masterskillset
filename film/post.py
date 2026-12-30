"""Assemble: post.py FRAMES AUDIO.wav FONTDIR OUT.mp4 [t0 t1] [workers] | still: post.py FRAMES - FONTS out.png T"""
import sys,os,subprocess,numpy as np
from look import *; from timeline import T as TL,START,LEN,TOTAL,OVER
from PIL import Image,ImageDraw,ImageFont
W,H_=1920,804; FPS=24
FR,AU,FD,OUT=sys.argv[1:5]
#        ev, warm, extra
LOOK={'A1':(.15,.02),'A2':(.10,.02),'A3':(.45,.03),'A4':(.45,.03),'A5':(.45,.02),'A6':(.35,0),'A7':(.25,0),'A8':(.35,0),'A9':(.2,0),'A10':(.75,-.01),'M1':(.2,0),'M2':(.3,.02),'M3':(.4,.02),'M4':(.2,0),
 'B1':(.45,.01),'B2':(.3,-.01),'B3':(.45,-.02),'B4':(.65,-.02),'B5':(.65,-.02),'B6':(.6,-.02),'B7':(.7,0),'B8':(.2,0),'B9':(.5,-.02),'B10':(.5,0),'B11':(.25,.01),'B12':(-.1,.01),'B13':(.35,0),
 'C1':(.65,-.01),'C2':(.75,-.01),'C3':(.6,-.01),'C4':(.8,-.01),'C5':(.45,-.01),'C6':(.4,0),'C7':(.5,0),'C8':(.55,0),'C9':(.45,0),'C10':(.45,0),'C11':(.35,.03),'C12':(.7,.04)}
def E(t,a,b): x=min(1,max(0,(t-a)/(b-a))); return x*x*(3-2*x)
def font(n,s): return ImageFont.truetype(f'{FD}/{n}.ttf',s)
def text(lines,blur=0):
    """lines: (str,font,size,y,tracking) -> alpha map"""
    im=Image.new('L',(W,H_),0); d=ImageDraw.Draw(im)
    for s,f,z,y,tr in lines:
        F=font(f,z); w=sum(d.textlength(c,font=F)+tr for c in s)-tr; x=(W-w)/2
        if tr==0: d.text((x,y),s,font=F,fill=255)
        else:
            for c in s: d.text((x,y),c,font=F,fill=255); x+=d.textlength(c,font=F)+tr
    return np.asarray(im).astype('f4')/255
INK=np.array([.93,.88,.78],'f4'); C={}
def ct(k,L):
    if k not in C:
        a=text(L); C[k]=(a,cv2.GaussianBlur(a,(0,0),14))
    return C[k]
def over(y,k,L,op,ink=INK,shadow=0):
    if op<=0: return y
    a,g=ct(k,L)
    if shadow: y=y*(1-shadow*op*np.clip(g*1.6,0,1))[...,None]
    a=a[...,None]*op; y=y*(1-a)+ink*a; return y+(g[...,None]*op*.10*ink if not shadow else 0)
cache={}
def pic(n,i):
    if (n,i) not in cache:
        if len(cache)>4: cache.clear()
        ev,wm=LOOK[n]; x=load(f'{FR}/{n}/{i:04d}.exr')
        cache[(n,i)]=grade(x,ev=ev,warm=wm,grain=0)
    return cache[(n,i)]
yy,xx=np.mgrid[0:H_,0:W].astype('f4')
def spy(y,t):
    r=np.hypot(xx-W/2-14*np.sin(t*1.3),yy-H_/2-9*np.sin(t*1.7+1)); m=1-np.clip((r-355)/16,0,1); m=m*(1-.55*np.clip(r/370,0,1)**4); return y*m[...,None]+np.array([.010,.011,.014],'f4')*(1-m)[...,None]
CR=[('THE LONG LOW TIDE','fellsc',58,250,6),('for everyone who keeps a light on','felli',40,352,0)]
CR2=[('written, built, animated & scored by','felli',28,226,0),('Claude','fell',50,266,1),('modelled and rendered in Blender Cycles · score played on FluidR3 GM','fell',26,372,0),('field recordings from the freesound.org community (CC0)','fell',26,412,0),('set in IM Fell English','fell',26,452,0)]
def shotframe(n,t):
    d=LEN[n]
    if n=='K1':
        y=np.zeros((H_,W,3),'f4')+.006; y=over(y,'k1a',[('The day she sailed,','fell',54,322,1)],E(t,.9,2.1)*(1-E(t,5.0,5.9))); return over(y,'k1b',[('the tide went out after her.','fell',54,398,1)],E(t,2.4,3.6)*(1-E(t,5.0,5.9)))
    if n=='K2': y=np.zeros((H_,W,3),'f4')+.006; return over(y,'k2',[('It never came back.','fell',54,360,1)],E(t,.3,1.4)*(1-E(t,3.0,3.9)))
    if n=='KE':
        y=np.zeros((H_,W,3),'f4')+.006; y=over(y,'e1',CR,E(t,1.2,2.8)*(1-E(t,6.6,7.8))); return over(y,'e2',CR2,E(t,8.0,9.2)*(1-E(t,13.0,14.4)))
    i=min(int(t*12+1e-6),int(round(d*12))-1); y=pic(n,i)
    if n=='A10': y=spy(y,t)
    if n=='A1':
        y=over(y,'ti',[('THE LONG LOW TIDE','fellsc',92,118,16)],E(t,5.6,7.6)*(1-E(t,10.6,11.9)),np.array([1,.95,.86],'f4'),.35) if False else y
        op=E(t,6.0,8.0)*(1-E(t,11.0,12.2)); 
        if op>0:
            if 'ti' not in C:
                im=Image.new('L',(W,H_),0); q=ImageDraw.Draw(im)
                for j,(s,z) in enumerate((('The Long','%d'%96),('Low Tide','96'))): q.text((190,215+j*104),s,font=font('fell',int(z)),fill=255)
                a=np.asarray(im).astype('f4')/255; C['ti']=(a,cv2.GaussianBlur(a,(0,0),16))
            y=over(y,'ti',None,op,np.array([1,.95,.87],'f4'),.30)
        y=y*E(t,0,2.2)
    if n=='M4': y=y*(1-E(t,3.5,3.99))
    if n=='B1': y=y*E(t,0,.6)
    if n=='C12': y=y*(1-E(t,6.7,7.95))
    return y
def frame(k):
    t=k/FPS; S=[(n,s,d) for n,s,d in TL if s-1e-6<=t<s+d-1e-6]; y=shotframe(S[0][0],t-S[0][1])
    if len(S)>1: n,s,d=S[1]; y=y+(shotframe(n,t-s)-y)*E(t-s,0,OVER[n])
    r=np.random.RandomState(k); g=cv2.resize(r.randn(H_*5//6,W*5//6).astype('f4'),(W,H_),interpolation=cv2.INTER_LINEAR); l=y.mean(-1); y=y+(g*.017*(.25+1.2*np.sqrt(np.clip(l*(1-l),0,1)))*np.clip(l*30,0,1))[...,None]
    return (np.clip(y,0,1)*255+r.rand(H_,W,1)).clip(0,255).astype('u1')
def seg(a):
    k0,k1,f=a; p=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H_}','-r',str(FPS),'-i','-','-vf','scale=out_color_matrix=bt709:out_range=tv,format=yuv420p','-c:v','libx264','-preset','slow','-crf',os.environ.get('CRF','17'),'-tune','grain' if False else 'film','-threads','1','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709',f],stdin=subprocess.PIPE)
    for k in range(k0,k1): p.stdin.write(frame(k).tobytes())
    p.stdin.close(); p.wait(); return f
if __name__=='__main__':
    if AU=='-': Image.fromarray(frame(int(float(sys.argv[5])*FPS))).save(OUT); sys.exit()
    from multiprocessing import Pool
    t0,t1=(float(sys.argv[5]),float(sys.argv[6])) if len(sys.argv)>6 else (0,TOTAL); nw=int(sys.argv[7]) if len(sys.argv)>7 else 4
    a,b=int(t0*FPS),int(t1*FPS); st=240; J=[(k,min(b,k+st),f'{OUT}.{k:06d}.mp4') for k in range(a,b,st)]
    J=[j for j in J]; todo=[j for j in J if not os.path.exists(j[2]+'.ok')]
    with Pool(nw) as p:
        for f in p.imap_unordered(seg,todo): open(f+'.ok','w').close(); print(f,flush=True)
    open(OUT+'.txt','w').write(''.join(f"file '{j[2]}'\n" for j in J))
    subprocess.run(['ffmpeg','-y','-loglevel','error','-f','concat','-safe','0','-i',OUT+'.txt','-ss',str(0),'-i',AU,'-map','0:v','-map','1:a','-c:v','copy','-af',f'atrim=start={t0}:end={t1},asetpts=PTS-STARTPTS','-c:a','aac','-b:a','256k','-movflags','+faststart',OUT],check=True)
