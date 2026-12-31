import sys,subprocess,os;sys.path.insert(0,'../src/bpylib')
import numpy as np
O=sys.argv[1];SR=44100
def L(n): return np.frombuffer(subprocess.run(['ffmpeg','-v','quiet','-i',f'snd/{n}.mp3','-f','f32le','-ac','1','-ar',str(SR),'-'],capture_output=True).stdout,np.float32)
def sv(name,a,br,rms=None):
    a=a.copy();a=a/np.abs(a).max()*.9 if rms is None else np.clip(a/np.sqrt((a**2).mean())*rms,-1,1);subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ac','1','-ar',str(SR),'-i','-','-b:a',br,f'{O}/{name}.mp3'],input=a.astype(np.float32).tobytes())
def cut(a,t0,t1,fo=.08):
    a=a[int(t0*SR):int(t1*SR)].copy();k=min(len(a),int(fo*SR));a[-k:]*=np.linspace(1,0,k);return a
def on(a,th=.08): return max(0,int(np.argmax(np.abs(a)>th*np.abs(a).max()))-60)
S=dict(gun=('415912',0,.9),gun2=('427592',0,.8),whiz=('789222',0,.7),case=('773855',0,.6),glass=('221528',0,1.6),glassbig=('536763',0,2.4),whoosh=('877977',0,1.6),explode=('186932',0,3.4),boom=('482993',0,2.6),punch=('348242',0,.5),punch2=('94778',0,.45),impact=('177242',0,3.2),fall=('514299',0,.9),step=('118984',0,1.4))
for k,(n,a,b) in S.items(): x=L(n);x=x[on(x):];sv(k,cut(x,a,b),'72k')
def loop(name,n,t0,ln,br,rms,start=0):
    x=L(n)[int(t0*SR):];m=int(ln*SR);x=x[:m];x=np.concatenate([x[-int(.1*SR):],x,x[:int(.15*SR)]]);sv(name,x,br,rms)
b=60/140
loop('drums','202537',0,16*b,'112k',.14);loop('synth','104109',0,32*b,'80k',.13)
o=L('387222')[int(8*SR):int(8*SR)+int(38*SR)];k=int(2*SR);o2=o[:-k].copy();o2[:k]=o2[:k]*np.linspace(0,1,k)+o[-k:]*np.linspace(1,0,k);m=len(o2);sv('strings',np.concatenate([o2[-int(.1*SR):],o2,o2[:int(.15*SR)]]),'80k',.13);print('strings',m/SR)
h=L('345084')[int(6*SR):int(12*SR)];k=int(1*SR);h2=h[:-k].copy();h2[:k]=h2[:k]*np.linspace(0,1,k)+h[-k:]*np.linspace(1,0,k);print('heli',len(h2)/SR);sv('heli',np.concatenate([h2[-int(.1*SR):],h2,h2[:int(.15*SR)]]),'72k',.16)
