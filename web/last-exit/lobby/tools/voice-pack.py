"""Packs the recordings: one voices.bin, and voice.js with where each line is, how long it lasts and how open the mouth is 20 times a second.
python voice-pack.py lines.json mp3dir gamedir"""
import sys,json,subprocess,os,numpy as np
L=json.load(open(sys.argv[1]));O,G=sys.argv[2],sys.argv[3];blob=b'';T={}
for k in L:
    b=open(f'{O}/{k}.mp3','rb').read();a=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',f'{O}/{k}.mp3','-f','f32le','-ac','1','-ar','16000','-'],capture_output=True,check=True).stdout,np.float32)
    n=int(np.ceil(len(a)/800));e=np.array([np.sqrt((a[i*800:(i+1)*800]**2).mean()) for i in range(n)]);e=np.clip(e/(np.percentile(e,92)+1e-6),0,1)
    T[k]=[len(blob),len(b),round(len(a)/16000,2),''.join(str(int(round(x*9))) for x in e)];blob+=b
open(G+'/assets/voices.bin','wb').write(blob);open(G+'/voice.js','w').write("// Made by tools/voice-pack.py: [offset, bytes, seconds, mouth]\n'use strict';\nconst VO="+json.dumps(T,separators=(',',':'))+';\n');print(len(blob)>>10,'KB',round(sum(t[2] for t in T.values())),'s')
