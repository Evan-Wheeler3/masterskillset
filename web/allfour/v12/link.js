// Joins two phones by a four-letter room code.
// Both phones hold a line to a small room service (web/allfour-rooms), which works on any network that can load a web
// page. Once they have met they also try to talk directly, which is quicker, and use that while it works.
// It offers the same few calls as the room inside Claude (peers, presence, onPeers), so net.js does not care which it has.
const RELAYS = window.relays || ['wss://allfour-rooms.wheeler-evan444.workers.dev/r/'];
const ICE = { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }] }, ABC = 'BCDFGHJKMNPQRSTVWXZ';
const word = (n, abc) => [...crypto.getRandomValues(new Uint8Array(n))].map(b => abc[b % abc.length]).join('');
const mem = (k, make) => { try { return sessionStorage[k] ||= make(); } catch { return make(); } };
const own = mem('allfourRoom', () => word(4, ABC)), tag = mem('allfourTag', () => word(12, 'abcdefghjkmnpqrstuvwxyz23456789'));
export const clean = s => String(s || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
let join = clean(new URLSearchParams(location.search).get('d')); if (join.length < 4 || join === own) join = null;
/** Whose room: a friend's code when you are the one joining. */
export const guest = () => join, code = () => join || own, url = () => `${location.origin}${location.pathname}?d=${own}`;
export function enter(c) { c = clean(c); if (c.length < 4 || c === own) return false; join = c; return true; }
export function forget() { join = null; if (new URLSearchParams(location.search).has('d')) history.replaceState(null, '', location.pathname); }

// ---- The line to the room service. It dials again by itself whenever it drops
function relay(at, got, change) {
  let ws = null, up = false, dead = false, last = 0, begun = 0, wait = 0, fails = 0, ping = 0; const now = () => performance.now();
  const mute = w => { w.onopen = w.onmessage = w.onclose = w.onerror = null; };
  function drop() { const w = ws; ws = null; if (w) { mute(w); try { w.close(); } catch { } } if (up) { up = false; change(); } wait = now() + Math.min(5000, 500 * 2 ** fails++); }
  function dial() { if (dead) return; if (ws) drop(); begun = last = now(); try { ws = new WebSocket(at); } catch { return drop(); } const w = ws; w.onopen = () => { up = true; fails = 0; last = now(); change(); }; w.onmessage = e => { last = now(); if (typeof e.data === 'string' && e.data !== 'q') got(e.data, line); }; w.onclose = w.onerror = drop; }
  const line = { get up() { return up; }, heard: -1e9, send(text) { if (up && ws.readyState === 1 && ws.bufferedAmount < 40000) ws.send(text); }, again() { fails = 0; dial(); }, close() { dead = true; const w = ws; if (w) { mute(w); setTimeout(() => w.close(), 200); } ws = null; up = false; },
    tick(t) { if (dead) return; if (!ws) { if (t > wait) dial(); return; } if (!up && t - begun > 7000 || up && t - last > 16000) return drop(); if (up && t - ping > 6000) { ping = t; line.send('p'); } } };
  dial(); return line;
}

/** Opens the room. state(word) says how it is going: down, wait, away, full or joined. */
export async function open(state) {
  const host = !join, room = code() + (host ? '/h' : '/g'), my = {}, now = () => performance.now(), t0 = now();
  let cb = null, peer = null, far = null, heard = 0, seen = 0, n = 0, dirty = false, dead = false, sent = 0, told = '', hid = 0, noted = 0, full = 0;
  const tell = s => { if (!dead && s !== told) { told = s; state(s); } }, up = () => cb?.();
  const lines = RELAYS.map(a => relay(a + room, recv, () => check()));
  const cast = (o, all) => { const t = now(), m = JSON.stringify({ f: tag, t: peer || '*', ...o }), near = all ? [] : lines.filter(l => l.up && t - l.heard < 1500).sort((a, b) => b.won - a.won).slice(0, 1); for (const l of near.length ? near : lines) l.send(m); };
  function check() { const t = now(); tell(peer ? 'joined' : t < full ? 'full' : !lines.some(l => l.up) ? t - t0 > 5000 ? 'down' : '' : host || t - t0 < 6000 ? 'wait' : 'away'); }
  function flush(all) { dirty = false; if (dead || host && !peer) return; const t = now(); sent = t; my.v && (n = Math.max(n + 1, Date.now())); if (!my.v) return; if (!all && direct()) { try { if (dc.bufferedAmount < 30000) dc.send(JSON.stringify({ f: tag, t: peer, n, s: my })); } catch { } return; } cast({ n, s: my }, all === true); }
  function lose() { if (!peer) return; peer = far = null; seen = 0; hang(); up(); check(); }
  function recv(text, line) {
    if (dead || text.length > 12000) return; let m; try { m = JSON.parse(text); } catch { return; } if (!m || typeof m !== 'object' || typeof m.f !== 'string' || !/^[a-z0-9]{12}$/.test(m.f) || m.f === tag || m.t !== tag && m.t !== '*') return; const t = now();
    // Two can play. Whoever comes third is told so, unless the first friend has gone quiet
    if (m.f !== peer) { if (m.b || m.x && !peer) { if (m.x) { full = t + 4000; check(); } return; } if (peer && t - heard < 4500) { if (host && t - noted > 700) { noted = t; for (const l of lines) l.send(JSON.stringify({ f: tag, t: m.f, x: 1 })); } return; } if (!m.s) return; if (peer) lose(); peer = m.f; seen = 0; heard = t; setTimeout(offer, 700); }
    if (m.b) return lose(); heard = t; if (line) line.heard = t;
    if (typeof m.o === 'string' && host) return answer(m.o, m.i); if (typeof m.a === 'string' && !host) return accept(m.a, m.i);
    if (!Number.isFinite(m.n) || m.n <= seen || !m.s || typeof m.s !== 'object') return; if (line) for (const l of lines) l.won = (l.won || 0) * .9 + (l === line); seen = m.n; const first = !far; far = m.s; if (first) { check(); flush(true); } up();
  }

  // ---- The direct line. The relays carry the introduction, and take over again if it goes quiet
  let pc = null, dc = null, dcHeard = 0, tries = 0, offerId = 0; const direct = () => dc?.readyState === 'open' && now() - dcHeard < 900;
  function hang() { const p = pc; pc = dc = null; try { p?.close(); } catch { } }
  function wire(c) { dc = c; c.onopen = () => { dcHeard = now(); }; c.onmessage = e => { if (c !== dc || typeof e.data !== 'string') return; dcHeard = now(); recv(e.data, null); }; }
  const ready = p => new Promise(ok => { if (p.iceGatheringState === 'complete') return ok(); p.addEventListener('icegatheringstatechange', () => p.iceGatheringState === 'complete' && ok()); setTimeout(ok, 1800); });
  async function offer() { if (host || dead || !peer || direct() || tries > 3 || !window.RTCPeerConnection || window.noDirect) return; tries++; hang(); try { const p = pc = new RTCPeerConnection(ICE), i = ++offerId; wire(p.createDataChannel('d', { ordered: false, maxRetransmits: 0 })); await p.setLocalDescription(await p.createOffer()); await ready(p); if (p === pc) { cast({ o: p.localDescription.sdp, i }, true); setTimeout(() => { if (p === pc && dc?.readyState !== 'open') offer(); }, 9000); } } catch { } }
  let lastI = null; async function answer(sdp, i) { const k = peer + i; if (k === lastI || !window.RTCPeerConnection || window.noDirect) return; lastI = k; hang(); try { const p = pc = new RTCPeerConnection(ICE); p.ondatachannel = e => { if (p === pc) wire(e.channel); }; await p.setRemoteDescription({ type: 'offer', sdp }); await p.setLocalDescription(await p.createAnswer()); await ready(p); if (p === pc) cast({ a: p.localDescription.sdp, i }, true); } catch { } }
  async function accept(sdp, i) { if (i !== offerId || !pc || pc.signalingState !== 'have-local-offer') return; try { await pc.setRemoteDescription({ type: 'answer', sdp }); } catch { } }

  const bye = () => { if (peer) cast({ b: 1 }, true); }, timer = setInterval(() => { if (document.hidden) return; const t = now(); for (const l of lines) l.tick(t); if (peer && t - heard > 6000) lose(); if (t - sent > (peer ? 700 : 500)) flush(true); check(); }, 250);
  // Phones cut every line when you leave the page, for instance to send the code. Coming back dials again at once
  const back = () => { if (document.hidden) { hid = now(); return; } if (hid && now() - hid > 1500) { for (const l of lines) l.again(); if (peer) heard = now(); tries = 0; } hid = 0; }, net = () => { for (const l of lines) if (!l.up) l.again(); };
  document.addEventListener('visibilitychange', back); addEventListener('pagehide', bye); addEventListener('online', net); check();
  return {
    peers: () => [{ peer: tag, sameTab: true, presence: my }, ...(peer && far ? [{ peer, sameTab: false, presence: far }] : [])],
    async presence(o) { Object.assign(my, o); if (!dirty) { dirty = true; setTimeout(flush, Math.max(0, (direct() ? 30 : 55) - (now() - sent))); } }, onPeers(f) { cb = f; },
    how: () => ({ direct: direct(), lines: lines.map(l => l.up) }),
    close() { if (dead) return; bye(); dead = true; clearInterval(timer); document.removeEventListener('visibilitychange', back); removeEventListener('pagehide', bye); removeEventListener('online', net); hang(); for (const l of lines) l.close(); },
  };
}
