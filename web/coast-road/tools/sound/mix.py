# Mixes the one song from its separate instruments: "Rock Keeper" by WelvynZPorterSamples, 135 bpm, CC0.
exec(open('snd/bake.py').read())
BAR=4*60/135;A,N=48,50 # verse from bar 48, fill, chorus from bar 82, end at bar 98
def part(i,ch=2): # the chorus's last ring carries over the start of the verse, as it would when played
    x=load(i,ch);n=round(N*BAR*SR);a=round(A*BAR*SR)-int(.004*SR);T=int(1.5*SR);y=x[a:a+n+T];y=np.pad(y,((0,n+T-len(y)),(0,0)));z=y[:n].copy();f=int(.004*SR);z[:f]*=np.linspace(0,1,f)[:,None];z[:T]+=y[n:]*(np.linspace(1,0,T)**2)[:,None];return z
def shelf(x,f,db,hi=True):
    X=np.fft.rfft(x,axis=0);q=np.fft.rfftfreq(len(x),1/SR)[:,None];w=1/(1+(f/np.maximum(q,1e-3))**4) if hi else 1/(1+(q/f)**4);return np.fft.irfft(X*(1+w*(10**(db/20)-1)),len(x),axis=0)
def bell(x,f,db,Q=1.):
    X=np.fft.rfft(x,axis=0);q=np.maximum(np.fft.rfftfreq(len(x),1/SR)[:,None],1e-3);w=np.exp(-.5*(np.log2(q/f)*Q*1.6)**2);return np.fft.irfft(X*10**(db*w/20),len(x),axis=0)
def squash(x,th,ratio,att=.008,rel=.12): # compressor
    e=20*np.log10(np.abs(x).max(1)+1e-6);k=64;p=e[:len(e)//k*k].reshape(-1,k).max(1);g=np.zeros(len(p));s=0;aa=np.exp(-k/SR/att);rr=np.exp(-k/SR/rel)
    for i,v in enumerate(p):
        w=max(0,v-th)*(1-1/ratio);s=w+(s-w)*(aa if w>s else rr);g[i]=s
    return x*(10**(-np.interp(np.arange(len(x)),np.arange(len(p))*k+k/2,g)/20))[:,None]
def snap(x,amt=.8): # brings the front edge of each hit forward
    a=np.abs(x).max(1);f=smooth(a,int(.004*SR));s=smooth(a,int(.05*SR));return x*(1+amt*np.clip(f/(s+1e-4)-1,0,1.5))[:,None]
norm=lambda x,db:x*(10**(db/20)/np.sqrt((x**2).mean()))
def drums():
    d=part('621796');d=bell(bell(shelf(band(d,32),7000,4.5),4200,3,1.4),380,-4,1.2);d=bell(d,68,2.5,1.5);d=snap(norm(d,-18));p=squash(d,-30,6,.002,.09);return norm(d*.8+p*.45,-16.5) # crisp hits with a squeezed copy underneath for body
def bass(): # low end kept clean, plus a driven copy whose overtones carry on small speakers
    b=squash(norm(band(part('621795',1),36),-18),-22,4,.012,.15);g=band(np.tanh(band(b,110)*14),420,2600);b=bell(b,90,1.5,1.2);return np.repeat(norm(norm(b,-20)+norm(g,-29),-20),2,axis=1)
def stat(n,x): print(n,'by band dB',[f'{f}:{10*np.log10((np.abs(np.fft.rfft(x[:SR*20,0]))**2)[(np.fft.rfftfreq(SR*20,1/SR)>=f)&(np.fft.rfftfreq(SR*20,1/SR)<f*2)].sum()/len(x)/SR*40+1e-9):.0f}' for f in(40,80,160,320,640,1250,2500,5000,10000)])
def guitar(i):
    return squash(norm(bell(bell(bell(band(part(i),95,11000),320,-2.5,1),2600,2.5,1),5500,1.5,1),-20),-20,2.5,.01,.12)
def wide(x,side): # one rhythm guitar to each side
    m=x.mean(1,keepdims=True);l,r=(1,.38) if side<0 else (.38,1);return np.concatenate([m*l,m*r],axis=1)
d,b=drums(),bass();stat('drums',d);stat('bass',b)
if os.path.exists('snd/raw/621797.mp3') and os.path.exists('snd/raw/621811.mp3') and os.path.exists('snd/raw/621794.mp3'):
    L,R,S=wide(guitar('621797'),-1),wide(guitar('621811'),1),guitar('621794');L,R=norm(L,-22),norm(R,-22);stat('rhythm',L+R);stat('lead',S)
    band_=d+b+(L+R);band_=squash(norm(band_,-15),-14,2,.02,.2);save('m_band',band_,-15,q=2,lp=True);S=norm(S,-21);save('m_lead',S,-21,q=3,lp=True)
    print('lead per bar',' '.join(f'{20*np.log10(np.sqrt((S[int(k*BAR*SR):int((k+1)*BAR*SR)]**2).mean())+1e-5):.0f}' for k in range(N)))
    both=band_/np.sqrt((band_**2).mean())*10**(-15/20)+S;print('both together peak',np.abs(both).max())
else: print('guitars not here yet')
