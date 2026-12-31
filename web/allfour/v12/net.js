// Carries both fighters' state between two phones.
// On the web the two are joined by a room code (link.js). Inside Claude it uses the page's own room. Each player keeps one small state object that the
// platform shares, so there is no server and nothing to resend: a lost update is replaced by the next one.
import { open } from './link.js';
let room = null, asked = null, mine = {}, tick = 0; const hooks = { status() { }, found() { }, state() { }, left() { } };
export const web = !window.claude;
export const net = { ok: null, line: '', to: null, mode: 'off', here: 0, hooks, how: () => room?.how?.(), get id() { return room?.peers().find(p => p.sameTab)?.peer || null; } };
const put = o => { Object.assign(mine, o); room?.presence(o).catch(() => { }); };
const num = x => Number.isFinite(x) ? x : 0;
export function connect() {
  return asked ||= (async () => { try { room = web ? await open(s => { net.line = s; hooks.status(); }) : await window.claude.use?.('room') || null; } catch { room = null; }
    net.ok = !!room; if (!room) { asked = null; hooks.status(); return false; }
    const gone = () => { net.ok = false; asked = null; if (net.mode === 'duel') hooks.left('gone'); net.mode = 'off'; hooks.status(); };
    room.onPeers(look, gone); return true; })();
}
const others = () => room ? room.peers().filter(p => !p.sameTab && p.kind !== 'agent' && p.presence && p.presence.v === 1) : [];
/** Start looking. look = { skin, el, arena } is what the other side needs to draw you. */
export async function seek(me) { net.mode = 'seek'; net.to = null; hooks.status(); if (!await connect()) { net.mode = 'off'; hooks.status(); return; } if (net.mode !== 'seek') { if (web && net.mode === 'off') stop(); return; } put({ v: 1, st: 'want', to: null, me, s: null }); look(); clearInterval(tick); tick = setInterval(look, 400); }
export function stop() { clearInterval(tick); net.mode = 'off'; net.to = null; if (room) put({ st: 'idle', to: null, s: null }); if (web && room) { room.close(); room = asked = null; net.line = ''; } }
/** Everyone looking asks the waiting player with the lowest id, so any crowd settles into pairs. */
let beat = 0, lost = 0, heard = 0, lastN = -1;
function look() {
  const id = net.id, all = others(); net.here = all.length; if (!id) return;
  if (net.mode === 'seek') {
    const free = all.filter(p => p.presence.st === 'want' || p.presence.to === id), yes = free.find(p => p.presence.to === id && net.to === p.peer);
    if (yes) { net.mode = 'duel'; clearInterval(tick); tick = setInterval(look, 400); lost = 0; lastN = -1; heard = performance.now(); put({ st: 'duel' }); hooks.found(yes.presence.me || {}, id < yes.peer); return; }
    const t = free.map(p => p.peer).sort()[0] || null; if (t !== net.to) { net.to = t; put({ to: t }); } if (performance.now() - beat > 1500) { beat = performance.now(); put({ st: 'want', to: net.to, k: beat | 0 }); } hooks.status(); return;
  }
  if (net.mode === 'duel') { const p = all.find(q => q.peer === net.to), now = performance.now(), s = p?.presence; if (!s || s.to !== id) { lost ||= now; if (now - lost > 3500) { stop(); hooks.left('left'); } return; } lost = 0;
    if (s.s && typeof s.s === 'object' && num(s.s.n) !== lastN) { lastN = num(s.s.n); heard = now; hooks.state(s.s); } else if (now - heard > 12000) { stop(); hooks.left('quiet'); } }
}
export const send = s => put({ s });
