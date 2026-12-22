// What the armory sells, and the purse. No graphics here, so that it can be tested alone.
// Weapons: damage, speed, wear (harm to his shield), guard (how fast it breaks his guard) and stamina multiply the first sword's; reach is in metres.
// Shields: strength is how much they take before they break, effort multiplies the stamina a block costs, parry is the time in seconds for a shield parry.
// Armour: soak is the share of damage it takes away. pace multiplies your walking speed.
export const GEAR = {
  weapon: [
    { id: 'sword', name: 'Longsword', price: 0, damage: 1, speed: 1, reach: 0, wear: 1, guard: 1, stamina: 1, about: 'Long, balanced and yours already.' },
    { id: 'gladius', name: 'Gladius', price: 60, damage: .9, speed: 1.28, reach: -.18, wear: .8, guard: .85, stamina: .72, about: 'The Roman short sword. Fast, and easy on your stamina.' },
    { id: 'saber', name: 'Saber', price: 110, damage: 1.14, speed: 1.12, reach: 0, wear: .9, guard: .9, stamina: .95, about: 'A curved blade that cuts deep and quickly.' },
    { id: 'axe', name: 'Axe', price: 150, damage: 1.15, speed: .93, reach: -.08, wear: 2.5, guard: 1.3, stamina: 1.05, about: 'Chops shields to pieces.' },
    { id: 'mace', name: 'Mace', price: 200, damage: 1.22, speed: .92, reach: -.08, wear: 1.5, guard: 2, stamina: 1.08, about: 'Knocks his guard open in a few blows.' },
    { id: 'hammer', name: 'War hammer', price: 300, damage: 1.6, speed: .8, reach: .05, wear: 2, guard: 1.7, stamina: 1.25, about: 'Slow and tiring. One clean hit decides a fight.' },
  ],
  shield: [
    { id: 'kite', name: 'Kite shield', price: 0, strength: 100, effort: 1, parry: .22, pace: 1, about: 'Scarred, but it holds.' },
    { id: 'parma', name: 'Parma', price: 50, strength: 75, effort: .9, parry: .34, pace: 1.08, about: 'Small and light. More time for a shield parry, and you move faster.' },
    { id: 'oval', name: 'Celtic shield', price: 90, strength: 145, effort: .85, parry: .22, pace: 1, about: 'Tough and well balanced.' },
    { id: 'scutum', name: 'Scutum', price: 180, strength: 210, effort: .6, parry: .2, pace: .94, about: 'The legion\u2019s wall. Blocks cost you far less stamina.' },
  ],
  helmet: [
    { id: 'galea', name: 'Legion helmet', price: 70, soak: .08, about: 'Polished steel with cheek guards.' },
    { id: 'crest', name: 'Murmillo helmet', price: 160, soak: .15, about: 'A full face of steel.' },
  ],
  armor: [
    { id: 'manica', name: 'Arm guard', price: 90, soak: .12, pace: 1, about: 'Plates for your sword arm and shoulder.' },
    { id: 'plate', name: 'Legion plate', price: 220, soak: .25, pace: .95, about: 'Heavy bands of steel. The best protection here.' },
  ],
};
export const item = (kind, id) => GEAR[kind].find(g => g.id === id);
export const FRESH = { v: 1, gold: 60, owned: ['sword', 'kite'], gear: { weapon: 'sword', shield: 'kite', helmet: null, armor: null }, round: 1 };

/** Everything the rules need to know about what someone carries. */
export function kit({ weapon = 'sword', shield = 'kite', helmet, armor } = {}) {
  const w = item('weapon', weapon), s = item('shield', shield), h = helmet && item('helmet', helmet), a = armor && item('armor', armor);
  return { weapon: w, shield: s, soak: (h ? h.soak : 0) + (a ? a.soak : 0), pace: s.pace * (a ? a.pace : 1) };
}

/** Read a saved purse, putting right anything that does not belong in it. */
export function load(text) {
  let s; try { s = JSON.parse(text); } catch {}
  const f = structuredClone(FRESH); if (!s || typeof s !== 'object') return f;
  const kinds = Object.keys(GEAR), all = kinds.flatMap(k => GEAR[k].map(g => g.id)), whole = (n, least, other) => Number.isFinite(n) && n >= least ? Math.floor(n) : other;
  f.gold = whole(s.gold, 0, f.gold); f.round = whole(s.round, 1, 1);
  if (Array.isArray(s.owned)) f.owned = [...new Set([...f.owned, ...s.owned.filter(i => all.includes(i))])];
  for (const k of kinds) { const id = s.gear?.[k]; if (item(k, id) && f.owned.includes(id)) f.gear[k] = id; }
  return f;
}

/** Buy it, put it on, or (for armour) take it off. Returns what happened. */
export function take(purse, kind, id) {
  const g = item(kind, id);
  if (!purse.owned.includes(id)) { if (purse.gold < g.price) return 'poor'; purse.gold -= g.price; purse.owned.push(id); purse.gear[kind] = id; return 'bought'; }
  if (purse.gear[kind] !== id) { purse.gear[kind] = id; return 'worn'; }
  if (kind === 'helmet' || kind === 'armor') { purse.gear[kind] = null; return 'off'; }
  return 'same';
}

/** Gold for a fight. Losing pays a little too, by how much you hurt him, so nobody gets stuck. */
export const reward = fight => fight.over === 'win' ? { win: 40 + fight.round * 15, health: Math.round(fight.me.hp * .3) } : { fight: 10 + Math.round(25 * (1 - fight.foe.hp / fight.foe.full)) };

/** Who waits in each round, what he carries, and the colour of his cloth or steel. */
export const RIVALS = [
  { name: 'Rufus', body: 'rufus', dye: 0xffffff, weapon: 'sword', shield: 'kite' },
  { name: 'the Murmillo', body: 'murmillo', dye: 0xffffff, weapon: 'gladius', shield: 'parma' },
  { name: 'Rufus in red', body: 'rufus', dye: 0xc4473a, weapon: 'axe', shield: 'oval' },
  { name: 'the Black Murmillo', body: 'murmillo', dye: 0x6d6d78, weapon: 'mace', shield: 'scutum' },
  { name: 'Rufus in gold', body: 'rufus', dye: 0xe0ae4e, weapon: 'saber', shield: 'oval' },
  { name: 'the Golden Murmillo', body: 'murmillo', dye: 0xffc766, weapon: 'hammer', shield: 'scutum' },
];
export const rival = round => RIVALS[(round - 1) % RIVALS.length];
