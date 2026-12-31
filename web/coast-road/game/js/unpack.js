// Opens a packed model and lays it out as the graphics code expects. Nothing is lost in packing (see tools/pack.mjs).
let D;
async function decoder() {
  // (the plain one writes from the start of whatever memory it is given, so each part gets its own)
  // the fast decoder is WebAssembly; where a browser or page rule refuses that, a plain script does the same job slower
  try { const { MeshoptDecoder: M } = await import('../lib/meshopt_decoder.js'); if (!M.supported) throw 0; await M.ready; return M; }
  catch { const { MeshoptDecoder: M } = await import('../lib/meshopt_plain.js'); await M.ready; return M; }
}
export async function unpack(file) {
  if (new Uint32Array(file, 0, 1)[0] !== 0x5a4b5043) return file; // not packed
  const b = await new Response(new Blob([new Uint8Array(file, 4)]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer(), M = await (D ||= decoder());
  const [, nv, ni, ...len] = new Uint32Array(b, 0, 8), out = new ArrayBuffer(8 + nv * 20 + ni * 4), at = [8, 8 + nv * 8, 8 + nv * 12, 8 + nv * 16]; new Uint32Array(out, 0, 2).set([nv, ni]); let p = 32;
  [8, 4, 4, 4].forEach((w, i) => { const part = new Uint8Array(nv * w); M.decodeVertexBuffer(part, nv, w, new Uint8Array(b, p, len[i])); new Uint8Array(out).set(part, at[i]); p += len[i]; });
  const ix = new Uint8Array(ni * 4); M.decodeIndexBuffer(ix, ni, 4, new Uint8Array(b, p, len[4])); new Uint8Array(out).set(ix, 8 + nv * 20); return out;
}
