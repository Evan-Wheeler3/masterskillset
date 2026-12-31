// Money: what things cost and where, and what a discovery is worth. No drawing here.
import { Rng, hash, seedOf } from './rng.js';
export const GOODS = {
  grain: { name: 'Sky grain', base: 22, from: 'lush', to: ['ice', 'moon'] }, honey: { name: 'Blossom honey', base: 70, from: 'lush', to: ['ember', 'station'] },
  salt: { name: 'Sun salt', base: 30, from: 'desert', to: ['lush', 'fungal'] }, glass: { name: 'Dune glass', base: 95, from: 'desert', to: ['station', 'ice'] },
  water: { name: 'Clear ice', base: 18, from: 'ice', to: ['desert', 'ember'] }, crystal: { name: 'Deep crystal', base: 150, from: 'ice', to: ['station', 'fungal'] },
  iron: { name: 'Black iron', base: 38, from: 'ember', to: ['moon', 'lush'] }, opal: { name: 'Fire opal', base: 210, from: 'ember', to: ['desert', 'lush'] },
  spore: { name: 'Healing spores', base: 55, from: 'fungal', to: ['desert', 'moon'] }, silk: { name: 'Cap silk', base: 130, from: 'fungal', to: ['lush', 'station'] },
  dust: { name: 'Moon silver', base: 110, from: 'moon', to: ['ember', 'fungal'] },
  pearl: { name: 'Sea pearls', base: 170, from: 'ocean', to: ['machine', 'desert', 'station'], late: true }, brine: { name: 'Reef dye', base: 60, from: 'ocean', to: ['ice', 'crystal'], late: true },
  resin: { name: 'Acid resin', base: 85, from: 'toxic', to: ['machine', 'ember'], late: true }, venom: { name: 'Bottled venom', base: 230, from: 'toxic', to: ['fungal', 'station'], late: true },
  prism: { name: 'Light prisms', base: 260, from: 'crystal', to: ['machine', 'station'], late: true }, song: { name: 'Singing glass', base: 120, from: 'crystal', to: ['lush', 'ocean'], late: true },
  chip: { name: 'Thinking chips', base: 280, from: 'machine', to: ['station', 'crystal'], late: true }, wire: { name: 'Gold wire', base: 105, from: 'machine', to: ['toxic', 'moon'], late: true },
  tools: { name: 'Machine parts', base: 80, from: 'station', to: ['desert', 'ice', 'moon'] }, music: { name: 'Music boxes', base: 240, from: 'station', to: ['lush', 'ember', 'fungal'] },
};
export const KIT = { // for the suit; each level: price and what it multiplies
  tank: { name: 'Jetpack tank', what: 'Fly longer', steps: [[600, 1.5], [1500, 2.1], [3600, 3]] }, jet: { name: 'Jetpack thrust', what: 'Climb faster', steps: [[800, 1.25], [2200, 1.55]] },
  boots: { name: 'Spring boots', what: 'Walk and run faster', steps: [[500, 1.18], [1600, 1.4]] }, tool: { name: 'Gathering beam', what: 'Gather faster', steps: [[700, 1.6], [2400, 2.6]] }, scope: { name: 'Scanner lens', what: 'Scan from farther away', steps: [[450, 1.7], [1400, 2.8]] },
  lining: { name: 'Storm lining', what: 'Stay safe in heat, cold and storms', steps: [[600, 2.2], [1900, 5]] }, plate: { name: 'Suit shield', what: 'Take more hits', steps: [[650, 1.4], [1700, 1.9], [4200, 2.6]] }, guns: { name: 'Ship guns', what: 'Hit harder in space', ship: true, steps: [[1200, 1.5], [3200, 2.2], [7000, 3.2]] }, warp: { name: 'Warp engine', what: 'Jump to farther stars', ship: true, steps: [[900, 1.6], [2600, 2.3], [6500, 3.4]] }, shell: { name: 'Ship shield', what: 'Your ship takes more hits', ship: true, steps: [[1000, 1.5], [2800, 2.1], [6000, 3]] },
};
export const kitOf = s => Object.fromEntries(Object.entries(KIT).map(([k, o]) => [k, s?.[k] ? o.steps[Math.min(s[k], o.steps.length) - 1][1] : 1]));
// a place: { key, type, name }. market[key][good] = [how far trade has pushed the price, when]; it settles back with time
const HALF = 8 * 60e3; export const push = (market, place, id, now) => { const q = market[place.key]?.[id]; return q ? q[0] * .5 ** (Math.max(0, now - q[1]) / HALF) : 0; };
const fair = (place, id) => { const g = GOODS[id], r = new Rng(hash(seedOf(place.key), seedOf(id))); return g.base * (g.from === place.type ? .72 : g.to.includes(place.type) ? 1.55 : 1.05) * r.range(.9, 1.12); };
const cost = (place, id, p) => Math.max(1, Math.round(fair(place, id) * Math.exp(.014 * p))), gain = (place, id, p) => Math.max(1, Math.floor(fair(place, id) * Math.exp(.014 * (p - 1)) * .92));
export const buyPrice = (m, place, id, now) => cost(place, id, push(m, place, id, now)), sellPrice = (m, place, id, now) => gain(place, id, push(m, place, id, now));
// what a place deals in: it sells what it makes and a few other things, and buys everything
export const stock = place => { const r = new Rng(seedOf(place.key) ^ 0x3a7), more = r.shuffle(Object.keys(GOODS).filter(k => GOODS[k].from !== place.type && !GOODS[k].late)).slice(0, 2); return Object.keys(GOODS).filter(k => GOODS[k].from === place.type || more.includes(k)); };
export const held = cargo => Object.values(cargo).reduce((a, n) => a + n, 0);
// one unit at a time, so a big order moves the price as it goes. Returns how many went through.
export function deal(save, place, id, n, room, now) {
  let done = 0, sum = 0, p = push(save.market, place, id, now); const buy = n > 0; for (; done < Math.abs(n); done++) { if (buy) { const c = cost(place, id, p); if (c > save.money || held(save.cargo) >= room) break; save.money -= c; sum += c; save.cargo[id] = (save.cargo[id] || 0) + 1; p++; } else { if (!save.cargo[id]) break; const c = gain(place, id, p); save.money += c; sum += c; if (!--save.cargo[id]) delete save.cargo[id]; p--; } }
  if (done) (save.market[place.key] ||= {})[id] = [p, now]; return { done, sum };
}
export const reward = e => ({ Creature: 220, Ruin: 400, Remains: 160, Mineral: 90, Plant: 70 })[e.group] || 60, FULL = 2500, LANDING = 300, BEGIN = 600;
