// Packs the 3D models without losing anything: game/m (raw) -> game/p (packed). Points and triangles are put in the
// order graphics chips like best, then compressed. Every file is unpacked again and compared before it is kept.
import{MeshoptEncoder as E}from'./node_modules/meshoptimizer/meshopt_encoder.js';import fs from'fs';import zlib from'zlib';import{unpack}from'./game/js/unpack.js';await E.ready;
const gz=b=>zlib.deflateRawSync(b,{level:9});let A=0,Z=0;
for(const f of process.argv.slice(2)){const r=fs.readFileSync(`game/m/${f}.bin`),b=r.buffer.slice(r.byteOffset,r.byteOffset+r.length),[nv,ni]=new Uint32Array(b,0,2);
const S=[[8,8],[4,8+nv*8],[4,8+nv*12],[4,8+nv*16]],ix=new Uint32Array(b,8+nv*20,ni).slice(),[re,un]=E.reorderMesh(ix,true,true);
const V=S.map(([w,o])=>{const s=new Uint8Array(b,o,nv*w),d=new Uint8Array(un*w);for(let i=0;i<nv;i++)if(re[i]!==0xffffffff)d.set(s.subarray(i*w,i*w+w),re[i]*w);return d});
const parts=[...V.map((d,i)=>E.encodeVertexBuffer(d,un,S[i][0])),E.encodeIndexBuffer(new Uint8Array(ix.buffer),ni,4)],head=new Uint32Array([0x314b5043,un,ni,...parts.map(p=>p.length)]);
const raw=Buffer.concat([Buffer.from(head.buffer),...parts.map(p=>Buffer.from(p))]),out=Buffer.concat([Buffer.from('CPKZ'),gz(raw)]);
const u=await unpack(out.buffer.slice(out.byteOffset,out.byteOffset+out.length)),[n2,i2]=new Uint32Array(u,0,2);
// the same triangles with the same corners, whatever order they are in
const key=(B,n,m)=>{const v=new Uint8Array(B),I=new Uint32Array(B,8+n*20,m),o=[];const dv=new DataView(B);const h=i=>{let a=0x811c9dc5,c=7;const w=(p,l)=>{for(let k=0;k<l;k+=2){const q=dv.getUint16(p+k,true);a=Math.imul(a^q,16777619);c=Math.imul(c+q,2654435761)^(c>>>13)}};w(8+i*8,8);w(8+n*8+i*4,4);w(8+n*12+i*4,4);w(8+n*16+i*4,4);return (a>>>0)*2097152+((c>>>0)&2097151)};
for(let i=0;i<m;i+=3){const t=[h(I[i]),h(I[i+1]),h(I[i+2])],r=[0,1,2].map(k=>t[k]+','+t[(k+1)%3]+','+t[(k+2)%3]).sort();o.push(r[0])}return o.sort()};
const a=key(b,nv,ni),c=key(u,n2,i2);let same=a.length===c.length&&a.every((x,i)=>x===c[i]);if(!same){const X=new Map();a.forEach(k=>X.set(k,(X.get(k)||0)+1));c.forEach(k=>X.set(k,(X.get(k)||0)-1));console.log('differ',[...X.values()].filter(v=>v).length,'verts used',un,'of',nv,'lens',a.length,c.length);console.log('NOT THE SAME',f);process.exit(1)}
fs.writeFileSync(`game/p/${f}.bin`,out);A+=r.length;Z+=out.length;console.log(f.padEnd(9),(r.length/1e3|0)+'KB ->',(out.length/1e3|0)+'KB','identical',ni/3,'triangles','(no gzip',(raw.length/1e3|0)+'KB)')}
console.log('total',(A/1e6).toFixed(1),'MB ->',(Z/1e6).toFixed(1),'MB');
