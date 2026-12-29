// The server for rounds with friends. Each round is one Room, found by its invite code. The Room runs the same rules and physics as the page (round.js, flight.js),
// so where a disc lands and whose turn it is are decided here, never by a player's phone.
import { DurableObject } from 'cloudflare:workers';
import { Foul, act, add, fresh, holeOf, hurries, onward, person, skyFor, windOf } from '../round.js';
import { place } from '../real.js';

const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', CODE = /^[A-HJKMNP-Z2-9]{5}$/, IDLE = 36e5 * 36;   // no I, L, O, 0 or 1, which look alike. A round nobody touches for a day and a half is deleted
const json = (body, status = 200) => Response.json(body, { status, headers: { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } });
const code = () => { let o = ''; while (o.length < 5) { const [b] = crypto.getRandomValues(new Uint8Array(1)); if (b < 248) o += LETTERS[b % 31]; } return o; };
const own = (req, url) => { const o = req.headers.get('origin'); return !o || URL.canParse(o) && new URL(o).host === url.host; };

export default {
  async fetch(req, env) {
    const url = new URL(req.url), ws = /^\/api\/rooms\/(\w+)$/.exec(url.pathname); if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(req);
    if (!own(req, url)) return json({ error: 'origin' }, 403); const busy = async () => !(await env.LIMIT.limit({ key: req.headers.get('cf-connecting-ip') || 'local' })).success;
    if (url.pathname === '/api/rooms' && req.method === 'POST') { if (await busy()) return json({ error: 'busy' }, 429); for (let i = 0; i < 6; i++) { const c = code(); if (await env.ROOMS.getByName(c).open()) return json({ code: c }); } return json({ error: 'full' }, 503); }
    if (ws && req.headers.get('upgrade') === 'websocket') { const c = ws[1].toUpperCase(); if (!CODE.test(c)) return json({ error: 'code' }, 404); if (await busy()) return json({ error: 'busy' }, 429); return env.ROOMS.getByName(c).fetch(req); }
    return json({ error: 'nothing here' }, 404);
  },
};

const LAND = new Map();   // the ground of each hole, read when first needed. Only the last few are kept
async function land(env, S) {
  const n = holeOf(S); if (!LAND.has(n)) { const r = await env.ASSETS.fetch(`https://assets/courses/crockett-${n}/play.json`); if (!r.ok) throw Error(`hole ${n}: ${r.status}`); LAND.set(n, await r.json()); if (LAND.size > 4) LAND.delete(LAND.keys().next().value); }
  const d = LAND.get(n); return place(d, windOf(S, d.north), skyFor(S));
}
const num = x => typeof x === 'number' && Number.isFinite(x) ? x : 0, clip = x => Math.max(-400, Math.min(400, num(x)));

