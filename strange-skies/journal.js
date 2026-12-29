// What there is to discover on a world, and what it is called. No drawing here.
import { Rng, hash } from './rng.js';
import { nameOf, speciesOf } from './planets.js';
const NOUN = { puff: ['Plant', 'tree'], pine: ['Plant', 'pine'], umbrella: ['Plant', 'canopy tree'], palm: ['Plant', 'palm'], dead: ['Plant', 'ash tree'], cactus: ['Plant', 'cactus'], shroom: ['Plant', 'giant mushroom'], tendril: ['Plant', 'tendril'], colossus: ['Plant', 'world tree'], bush: ['Plant', 'bush'], fern: ['Plant', 'fern'], bulb: ['Plant', 'mushroom'], agave: ['Plant', 'spikeleaf'], reed: ['Plant', 'reed'], pod: ['Plant', 'glow pod'], bloom: ['Plant', 'flower'], fan: ['Plant', 'fan coral'], log: ['Plant', 'fallen log'],
  crystal: ['Mineral', 'crystal'], shard: ['Mineral', 'shard'], spike: ['Mineral', 'spire'], pillar: ['Mineral', 'pillar'], arch: ['Mineral', 'arch'], stack: ['Mineral', 'balanced rock'], boulder: ['Mineral', 'boulder'], vent: ['Mineral', 'fire vent'], island: ['Mineral', 'floating island'], bones: ['Remains', 'bones'],
  gate: ['Ruin', 'Ring gate'], columns: ['Ruin', 'Old temple'], monolith: ['Ruin', 'Singing stone'], wreck: ['Ruin', 'Crashed ship'] };
const ORDER = ['Creature', 'Plant', 'Mineral', 'Remains', 'Ruin'];
export function entries(w) {
  if (w.giant) return []; if (w.entries) return w.entries; const out = new Map(); for (const [shape, , , lo, hi] of w.props) { const n = NOUN[shape]; if (!n || out.has(shape)) continue; const name = nameOf(new Rng(hash(w.seed, ...[...shape].map(c => c.charCodeAt(0))))); out.set(shape, { key: shape, group: n[0], name: n[0] === 'Ruin' ? n[1] : `${name} ${n[1]}`, note: `${n[0]}, up to ${Math.round(w.props.filter(q => q[0] === shape).reduce((m, q) => Math.max(m, q[4]), 0)) || 1} m`, mid: shape === 'island' ? 0 : .45 }); }
  for (const k of speciesOf(w)) out.set(k.key, { key: k.key, group: 'Creature', name: `${k.name} ${k.noun}`, note: `Creature, about ${k.size.toFixed(1)} m${k.body === 'hunter' ? '. It hunts' : ''}`, mid: k.body === 'flyer' ? 0 : .6, hunts: k.body === 'hunter' }); return w.entries = [...out.values()].sort((a, b) => ORDER.indexOf(a.group) - ORDER.indexOf(b.group));
}
export const entry = (w, key) => entries(w).find(e => e.key === key);
