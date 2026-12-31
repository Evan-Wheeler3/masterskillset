exec(open('snd/bake.py').read())
# rounds off the sharpest spikes so an impact has weight and not only a click
def punch(x,k): x=x/np.abs(x).max();return np.tanh(x*k)/np.tanh(k)
rng=np.random.default_rng(4)
# ---- loops
x=load('243765',2);print('roll src')
roll=level(band(x[int(7*SR):int(14.3*SR)],45,9000),.12,.85);save('roll',loop(roll,.8),-20,lp=True)
a=load('581379',1,3.0,1.15);b=load('581378',1,7.4,.95)
# the slide: grains of two real powerslides, laid over each other so no moment repeats
def grains(srcs,T,g=.34,hop=.11):
    n=int(T*SR);G=int(g*SR);w=np.hanning(G)[:,None];y=np.zeros((n,1));t=0
    while t<n:
        s=srcs[rng.integers(len(srcs))];o=rng.integers(0,len(s)-G);idx=(t+np.arange(G))%n;np.add.at(y,idx,s[o:o+G]*w);t+=int(hop*SR*rng.uniform(.8,1.2))
    return y
save('skid',level(band(grains([level(a,.15),level(b,.15)],4.0),180,12000),.2,.5),-18,lp=True)
g=load('819656',1);save('gravel',level(grains([level(band(g[int(.75*SR):],200,0),.06,.6)],3.2,.16,.035),.1,.5),-20,lp=True)
w=load('167684',2,60,17);save('wind',loop(level(band(w,35,0),.5,.7),1.5),-20,q=4,lp=True)
s=load('317676',2,8,44);save('sea',loop(level(band(s,40,0),3,.6),3),-22,q=4,lp=True)
f=load('701647',1);save('cloth',loop(level(band(f[int(.8*SR):int(12.6*SR)],80,0),.5,.6),.8),-20,q=4,lp=True)
c=load('883322',1);save('car',loop(level(band(c[int(1.2*SR):],50,7000),.25,.9),.8),-20,q=4,lp=True)
# ---- one-shots
p=load('613963',1,11,4.6);save('pass',fade(band(p,45,0),.6,1.2))
h=load('385283',1,.72,.9);save('horn',fade(band(h,150,6000),.012,.12))
save('crash',fade(punch(load('237375',1,.42,3.4),4),.002,.9))
r=load('726486',1);save('rail',fade(band(r[:int(2.1*SR)],70,9000),.002,.8),peak=.85)
save('board',fade(punch(load('669937',1,.1,2.6),3),.003,.6))
for n,i,a,d in(('fall1','504626',.22,1.0),('fall2','346694',.45,1.2),('fall3','417994',.5,.9)):save(n,fade(punch(band(load(i,1,a,d),45,0),2.2),.003,.3))
save('stones',fade(load('819656',1,.25,1.6),.003,.4));save('woosh',fade(band(load('683096',1),60,0),.05,.3))
save('scrape',fade(level(load('534853',1,2.6,1.3),.1,.3),.02,.5))
q=load('849492',1);e=np.sqrt(smooth((q**2)[:,0],int(.02*SR)));k=[]
ee=e.copy()
while len(k)<3:
    i=int(np.argmax(ee));k.append(i);ee[max(0,i-SR//2):i+SR//2]=0
for j,i in enumerate(k):save(f'bump{j+1}',fade(band(q[max(0,i-int(.05*SR)):i+int(.17*SR)],50,6000),.01,.1),peak=.8)
