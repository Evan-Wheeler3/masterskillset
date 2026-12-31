# The song: "The Bright Lights of Summer" by Nihilore (CC BY 3.0), cut on the bar: a lead-in that plays once, then 64 bars that loop.
# from https://opengameart.org/content/nihilore-collection-2 , saved in snd/chill
exec(open('snd/bake.py').read())
def rd(p): return np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',p,'-ac','2','-ar',str(SR),'-f','f32le','-'],capture_output=True).stdout,np.float32).reshape(-1,2).astype(float)
x=rd('snd/chill/the_cutting_room_floor_-_05_the_bright_lights_of_summer.mp3');m=x.mean(1);BAR=2.0
def lowhit(t): # how hard the kick lands just after t
    i=int(t*SR);n=int(.06*SR);X=np.abs(np.fft.rfft(m[i:i+n]*np.hanning(n)));Y=np.abs(np.fft.rfft(m[i-n:i]*np.hanning(n)));q=np.fft.rfftfreq(n,1/SR);w=q<160;return np.log1p(X[w]).sum()-np.log1p(Y[w]).sum()
ph=np.arange(0,2,.01);g=np.array([np.mean([lowhit(t+p) for t in range(92,150,2)]) for p in ph]);P=ph[g.argmax()];print('bar line at',P,'kick by quarter',[round(g[int(((P+k*.5)%2)/.01)%200],2) for k in range(4)])
T0=min((P+k*BAR for k in range(200)),key=lambda t:abs(t-123.92))-.012;L=round(128*SR);i=round(T0*SR)
n=int(1.0*SR);best=max(((np.dot(m[i-n:i+n],m[i+L+d-n:i+L+d+n])/np.sqrt((m[i-n:i+n]**2).sum()*(m[i+L+d-n:i+L+d+n]**2).sum())),d) for d in range(-900,901,3));print('waveform match %.2f at shift %d samples'%best);d=best[1] if best[0]>.35 else 0
A=T0-16*BAR;cand=[(20*np.log10(np.sqrt((m[int((A+k*BAR)*SR):int((A+k*BAR+2)*SR)]**2).mean())),k) for k in range(-3,8)];print('lead-in level by bar',[round(c[0],1) for c in cand])
s=round(A*SR);L+=d;F=int(.035*SR);e=i+L;y=x[s:e].copy();t=np.linspace(0,np.pi/2,F)[:,None] # the last moment of the loop melts into the moment before its start
y[-F:]=x[e-F:e]*np.cos(t)+x[i-F:i]*np.sin(t);y[:400]*=np.linspace(0,1,400)[:,None]
I=i-s;q=SR//10;l=np.array([(c**2).mean() for c in np.array_split(y,len(y)//q)]);k=np.hanning(61);l=np.convolve(np.pad(l,30,'edge'),k/k.sum(),'valid') # quiet stretches come up a little, so the wind does not cover them
gn=np.clip((np.median(l)/l)**.4,1,1.5);gn=np.interp(np.arange(len(y)),(np.arange(len(gn))+.5)*len(y)/len(gn),gn);r=2*SR;gn[-r:]+=(gn[I]-gn[-r:])*np.linspace(0,1,r);y*=gn[:,None]
w=np.concatenate([y,y[I:I+PAD]]);save('m_song',w,-15.5,q=3);print('SONG = intro %.5f, loop %.5f'%(I/SR,L/SR))
z=rd('game/a/m_song.mp3');lv=lambda c:[round(float(20*np.log10(np.sqrt((z[c+o:c+o+4410]**2).mean()))),1) for o in(-8820,-4410,0,4410)];print('levels round the start of the loop',lv(I),'and round the jump back',lv(I+L)[:2],'lead-in/loop by 10 s',[round(float(20*np.log10(np.sqrt((c**2).mean())))) for c in np.array_split(z,16)]);k=I+L;print('step at the jump %.3f, usual %.3f'%(np.abs(np.diff(z[k-60:k+60],axis=0)).max(),np.percentile(np.abs(np.diff(z,axis=0)),99.5)))
