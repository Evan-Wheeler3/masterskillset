"""Original score. One lullaby, one two-note 'light call' (A-D). Rendered from sampled instruments, mixed here."""
import mido,subprocess,sys,os,numpy as np,math
from timeline import START as S, LEN, TOTAL
import soundfile as sf
from scipy.signal import fftconvolve,butter,sosfilt
from concurrent.futures import ThreadPoolExecutor
OUT=sys.argv[1]; SF='/usr/share/sounds/sf2/FluidR3_GM.sf2'; SR=48000; rs=np.random.RandomState(4)
#            program, pan, gain, reverb send
INS=dict(pno=(0,-.1,1.0,.35),cel=(8,.35,.55,.5),box=(10,.2,.6,.45),harp=(46,-.4,.8,.45),str=(48,.0,.80,.5),slow=(49,.05,.72,.55),cello=(42,.28,.85,.4),vln=(40,-.3,.55,.5),bass=(43,.3,.8,.35),fl=(73,-.2,.6,.5),cl=(71,.2,.62,.45),horn=(60,.35,.8,.55),choir=(52,0,.5,.65),timp=(47,.1,.9,.5),trem=(44,-.1,.6,.5),glock=(9,.4,.35,.55),pizz=(45,-.25,.7,.35),tbn=(57,.3,.42,.5),bells=(14,.0,.35,.7))
EV={k:[] for k in INS}; CC={k:[] for k in INS}
N={'C':0,'D':2,'E':4,'F':5,'G':7,'A':9,'B':11}
def nn(s):
    a=N[s[0]]; i=1
    while s[i] in '#b': a+=1 if s[i]=='#' else -1; i+=1
    return a+12*(int(s[i:])+1)
def note(ins,t,d,n,v): EV[ins].append((max(0,t+rs.uniform(-.012,.012)),d,nn(n) if isinstance(n,str) else n,int(max(8,min(120,v+rs.randint(-3,4))))))
def dyn(ins,*pts):
    for (a,x),(b,y) in zip(pts,pts[1:]):
        n=max(2,int((b-a)/.08))
        for i in range(n+1): q=i/n; CC[ins].append((a+(b-a)*q,int(max(0,min(127,x+(y-x)*(q*q*(3-2*q)))))))
CH={'D':'D2 A2 D3 F#3 A3','D/F#':'F#2 A2 D3 F#3 A3','Bm':'B1 F#2 B2 D3 F#3','F#m':'F#2 C#3 F#3 A3 C#4','G':'G1 D2 G2 B2 D3','Gm':'G1 D2 G2 Bb2 D3','Em':'E2 B2 E3 G3 B3','A':'A1 E2 A2 C#3 E3','A7':'A1 E2 G2 C#3 E3','D/A':'A1 D2 A2 D3 F#3','Gadd':'G1 D2 A2 B2 F#3','Bb':'Bb1 F2 Bb2 D3 F3','C':'C2 G2 C3 E3 G3','Asus':'A1 E2 A2 D3 E3'}
CH={k:v.split() for k,v in CH.items()}
MEL1=[('A4',2),('D5',1),('F#5',2),('E5',1),('D5',2),('B4',1),('A4',3),('G4',2),('B4',1),('D5',2),('Bb4',1),('A4',2),('B4',1),('A4',3)]
HAR1=['D','D/F#','Bm','F#m','G','Gm','D/A','A7']
MEL2=[('A4',2),('D5',1),('F#5',2),('A5',1),('G5',2),('E5',1),('F#5',3),('G5',1),('F#5',1),('E5',1),('D5',2),('Bb4',1),('A4',2),('C#5',1),('D5',3)]
HAR2=['D','Bm','Em','D/F#','G','Gm','A7','D']
def mel(ins,t,beat,M,v,tr=0,frm=0,to=99,leg=1.02,swell=6):
    b=0
    for n,l in M:
        if frm*3<=b<to*3: note(ins,t+(b-frm*3)*beat,l*beat*leg,nn(n)+tr,v+(swell if b%3==0 else 0))
        b+=l
