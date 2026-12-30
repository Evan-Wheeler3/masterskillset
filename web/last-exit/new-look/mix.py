import sys;sys.path.insert(0,'../src/bpylib')
import numpy as np,subprocess
SR=44100;N=int(SR*(200/12+1.2));M=np.zeros((N,2),np.float32)
def L(n): return np.frombuffer(subprocess.run(['ffmpeg','-v','quiet','-i',f'snd/{n}.mp3','-f','f32le','-ac','2','-ar',str(SR),'-'],capture_output=True).stdout,np.float32).reshape(-1,2)
def sp(a,r): i=np.arange(0,len(a)-1,r);k=i.astype(int);f=(i-k)[:,None];return (a[k]*(1-f)+a[k+1]*f).astype(np.float32)
def lp(a,c):
    F=np.fft.rfft(a,axis=0);f=np.fft.rfftfreq(len(a),1/SR);return np.fft.irfft(F/np.sqrt(1+(f/c)**4)[:,None],len(a),axis=0).astype(np.float32)
def put(a,t,g=1,fi=0,fo=.02):
    a=a.copy()*g;n=int(fo*SR);a[-n:]*=np.linspace(1,0,n)[:,None]
    if fi: m=int(fi*SR);a[:m]*=np.linspace(0,1,m)[:,None]
    i=int(t*SR);e=min(N,i+len(a));M[i:e]+=a[:e-i]
nz=lambda a:a/np.abs(a).max()
gun,gun2,heli,whiz,cas,glass,who,step,syn=[nz(L(x)) for x in ['415912','427592','345084','789222','773855','221528','877977','118984','104109']]
f=lambda n:n/12
put(lp(heli[int(4*SR):int(4*SR)+N],900),0,.30,1.0,1.0)
put(step[:int(2.6*SR)],.05,.45,.1,.2)
# music: filtered under the talk, open for the fight, slowed with time
put(lp(syn[:int(SR*f(76))],420),0,.42,1.5,.05); put(syn[int(SR*.0):int(SR*f(9))],f(76),.36)
put(lp(sp(syn,.5),700)[:int(SR*f(74))],f(85),.40,.05,.2); put(np.tile(syn,(1,1))[:int(SR*3.9)],f(159),.36,.02,1.0)
for i in (77,80,83): put(gun,f(i),.75)
put(sp(glass,.8),f(84),.5); put(sp(who,.8),f(84),.7,.1,.5)
for k in range(0,48,16): put(lp(sp(gun,.42),2600),f(85+k),.75); put(lp(sp(gun2,.45),2600),f(93+k),.55)
for k in (4,24,42): put(lp(sp(gun2,.4),1100),f(85+k),.30)
for t,g in ((86,.5),(98,.6),(108,.5),(121,.6),(137,.5),(148,.5)): put(sp(whiz,.38),f(t),g)
for t in (95,104,113,126): put(sp(cas,.55),f(t),.30)
r=np.random.default_rng(1);n=int(SR*f(26));tt=np.arange(n)/SR;h=(np.sin(2*np.pi*55*tt)+.6*np.sin(2*np.pi*82.5*tt)+.25*np.sin(2*np.pi*880*tt)*(np.sin(2*np.pi*13*tt)>.6))*.16;put(np.stack([h,h],1).astype(np.float32),f(133),.8,.05,.1)
for t in (.55,.85,1.05,1.65,1.95,2.1): put(gun,f(159)+t,.6); put(cas,f(159)+t+.35,.22)
for t in (.25,1.3): put(gun2,f(159)+t,.4)
M=np.tanh(M*1.05)*.92;M.tofile('mix.f32');print(np.abs(M).max(),np.sqrt((M**2).mean()))
