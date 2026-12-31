# finds the two places in a recording that sound most alike and sit on the beat, so jumping between them is not heard
import subprocess,numpy as np,sys
SR=22050;f,lo,hi=sys.argv[1],float(sys.argv[2]),float(sys.argv[3]);x=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',f,'-ac','1','-ar',str(SR),'-f','f32le','-'],capture_output=True).stdout,np.float32)
n=2048;h=441;w=np.hanning(n);fr=np.lib.stride_tricks.sliding_window_view(x,n)[::h];S=np.concatenate([np.abs(np.fft.rfft(c*w,axis=1)) for c in np.array_split(fr,60)]).astype(np.float32);q=np.fft.rfftfreq(n,1/SR)
ed=np.geomspace(50,9000,73);F=np.stack([np.log1p(20*S[:,(q>=a)&(q<max(b,a+11))].mean(1)) for a,b in zip(ed,ed[1:])],1);F-=F.mean(0);F/=F.std(0)+1e-6 # 20 ms a step
W=300;res=[] # 6 s compared
def ac(L): a,b=F[:-L],F[L:];s=(a*b).sum(1);na=(a*a).sum(1);nb=(b*b).sum(1);c=lambda v:np.convolve(v,np.ones(W),'valid');return c(s)/np.sqrt(c(na)*c(nb))
for L in range(int(lo*50),int(hi*50)):
    v=ac(L);k=int(v.argmax());res.append((v[k],(k+W/2)/50,L/50))
res.sort(reverse=True);out=[]
for r in res:
    if all(abs(r[1]-o[1])>4 or abs(r[2]-o[2])>.5 for o in out): out.append(r)
    if len(out)>9: break
for r in out: print('alike %.3f  at %.2f s  loop %.2f s'%r)
