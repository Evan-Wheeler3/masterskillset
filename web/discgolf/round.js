// The rules of a round: who plays, whose turn it is, where each disc lies and what everyone has scored. No graphics and no network.
// A solo round runs this on the phone, and a round with friends runs the same file on the server, so both play alike.
import { BAG, DISCS, ROOM, WAYS, baseOf, play, wayOf } from './flight.js';
import { rng } from './hole.js';
import { blocked } from './stand.js';
import { MOODS, skyOf } from './mood.js';
import { SCENES } from './scenes.js';

export const PARS = [3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3], FEET = [316, 312, 272, 369, 228, 182, 193, 185, 335, 300, 230, 276, 218, 435, 252, 231, 294, 366];
export const PLAYERS = 6, MOST = 10, TAP = 1.1;   // players in a round. Throws on one hole before you pick up. Metres from the pin where the last one is a tap-in
export const LISTS = { all: PARS.map((_, i) => i + 1), front: [1, 2, 3, 4, 5, 6, 7, 8, 9], back: [10, 11, 12, 13, 14, 15, 16, 17, 18] };
const WINDS = { calm: [0, 3], some: [2, 8], strong: [8, 14] };

export class Foul extends Error {}   // a move the rules do not allow. Its message is a short code the page turns into words
const foul = code => { throw new Foul(code); }, num = (x, a, b) => typeof x === 'number' && x >= a && x <= b, pick = (x, list, or) => list.includes(x) ? x : or;
export const tidy = (s, most = 14) => [...String(s ?? '').normalize('NFKC').replace(/[\p{C}\p{M}\s]+/gu, ' ').trim()].slice(0, most).join('').trim();
// How a player looks: numbers into the lists in people.js
const LOOK = { build: 2, skin: 6, hair: 5, tone: 6, hat: 4, shirt: 10, legs: 6 };
export const lookOf = l => Object.fromEntries(Object.entries(LOOK).map(([k, n]) => [k, Number.isInteger(l?.[k]) && l[k] >= 0 && l[k] < n ? l[k] : 0]));
export const bagOf = b => { const o = [...new Set(Array.isArray(b) ? b : [])].filter(i => Number.isInteger(i) && DISCS[i]).slice(0, ROOM).sort((a, b) => a - b); return o.some(i => DISCS[i].kind === 'Putter') && o.length > 1 ? o : [...BAG]; };
export const optsOf = o => { const list = pick(o?.list, ['all', 'front', 'back', 'one'], 'all'); return { list, hole: Number.isInteger(o?.hole) && o.hole >= 1 && o.hole <= 18 ? o.hole : 1, mood: pick(o?.mood, ['sun', ...Object.keys(MOODS)], 'sun'), wind: pick(o?.wind, Object.keys(WINDS), 'some'), ...o?.zebra === true && { zebra: true } }; };

export const fresh = (opts, seed) => ({ phase: 'lobby', opts: optsOf(opts), seed: seed >>> 0, host: null, players: [], list: [], k: 0, order: [], at: {}, cards: {}, turn: null, ready: [], seq: 0, last: null, wild: false, shown: { up: [], down: [] } });
export const person = (S, id) => S.players.find(p => p.id === id);
export const holeOf = S => S.list[S.k], par = S => PARS[holeOf(S) - 1];
// One wind crosses the whole park, and shifts a little from hole to hole. north: the way the hole runs, as a compass bearing in radians
export function windOf(S, north) {
  const [lo, hi] = WINDS[S.opts.wind], day = rng(S.seed), way = day() * 360, much = day(), r = rng(S.seed + 977 * holeOf(S)); r();
  return { mph: Math.round(Math.max(lo, Math.min(hi, lo + (hi - lo) * much + (r() - .5) * 3))), deg: Math.round((way + (r() - .5) * 50 - north * 180 / Math.PI + 1080) % 360) };
}
export const skyFor = S => skyOf(S.opts.mood);

