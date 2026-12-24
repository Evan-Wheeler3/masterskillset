exec(open('snd/bake.py').read())
# finds two near-identical moments 60-100 s apart, lines them up to the sample and joins them there
def best(x,lo=62,hi=100,s0=2):
    m=x.mean(1);h=1024;n=len(m)//h-4;w=np.hanning(4096);S=np.log1p(20*np.abs(np.array([np.fft.rfft(m[k*h:k*h+4096]*w)[4:400] for k in range(n)])));S-=S.mean(0);S/=np.linalg.norm(S,axis=1,keepdims=True)+1e-6
    r=SR/h;W=int(5*r);B=(-9,0,0)
    for L in range(int(lo*r),min(int(hi*r),n-W-int(s0*r))):
        d=(S[:-L]*S[L:]).sum(1);c=np.cumsum(np.r_[0,d]);v=(c[W:]-c[:-W])/W;v=v[int(s0*r):]
        if len(v) and v.max()>B[0]: B=(v.max(),int(v.argmax()+s0*r),L)
    v,a,L=B;a=(a+W//2)*h;L*=h;q=int(.4*SR);R=2000;ref=m[a:a+q];sc=[(ref*m[a+L+k:a+L+k+q]).sum()/np.linalg.norm(m[a+L+k:a+L+k+q]) for k in range(-R,R)];k=int(np.argmax(sc));return v,a,L+k-R,sc[k]/np.linalg.norm(ref)
for n,i,hi in(('easy','691837',100),('synth','623421',90)):
    x=load(i,2);v,a,L,c=best(x,50 if n=='dreamy' else 62,hi);print(f'{n} like {v:.2f} from {a/SR:.1f}s length {L/SR:.2f}s wave match {c:.2f}')
    F=int((.03 if c>.6 else .25)*SR);y=loop(x[a:a+L+F],F/SR);save('m_'+n,y,-17.5,q=4,lp=True)
# no matching moments in these two: they play from the intro to a fade and start again
for n,i,d in(('rock','824702',104),('dreamy','699000',84)):
    x=load(i,2,0,d);save('m_'+n,fade(x,.02,4),-17.5,q=4,lp=True)
