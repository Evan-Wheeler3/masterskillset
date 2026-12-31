import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DRINKS, EXTRAS, GLASSES, ITEMS, NIGHTS, Night, REGULARS, RULES, SHOP, judge, nextStep, random } from './rules.js';
import { parse, proof } from '../kit/v1/story.js';
// Every drink can be made on the night it appears
for (const [k, d] of Object.entries(DRINKS)) { for (const i in d.pour) assert.ok(ITEMS[i].night <= d.night, `${k} needs ${i}`); if (d.top) assert.ok(EXTRAS[d.top].night <= d.night, k); if (d.shake) assert.ok(EXTRAS.shake.night <= d.night, k); assert.ok((GLASSES[d.glass].night || 1) <= d.night, k); assert.ok(Object.values(d.pour).reduce((a, b) => a + b) <= .95, `${k} fits its glass`); }
for (const night of NIGHTS) night.forEach(w => w && assert.ok(DRINKS[REGULARS[w]].night <= NIGHTS.indexOf(night) + 1, w));
// Robots tend the bar. care: how well they stop pouring
function shift(night, seed, care) {
  const n = new Night(night, seed), r = random(seed), dt = 1 / 30; let hand = null, think = 0, worst = 0;
  while (!n.over && n.t < 600) { n.step(dt); worst = Math.max(worst, ...n.waiting.map(g => g.t)); if (care === null || (think -= dt) > 0) continue; const g = n.waiting.sort((a, b) => b.t - a.t)[0]; if (!g) continue; if (care === 'wild') { think = .3; const a = r(); a < .3 ? n.glass(Object.keys(GLASSES)[r() * 4 | 0]) : a < .7 ? n.pour(Object.keys(ITEMS)[r() * 10 | 0], .5) : a < .85 ? n.extra('ice') : n.serve(); continue; }
    if (hand) { n.pour(hand.id, dt); if (n.made.level >= hand.stop) { hand = null; think = .5; } continue; }
    const s = nextStep(n.made, g.want); if (!s) { n.serve(g); think = 1; } else if (s.do === 'glass') { n.glass(s.id); think = .8; } else if (s.do === 'extra') { n.extra(s.id); think = .8; } else if (s.do === 'shake') n.shake(dt); else hand = { id: s.id, stop: Math.min(.99, s.to + Math.max(-RULES.close + .02, (r() * 2 - 1) * care)) }; }
  return { ...n, worst, time: n.t };
}
let careful = 0, sloppy = 0, wild = 0; for (let k = 1; k <= 5; k++) for (let seed = 1; seed <= 12; seed++) { const a = shift(k, seed, .02), b = shift(k, seed, .3), c = shift(k, seed, 'wild'); assert.ok(a.over && a.served === a.total, `night ${k} ends`); assert.ok(a.perfect >= a.total - 1, `night ${k}: a careful bartender gets three stars (${a.perfect} of ${a.total})`); assert.ok(a.time > 45 && a.time < 240, `night ${k} takes ${a.time | 0} s`); careful += a.tips; sloppy += b.tips; wild += c.tips; if (seed === 1) console.log(`night ${k}: ${a.time | 0} s, tips ${a.tips} / ${b.tips} / ${c.tips}, longest wait ${a.worst | 0} s`); }
assert.ok(careful > sloppy * 1.08 && sloppy > wild * 1.2, `skill pays: ${careful} ${sloppy} ${wild}`); const idle = shift(1, 1, null); assert.equal(idle.tips, 0); assert.equal(idle.over, false, 'guests are patient and never leave');
const cost = Object.values(SHOP).reduce((s, x) => s + x.price, 0); assert.ok(careful / 12 > cost * .75 && careful / 12 < cost * 1.4, `a careful run earns ${careful / 12 | 0}, everything costs ${cost}`);
const n = new Night(1, 1); n.glass('mug'); for (let i = 0; i < 90; i++) n.pour('ale', 1 / 30); assert.ok(judge(n.made, 'ale').score < .9, 'overfilling is noticed'); assert.equal(n.made.level <= 1, true); assert.equal(n.serve(), null, 'nobody to serve'); assert.ok(n.bin()); assert.equal(n.made.glass, null); assert.equal(n.pour('ale', 1), false, 'no pouring without a glass');
// Every scene the game asks for exists
const words = readFileSync(new URL('./words.story.txt', import.meta.url), 'utf8'), { scenes } = parse(words); assert.deepEqual(proof(words, { called: true }), []); const visits = {}; for (const night of NIGHTS) for (const w of night) if (w) { visits[w] = (visits[w] || 0) + 1; for (const s of [`${w}${visits[w]}`, `${w}${visits[w]}b`]) assert.ok(scenes[s], `scene ${s}`); } for (const w in REGULARS) for (const e of ['yes', 'no']) assert.ok(scenes[`end_${w}_${e}`]); assert.ok(scenes.intro && scenes.end && scenes.end_last);
console.log('Small Hours: all good');
