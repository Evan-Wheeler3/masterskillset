// Builds land and scatters plants away from the page's own thread, so flying never waits for it.
import { settled, makeSystem, buildTile, buildProps } from './planets.js';
let sys;
onmessage = ({ data: d }) => {
  if (d.seed !== undefined) { if (d.old) settled.add(d.seed); else settled.delete(d.seed); sys = makeSystem(d.seed); return; }
  const w = sys.worlds[d.w], o = d.tier ? buildProps(w, d.tier, d.f, d.l, d.i, d.j) : buildTile(w, d.f, d.l, d.i, d.j), move = d.tier ? Object.values(o.out).map(a => a.buffer) : [o.P, o.M, o.Q, o.T, o.S].filter(Boolean).map(a => a.buffer);
  postMessage({ id: d.id, o }, move);
};
