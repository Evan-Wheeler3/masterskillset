"""Sound design + final mix. sfx.py SFXDIR AUDDIR"""
import sys,numpy as np,soundfile as sf,math
from scipy.signal import butter,sosfilt,resample_poly,fftconvolve
from timeline import START as S,LEN,TOTAL
D,A=sys.argv[1:3]; SR=48000; N=int((TOTAL+1)*SR); BUS=np.zeros((N,2)); VERB=np.zeros((N,2)); rs=np.random.RandomState(9); C={}
def load(k):
    if k not in C:
        x,sr=sf.read(f'{D}/{k}.ogg',always_2d=True); x=x[:,:2] if x.shape[1]>1 else np.repeat(x,2,1)
        if sr!=SR: g=math.gcd(sr,SR); x=resample_poly(x,SR//g,sr//g,axis=0)
        C[k]=x
    return C[k]
def filt(x,lo=None,hi=None):
    if lo: x=sosfilt(butter(2,lo,'high',fs=SR,output='sos'),x,axis=0)
    if hi: x=sosfilt(butter(2,hi,'low',fs=SR,output='sos'),x,axis=0)
    return x
def db(v): return 10**(v/20)
def put(x,t,pan=0,verb=0.):
    i=int(t*SR); x=x*np.array([min(1,1-pan),min(1,1+pan)]); e=min(N,i+len(x)); 
    if e<=i or i<0: return
    BUS[i:e]+=x[:e-i]; VERB[i:e]+=x[:e-i]*verb
def bed(k,t0,t1,lev,fi=1.,fo=1.,lo=None,hi=None,off=0.,pan=0,verb=0,rate=1.,env=None):
    x=load(k)[int(off*SR):]; n=int((t1-t0)*SR)
    if rate!=1: ix=np.arange(0,len(x)-1,rate); x=x[ix.astype(int)]
    x=filt(x,lo,hi); f=int(1.*SR)
    while len(x)<n:   # crossfaded loop
        w=np.linspace(0,1,f)[:,None]; y=load(k)[int(off*SR):]; y=filt(y,lo,hi); x=np.concatenate([x[:-f],x[-f:]*(1-w)+y[:f]*w,y[f:]])
    x=x[:n]/np.sqrt((x[:n]**2).mean()+1e-12)*db(lev); t=np.arange(n)/SR; e=np.clip(t/max(fi,.01),0,1)*np.clip((t1-t0-t)/max(fo,.01),0,1); e=np.sin(e*np.pi/2)
    if env: e=e*np.interp(t+t0,[a for a,_ in env],[b for _,b in env])
    put(x*e[:,None],t0,pan,verb)
def one(k,t,peak,a=None,b=None,lo=None,hi=None,pan=0,verb=.12,rate=1.,fo=.08):
    """one-shot, starts at its own onset unless a given"""
    x=load(k); m=np.abs(x).max(1)
    if a is None: a=max(0,np.argmax(m>m.max()*.12)/SR-.012)
    x=x[int(a*SR):int((b if b else a+30)*SR)]
    if rate!=1: x=x[np.arange(0,len(x)-1,rate).astype(int)]
    x=filt(x,lo,hi).copy(); x*=db(peak)/(np.abs(x).max()+1e-9); q=min(len(x),int(fo*SR)); x[-q:]*=np.linspace(1,0,q)[:,None]; put(x,t,pan,verb)
def onsets(k,n,gap=.25):
    m=np.abs(load(k)).max(1); h=480; e=np.array([m[i:i+h].max() for i in range(0,len(m)-h,h)]); d=np.maximum(e-np.concatenate([[0]*3,e[:-3]]),0); r=[]
    for i in np.argsort(-d):
        if all(abs(i-j)*.01>gap for j in r) and i*.01<len(m)/SR-.4: r.append(i)
        if len(r)>=n: break
    return [max(0,i*.01-.015) for i in sorted(r)]
STEPS=[('run_2',o) for o in onsets('run_2',8)]
def step(t,peak,pan=0,hi=2600,verb=.1):
    k,o=STEPS[rs.randint(len(STEPS))]; one(k,t,peak+rs.uniform(-2,1),o,o+.30,hi=hi,pan=pan,verb=verb,rate=rs.uniform(.92,1.08))
def noise(t0,t1,peak,f0,f1,pan0=0,pan1=0,pk=.5):
    n=int((t1-t0)*SR); x=rs.randn(n); u=np.linspace(0,1,n); y=np.zeros(n); lp=0; b=0
    fc=f0+(f1-f0)*np.sin(u*np.pi); a=1-np.exp(-2*np.pi*fc/SR); B=512
    from scipy.signal import lfilter
    zi=np.zeros(1); zi2=np.zeros(1)
    for i in range(0,n,B): q=a[i]; s,zi=lfilter([q],[1,q-1],x[i:i+B],zi=zi); s,zi2=lfilter([q],[1,q-1],s,zi=zi2); y[i:i+B]=s
    e=np.where(u<pk,(u/pk),(1-u)/(1-pk))**1.7; y=y*e; y*=db(peak)/np.abs(y).max(); p=pan0+(pan1-pan0)*u; put(np.stack([y*np.clip(1-p,0,1),y*np.clip(1+p,0,1)],1),t0,0,.15)
def boom(t,peak,f=46,d=2.2):
    n=int(d*SR); q=np.arange(n)/SR; y=np.sin(2*np.pi*(f*q+18*(1-np.exp(-q*14))/14))*np.exp(-q*2.4)*(1-np.exp(-q*300)); put(np.repeat((y*db(peak))[:,None],2,1),t,0,.2)
s=S
# ---- beds
bed('wind_0',0,s['A3']+.3,-33,3,.8); bed('windlow_1',2,s['A3'],-41,3,1,off=20)
for a in ('A3','M2','B1','B7'): bed('windlow_1',s[a],s[a]+LEN[a],-47,.2,.2,hi=700,off=rs.uniform(0,40))
bed('windlow_1',s['A4'],s['A6'],-47,.2,.2,hi=700)
bed('fire_2',s['A3'],s['A6'],-45,.2,.3,lo=200); bed('fire_2',s['B1'],s['B2'],-49,.2,.2,lo=200); bed('fire_2',s['B7'],s['B8'],-44,.1,.1,lo=200,off=20); bed('fire_2',s['M2'],s['M4'],-48,.1,.1)
bed('wind_0',s['A6'],s['A7'],-34,.2,.2,off=8); bed('wind_0',s['A7'],s['A8'],-41,.1,.1,hi=1500); bed('wind_0',s['A8'],s['M2'],-33,.2,.3,off=4); bed('windlow_1',s['A8'],s['M1'],-42,1,1,off=60)
bed('wind_0',s['B2'],s['B3'],-41,.1,.1,hi=1500); bed('wind_0',s['B3'],s['B7'],-34,.4,.1,off=3); bed('windlow_1',s['B3'],s['B7'],-37,2,.2,off=30)
bed('wind_0',s['B8'],s['B10'],-39,.1,.1,off=15); bed('wind_0',s['B11'],s['B13'],-43,.3,.1,hi=1500); bed('windlow_1',s['B10'],s['B11'],-46,.4,.4,hi=700); bed('wind_0',s['B13'],s['C2'],-31,.1,1,off=10)
# ---- Act I
for i in range(7): step(s['A2']+.2+i*.62,-23,.0,verb=.03)
one('creak_1',s['A2']+5.2,-30,a=2,b=4.5,pan=.3)
one('chalk_2',s['A3']+1.97,-19,b=None if False else .9+.35,a=.55,hi=6000,pan=-.1); one('cloth_1',s['A3']+4.6,-36,a=0,b=.6)
one('knock_0',s['A4']+2.0,-31,b=None,rate=1.6,hi=1800); one('creak_0',s['A4']+2.2,-36,a=.6,b=2.2,rate=1.5)
one('creak_0',s['A5']+.1,-28,a=.5,b=1.6,rate=2.1); bed('pour_1',s['A5']+.45,s['A5']+3.05,-33,.05,.4,off=.6); 
for t in (3.88,4.58): one('drip_0',s['A5']+t+.05,-24,verb=.3)
for i in range(6): step(s['A6']+.35+i*.85,-29+i*-.6,verb=.45,hi=1500); step(s['A6']+.75+i*.85,-31-i*.6,verb=.45,hi=1500)
bed('pour_1',s['A7']+1.25,s['A7']+2.8,-35,.05,.3,off=1.); one('match_0',s['A7']+3.85,-20,verb=.2); one('whoosh_1',s['A7']+5.15,-17,lo=60,verb=.3); one('extinguish_0',s['A7']+5.2,-34,hi=5000)
bed('fire_1',s['A7']+5.3,s['A8'],-37,1.,.2,lo=120); bed('clock_0',s['A7']+6.8,s['A8'],-42,.6,.2,hi=2500,verb=.2)
bed('clock_0',s['A9'],s['A10'],-46,.1,.1,hi=1800,off=2); bed('fire_1',s['A9'],s['A10'],-43,.1,.1)
for t,a,b in ((s['A8']+.6,-.6,.6),(s['A8']+4.6,.6,-.6),(s['A10']+.8,-.7,.7)): noise(t,t+2.8,-26,90,420,a,b)
one('chair_0',s['A9']+3.4,-40,b=.5,hi=3000)
# ---- montage ticks
for i in range(42): one('knock_1' if i%3 else 'knock_0',s['M1']+i*.33,-37 if i%3 else -32,b=None if i%3==0 else .75,hi=2600,rate=1.8 if i%3 else 1.2,pan=(-.3,.0,.3)[i%3])
for i in range(12): one('chalk_2',s['M2']+.05+i*.29,-27,a=.55+rs.uniform(0,1.5),b=.55+1.5+.2,hi=6000) if False else one('chalk_2',s['M2']+.05+i*.29,-28,a=.6,b=.8,hi=6000,pan=-.3+i*.05)
for i in range(4): one('drip_0',s['M3']+.35+i*.7,-26,verb=.35); one('whoosh_1',s['M4']+.02+i,-30-i*2,hi=1500,b=1.)
# ---- Act II
for t in (.7,1.05,3.2): one('knock_1',s['B1']+t,-19,b=.52,hi=1500,verb=.35,rate=.8)
one('creak_0',s['B1']+1.45,-28,a=.5,b=1.5,rate=2.1); one('drip_0',s['B1']+2.92,-15,verb=.6); one('cloth_1',s['B1']+3.8,-34,a=0,b=.7)
bed('fire_1',s['B2'],s['B2']+6.3,-39,.1,1.6,lo=150); bed('clock_0',s['B2'],s['B2']+5.4,-46,.1,3,hi=1500); one('extinguish_1',s['B2']+6.25,-31,b=2.2,hi=4200,fo=1.6)
noise(s['B3']+.6,s['B3']+3.0,-34,70,240); boom(s['B3']+2.1,-24,41,2.8)
for t in (s['B4']+4.2,s['B4']+5.9,s['B5']+1,s['B5']+3.1,s['B5']+5.2,s['B6']+.1,s['C1']+.5): one('bellb_1',t,-41,hi=2400,verb=.9,rate=.75)
for i in range(4): step(s['B6']+2.7+i*.28,-24-i*2,pan=.2+i*.1)
for i in range(7): step(s['B7']+.05+i*.225,-18,pan=.5-i*.09,verb=.2)
one('chair_0',s['B7']+1.75,-24,a=.15,b=.75,hi=2200); one('wood_0',s['B7']+2.35,-21,hi=2500); one('cloth_1',s['B7']+2.2,-28,a=0,b=.6)
for i in range(8): step(s['B7']+2.85+i*.21,-18-i*.8,pan=.05+i*.09,verb=.2)
bed('fire_1',s['B8'],s['B9'],-33,.1,.1,lo=120); bed('fire_0',s['B8'],s['B9'],-38,.5,.3,env=[(s['B8'],.4),(s['B8']+3,1.2),(s['B9'],.3)])
for i in range(5): one('wood_0',s['B8']+.33+i*.85,-19-i%2*2,hi=3500,rate=1.0+.09*i,pan=.1); one('whoosh_1',s['B8']+.42+i*.85,-29+i,hi=2200,b=1.4)
one('extinguish_1',s['B9']+1.0,-44,b=1.5,hi=1500)
for i in range(4): step(s['B10']+.3+i*.52,-26-i,verb=.25)
one('creak_0',s['B10']+4.9,-36,a=.6,b=2.,rate=1.5); one('knock_0',s['B10']+6.65,-32,rate=1.7,hi=2000); one('cloth_1',s['B10']+6.7,-36,a=0,b=.7)
bed('fire_1',s['B11'],s['B12'],-39,.3,.1,lo=120); one('wood_0',s['B11']+7.05,-24,hi=2600,rate=1.25); one('cloth_1',s['B11']+5.4,-36,a=0,b=.7)
bed('fire_1',s['B12'],s['B13'],-32,.1,.05); bed('fire_0',s['B12'],s['B13']+.1,-30,1,.05,env=[(s['B12'],.1),(s['B12']+2,.4),(s['B13'],1.6)]); one('whoosh_1',s['B12']+.5,-23,hi=3000); one('whoosh_1',s['B12']+2.4,-19,hi=3500,rate=.85); one('whoosh_0',s['B12']+4.2,-16,b=1.4,hi=3500)
one('whoosh_1',s['B13']+.12,-10,lo=40,rate=.7,verb=.4); boom(s['B13']+.25,-10,44,3.4); noise(s['B13'],s['B13']+5.6,-19,120,700,-.7,.6,pk=.15); bed('fire_0',s['B13'],s['C1'],-37,.05,2)
# ---- Act III
bed('rumble_0',s['C1']+.6,s['C3']+1,-27,4.5,4,off=6); bed('trickle_0',s['C1']+1.5,s['C2'],-37,5,.2,hi=1400)
bed('trickle_0',s['C2'],s['C3'],-28,.1,.3,env=[(s['C2'],.18),(s['C2']+3,.6),(s['C2']+6,1.3),(s['C3'],1.)]); one('surge_1',s['C2']+4.3,-14,a=2.2,b=9,fo=3,verb=.2); bed('lap_1',s['C2']+3,s['C3'],-29,2,.2)
bed('waves_0',s['C3'],s['C4']+.2,-27,.2,.3); one('creak_0',s['C3']+2.6,-15,a=0,b=6.7,rate=.62,pan=-.2,verb=.5); one('creak_1',s['C3']+3.4,-21,a=5,b=10,rate=.7,verb=.4); one('surge_1',s['C3']+4.6,-17,a=2.2,b=9,fo=3,rate=.9,pan=.2); boom(s['C3']+5.9,-22,38,2.5)
bed('lap_1',s['C4'],s['C5'],-28,.1,.3); one('bell_0',s['C4']+1.6,-13,a=9,b=16.5,fo=2.5,pan=.35,verb=.3); one('thud_1',s['C4']+1.5,-26,a=0,b=1.,hi=2500,pan=.3)
bed('waves_1',s['C5'],s['C6'],-33,.3,.2,hi=3500); bed('fire_1',s['C5'],s['C6'],-42,.2,.2)
bed('lap_0',s['C6'],s['C7'],-31,.2,.3); one('creak_1',s['C6']+1.2,-27,a=8,b=12,pan=-.2); one('creak_1',s['C6']+6.4,-29,a=14,b=18,pan=-.1); noise(s['C6']+5,s['C6']+11,-27,100,460,-.2,.7)
bed('lap_1',s['C7'],s['C9'],-31,.2,.3); 
for i in range(20): step(s['C7']+.1+i*.255,-29+i*.55,pan=-.2+i*.02,verb=.08)
for i in range(6): one('chair_0',s['C7']+.4+i*.8,-42+i,a=.2,b=.42,rate=1.9,lo=900)
one('creak_1',s['C8']+3.6,-26,a=8,b=11,pan=.2); one('knock_0',s['C8']+6.3,-20,rate=.7,hi=900,pan=.25,verb=.2); one('creak_0',s['C8']+6.5,-30,a=.5,b=2,rate=1.1,pan=.25)
bed('lap_1',s['C9'],s['C11']+1.5,-36,.3,1.5,off=12)
for i in range(4): step(s['C9']+.65+i*.5,-25,pan=.25-i*.05)
one('cloth_1',s['C9']+5.9,-33,a=0,b=.7); one('cloth_1',s['C10']+.4,-29,a=0,b=.7); one('cloth_1',s['C10']+1.1,-32,a=0,b=.7,rate=.9)
bed('waves_2',s['C11'],s['C12']+.2,-31,1.5,.4); bed('gull_0',s['C11'],s['C12']+LEN['C12'],-39,2,2)
bed('waves_2',s['C12'],TOTAL-1.5,-41,.2,6,off=20,hi=2200)
for i in range(9): one('chalk_2',s['C12']+.3+i*.40,-31+(i%3),a=(.55,1.4,2.6)[i%3],b=(.75,1.62,2.85)[i%3],hi=6000)
one('bell_0',TOTAL-6.4,-36,a=9,b=14,fo=2,hi=2500,verb=.7)
# ---- verb + mix
T=int(2.2*SR); t=np.arange(T)/SR; ir=np.stack([np.random.RandomState(q).randn(T) for q in(5,6)],1)*np.exp(-t*3.2)[:,None]; ir=sosfilt(butter(2,[200,5000],'band',fs=SR,output='sos'),ir,axis=0); ir/=np.sqrt((ir**2).sum(0))
fx=BUS+np.stack([fftconvolve(VERB[:,c],ir[:,c])[:N] for c in(0,1)],1)*.8
mu,_=sf.read(f'{A}/music.wav'); mu=np.concatenate([mu,np.zeros((max(0,N-len(mu)),2))])[:N]
def env(x,w): h=int(w*SR); c=np.cumsum(np.concatenate([[0],(x**2).mean(1)])); i=np.arange(N); a=np.clip(i-h,0,N);b=np.clip(i+h,0,N); return np.sqrt((c[b]-c[a])/(b-a)+1e-12)
lv=20*np.log10(env(mu,1.2)+1e-6); tgt=np.where(lv>-30,-30+(lv+30)*.62,-30+(lv+30)*.55); g=np.clip(tgt-lv,-12,14); g=np.where(lv<-75,0,g); k=int(.5*SR); g=np.convolve(np.pad(g[::48],(500,500),'edge'),np.ones(1001)/1001,'valid'); g=np.interp(np.arange(N),np.arange(len(g))*48,g)
mu=mu*db(1)*10**(g/20)[:,None]
mix=mu*db(1.5)+fx*db(2.); pk=np.abs(mix).max(1); 
# look-ahead limiter after makeup
mix*=db(5.); pk=np.abs(mix).max(1); from scipy.ndimage import maximum_filter1d,uniform_filter1d
G=np.minimum(1,.80/np.maximum(maximum_filter1d(pk,int(.115*SR)),1e-6)); G=np.minimum(uniform_filter1d(G,int(.10*SR)),1); mix*=G[:,None]; mix=np.tanh(mix*1.02)/1.02 if False else np.clip(mix,-.96,.96)
e=np.clip((TOTAL-np.arange(N)/SR)/1.2,0,1)[:,None]; mix*=e; mix=mix[:int(TOTAL*SR)]; sf.write(f'{A}/mix.wav',mix,SR,subtype='PCM_24'); sf.write(f'{A}/fx.wav',np.clip(fx,-1,1),SR); sf.write(f'{A}/mus2.wav',np.clip(mu,-1,1),SR)
r=lambda x:[round(20*math.log10(1e-6+np.sqrt((x[i*SR:(i+10)*SR]**2).mean()))) for i in range(0,int(TOTAL),10)]
print('mix',r(mix));print('mus',r(mu));print('fx ',r(fx))
