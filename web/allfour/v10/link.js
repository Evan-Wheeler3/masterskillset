// Joins two phones by a private link. PeerJS introduces them to each other once; after that they talk directly.
// It offers the same few calls as the room inside Claude (peers, presence, onPeers), so net.js does not care which it has.
const mem = (k, make) => { try { return localStorage[k] ||= make(); } catch { return make(); } };
const word = n => [...crypto.getRandomValues(new Uint8Array(n))].map(b => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join('');
/** Your own code never changes, so a link you sent once keeps working. The key proves to the introducer that it is you. */
const own = mem('allfourCode', () => word(12)), key = mem('allfourKey', () => word(20)), asked = new URLSearchParams(location.search).get('d') || '';
let join = /^[a-z0-9]{12}$/.test(asked) && asked !== own ? asked : null;
export const guest = () => !!join, url = () => `${location.origin}${location.pathname}?d=${own}`;
/** Stop being somebody's guest: from now on you invite. */
export function forget() { if (!join) return; join = null; history.replaceState(null, '', location.pathname); }
const load = () => window.Peer ? Promise.resolve() : new Promise((ok, no) => { const s = document.createElement('script'); s.src = new URL('./peer.js', import.meta.url); s.onload = ok; s.onerror = no; document.head.append(s); });
export async function open(state) {
  await load(); const id = join ? 'allfour-g-' + word(16) : 'allfour-' + own, my = {}, tag = word(8); let peer = null, conn = null, far = null, seen = -1, n = 0, dirty = false, dead = false, cb = null, timer = 0, trying = 0, since = 0, hid = 0;
  const up = () => cb?.(), tell = s => { if (!dead) state(s); }, live = () => !!conn && conn.open;
  const flush = () => { dirty = false; if (!live()) return; try { if ((conn.dataChannel?.bufferedAmount || 0) < 65536) conn.send(JSON.stringify([++n, my])); } catch { } };
  const lose = c => { if (c !== conn) return; conn = null; far = null; up(); tell(c.full ? 'full' : 'wait'); };
  function take(c) {
    c.on('open', () => { if (dead) return c.close(); if (conn && conn !== c) { const old = conn; conn = null; old.close(); } conn = c; far = null; seen = -1; tell('joined'); flush(); });
    c.on('data', d => { if (c !== conn) return; if (d === '"full"') { c.full = true; tell('full'); trying = performance.now() + 6000; return; } if (typeof d !== 'string' || d.length > 8192) return; let m; try { m = JSON.parse(d); } catch { return; } if (!Array.isArray(m) || !Number.isFinite(m[0]) || m[0] <= seen || !m[1] || typeof m[1] !== 'object') return; seen = m[0]; far = m[1]; up(); });
    c.on('close', () => lose(c)); c.on('error', () => lose(c)); c.on('iceStateChanged', s => { if (s === 'failed' || s === 'closed') { lose(c); c.close(); } });
  }
  const call = () => { if (!join || dead || live() || !peer?.open) return; trying = performance.now() + 9000; conn?.close(); conn = peer.connect('allfour-' + join, { reliable: false, serialization: 'raw', metadata: { tag } }); if (conn) take(conn); };
  function start() {
    const old = peer; peer = null; old?.destroy(); if (dead) return; since = performance.now(); const p = peer = new window.Peer(id, { token: key, ...window.peerOptions });
    p.on('open', () => { if (p !== peer) return; tell('wait'); call(); });
    // Two can play. Anyone else with the link is turned away while a duel is on, but the same friend may come back
    p.on('connection', c => { if (join) return c.close(); if (live() && conn.metadata?.tag !== c.metadata?.tag) { c.on('open', () => { c.send('"full"'); setTimeout(() => c.close(), 800); }); return; } take(c); });
    p.on('error', e => { if (p !== peer) return; if (e.type === 'peer-unavailable') { conn = null; tell('away'); trying = performance.now() + 2500; } else if (e.type === 'browser-incompatible') tell('no'); else if (['network', 'server-error', 'socket-error', 'socket-closed', 'unavailable-id'].includes(e.type) && !live()) { tell('down'); since = performance.now(); } });
  }
  // Phones cut the line when you leave the page, for instance to send the link. This puts it back
  const back = () => { if (document.hidden) { hid = performance.now(); return; } if (hid && !live() && performance.now() - hid > 1500) start(); hid = 0; };
  document.addEventListener('visibilitychange', back); const bye = () => { conn?.close(); hid = 1; }; addEventListener('pagehide', bye); addEventListener('pageshow', back); timer = setInterval(() => { if (document.hidden) return; const t = performance.now(); if (live()) return; if ((!peer || !peer.open) && t - since > 6000) start(); else if (join && t > trying) call(); }, 500);
  start();
  return {
    peers: () => [{ peer: id, sameTab: true, presence: my }, ...(live() && far ? [{ peer: conn.peer, sameTab: false, presence: far }] : [])],
    async presence(o) { Object.assign(my, o); if (!dirty) { dirty = true; setTimeout(flush, 30); } }, onPeers(f) { cb = f; },
    close() { if (dead) return; flush(); dead = true; clearInterval(timer); document.removeEventListener('visibilitychange', back); removeEventListener('pagehide', bye); removeEventListener('pageshow', back); setTimeout(() => peer?.destroy(), 250); },
  };
}
