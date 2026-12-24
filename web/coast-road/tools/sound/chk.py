exec(open('snd/bake.py').read())
BAR=4*60/135;L=88.88889
def rd(n):return np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',f'{O}/{n}.mp3','-ac','2','-ar',str(SR),'-f','f32le','-'],capture_output=True).stdout,np.float32).reshape(-1,2)
a,b=rd('m_band'),rd('m_lead');print('same length',len(a)==len(b),len(a)/SR-.3)
for n,x in(('band',a),('lead',b)):
    i=int(.1*SR);j=i+round(L*SR);w=1500;print(n,'join off by %.1f%%'%(100*np.sqrt(((x[i-w:i+w]-x[j-w:j+w])**2).mean())/np.sqrt((x[i-w:i+w]**2).mean())))
# do the lead and the drums still share one clock? hit times of the band against the beat grid
m=a.mean(1)[int(.15*SR):];h=256;e=np.sqrt(np.add.reduceat(m**2,np.arange(0,len(m)-h,h))/h);on=np.maximum(0,np.diff(np.log1p(60*e)));p=60/135/2*SR/h;c=(on*np.exp(2j*np.pi*np.arange(len(on))/p)).sum();print('beat offset ms',round(float(np.angle(c)/2/np.pi*60/135/2*1000),1))
