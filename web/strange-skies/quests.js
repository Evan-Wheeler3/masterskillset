// Jobs from the trading posts, and the story that leads from stone to stone toward the quasar. No drawing here.
import { Rng, hash, seedOf } from './rng.js';
import { makeSystem, nameOf } from './planets.js';
import { entries } from './journal.js';
import { GOODS } from './trade.js';
import { around, spotOf, about, HEART } from './stars.js';
export const MOST = 3, STEPS = 7;
export const STORY = [
  ['The first stone', 'To whoever lands here next. My name is Ilo Marr, and I fly alone. This stone hummed when I touched it, and then I knew the way to a star I had never heard of, a little closer to the bright middle of the sky. I am going there. If you can read this, the stone has given you the same star.'],
  ['The second stone', 'The stones are older than the trees around them. Somebody cut them in a hurry. I found tools lying where hands let go of them, and no bones anywhere. Whoever these people were, they did not die here. They left.'],
  ['The third stone', 'The machines do not hate us. I watched one for a whole night. It sweeps the steps, it chases the animals away, it waits. Somebody told it to keep this place ready. I do not think anybody told it for how long.'],
  ['The fourth stone', 'Each stone sings one note. In order, going inward, they make a scale, and the last note is missing. It is a strange thing to carry around in your head, a song with the end torn off.'],
  ['The fifth stone', 'There are pictures here. A black sky with no stars at all. Then a small fire in the middle, and all of them feeding it. Then a sky full of worlds, with roads of light between them. They did not find this sky. They lit it.'],
  ['The sixth stone', 'So that is what the quasar is. Not a wound. A lamp. It burns through a star every few thousand years, and the last time it ran low there were hands to feed it. I counted the marks on the wall twice. It is nearly time.'],
  ['The seventh stone', 'I am low on fuel and I have made up my mind. One jump left. If the sky was bright on your way here, I got there in time. If you are reading this, please come and see it. Nobody should be the only one who knows.'],
  ['The last note', 'Ilo\u2019s ship is here, parked neatly, its lights still on. Beside it stands a stone with room for one more name. When you write yours, it sings the note that was missing, and far behind you, one after another, every stone answers.'],
];
const land = s => s.worlds.filter(w => !w.giant);
// flat, dry, daylit ground, the same place every time
export function siteFor(w, seed) { const r = new Rng(hash(w.seed, seed)), l = Math.hypot(w.x, w.y, w.z) || 1, sun = [-w.x / l, -w.y / l, -w.z / l]; let best = null; for (let i = 0; i < 700; i++) { const y = r.range(-1, 1), a = r.range(0, 6.283), q = Math.sqrt(1 - y * y), d = [Math.cos(a) * q, y, Math.sin(a) * q], c = d[0] * sun[0] + d[1] * sun[1] + d[2] * sun[2]; if (c < .35) continue; const h = w.height(...d); if (h < 7 || h > 380) continue; const s = w.normal(d, 9).slope; if (!best || s < best.s) best = { d, s }; if (s < .07) break; } return best?.d || [0, 1, 0]; }

/* ---- jobs ---- */
const KINDS = { deliver: 'Delivery', find: 'Search', pirates: 'Pirates', rescue: 'Rescue' };
export function offers(place, sys, now, jobs, done, places) {
  const slot = Math.floor(now / 18e5), r = new Rng(hash(seedOf(place.key), slot)), out = [], ws = land(sys), here = +place.key.split('/').at(-2), take = (id, o) => { if (!jobs.some(j => j.id === id) && !done.includes(id)) out.push({ id, from: place.name, ...o }); };
  const id = i => `${place.key}|${slot}|${i}`; { const g = r.pick(Object.values(GOODS).filter(g => !g.late)).name, w = r.pick(ws.filter(w => w.i !== here)), s = w && r.pick(w.sites); if (s) take(id(0), { type: 'deliver', what: g, sys: sys.text, w: w.i, to: `${sys.text}/${w.i}/${s.i}`, toName: s.name, pay: r.int(8, 13) * 50, text: `Take a box of ${g.toLowerCase()} to ${s.name} on ${w.name}.` }); }
  { const [x, y] = spotOf(sys.text, places), near = around(x, y, 6.8).filter(s => s.text !== sys.text && !s.heart), s = near.length && r.pick(near); if (s) take(id(1), { type: 'deliver', what: 'sealed letter', sys: s.text, at: [s.x, s.y], station: true, to: `${s.text}/station`, toName: `${s.name} station`, pay: r.int(28, 40) * 50, text: `Carry a sealed letter to the space station at the star ${s.name}.` }); }
  { const w = r.pick(ws), e = r.pick(entries(w).filter(e => e.key !== 'boulder' && e.group !== 'Creature')); if (e) take(id(2), { type: 'find', sys: sys.text, w: w.i, key: e.key, pay: r.int(8, 14) * 50, text: `Scan ${/^[AEIOU]/.test(e.name) ? 'an' : 'a'} ${e.name} on ${w.name}.`, aim: e.name }); }
  { const w = r.pick(ws), n = r.int(1, 4); take(id(3), { type: 'pirates', sys: sys.text, w: w.i, n, pay: 500 + n * 300, text: `${n === 1 ? 'A pirate waits' : `${['', '', 'Two', 'Three'][n]} pirates wait`} in open space near ${w.name}. Drive ${n === 1 ? 'it' : 'them'} off.` }); }
  { const w = r.pick(ws), who = nameOf(r); take(id(4), { type: 'rescue', sys: sys.text, w: w.i, d: siteFor(w, slot + here * 7), who, pay: r.int(18, 26) * 50, text: `${who} crashed on ${w.name}. Find the wreck and bring ${who} to any trading post.` }); }
  { const w = r.pick(ws); if (r.next() < .4) take(id(5), { type: 'pirates', big: true, sys: sys.text, w: w.i, n: 2, pay: 4000, text: `A pirate warship hides in open space near ${w.name}. Bring it down.` }); }
  return out;
}
export const kindOf = j => j.big ? 'Warship' : KINDS[j.type];
// what to do next, in a few words
export const todo = (j, sys) => j.type === 'rescue' ? j.aboard ? `Bring ${j.who} to a trading post` : `Find ${j.who} at the wreck` : j.type === 'find' ? `Scan: ${j.aim}` : j.big ? 'Bring down the warship' : j.type === 'pirates' ? 'Drive off the pirates' : `Deliver to ${j.toName}`;

/* ---- the story ---- */
// the next stone: a star some way further in, and a place to stand on one of its worlds
export function nextStone(n, from, places) {
  if (n >= STEPS) return { sys: HEART, at: [0, 0], w: makeSystem(HEART).home, d: siteFor(land(makeSystem(HEART))[1], 900 + n) }; const [x, y] = spotOf(from, places), left = STEPS - n + 1, k = n === 0 ? 1 : (left - 1) / left, tx = x * k, ty = y * k; let s = null; if (n > 0) for (const q of around(tx, ty, 7)) { if (q.heart || q.text === from) continue; const d = Math.hypot(q.x - tx, q.y - ty); if (!s || d < s.d) s = { d, q }; }
  const text = s?.q.text || from, S = makeSystem(text), r = new Rng(hash(S.seed, 40 + n)), ws = land(S).filter(w => !['ember', 'ocean', 'toxic'].includes(w.type)), w = r.pick(ws); return { sys: text, at: s ? [s.q.x, s.q.y] : [x, y], w: w.i, d: siteFor(w, 900 + n) };
}