def pad(ins,t,beat,H,v,tr=0,voices=(1,2,3,4),bars=3):
    for i,h in enumerate(H):
        for k in voices: note(ins,t+i*bars*beat,bars*beat*1.04,nn(CH[h][k])+tr,v)
def arp(ins,t,beat,H,v,pat=(0,2,3,4,3,2),tr=0,sub=2):
    for i,h in enumerate(H):
        for j,k in enumerate(pat): note(ins,t+(i*3+j/sub)*beat,beat*1.6,nn(CH[h][k])+tr,v+(7 if j==0 else 0)-abs(j-3))
def bassl(ins,t,beat,H,v,tr=0):
    for i,h in enumerate(H): note(ins,t+i*3*beat,3*beat*1.0,nn(CH[h][0])+tr,v)
def call(ins,t,v,tr=0,l=1.6): note(ins,t,.55,nn('A4')+tr,v); note(ins,t+.5,l,nn('D5')+tr,v+4)
def roll(t0,t1,n,v0,v1):
    k=int((t1-t0)*11)
    for i in range(k): q=i/k; note('timp',t0+(t1-t0)*q,.3,n,v0+(v1-v0)*q)

# --- Cards + A1
note('slow',.5,10.5,'D2',50);note('slow',.5,10.5,'A2',46);note('slow',5,6,'D3',40)
dyn('slow',(0,0),(4,62),(10,70),(14,88),(19.5,104),(22.4,62),(30,58),(36,70),(42,40))
for t,n,v in ((1.2,'A4',44),(2.0,'D5',50),(3.6,'F#5',46),(4.6,'E5',40),(6.3,'D5',42),(7.5,'B4',38),(8.4,'A4',40)): note('pno',t,3.5,n,v)
note('pno',1.2,4,'D3',36); note('pno',6.3,4,'B2',36)
b=1.04; pad('slow',10.2,b,['D','Gadd','Bm','G'],60,bars=3); bassl('bass',10.2,b,['D','Gadd','Bm','G'],52)
mel('horn',13.2,b,[('A4',2),('D5',1),('F#5',3),('E5',1),('D5',1),('B4',1)],46,-12); arp('harp',10.2,b,['D','Gadd','Bm','G'],40,tr=12)
mel('vln',16.4,b,[('F#5',3),('B5',2),('A5',1)],36); dyn('vln',(16,20),(19,88),(22.5,20))
# --- A2-A4 lullaby, piano solo then cello
b=.80; t=23.0; mel('pno',t,b,MEL1,54); arp('pno',t,b,HAR1,34)
pad('slow',t+12*b,b,HAR1[4:],38,voices=(2,3)); mel('cello',t+12*b,b,[('B3',3),('Bb3',3),('A3',3),('G3',3)],50); dyn('cello',(22,30),(36,84),(43,20))
# --- A5-A8: winding up the tower
t=43.0;b=.62; H=['Bm','G','D/F#','A','Bm','G','Em','Asus','A7']
arp('pizz',t,b,H[:3],50,pat=(0,2,3,4,3,2)); arp('harp',t+3*3*b,b,H[3:7],48,tr=12); arp('cel',t+3*3*b,b,H[3:7],36,tr=24,pat=(1,2,3,4,3,2)); mel('cl',t+3*b,b,[('D5',2),('B4',1),('A4',3),('F#4',2),('A4',1),('B4',3),('D5',2),('E5',1),('D5',3)],44); dyn('cl',(42,60),(48,90),(56,40))
for i,n in enumerate(['A4','D5','E5','F#5','A5','D6']): note('glock',49.0+i*.85,2,n,38+i*3)
note('slow',55,5.2,'A1',44);note('slow',55,5.2,'E3',40);note('slow',55,5.2,'D4',38); note('trem',57.6,4.4,'A4',36); note('trem',57.6,4.4,'E4',36); dyn('trem',(57,10),(60,60),(62,112),(62.6,0)); roll(59.8,61.8,'A2',18,62)
dyn('slow',(54,40),(59,70),(62,110),(64,118),(71,96),(73,60),(84,44))
dyn('str',(61,60),(62.4,118),(71.5,92),(73,20)); b=.60; t=62.2; HH=['D','D/F#','G','Gm','D/A']
pad('str',t,b,HH,76,voices=(1,2,3,4)); pad('str',t,b,HH,70,tr=12,voices=(3,4)); bassl('bass',t,b,HH,72); mel('vln',t,b,MEL2,72,frm=0,to=5); mel('horn',t,b,MEL2,62,-12,0,5); arp('harp',t,b,HH,56,tr=12); note('timp',t,1.5,'D3',84); note('timp',t+.02,1.5,'D2',84); dyn('vln',(62,112),(71,90),(72,30))
# --- A9-A10 no answer
t=72.4;b=.86; mel('cl',t,b,[('A4',2),('D5',1),('C5',3),('Bb4',2),('A4',1),('F4',3)],52); pad('slow',t,b,['Bm','G','Gm','Bb'],46,voices=(2,3,4)); dyn('cl',(72,80),(80,84),(84,20)); note('pno',82.6,3,'A5',30)
# --- montage: clockwork waltz
t=84.0;b=.33; H=['Bm','G','Em','F#m','Bm','G','Em','A7','Bm','Gm','Em','F#m','Bm','Bm']
for i,h in enumerate(H):
    v=66-1.6*i; note('pizz',t+i*3*b,.3,CH[h][0],v+8); note('pizz',t+(i*3+1)*b,.3,CH[h][3],v-10);note('pizz',t+(i*3+2)*b,.3,CH[h][4],v-10); note('pizz',t+(i*3+1)*b,.3,CH[h][2],v-12)
    if i<12:
        for j in range(6): note('box',t+(i*3+j/2)*b,.8,nn(CH[h][[2,3,4,3,4,2][j]])+24,40-1.4*i)