export function add(S, { id, name, look, bag, bot }) {
  if (person(S, id)) return person(S, id); if (S.phase !== 'lobby') foul('started'); if (S.players.length >= PLAYERS) foul('full');
  let n = tidy(name) || 'Player', k = 2; const base = n; while (S.players.some(p => p.name.toLowerCase() === n.toLowerCase())) n = `${tidy(base, 11)} ${k++}`;
  const p = { id, name: n, look: lookOf(look), bag: bagOf(bag), on: true, ...(bot ? { bot } : {}) }; S.players.push(p); S.host ||= id; return p;
}

const live = S => S.players.filter(p => !p.gone && !p.away), far = (S, id, pin) => { const l = S.at[id].lie; return Math.hypot(l.x - pin.x, l.z - pin.z); };
// Tee honors: the best score on the last hole throws first, and a tie keeps the order it had. Off the tee, whoever is farthest from the pin
export function begin(S) {
  const last = S.k ? id => S.cards[id]?.[S.k - 1]?.n ?? 99 : () => 0; const was = S.order.length ? S.order : S.players.map(p => p.id);
  S.order = [...was].map((id, i) => [id, last(id), i]).sort((a, b) => a[1] - b[1] || a[2] - b[2]).map(a => a[0]); S.ready = []; S.over = false; S.at = {};
  for (const p of S.players) { if (!p.gone && p.on) p.away = false; S.at[p.id] = { lie: { x: 0, z: 0 }, n: 0, pen: 0, putts: 0, done: false }; } follow(S, { x: 0, z: 0 });
}
function follow(S, pin) {   // who is next, or the hole is over
  const left = live(S).filter(p => !S.at[p.id].done), tee = S.order.find(id => left.some(p => p.id === id) && !S.at[id].n);
  S.turn = tee || left.sort((a, b) => far(S, b.id, pin) - far(S, a.id, pin) || S.order.indexOf(a.id) - S.order.indexOf(b.id))[0]?.id || null; if (S.turn || S.over) return; S.over = true;
  for (const p of S.players) { const a = S.at[p.id]; (S.cards[p.id] ||= [])[S.k] = a.done ? { n: a.n + a.pen, pen: a.pen, putts: a.putts, one: a.done === 'in' && a.n === 1, up: a.done === 'up', long: a.long || 0, near: a.near || 0 } : { n: par(S) + 4, pen: 0, putts: 0, up: true, missed: true }; }   // a player who was away gets four over
}
export const total = (S, id) => (S.cards[id] || []).reduce((t, c, i) => c ? { n: t.n + c.n, over: t.over + c.n - PARS[S.list[i] - 1], holes: t.holes + 1 } : t, { n: 0, over: 0, holes: 0 });

// The spot to throw from: beside the disc, but never inside a tree. If a trunk or thick branches are in the way you step back from the pin, never closer
export function stance(hole, x, z) {
  const open = (x, z) => { const y = hole.height(x, z) + 1.25; return !hole.out(x, z) && !blocked(hole.wood.near, x, y, z, .32); }; if (open(x, z)) return { x, z };
  const d = Math.hypot(x - hole.pin.x, z - hole.pin.z), away = Math.atan2(z - hole.pin.z, x - hole.pin.x);
  for (let r = .3; r < 9; r += .3) for (const a of [0, .4, -.4, .8, -.8, 1.2, -1.2, 1.5, -1.5]) { const u = x + Math.cos(away + a) * r, v = z + Math.sin(away + a) * r; if (Math.hypot(u - hole.pin.x, v - hole.pin.z) >= d - .01 && open(u, v)) return { x: u, z: v }; }
  return { x, z };
}
// After going out of bounds: a metre in from where the disc was last in bounds
export function drop(hole, [x, z]) {
  let best = { x, z }, most = -1; for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2, u = x + Math.cos(a), v = z + Math.sin(a); if (hole.out(u, v)) continue; let n = 0; for (let j = 0; j < 16; j++) { const b = j / 8 * Math.PI, r = j % 2 ? 1 : 2; n += !hole.out(u + Math.cos(b) * r, v + Math.sin(b) * r); } if (n > most) most = n, best = { x: u, z: v }; }
  return stance(hole, best.x, best.z);
}