export class Room extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env); this.pace = new WeakMap(); ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
    ctx.blockConcurrencyWhile(async () => { const k = await ctx.storage.get(['S', 'keys', 'used']); this.S = k.get('S') || null; this.keys = k.get('keys') || {}; this.used = k.get('used') || 0; });
  }
  async open() { if (this.S) return false; this.S = fresh({}, crypto.getRandomValues(new Uint32Array(1))[0]); this.keep(); return true; }
  keep() { const now = Date.now(); this.ctx.storage.put({ S: this.S, keys: this.keys }); if (now - this.used > 36e5) { this.used = now; this.ctx.storage.put('used', now); this.ctx.storage.setAlarm(now + IDLE); } }
  async alarm() { if (Date.now() - this.used < IDLE - 6e4) return this.ctx.storage.setAlarm(this.used + IDLE); for (const w of this.ctx.getWebSockets()) w.close(4004, 'over'); await this.ctx.storage.deleteAll(); this.S = null; this.keys = {}; this.used = 0; }
  async fetch() {
    const { 0: page, 1: here } = new WebSocketPair(); this.ctx.acceptWebSocket(here); if (!this.S) { here.send('{"type":"no","code":"none"}'); here.close(4004, 'none'); }   // sent over the socket, as a page cannot read why a socket was refused
    else if (this.ctx.getWebSockets().length > 24) here.close(4008, 'busy'); return new Response(null, { status: 101, webSocket: page });
  }
  send(w, o) { try { w.send(JSON.stringify(o)); } catch {} }
  all(o, not) { const s = JSON.stringify(o); for (const w of this.ctx.getWebSockets()) if (w !== not && w.deserializeAttachment()?.id) try { w.send(s); } catch {} }
  tell(e) { this.keep(); this.all({ type: 'state', S: this.S, e }); }
  fast(w) { const now = Date.now(), p = this.pace.get(w) || { left: 40, at: now }; p.left = Math.min(40, p.left + (now - p.at) / 1000 * 10); p.at = now; this.pace.set(w, p); return --p.left < 0; }

  async webSocketMessage(w, raw) {
    if (typeof raw !== 'string' || raw.length > 4000 || !this.S || this.fast(w)) return; let m; try { m = JSON.parse(raw); } catch { return; } if (!m || typeof m !== 'object') return; const id = w.deserializeAttachment()?.id;
    try {
      if (m.do === 'hello') return await this.hello(w, m); if (!id) return;
      if (m.do === 'aim') { if (this.S.turn === id) this.all({ type: 'aim', id, a: { aim: num(m.aim), power: num(m.power), tilt: num(m.tilt), disc: Number.isInteger(m.disc) ? m.disc : 0, hand: m.hand === -1 ? -1 : 1, putt: !!m.putt, ...['roll', 'tomahawk', 'thumber', 'grenade'].includes(m.way) && { way: m.way } } }, w); return; }
      if (m.do === 'walk') { if (this.S.phase === 'play' && (this.S.turn !== id || this.S.opts.zebra)) this.all({ type: 'walk', id, x: clip(m.x), z: clip(m.z), v: Math.max(0, Math.min(11, num(m.v))) }, w); return; }
      if (m.do === 'move') { if (this.S.phase === 'play' && this.S.opts.zebra && Number.isInteger(m.i) && m.i >= -1 && m.i < 40) this.all({ type: 'move', id, i: m.i }, w); return; }   // -1: a jump. The rest are emotes, in moves.js
      if (m.do === 'fast') { if (typeof m.key === 'string' && /^[\w.]{1,40}$/.test(m.key) && hurries(this.S, id)) this.all({ type: 'fast', key: m.key, on: !!m.on }, w); return; }
      if (m.do === 'say') { if (Number.isInteger(m.i) && m.i >= 0 && m.i < 12) this.all({ type: 'say', id, i: m.i }, w); return; }
      const hole = this.S.phase === 'play' ? await land(this.env, this.S) : null; if (hole && holeOf(this.S) !== +hole.real.id.split('-')[1]) return;   // the hole changed while its land was being read
      const e = act(this.S, id, m, hole); if (e) this.tell(e); if (m.do === 'leave') { this.forget(id); w.serializeAttachment(null); w.close(1000, 'left'); }
    } catch (x) { if (!(x instanceof Foul)) console.error(x.stack || x); this.send(w, { type: 'no', code: x instanceof Foul ? x.message : 'error', do: m.do }); }
  }
  // key: a secret the phone made up. It brings a player back to their own place after losing the connection
  async hello(w, m) {
    if (typeof m.key !== 'string' || !/^[\w-]{20,64}$/.test(m.key)) return; let id = this.keys[m.key];
    if (!id) { id = `p${Object.keys(this.keys).length + 1}${Math.random().toString(36).slice(2, 5)}`; add(this.S, { id, name: m.name, look: m.look, bag: m.bag }); this.keys[m.key] = id; }
    const p = person(this.S, id); if (!p) { delete this.keys[m.key]; return this.hello(w, m); }
    for (const o of this.ctx.getWebSockets()) if (o !== w && o.deserializeAttachment()?.id === id) { o.serializeAttachment(null); o.close(4001, 'elsewhere'); }
    w.serializeAttachment({ id }); p.on = true; if (this.S.phase === 'play' && p.away) act(this.S, id, { do: 'back' }, await land(this.env, this.S)); this.S.seq++; this.send(w, { type: 'hi', id }); this.tell({ kind: 'here', id });
  }
  forget(id) { for (const k in this.keys) if (this.keys[k] === id) delete this.keys[k]; this.keep(); if (!this.S.players.length) { this.S = null; this.keys = {}; this.ctx.storage.deleteAll(); } }
  async webSocketClose(w) {
    const id = w.deserializeAttachment()?.id, p = id && this.S && person(this.S, id); if (!p || this.ctx.getWebSockets().some(o => o !== w && o.deserializeAttachment()?.id === id)) return;
    p.on = false; if (this.S.host === id && this.S.phase !== 'play') this.S.host = this.S.players.find(q => q.on)?.id || id; this.S.seq++; this.tell(onward(this.S) || { kind: 'lost', id });
  }
  webSocketError(w) { return this.webSocketClose(w); }
}