mel('cello',t,b,[('B3',2),('D4',1),('F#4',3),('E4',2),('D4',1),('C#4',3),('B3',2),('D4',1),('G4',3),('E4',2),('G4',1),('A4',3),('B3',3),('Bb3',3)],58); dyn('cello',(84,90),(92,100),(98,50),(99,64),(104,70),(110,84),(113.6,18))
# --- B1-B3 the last of it
t=99.2; note('pno',t,3,'B2',34);note('pno',t+.8,3,'F#4',34)
mel('cello',104.6,1.12,[('A3',2),('D4',1),('F#4',2),('E4',1),('D4',2)],54); note('slow',104.6,8.4,'B2',30);note('slow',104.6,8.4,'F#3',28); dyn('slow',(98,20),(105,48),(110,40),(113,0),(130,0))
note('pno',111.0,3,'A4',26); note('pno',115.6,4,'D2',30)
# --- B4-B6 the light answers
for tt,v in ((124.2,40),(125.9,44),(128.0,48),(130.1,50),(132.2,52)): call('cel',tt,v,12,1.4); call('bells',tt,30,0,1.6)
for n,a in (('A2',126),('E3',127.2),('A3',128.4),('D4',130),('E4',131.4)): note('trem',a,137.4-a,n,46)
dyn('trem',(125,0),(130,44),(133.5,70),(136,88),(137.6,100),(142,96),(148,100),(148.7,0)); call('horn',133.6,54,-12,1.2); roll(135.2,137.4,'A2',20,70)
# --- B7-B9 the scramble
b=.205; t=137.5; seq=['Bm','Bm','G','G','Em','Em','F#m','F#m','Bm']
for i in range(54):
    h=CH[seq[i//6]]; note('str',t+i*b,.17,nn(h[[2,3,4,3,4,3][i%6]])+(12 if i>=24 else 0),70+(12 if i%3==0 else 0)+i*.3)
    if i%3==0: note('pizz',t+i*b,.25,h[0],84)
    if i%6==0: note('timp',t+i*b,.6,nn(h[0])+(12 if nn(h[0])<35 else 0),62+i*.4); note('bass',t+i*b,.7,h[0],84)
    if i%12==0 and i: note('horn',t+i*b,1.0,'F#4',66); note('tbn',t+i*b,1.0,'B2',60)
dyn('str',(137,104),(143,112),(147.6,118),(148.7,118))
note('slow',148.6,3.6,'E3',36);note('slow',148.6,3.6,'Bb2',36);dyn('slow',(148.4,30),(149.5,64),(152,0),(156,0)); call('cel',148.7,40,12); note('cel',150.6,1.5,'A5',24)
# --- B10-B12 what he has left
t=152.9;b=1.0; mel('pno',t,b,MEL1,46,frm=0,to=6,swell=4); H=['D','D/F#','Bm','F#m','G','Gm']
for i,h in enumerate(H): note('pno',t+i*3*b,3.2,CH[h][0],34); note('pno',t+(i*3+1)*b,2.2,CH[h][3],28)
dyn('cello',(160,20),(164,80),(168,104),(175,120),(176,20)); mel('cello',t+9*b,b,[('A3',3),('G3',2),('B3',1),('D4',2),('Bb3',1)],56)
pad('slow',t+12*b,b,['G','Gm'],44,voices=(2,3,4)); dyn('slow',(164,20),(169,84),(175.6,122),(181,112),(181.6,40))
t=170.9; note('slow',t,4.8,'A2',66);note('slow',t,4.8,'E3',66);note('slow',t,4.8,'A3',66); note('str',t,2.4,'D4',66); note('str',t+2.4,2.4,'C#4',72); note('trem',t,4.8,'A4',60); note('trem',t+1.2,3.6,'E5',60); dyn('trem',(170,20),(175.6,122),(176,0)); dyn('str',(170.5,30),(175.7,122),(181.6,110)); roll(172.4,175.7,'A2',16,100)
for i in range(16): note('harp',174.2+i*.095,1.5,nn('A3')+[0,2,4,5,7,9,10,12,14,16,17,19,21,22,24,26][i],40+i*3)
# --- B13 the blaze
t=175.8;b=.62; H=['D','Bb','G','A']
for h,i in zip(H,range(4)): pass
pad('str',t,b*.8,['D','Bb','C','D'],96,voices=(1,2,3,4)); pad('str',t,b*.8,['D','Bb','C','D'],86,tr=12,voices=(2,3,4)); pad('choir',t,b*.8,['D','Bb','C','D'],80,tr=12,voices=(1,3,4)); bassl('bass',t,b*.8,['D','Bb','C','D'],96); bassl('tbn',t,b*.8,['D','Bb','C','D'],84,tr=12)
call('horn',t+.0,96,-12,1.6); call('horn',t+3.0,100,-12,1.8); note('timp',t,2,'D2',112);note('timp',t,2,'D3',108);note('timp',t+1.5,1.2,'F3',90);note('timp',t+3,1.2,'C3',96);note('timp',t+4.5,1.4,'D3',104); dyn('choir',(175,110),(181,100),(182,20))
call('bells',181.9,34,0,2)
# --- C1-C5 the sea comes back
t=182.4;b=.56; H=['D','D/F#','G','D/A','Bm','G','Em','A','D','D/F#','G','Gm','D/A','A7','A7']
for i,h in enumerate(H):
    v=34+i*3.2
    if i<13: arp('harp',t+i*3*b,b,[h],v,tr=12)
    if i>=2 and i<13: arp('pno',t+i*3*b,b,[h],v-6,pat=(2,3,4,3,4,3))
pad('slow',t,b,H[:13],58); dyn('slow',(181.7,30),(188,70),(196,104),(203,122),(207,90),(211,64),(216,96),(216.8,124),(228,118),(231,84),(242,60),(244,40))
mel('horn',t+6*b,b,[('A4',2),('D5',1),('F#5',3),('E5',2),('D5',1),('B4',3),('A4',3),('E5',3)],64,-12); pad('str',t+24*b,b,H[8:12],78,tr=12,voices=(2,3,4)); mel('vln',t+24*b,b,MEL2,76,frm=0,to=4); mel('horn',t+24*b,b,MEL2,74,-12,0,4); dyn('str',(181.8,40),(195,80),(202,120),(206,88),(210,50),(214,90),(216.7,124),(228,112),(230,90)); dyn('vln',(195,96),(203,118),(209,60),(216,110),(227,120),(229,60))
bassl('bass',t+12*b,b,H[4:13],64); roll(193.6,195.8,'A2',20,74); note('timp',t+24*b,1.6,'D3',96); roll(199,202,'A2',24,70)
call('bells',206.2,34,0,2); note('fl',211.2,2.2,'A5',48);note('fl',213.2,3.2,'D6',50); dyn('fl',(205,70),(217,90),(218,104),(228,100)); roll(214.2,216.7,'A2',16,96); note('trem',213,3.8,'A4',52);note('trem',213,3.8,'E5',50); dyn('trem',(212.5,10),(216.7,118),(217,0))
# --- C6 home: full theme
t=216.8;b=.50; H=HAR2
pad('str',t,b,H,98,voices=(1,2,3,4)); pad('str',t,b,H,88,tr=12,voices=(2,3,4)); mel('vln',t,b,MEL2,104); mel('str',t,b,MEL2,96,12); mel('horn',t,b,MEL2,92,-12); mel('fl',t,b,MEL2,76,12); pad('choir',t,b,H,74,tr=12,voices=(2,3,4)); bassl('bass',t,b,H,96); bassl('tbn',t,b,H,66,tr=12); arp('harp',t,b,H,70,tr=12); dyn('choir',(216,110),(228,104),(230,30))
for i in range(8): note('timp',t+i*3*b,1.2,nn('D3') if H[i] in('D','Bm','D/F#') else nn('A2') if H[i]=='A7' else nn('G2'),92 if i%2==0 else 76)
for i in range(8): note('glock',t+i*3*b,2,MEL2[0][0] if i==0 else nn(CH[H[i]][4])+24,46)
# --- C7-C8 running, then slowing
t=229.0;b=.30; HH=['D','G','D/F#','A','Bm','G']
arp('pizz',t,b,HH,58,sub=2); arp('harp',t,b,HH,44,tr=12); mel('cl',t+3*b,b,[('F#5',2),('E5',1),('D5',3),('A4',2),('B4',1),('D5',3)],52); dyn('cl',(228,90),(234,80))
t=234.9;b=.80; pad('slow',t,b,['Em','Gadd','Asus'],50,voices=(1,2,3,4)); call('horn',236.2,50,-12,2.2); call('cel',239.6,40,12,2)
# --- C9-C10 the lullaby, together
t=243.6;b=.92; mel('pno',t,b,MEL1,50,frm=0,to=5,swell=5); H=['D','D/F#','Bm','F#m','G']
for i,h in enumerate(H): note('pno',t+i*3*b,3,CH[h][0],38); note('pno',t+(i*3+1)*b,2,CH[h][2],30); note('pno',t+(i*3+2)*b,2,CH[h][4],30)
pad('slow',t+6*b,b,H[2:],56,voices=(1,2,3,4)); mel('cello',t+6*b,b,[('D4',2),('B3',1),('C#4',3),('D4',3)],62); dyn('slow',(244.5,20),(250,74),(255,108),(259,96),(270,70),(277,40),(284,40),(292,0)); dyn('cello',(248,40),(254,104),(258.5,60),(262,70),(269,40))
mel('vln',t+9*b,b,[('A5',3),('B5',2),('D6',1)],54); dyn('vln',(250,30),(255,96),(258,30),(262,80),(269,30))
# --- C11-C12 dawn
t=258.0;b=.78; H=HAR2; arp('harp',t,b,H,44,tr=12); pad('slow',t,b,H,58,voices=(1,2,3,4)); bassl('bass',t,b,H,50); mel('fl',t,b,MEL2,58); mel('vln',t+12*b,b,MEL2,46,0,4,8); mel('pno',t,b,MEL2,46); dyn('fl',(257,84),(270,84),(277,60))
# --- credits: music box, last call and answer
t=278.6;b=.72; mel('box',t,b,MEL1,48,0,0,4); mel('box',t+12*b,b*1.12,[('A4',2),('C#5',1),('D5',3)],42); pad('slow',t,b,['D','G','Bm','F#m','A7','D'],34,voices=(1,2,3)); arp('cel',t,b,['D','D/F#','Bm','F#m'],22,tr=12); note('pno',t+15*b+.6,5,'D2',34); note('pno',t+15*b+.6,5,'A2',30)

def render(k):
    if not EV[k]: return k,None
    mf=mido.MidiFile(ticks_per_beat=480); tr=mido.MidiTrack(); mf.tracks.append(tr); L=[(0,0,mido.Message('program_change',program=INS[k][0])),(0,0,mido.Message('control_change',control=91,value=0)),(0,0,mido.Message('control_change',control=93,value=0))]
    if not CC[k]: L.append((0,0,mido.Message('control_change',control=11,value=105)))
    for t,v in CC[k]: L.append((t,1,mido.Message('control_change',control=11,value=v)))
    for t,d,n,v in EV[k]:
        if not 12<=n<=115: continue
        L.append((t,2,mido.Message('note_on',note=n,velocity=v))); L.append((t+d,1.5,mido.Message('note_off',note=n)))
    L.sort(key=lambda x:(x[0],x[1])); last=0
    for t,_,m in L: tk=round(t*960); m.time=tk-last; last=tk; tr.append(m)
    p=f'{OUT}/m_{k}.mid'; mf.save(p); w=f'{OUT}/m_{k}.wav'
    subprocess.run(['fluidsynth','-ni','-R','0','-C','0','-g','.7','-r',str(SR),'-F',w,SF,p],check=True,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    x,_=sf.read(w); return k,x
n=int((TOTAL+1)*SR); dry=np.zeros((n,2)); wet=np.zeros((n,2))
with ThreadPoolExecutor(2) as ex: R=dict(ex.map(render,INS))
for k,x in R.items():
    if x is None: continue
    x=x[:n]; m=x.mean(1); pr,pan,g,rv=INS[k]; l=math.cos((pan+1)*math.pi/4)*1.2; r=math.sin((pan+1)*math.pi/4)*1.2
    if k in('str','slow','trem','choir','horn','vln'): m=sosfilt(butter(1,5200,'low',fs=SR,output='sos'),m)
    if k=='pno': m=sosfilt(butter(1,3400,'low',fs=SR,output='sos'),m)*1.25
    y=np.stack([m*l,m*r],1)*g; y=y*.75+x*g*.25; dry[:len(y)]+=y*(1-rv*.4); wet[:len(y)]+=y*rv
T=int(3.6*SR); t=np.arange(T)/SR; ir=np.stack([np.random.RandomState(s).randn(T) for s in(1,2)],1)*np.exp(-t*2.0)[:,None]*(1-np.exp(-t*90))[:,None]; ir=sosfilt(butter(2,[180,4600],'band',fs=SR,output='sos'),ir,axis=0); ir/=np.sqrt((ir**2).sum(0))
rev=np.stack([fftconvolve(wet[:,c],ir[:,c])[:n] for c in(0,1)],1); rev=np.concatenate([np.zeros((int(.022*SR),2)),rev])[:n]
mix=dry+rev*.85; mix/=np.abs(mix).max()/.9; sf.write(f'{OUT}/music.wav',mix.astype('f4'),SR,subtype='FLOAT'); print('rms by 10s:',[round(20*math.log10(1e-6+np.sqrt((mix[i*SR:(i+10)*SR]**2).mean()))) for i in range(0,int(TOTAL),10)])