// Only a throw the page itself could make, rounded the way the page rounds it
export function legal(t, p) {
  if (!t || !p.bag.includes(t.disc) || t.hand !== 1 && t.hand !== -1 || !num(t.power, .02, 1) || !num(t.aim, -720, 720) || t.way !== undefined && (t.putt || !Object.hasOwn(WAYS, t.way)) || !num(t.tilt, -230, 230) || !num(t.loft, -5, 80)) foul('throw');
  const w = wayOf(t); if (w.hand && t.hand !== w.hand || !num(t.tilt - baseOf(t), -w.give - 5, w.give + 5) || !num(t.loft, -5, w.loft[1] + 5)) foul('throw');
  return { disc: t.disc, hand: t.hand, power: +t.power.toFixed(4), aim: +t.aim.toFixed(2), tilt: +t.tilt.toFixed(1), loft: +t.loft.toFixed(1), putt: !!t.putt, ...t.way && { way: t.way } };
}
// Zebra Mode: the cutscene for a finished hole. Every one in the pool is seen before any comes back, and never the same one twice in a row
export function scene(S, over_, one) {
  const pool = one || over_ < 0 ? 'up' : over_ > 0 ? 'down' : null; if (!pool) return null; const all = SCENES[pool], was = (S.shown ||= { up: [], down: [] })[pool].filter(i => all.includes(i)), last = was.at(-1);
  let left = all.filter(i => !was.includes(i)); if (!left.length) { left = all.filter(i => i !== last || all.length === 1); was.length = 0; } const r = rng(S.seed + 7919 * (S.seq + 1)); r(); const id = left[Math.floor(r() * left.length)]; S.shown[pool] = [...was, id]; return { pool, id, seed: Math.floor(r() * 2 ** 31) };
}
// Who may speed up what is playing for everyone: whoever threw. The host may if that was a computer player or someone who has gone
export const hurries = (S, id) => { const p = person(S, S.last); return !!p && (p.id === id || S.host === id && (!!p.bot || p.gone || !p.on)); };
const round = v => +v.toFixed(3);
function thrown(S, p, raw, hole) {
  const a = S.at[p.id], from = { ...a.lie }, away = Math.hypot(from.x - hole.pin.x, from.z - hole.pin.z), e = { kind: 'throw', id: p.id, from, hole: S.k }; if (S.turn !== p.id) foul('turn');
  a.n++; if (away <= 10.06 && a.n > 1) a.putts++;   // a putt is any throw from inside the circle, 33 feet
  if (raw?.tap) { if (away > TAP || a.n === 1) foul('throw'); Object.assign(e, { tap: true, in: true }); a.done = 'in'; }
  else {
    const t = legal(raw, p), o = play(t, hole, from), [x, y, z] = o.s.p; Object.assign(e, { t, rest: [...o.s.p, ...o.s.n].map(round), in: o.in, ob: o.ob, tree: o.tree, metal: o.metal, far: round(o.far) });
    if (o.in) { a.done = 'in'; a.long = round(away); a.near = a.n === 1 ? 0 : a.near; }
    else { if (a.n === 1 && !o.ob) a.near = round(o.far); if (o.ob) { a.pen++; a.lie = drop(hole, o.last); } else a.lie = stance(hole, x, z); a.lie = { x: round(a.lie.x), z: round(a.lie.z) }; a.disc = o.ob ? null : e.rest; if (a.n + a.pen >= MOST) a.done = 'up'; }
  }
  e.lie = { ...a.lie }; e.n = a.n; e.pen = a.pen; e.done = a.done; S.last = p.id; if (S.opts.zebra && e.done) { const c = scene(S, e.n + e.pen - par(S), e.in && e.n === 1); if (c) e.cut = c; } follow(S, hole.pin); return e;
}

