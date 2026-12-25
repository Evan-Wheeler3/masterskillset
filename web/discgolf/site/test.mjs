// Plays rounds against a running server: node test.mjs [http://localhost:8787]
import assert from 'assert';
import { readFileSync } from 'fs';
import { choose, BOTS } from '../bots.js';
import { FEET, holeOf, person, skyFor, windOf } from '../round.js';
import { place } from '../real.js';
const at = process.argv[2] || 'http://localhost:8787', land = S => { const d = JSON.parse(readFileSync(new URL(`../courses/crockett-${holeOf(S)}/hole.json`, import.meta.url))); return place(d, windOf(S, d.north), skyFor(S)); };
const make = async () => { const r = await fetch(`${at}/api/rooms`, { method: 'POST' }); assert.equal(r.status, 200); return (await r.json()).code; };
const until = async (f, what) => { const t = Date.now(); for (;;) { const v = f(); if (v) return v; assert(Date.now() - t < 15000, `waited too long: ${what}`); await new Promise(r => setTimeout(r, 15)); } };
function join(code, name, key = crypto.randomUUID()) { const p = { name, key, got: [], S: null, id: null }, w = p.w = new WebSocket(`${at.replace('http', 'ws')}/api/rooms/${code}`); w.onopen = () => w.send(JSON.stringify({ do: 'hello', key, name, look: { shirt: 2 }, bag: [0, 5, 8, 13] })); w.onmessage = e => { const m = JSON.parse(e.data); p.got.push(m); if (m.type === 'hi') p.id = m.id; if (m.type === 'state') p.S = m.S; }; w.onclose = e => { p.shut = e.code; }; p.do = m => w.send(typeof m === 'string' ? m : JSON.stringify(m)); return p; }
const no = (p, code) => until(() => p.got.find(m => m.type === 'no' && m.code === code), `${p.name} refused with ${code}`);

const code = await make(); assert.match(code, /^[A-HJKMNP-Z2-9]{5}$/); const a = join(code, 'Ann'); await until(() => a.S, 'first player'); const b = join(code.toLowerCase(), 'Ann'), c = join(code, '<b>Cy</b>'); await until(() => a.S.players.length === 3, 'three players'); assert.equal(new Set(a.S.players.map(p => p.name)).size, 3, 'names differ');
assert(!JSON.stringify(a.got).includes(b.key), 'keys stay secret'); b.do({ do: 'start' }); await no(b, 'host'); a.do({ do: 'opts', opts: { list: 'one', hole: 3, mood: 'fall', wind: 'calm' } }); a.do({ do: 'start' }); await until(() => c.S?.phase === 'play', 'start'); const late = join(code, 'Late'); await no(late, 'started');
const all = [a, b, c], who = () => all.find(p => p.id === a.S.turn), wrong = all.find(p => p.id !== a.S.turn); wrong.do({ do: 'throw', t: { disc: 0, power: 1, aim: 0, tilt: 0, loft: 5, hand: 1 } }); await no(wrong, 'turn');
who().do({ do: 'aim', aim: 3, power: .5, disc: 5 }); await until(() => wrong.got.some(m => m.type === 'aim' && m.a.aim === 3), 'aim is passed on'); wrong.do({ do: 'say', i: 2 }); await until(() => who().got.some(m => m.type === 'say' && m.id === wrong.id), 'words are passed on');
for (const junk of ['{', '[]', 'null', '7', { do: 'throw', t: { disc: 99, power: 'x' } }, { do: '__proto__' }, { do: 'throw' }, 'x'.repeat(5000)]) who().do(junk);
let throws = 0; async function finish(ps) { while (ps[0].S.phase === 'play') { const S = ps[0].S, seq = S.seq; if (S.over) { for (const p of ps) p.do({ do: 'ready', k: S.k }); } else { const p = ps.find(q => q.id === S.turn), h = land(S), l = S.at[p.id].lie, d = Math.hypot(l.x - h.pin.x, l.z - h.pin.z); p.do({ do: 'throw', t: d <= 1.1 && S.at[p.id].n ? { tap: true } : await choose(h, l, person(S, p.id).bag, BOTS[1]) }); throws++; } await until(() => ps[0].S.seq > seq, 'the next move'); } }
// One drops out and comes back with the same key
const key = c.key, cid = c.id; c.w.close(); await until(() => !person(a.S, cid).on, 'seen as offline'); const c2 = join(code, 'Cy', key); await until(() => c2.S, 'back'); assert.equal(c2.id, cid); all[2] = c2;
await finish(all); await until(() => all.every(p => p.S.phase === 'done'), 'all see the end'); assert.deepEqual(b.S.cards, a.S.cards); a.do({ do: 'again' }); await until(() => b.S.phase === 'lobby', 'another round');
b.do({ do: 'leave' }); await until(() => a.S.players.length === 2, 'left'); await until(() => b.shut === 1000, 'closed'); const none = join('ZZZZ9', 'Nobody'); await no(none, 'none'); await until(() => none.shut === 4004, 'closed'); 
assert.equal((await fetch(`${at}/api/rooms`, { method: 'POST', headers: { origin: 'https://elsewhere.example' } })).status, 403); const page = await fetch(at); assert.match(page.headers.get('content-security-policy'), /default-src 'self'/); for (const p of [...all, late, none]) p.w.close(); console.log(`ok: ${throws} throws with 3 players on a ${FEET[2]} ft hole`); process.exit(0);
