import sys;sys.path.insert(0,'../src/bpylib')
import json;src=open('mix.py').read().split('\n')
exec('\n'.join(src[:3]).replace('200/12+1.2','36.0'));exec('\n'.join(src[3:12]))
S={k:nz(L(v)) for k,v in dict(gun='415912',gun2='427592',heli='345084',whiz='789222',case='773855',glass='221528',who='877977',step='118984',syn='104109',mg='165394',impact='177242',fireex='186932',amen='202537',tribe='342465',punch='348242',punchb='94778',boom='255111',orch='387222',dys='388750',ex2='482993',fall='514299',glassbig='536763',riser='770200',rise2='859482').items()}
B=60/140;bar=4*B
def tl(a,n): return np.tile(a,(int(np.ceil(n/len(a))),1))[:n]
def rms(a): return a/np.sqrt((a**2).mean())*.12
beats=[8,6,6,4,6,8,10,8,7,4,12];st=[0]
for b in beats: st.append(st[-1]+b*B)
W,F,G_,BU,SP,SL,DO,FI,LE,BO,EN,_=st
n=lambda t:int(t*SR)
# helicopter bed: near outside, gone once it is a fireball
h=tl(S['heli'][n(4):],n(BO+.2));put(rms(lp(h[:n(BU+.4)],700)),0,.7,1.5,.1);put(rms(h[:n(BO+.2-BU-.4)]),BU+.4,.85,.05,.05)
# music. drums cut to exact bars, muffled and half speed whenever time slows
am=rms(tl(S['amen'],n(60)));sy=rms(tl(S['syn'],n(60)));tr=rms(tl(sp(S['tribe'],1.0),n(40)));orc=rms(tl(S['orch'],n(60)))
put(lp(orc[:n(BU)],1600),0,1.0,1.5,.3);put(lp(sy[:n(BU)],380),0,.8,3,.1)
r=S['riser'];put(r[:n(2.4)],BU-1.9,.35,1.2,.1)
def full(a,b,g=1): d=n(b-a);put(am[:d],a,1.0*g,.003,.03);put(sy[:d],a,.85*g,.003,.03);put(orc[n(a):n(a)+d],a,.7*g,.01,.05)
def slow(a,b,g=1): d=n(b-a);put(lp(sp(am,.5)[:d],520),a,1.0*g,.04,.12);put(lp(sp(sy,.5)[:d],600),a,.9*g,.04,.12);put(lp(orc[n(a):n(a)+d],1500),a,1.0*g,.05,.1)
full(BU+.52,SL+.45);slow(SL+.45,SL+2.6);full(SL+2.6,DO+.45);slow(DO+.45,DO+3.6);full(DO+3.6,FI+1.70);slow(FI+1.70,FI+2.45);full(FI+2.45,LE+.45);slow(LE+.45,BO+.18,1.1)
put(orc[n(EN):n(EN)+n(5.1)],EN,1.1,.8,.5);put(lp(sp(sy,.5)[:n(3.4)],420),EN,.8,.5,.1)
# events from the picture
g=lambda k:S[k]
mk=dict(steps=(g('step')[:n(3.2)],1),steps2=(sp(g('step'),1.5)[:n(.6)],1),cock=(g('case'),1),mg=(g('mg')[:n(1.6)],1),glassbig=(g('glassbig'),1),glass=(g('glass'),1),glass2=(sp(g('glass'),1.2),1),boom=(g('boom')[:n(3)],1),slide=(sp(g('fall'),.7),1),slow=(sp(g('who'),.75),1),gunslow=(lp(sp(g('gun'),.42),2400),1.3),whiz=(sp(g('whiz'),.38),1),gun2=(g('gun2'),1),whoosh=(sp(g('who'),2.2),1),punch=(g('punch'),1),punch2=(g('punchb'),1),crash=(sp(g('ex2'),1.25)[:n(1.6)],1),gun=(g('gun'),1),explode=(g('fireex'),1),explode2=(sp(g('ex2'),.8),1),hit=(g('impact')[:n(1.7)],1))
hh=np.random.default_rng(1);tt=np.arange(n(1.9))/SR;cd=(np.sin(2*np.pi*55*tt)+.6*np.sin(2*np.pi*82.5*tt)+.25*np.sin(2*np.pi*880*tt)*(np.sin(2*np.pi*13*tt)>.6))*.3;mk['code']=(np.stack([cd,cd],1).astype(np.float32),1)
fn=lp(hh.normal(0,1,(n(5.1),2)).astype(np.float32),260)*1.2;mk['fire']=(fn/np.abs(fn).max(),1)
for t,k,v in json.load(open('events.json')): a,q=mk[k];put(a,t,v*q*.85,.0 if k!='fire' else .1,.05)
for i in range(6): put(S['mg'][n(.1):n(1.5)],SP+i*.42,.12,.02,.1)
M=np.tanh(M*.95)*.93;end=n(BO+4*B+12*B);M[end-n(.5):end]*=np.linspace(1,0,n(.5))[:,None];M[end:]=0;M.tofile('mix.f32')
for a,b in zip(st,st[1:]): print(round(a,1),'rms %.3f peak %.2f'%(np.sqrt((M[n(a):n(b)]**2).mean()),np.abs(M[n(a):n(b)]).max()))