// Everything a player can do. hole: the land of the hole being played (real.js). Returns what happened, for the page to show
export function act(S, id, m, hole) {
  const p = person(S, id), host = S.host === id; if (!p) foul('who'); let e = { kind: m.do, id };
  if (m.do === 'throw') e = thrown(S, p, m.t, hole);
  else if (m.do === 'me') { if (S.phase === 'lobby') p.name = S.players.some(q => q !== p && q.name.toLowerCase() === tidy(m.name).toLowerCase()) ? p.name : tidy(m.name) || p.name; if (m.look) p.look = lookOf(m.look); if (m.bag && S.phase === 'lobby') p.bag = bagOf(m.bag); }
  else if (m.do === 'opts') { if (!host || S.phase !== 'lobby') foul('host'); S.opts = optsOf(m.opts); }
  else if (m.do === 'start') { if (!host || S.phase !== 'lobby') foul('host'); S.phase = 'play'; S.wild = !!S.opts.zebra; S.list = S.opts.list === 'one' ? [S.opts.hole] : LISTS[S.opts.list]; S.k = 0; S.players = S.players.filter(q => q.on); S.order = []; begin(S); }
  else if (m.do === 'zebra') { if (!host || S.phase !== 'play') foul('host'); const { zebra, ...rest } = S.opts; S.opts = m.on ? { ...rest, zebra: true } : rest; if (m.on) S.wild = true; e.on = !!m.on; }   // switched during a round. A round that was ever wild keeps its stats apart
  else if (m.do === 'ready') { if (S.phase !== 'play' || !S.over || m.k !== S.k) foul('late'); if (!S.ready.includes(id)) S.ready.push(id); e = onward(S) || e; }
  else if (m.do === 'skip') { const q = person(S, S.turn); if (S.phase !== 'play' || !q || q === p || q.id !== m.who || q.on && !(host && m.slow)) foul('skip'); q.away = true; e.who = q.id; follow(S, hole.pin); }
  else if (m.do === 'back') { if (!p.away) return null; p.away = false; if (S.phase === 'play' && !S.over) follow(S, hole.pin); }
  else if (m.do === 'leave') { p.on = false; p.gone = true; if (host) S.host = S.players.find(q => !q.gone && q.on)?.id || S.players.find(q => !q.gone)?.id || null; if (S.phase === 'lobby') S.players = S.players.filter(q => q !== p); else if (S.phase === 'play') { if (S.over) e = onward(S) || e; else follow(S, hole.pin); } }
  else if (m.do === 'again') { if (!host || S.phase !== 'done') foul('host'); const on = S.players.filter(q => !q.gone); Object.assign(S, fresh(S.opts, S.seed * 31 + 7), { players: on, host: S.host, seq: S.seq }); for (const q of on) q.away = false; }
  else foul('what');
  S.seq++; return e;
}
// Once everyone who is here has seen the scores, the next hole begins
export function onward(S) {
  if (S.phase !== 'play' || !S.over || !S.players.every(p => p.gone || !p.on || p.bot || S.ready.includes(p.id)) || !S.ready.length) return null;
  if (S.k + 1 >= S.list.length) { S.phase = 'done'; S.turn = null; return { kind: 'done' }; } S.k++; begin(S); return { kind: 'hole' };
}
export const over = n => n > 0 ? `+${n}` : n < 0 ? `\u2212${-n}` : 'E';
export const called = (c, p) => c.missed ? 'Missed' : c.up ? 'Picked up' : c.one ? 'Ace' : { [-3]: 'Albatross', [-2]: 'Eagle', [-1]: 'Birdie', 0: 'Par', 1: 'Bogey', 2: 'Double bogey', 3: 'Triple bogey' }[c.n - p] || `${over(c.n - p)}`;
