"""Records every line in lines.json with Kokoro (Apache-2.0), then treats it for where the speaker is.
python voice.py lines.json model.onnx outdir part nparts   (voices/*.bin next to the model)"""
import sys,json,os,re,subprocess,numpy as np
import kokoro_onnx
from scipy.signal import butter,sosfilt
LN=json.load(open(sys.argv[1]));D=os.path.dirname(os.path.abspath(sys.argv[2]));O=sys.argv[3];part,n=int(sys.argv[4]),int(sys.argv[5]);only=set(sys.argv[6].split(',')) if len(sys.argv)>6 else None
V=lambda s:np.fromfile(f'{D}/{s}.bin',np.float32).reshape(-1,1,256)
CAST={'HIBIKI':([('af_heart',.7),('af_nova',.3)],1.05),'NAGI':([('am_michael',.75),('am_puck',.25)],1.06),'KURODA':([('bm_george',.8),('bm_lewis',.2)],.92),'HOSHINO':([('af_sarah',1)],1.0),'JUNO':([('af_bella',1)],1.08),'MATO':([('am_onyx',1)],1.0),'RADIO':([('am_adam',.5),('am_eric',.5)],1.12),'COLLECTOR':([('bm_daniel',1)],1.0)}
# lines spoken face to face; everything else from Nagi and Juno comes through a phone
NEAR=set('p01 p03 q02 q04 q06 q08'.split())
np.savez(f'{O}/v{part}.npz',**{k:sum(V(a)*w for a,w in v[0]) for k,v in CAST.items()})
from kokoro_onnx import Kokoro
K=Kokoro(sys.argv[2],f'{O}/v{part}.npz')
SAY=[('Hibiki','Hibbikee'),('Nagi','Nahghee'),('Arao','Ah-rau'),('Kuroda','Koo-rohda')]
for i,(k,(who,t)) in enumerate(LN.items()):
    if i%n!=part or only and k not in only: continue
    q=t
    for a,b in SAY: q=re.sub(r'\b'+a+r'\b',b,q)
    a,sr=K.create(q,voice=who,speed=CAST[who][1],lang='en-gb' if who in('KURODA','COLLECTOR') else 'en-us')
    a=np.asarray(a,np.float32).ravel();pad=np.zeros(int(.04*sr),np.float32);a=np.concatenate([pad,a,pad])
    if who in('NAGI','JUNO','RADIO') and k not in NEAR:
        lo,hi=(260,3600) if who!='RADIO' else (320,4200)
        a=sosfilt(butter(4,[lo,hi],'band',fs=sr,output='sos'),a);a=np.tanh(a/np.abs(a).max()*2.2);a=sosfilt(butter(2,hi,'low',fs=sr,output='sos'),a)
    r=np.sqrt((a[np.abs(a)>.02]**2).mean());a=np.clip(a/r*.13,-.95,.95).astype(np.float32)
    subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ac','1','-ar',str(sr),'-i','-','-b:a','40k',f'{O}/{k}.mp3'],input=a.tobytes(),check=True)
print('part',part,'done')
