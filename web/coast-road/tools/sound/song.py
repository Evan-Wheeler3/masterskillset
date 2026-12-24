# The song: "Skyhawk Beach" by Blue Wave Theory (CC BY-SA 4.0), an intro that plays once and a part that loops.
# from https://opengameart.org/content/blue-wave-theory-surf-rock-edited-for-games , saved in snd/oga
exec(open('snd/bake.py').read())
def rd(p): return np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',p,'-ac','2','-ar',str(SR),'-f','f32le','-'],capture_output=True,check=True).stdout,np.float32).reshape(-1,2).astype(float)
def bright(x,f=4500,db=2.5): # a little more snap on the drums
    X=np.fft.rfft(x,axis=0);q=np.fft.rfftfreq(len(x),1/SR)[:,None];return np.fft.irfft(X*(1+(10**(db/20)-1)/(1+(f/np.maximum(q,1e-3))**4)),len(x),axis=0)
a,b=rd('snd/oga/skyhawk_beach_intro.ogg'),rd('snd/oga/skyhawk_beach_loop.ogg')
w=np.concatenate([a,b,b[:PAD]]);save('m_song',bright(w),-15,q=2);print('SONG = intro %.5f, loop %.5f'%(len(a)/SR,len(b)/SR))
# joins as heard after encoding
y=rd('game/a/m_song.mp3');i=len(a)+int(.05*SR);j=i+len(b);n=2000
for off in(0,1105,2257): d=y[i-n+off:i+n+off]-y[j-n+off:j+n+off] if j+n+off<=len(y) else y[i-n+off:]*0;print('loop join, decoder offset',off,'off by %.1f%%'%(100*np.sqrt((d**2).mean()/(y[i-n:i+n]**2).mean())) if len(d) and d.any() else 'n/a')
k=len(a);print('level before/after intro joins loop',[round(float(20*np.log10(np.sqrt((y[k+o:k+o+2205]**2).mean()))),1) for o in(-6615,-4410,-2205,0,2205,4410)],'biggest step at join %.3f, usual %.3f'%(np.abs(np.diff(y[k-40:k+40],axis=0)).max(),np.percentile(np.abs(np.diff(y,axis=0)),99.5)))
