// raw/mesh.bin + scene.json -> out/scene.json, out/mesh.bin (meshopt)
import fs from 'fs';import {MeshoptEncoder as E} from 'meshoptimizer';await E.ready;
const J=JSON.parse(fs.readFileSync('../raw/scene.json')),B=fs.readFileSync('../raw/mesh.bin'),out=[];let off=0;
const get=r=>new Uint8Array(B.buffer,B.byteOffset+r.o,r.n*r.s).slice();
const put=(u,r)=>{const q={o:off,b:u.length,n:r.n,s:r.s};out.push(u);off+=u.length;const p=(4-off%4)%4;if(p){out.push(new Uint8Array(p));off+=p}return q};
for(const m of J.meshes){
  let ix=new Uint32Array(get(m.i).buffer);const [remap,uniq]=E.reorderMesh(ix,true,true);
  for(const k of['p','n','u','u1','d','k'])if(m[k]){const s=m[k].s,a=get(m[k]),b=new Uint8Array(uniq*s);for(let i=0;i<m[k].n;i++)if(remap[i]!==0xffffffff)b.set(a.subarray(i*s,i*s+s),remap[i]*s);m[k]=put(E.encodeVertexBuffer(b,uniq,s),{n:uniq,s})}
  m.i=put(E.encodeIndexBuffer(new Uint8Array(ix.buffer),ix.length,4),{n:ix.length,s:4})}
for(const k of['m','a']){const r=J.books[k];J.books[k]=put(E.encodeVertexBuffer(get(r),r.n,r.s),r)}
fs.writeFileSync('../out/scene.json',JSON.stringify(J));fs.writeFileSync('../out/mesh.bin',Buffer.concat(out.map(u=>Buffer.from(u))));console.log('packed MB',off/1e6);
// every picture in one file: a phone then makes two large requests, not two hundred
const T='../out/tex/',pics={},blob=[];let at=0;for(const f of fs.readdirSync(T).sort()){const b=fs.readFileSync(T+f);pics[f.replace('.webp','')]=[at,b.length];blob.push(b);at+=b.length}
fs.writeFileSync('../out/tex.bin',Buffer.concat(blob));J.pics=pics;J.total=off+at;fs.writeFileSync('../out/scene.json',JSON.stringify(J));console.log('download MB',J.total/1e6);
