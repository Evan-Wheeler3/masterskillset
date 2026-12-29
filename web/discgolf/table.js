// Where a round is played. A solo round lives on this phone, and a round with friends lives on the server. Both take the same moves and report back the same way:
// on.state(S, e): the round, and what just happened. on.aim, on.walk, on.say: a friend lining up a throw, walking around, or saying something. on.link(up): the connection. on.no(code): a move was refused
import { BOTS, choose } from './bots.js';
import { Foul, TAP, act, add, fresh, person } from './round.js';

const SOLO = 'disc-golf-round', copy = S => JSON.parse(JSON.stringify(S));
export const saved = () => { try { const S = JSON.parse(localStorage.getItem(SOLO)); return S?.phase === 'play' ? S : null; } catch { return null; } };
export const forget = () => { try { localStorage.removeItem(SOLO); } catch {} };
export function solo({ me, opts, bots = [], from, land, on }) {
  const S = from || fresh(opts, Math.floor(Math.random() * 2 ** 32)); let shut = false, thinking = false;
  if (!from) { add(S, { id: 'me', ...me }); for (const i of bots) add(S, { id: `bot${i}`, name: BOTS[i].name, look: BOTS[i].look, bag: [], bot: i + 1 }); }
  const keep = () => { try { if (S.phase === 'play') localStorage.setItem(SOLO, JSON.stringify(S)); else forget(); } catch {} };
  const T = { id: 'me', code: null, solo: true, do(m) { try { const e = act(S, 'me', m, land()); keep(); on.state(copy(S), e); } catch (x) { if (!(x instanceof Foul)) throw x; on.no(x.message, m.do); } }, aim() {}, say() {}, walk() {}, move() {}, fast() {}, close() { shut = true; },
    // The page calls this once it has shown everything so far, so a computer player only throws when you are watching
    async shown() { const p = S.phase === 'play' && person(S, S.turn); if (shut || thinking || !p?.bot) return; thinking = true; const hole = land(), a = S.at[p.id], d = Math.hypot(a.lie.x - hole.pin.x, a.lie.z - hole.pin.z), t0 = performance.now(), t = d <= TAP && a.n ? { tap: true } : await choose(hole, a.lie, p.bag, BOTS[p.bot - 1]); if (!shut && !t.tap) { on.aim(p.id, { ...t, power: 0 }); await new Promise(r => setTimeout(r, Math.max(500, 1500 - (performance.now() - t0)))); } thinking = false; if (shut) return; const e = act(S, p.id, { do: 'throw', t }, hole); keep(); on.state(copy(S), e); } };
  queueMicrotask(() => { if (from) on.state(copy(S), { kind: 'here' }); else T.do({ do: 'start' }); }); return T;
}

const KEY = 'disc-golf-key', key = () => { let k; try { k = localStorage.getItem(KEY); } catch {} if (!k) { k = [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join(''); try { localStorage.setItem(KEY, k); } catch {} } return k; };
export async function host() { const r = await fetch('/api/rooms', { method: 'POST' }); if (!r.ok) throw Error(r.status === 429 ? 'busy' : 'off'); return (await r.json()).code; }
export function friends({ code, me, on }) {
  let ws, shut = false, tries = 0, beat, heard = 0, again; const T = { id: null, code, solo: false, do: m => { if (ws?.readyState === 1) ws.send(JSON.stringify(m)); else on.no('off', m.do); }, aim: a => ws?.readyState === 1 && ws.send(JSON.stringify({ do: 'aim', ...a })), walk: w => ws?.readyState === 1 && ws.send(JSON.stringify({ do: 'walk', ...w })), move: i => ws?.readyState === 1 && ws.send(JSON.stringify({ do: 'move', i })), fast: (key, on) => ws?.readyState === 1 && ws.send(JSON.stringify({ do: 'fast', key, on })), say: i => ws?.readyState === 1 && ws.send(JSON.stringify({ do: 'say', i })), shown() {}, close() { shut = true; clearInterval(beat); clearTimeout(again); ws?.close(); } };
  const open = () => {
    if (shut) return; clearTimeout(again); const w = ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/api/rooms/${code}`); heard = Date.now();
    w.onopen = () => w.send(JSON.stringify({ do: 'hello', key: key(), ...me() }));
    w.onmessage = e => { if (w !== ws || shut || T.quiet) return; heard = Date.now(); if (e.data === 'pong') return; const m = JSON.parse(e.data); if (m.type === 'hi') { T.id = m.id; tries = 0; on.link(true); } else if (m.type === 'state') on.state(m.S, m.e); else if (m.type === 'aim') on.aim(m.id, m.a); else if (m.type === 'walk') on.walk(m.id, m); else if (m.type === 'say') on.say(m.id, m.i); else if (m.type === 'move') on.move(m.id, m.i); else if (m.type === 'fast') on.fast(m.key, m.on); else if (m.type === 'no') { if (!T.id) { T.close(); on.gone(m.code); } else on.no(m.code, m.do); } };
    w.onclose = e => { if (shut || T.quiet || w !== ws) return; if (e.code === 4001 || e.code === 4004) { T.close(); return on.gone(e.code === 4001 ? 'elsewhere' : 'none'); } on.link(false); if (!T.id && tries > 2) { T.close(); return on.gone('off'); } again = setTimeout(open, Math.min(8000, 500 * 1.7 ** tries++)); };
  };
  // A phone that slept may hold a dead connection, so it is checked often and when the page comes back
  const check = () => { if (shut || !ws) return; if (ws.readyState === 1) { if (Date.now() - heard > 25000) { const w = ws; ws = null; w.close(); on.link(false); open(); } else ws.send('ping'); } }; beat = setInterval(check, 9000); document.addEventListener('visibilitychange', () => { if (!document.hidden && !shut) { if (ws?.readyState > 1) { tries = 0; open(); } else check(); } });
  open(); return T;
}
