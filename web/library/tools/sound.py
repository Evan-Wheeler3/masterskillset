import subprocess,numpy as np
SR=32000
def rd(i,f=''): b=subprocess.run(['ffmpeg','-v','error','-i',f'snd/{i}.mp3','-ac','1','-ar',str(SR),*(['-af',f] if f else []),'-f','f32le','-'],capture_output=True).stdout;return np.frombuffer(b,'f4').copy()
def wr(a,n,br='64k'): subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(SR),'-ac','1','-i','-','-b:a',br,f'out/snd/{n}.mp3'],input=a.astype('f4').tobytes())
def loop(i,n,t0,L,f='',pk=.5):
    a=rd(i,f)[int(t0*SR):];x=int(2*SR);L=min(int(L*SR),len(a)-x);w=np.sin(np.linspace(0,np.pi/2,x));o=a[:L].copy();o[:x]=a[:x]*w+a[L:L+x]*w[::-1];o*=pk/(np.quantile(abs(o),.999)+1e-6);wr(np.clip(o,-1,1),n)
loop(343742,'water',5,36,'highpass=f=60',.45);loop(798842,'birds',2,34,'highpass=f=500',.4);loop(853607,'night',1,28,'highpass=f=150',.4)
def steps(i,n,cnt,dur,f=''):       # cut the clearest single steps, put them in one file at even spacing
    a=rd(i,f);h=int(.01*SR);e=np.sqrt(np.convolve(a*a,np.ones(h)/h,'same'))[::h];d=np.maximum(e[3:]-e[:-3],0);o=[];dd=d.copy()
    while len(o)<cnt*2 and dd.max()>0: k=int(dd.argmax());o.append((d[k],k));dd[max(0,k-int(dur*70)):k+int(dur*70)]=0
    o=sorted(k for _,k in o[:cnt]);D=int(dur*SR);out=[]
    for k in o:
        s=a[max(0,k*h-int(.03*SR)):][:D];s=np.r_[s,np.zeros(D-len(s))];w=np.ones(D);w[:200]=np.linspace(0,1,200);w[-(D//3):]=np.linspace(1,0,D//3)**2;s=s*w;out.append(s*.8/(abs(s).max()+1e-6))
    wr(np.concatenate(out),n,'96k');print(n,len(o))
steps(861369,'wade',8,.7);steps(633291,'stone',8,.45,'highpass=f=80')
