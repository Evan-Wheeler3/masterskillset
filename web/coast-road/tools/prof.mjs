// real side outline and width of each car, straight from its mesh
import fs from'fs';const CL={suv:4.6,sedan:4.95,hatch:3.7};
for(const k in CL){const f=fs.readFileSync('game/m/'+k+'3.bin'),b=f.buffer.slice(f.byteOffset,f.byteOffset+f.length),[nv,ni]=new Uint32Array(b,0,2),P=new Int16Array(b,8,nv*4),I=new Uint32Array(b,8+nv*20,ni);let mx=[0,0,0],mn=[0,0,0];const S=CL[k]*.75/32767,N=20,top=Array(N).fill(0),wide=Array(20).fill(0);
for(let i=0;i<nv;i++)for(let e=0;e<3;e++){const v=P[i*4+e]*S;mx[e]=Math.max(mx[e],v);mn[e]=Math.min(mn[e],v)}
for(let i=0;i<ni;i+=3){const v=[0,1,2].map(q=>[0,1,2].map(e=>P[I[i+q]*4+e]*S));for(let a=0;a<=1;a+=.1)for(let c=0;c<=1-a;c+=.1){const p=[0,1,2].map(e=>v[0][e]*(1-a-c)+v[1][e]*a+v[2][e]*c);const z=Math.min(N-1,Math.floor((p[2]/CL[k]+.5)*N));if(z>=0)top[z]=Math.max(top[z],p[1]);const h=Math.floor(p[1]/.1);if(h>=0&&h<20)wide[h]=Math.max(wide[h],Math.abs(p[0]))}}
console.log(k,'min',mn.map(x=>x.toFixed(2)),'max',mx.map(x=>x.toFixed(2)));console.log(' top -z..+z',top.map(x=>+x.toFixed(2)).join(','));console.log(' halfwidth by .1m',wide.map(x=>+x.toFixed(2)).join(','))}
