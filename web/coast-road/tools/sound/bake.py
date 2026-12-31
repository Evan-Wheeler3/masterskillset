# Cuts, levels and loops the raw recordings into the game's sounds. Loops carry .15 s of themselves at each
# end, so the MP3 encoder's padding never reaches the loop points.
import subprocess,sys,os
import numpy as np
SR=44100;O='game/a';os.makedirs(O,exist_ok=True);PAD=int(.15*SR)
def load(i,ch=1,a=0,d=None):
    c=['ffmpeg','-v','error']+(['-ss',str(a)] if a else [])+(['-t',str(d)] if d else [])+['-i',f'snd/raw/{i}.mp3','-ac',str(ch),'-ar',str(SR),'-f','f32le','-']
    return np.frombuffer(subprocess.run(c,capture_output=True,check=True).stdout,np.float32).reshape(-1,ch).astype(np.float64)
def band(x,lo=0,hi=0):
    X=np.fft.rfft(x,axis=0);f=np.fft.rfftfreq(len(x),1/SR)[:,None];g=np.ones_like(f)
    if lo:g=g/np.sqrt(1+(lo/np.maximum(f,1e-3))**6)
    if hi:g=g/np.sqrt(1+(f/hi)**6)
    return np.fft.irfft(X*g,len(x),axis=0)
def smooth(e,n):
    p=np.pad(e,(n//2,n-n//2),mode='reflect');c=np.cumsum(p);return (c[n:]-c[:-n])[:len(e)]/n
def level(x,T=.4,k=1):
    e=np.sqrt(smooth((x**2).mean(1),int(T*SR))+1e-9);return x*((e.mean()/e)**k)[:,None]
def loop(x,F=.5):
    F=int(F*SR);N=len(x)-F;y=x[:N].copy();t=np.linspace(0,np.pi/2,F)[:,None];y[:F]=y[:F]*np.sin(t)+x[N:]*np.cos(t);return y
def fade(x,a=.004,b=.08):
    a=int(a*SR);b=int(b*SR);x=x.copy();x[:a]*=np.linspace(0,1,a)[:,None];x[-b:]*=(np.linspace(1,0,b)**2)[:,None];return x
def save(n,x,rms=None,peak=.9,q=3,lp=False):
    r=np.sqrt((x**2).mean());g=(10**(rms/20)/r) if rms else peak/np.abs(x).max();x=x*g
    m=np.abs(x).max()
    if m>.97: x=np.tanh(x*1.0)*.97/np.tanh(max(1,m)) if rms is None else np.clip(np.where(np.abs(x)>.7,np.sign(x)*(.7+.27*np.tanh((np.abs(x)-.7)/.27)),x),-.98,.98)
    if lp: x=np.concatenate([x[-PAD:],x,x[:PAD]])
    subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(SR),'-ac',str(x.shape[1]),'-i','-','-c:a','libmp3lame','-q:a',str(q),'-map_metadata','-1',f'{O}/{n}.mp3'],input=x.astype(np.float32).tobytes(),check=True)
    print(f'{n:9s} {(len(x)-2*PAD*lp)/SR:6.2f}s ch{x.shape[1]} rms {20*np.log10(np.sqrt((x**2).mean())):.1f} peak {np.abs(x).max():.2f} {os.path.getsize(f"{O}/{n}.mp3")//1000}KB')
