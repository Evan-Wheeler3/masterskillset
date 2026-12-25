// node shoepack.mjs : shapes the scanned shoes into light game models (sole on the ground, toe towards +z, 30 cm long)
import fs from 'fs';import{MeshoptSimplifier as S,MeshoptEncoder as E}from'meshoptimizer';await S.ready;await E.ready;
const R=(f,T)=>{const b=fs.readFileSync(f);return new T(b.buffer.slice(b.byteOffset,b.byteOffset+b.length))};
export function pack(id,o){let P=R(`sh/${o.src||id}.P`,Float32Array),N=R(`sh/${o.src||id}.N`,Float32Array),V=R(`sh/${o.src||id}.V`,Float32Array),I=R(`sh/${o.src||id}.I`,Uint32Array),M=R(`sh/${o.src||id}.M`,Uint8Array);
if(o.keep){const k=[];for(let i=0;i<I.length;i+=3){let ok=1;for(let j=0;j<3;j++){const a=I[i+j]*3;if(!o.keep(P[a],P[a+1],P[a+2],M[I[i+j]]))ok=0}if(ok)k.push(I[i],I[i+1],I[i+2])}I=Uint32Array.from(k)}
// turn and scale
const c=Math.cos(o.turn||0),s=Math.sin(o.turn||0);P=P.slice();N=N.slice();for(let i=0;i<P.length;i+=3){for(const A of[P,N]){const x=A[i],z=A[i+2];A[i]=c*x+s*z;A[i+2]=-s*x+c*z}}
const lo=[9,9,9],hi=[-9,-9,-9];for(const i of I)for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],P[i*3+k]);hi[k]=Math.max(hi[k],P[i*3+k])}const q=(o.len||.3)/(hi[2]-lo[2]);for(let i=0;i<P.length;i+=3){P[i]=(P[i]-(lo[0]+hi[0])/2)*q;P[i+1]=(P[i+1]-lo[1])*q*(o.tall||1);P[i+2]=(P[i+2]-(lo[2]+hi[2])/2)*q}
if(o.split)for(let i=0;i<M.length;i++)V[i*2]=(Math.min(.999,Math.max(.001,V[i*2]))+M[i])/2;
if(o.uv)for(let i=0;i<P.length/3;i++){const u=o.uv(P[i*3],P[i*3+1],P[i*3+2]);V[i*2]=u[0];V[i*2+1]=u[1]}
// weld equal corners, then simplify while keeping seams and the look of the pictures
const map=new Map(),rm=new Uint32Array(P.length/3),keep=[];for(let i=0;i<rm.length;i++){const k=[P[i*3]*1e5|0,P[i*3+1]*1e5|0,P[i*3+2]*1e5|0,V[i*2]*8192|0,V[i*2+1]*8192|0,M[i]].join();let v=map.get(k);if(v===undefined){v=keep.length;map.set(k,v);keep.push(i)}rm[i]=v}
const n=keep.length,p=new Float32Array(n*3),nn=new Float32Array(n*3),u=new Float32Array(n*2),at=new Float32Array(n*5);for(let i=0;i<rm.length;i++)for(let k=0;k<3;k++)nn[rm[i]*3+k]+=N[i*3+k];keep.forEach((a,i)=>{const l=Math.hypot(nn[i*3],nn[i*3+1],nn[i*3+2])||1;for(let k=0;k<3;k++){p[i*3+k]=P[a*3+k];nn[i*3+k]/=l;at[i*5+k]=nn[i*3+k]}u[i*2]=at[i*5+3]=V[a*2];u[i*2+1]=at[i*5+4]=V[a*2+1]});
let ix=I.map(i=>rm[i]);const t=(o.tris||6000)*3;let[a,err]=S.simplifyWithAttributes(ix,p,3,at,5,[.35,.35,.35,1.6,1.6],null,Math.min(t,ix.length),.08,[]);if(a.length>t*1.25){const[b]=S.simplifySloppy?[a]:[a];a=b}
const[re,cnt]=E.reorderMesh(Uint32Array.from(a),true,true);const out=new Uint32Array(a.length);a.forEach((i,k)=>out[k]=re[i]);const B=new ArrayBuffer(8+cnt*16+out.length*2),D=new DataView(B);D.setUint32(0,cnt,true);D.setUint32(4,out.length,true);
for(let i=0;i<n;i++){const j=re[i];if(!(j>=0&&j<cnt))continue;const b=8+j*16;for(let k=0;k<3;k++){D.setInt16(b+k*2,Math.round(p[i*3+k]/.2*32767),true);D.setInt8(b+8+k,Math.round(nn[i*3+k]*127))}D.setUint16(b+12,Math.round(((u[i*2]%1)+1)%1*65535),true);D.setUint16(b+14,Math.round((1-((u[i*2+1]%1)+1)%1)*65535),true)}
out.forEach((v,k)=>D.setUint16(8+cnt*16+k*2,v,true));fs.mkdirSync('game/s',{recursive:true});fs.writeFileSync(`game/s/${id}.bin`,Buffer.from(B));console.log(id,'verts',cnt,'tris',out.length/3,'KB',B.byteLength/1000|0,'height',((hi[1]-lo[1])*q).toFixed(3),'width',((hi[0]-lo[0])*q).toFixed(3))}
const all={low:{},high:{turn:-Math.PI/2,tris:7600},skate:{},derby:{turn:-Math.PI/2},slide:{split:1,tris:2600,len:.29},winter:{len:.31},flip:{len:.29,tris:2200},foot:{src:'man',keep:(x,y,z)=>x>0&&y<.165&&x<.4,tris:4600,len:.262,uv:(x,y,z)=>[.5+x*3.2,.5+z*3.2]}};
const w=process.argv.slice(2);for(const k in all)if(!w.length||w.includes(k))pack(k,all[k]);
