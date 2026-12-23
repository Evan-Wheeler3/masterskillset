# Cuts and mixes the game's sounds. Needs ffmpeg, numpy and scipy, and the Freesound recordings saved as <folder>/<id>.mp3: python3 sounds.py <folder>
# The ids are the numbers in the calls below, and in site/about.html, which must credit each one that asks for it
import os,sys,subprocess,numpy as np
from scipy.signal import butter,sosfilt,resample_poly
def load(p,sr=44100): return np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',p,'-ac','1','-ar',str(sr),'-f','f32le','-'],capture_output=True).stdout,np.float32)
D=sys.argv[1].rstrip('/')+'/'; OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'sounds')+'/'; SR=44100
def cut(i,a,b,fi=.002,fo=.05,hp=0,lp=0,rate=1):
    x=load(D+i+'.mp3')[int(a*SR):int(b*SR)].astype(float).copy()
    if hp: x=sosfilt(butter(3,hp,'high',fs=SR,output='sos'),x)
    if lp: x=sosfilt(butter(3,lp,'low',fs=SR,output='sos'),x)
    if rate!=1: x=np.interp(np.arange(0,len(x)-1,rate),np.arange(len(x)),x)
    n=int(fi*SR); x[:n]*=np.linspace(0,1,n); n=min(len(x),int(fo*SR)); x[-n:]*=np.linspace(1,0,n)**2; return x/np.abs(x).max()
def mix(L,*p):
    o=np.zeros(int(L*SR))
    for at,g,x in p: i=int(at*SR); k=min(len(x),len(o)-i); o[i:i+k]+=g*x[:k]
    return o
def soft(x,d=1.3): return np.tanh(x*d)/np.tanh(d)
def save(n,x,peak=.9,rate='96k'):
    x=x/np.abs(x).max()*peak; subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(SR),'-ac','1','-i','-','-ac','1','-b:a',rate,'-map_metadata','-1',OUT+n+'.mp3'],input=x.astype(np.float32).tobytes(),check=True)
# The rip: air rushing, then the snap off the fingers, then the disc leaving
swish=cut('428337',.02,.24,.05,.05,hp=300); snap=cut('596477',6.425,6.62,.001,.13,hp=280); crack=cut('679391',.375,.55,.001,.12,hp=900); wand=cut('607849',0,.1,.002,.06,hp=600); leave=cut('607858',.02,.24,.02,.18,hp=600)
top=lambda x:np.abs(x).argmax()/SR; T=.045   # every layer peaks at this moment, so they are heard as one snap
save('throw',soft(mix(.5,(T-top(snap),1,snap),(T-top(crack),.45,crack),(max(0,T-top(wand)),.25,wand),(T+.012,.2,leave),(T+.01,.1,swish[::-1].copy())),1.5),.95,'128k')
# The chains, from a real disc golf basket: one clean hit and all of its ring
hit=cut('278877',1.655,4.66,.001,.9,hp=90); hit2=cut('278877',4.70,8.6,.001,1.4,hp=90); plate=cut('51738',.085,.22,.001,.06); tray=cut('336000',.02,.4,.001,.36,hp=350)
thump=cut('788259',.06,.3,.001,.15,lp=900)
save('ace',soft(mix(4.6,(0,1,hit),(0,.3,thump),(0,.2,plate),(.42,.55,hit2[:int(3.8*SR)]),(.62,.32,plate),(.625,.16,tray),(.78,.12,plate)),1.1),.95,'128k')
save('chains',soft(mix(1.7,(0,1,hit[:int(1.7*SR)]*np.linspace(1,0,int(1.7*SR))**1.5),(0,.25,plate),(0,.2,thump)),1.1),.85,'112k')
# Plastic on metal: the band is a wide sheet, the tray is wire, the pole is a pipe
sheet=cut('340568',.05,.33,.001,.2)
save('band',soft(mix(1.3,(0,1,sheet),(0,.7,plate),(0,.3,cut('406557',0,1.2,.0005,.8)),(.03,.2,hit[:int(1.2*SR)]*np.linspace(1,0,int(1.2*SR))**2))),.85)
save('tray',soft(mix(1.2,(0,.8,tray),(0,.7,plate),(.02,.35,hit[:int(1.1*SR)]*np.linspace(1,0,int(1.1*SR))**2))),.75)
save('pole',soft(mix(1.4,(0,.8,cut('406489',0,1.4,.0005,1.1)),(0,.7,plate))),.7)
# Landing: turf under a flat plastic edge. Three, so skips never repeat
st=cut('488074',.15,.34,.001,.12,hp=70)
for n,(b,r) in enumerate([(cut('421131',.13,.33,.001,.14,hp=90),1),(cut('421128',.08,.28,.001,.14,hp=90),.93),(cut('421128',.24,.44,.001,.14,hp=90),1.08)]):
    save(f'ground{n+1}',mix(.32,(0,.8,cut('488074',.15,.34,.001,.12,hp=70,rate=r)),(0,.5,b),(0,.18,plate[:int(.08*SR)]),(0,.35,cut('73583',1.785,1.98,.001,.12,lp=500,rate=r))),.75)
# Sliding: a loop of something dragged over grass, the join blended
g=cut('370918',1.45,2.95,.001,.001,hp=700); k=int(.25*SR); loop=g[k:].copy(); loop[-k:]=loop[-k:]*np.sqrt(np.linspace(1,0,k))+g[:k]*np.sqrt(np.linspace(0,1,k)); pad=int(.1*SR); save('slide',np.concatenate([loop[-pad:],loop,loop[:pad]]),.6)
print('slide loop',len(loop)/SR)
save('tree',soft(mix(.6,(0,1,cut('845997',0,.5,.001,.3)),(0,.45,plate))),.85)
save('leaves',mix(.7,(0,1,cut('833454',.06,.7,.004,.3,hp=300))),.6); save('splash',cut('321490',.24,1.6,.003,.5,hp=60),.75)
# Music: evened out, with a little of the start and end repeated so the loop never clicks
m=load(D+'883494.mp3').astype(float); print('music',len(m)/SR, 'ends',np.abs(m[:2000]).max(),np.abs(m[-2000:]).max())

subprocess.run(['ffmpeg','-v','error','-y','-i',D+'883494.mp3','-af','loudnorm=I=-20:TP=-3:LRA=9,aresample=44100','-f','wav',D+'m.wav'],check=True)
w=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',D+'m.wav','-ac','2','-ar','44100','-f','f32le','-'],capture_output=True).stdout,np.float32).reshape(-1,2); n=64*SR; w=np.vstack([w,np.zeros((max(0,n-len(w)),2))])[:n]; pad=int(.1*SR)
z=np.vstack([w[-pad:],w,w[:pad]]); print('music rms',np.sqrt((w**2).mean()),'join',np.abs(w[0]-w[-1]).max(),np.abs(np.diff(w[:4000],axis=0)).max())
subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(SR),'-ac','2','-i','-','-b:a','80k','-map_metadata','-1',OUT+'music.mp3'],input=z.astype(np.float32).tobytes(),check=True)
r=lambda f:load(OUT+f+'.mp3')
for f in sorted(os.listdir(OUT)): x=r(f[:-4]); k=int(.05*SR); print(f, os.path.getsize(OUT+f), '%.2fs peak at %.3f loudest50ms %.3f'%(len(x)/SR,np.abs(x).argmax()/SR,np.sqrt(np.convolve(x[:SR*2]**2,np.ones(k)/k).max())))
