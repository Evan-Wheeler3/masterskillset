// The game without its picture: depth, money, tools, helpers and finds. Same seed and same input give the same game.
export const CENTRE = 6371000, PIT = 1.5, REACH = .26;
export const random = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

// power: dirt moved by one dig. size: radius of the dent, in the picture and for hitting cracks. how: which movement main.js plays
const T = (id, name, line, how, size) => ({ id, name, line, how, size });
export const TOOLS = [
  T('hands', 'Bare hands', 'Free. You were born with them.', 'scoop', .3),
  T('stick', 'A stick', 'From the floor. Still costs money.', 'stab', .26),
  T('spoon', 'Spoon', 'Dishwasher safe.', 'scoop', .3),
  T('bigspoon', 'Big spoon', 'The same spoon, but big.', 'scoop', .38),
  T('trowel', 'Garden trowel', 'Finally, something made for this.', 'stab', .4),
  T('shovel', 'Shovel', 'Invented about 5,000 years before you bought it.', 'scoop', .5),
  T('pickaxe', 'Pickaxe', 'For when the ground says no.', 'swing', .48),
  T('hugespoon', 'Enormous spoon', 'Nobody asked for this. It works.', 'scoop', .66),
  T('jackhammer', 'Jackhammer', 'The neighbours know now.', 'drill', .56),
  T('auger', 'Petrol auger', 'A corkscrew with opinions.', 'drill', .64),
  T('dynamite', 'Dynamite', 'Light it and look interested.', 'throw', .95),
  T('digger', 'Digger arm', 'Just the arm. The rest is extra.', 'scoop', .9),
  T('borer', 'Tunnel borer', 'Made for trains. Pointed at the floor.', 'press', 1.3),
  T('laser', 'Mantle laser', 'Do not look at it. Or near it.', 'beam', .85),
  T('vacuum', 'Earth vacuum', 'Literally sucks up the planet.', 'suck', 1.25),
  T('blackhole', 'Black hole on a stick', 'The stick is for safety.', 'suck', 1.5),
  T('finalspoon', 'The Spoon', 'It was always going to be the spoon.', 'scoop', 1.4),
];
// Prices, found by a robot so that saving for each tool takes a little longer than for the one before. Any tool can be bought at any time
export const COSTS = [0, 180, 540, 4900, 55000, 450000, 4e6, 2.6e7, 1.9e8, 1.2e9, 6.7e9, 4.3e10, 2.6e11, 1.7e12, 8.7e12, 3.4e13, 1.2e14];
TOOLS.forEach((t, i) => { t.power = Math.round(2.1 ** i * 10) / 10; t.cost = COSTS[i]; });
function round(n) { const k = 10 ** Math.max(0, Math.floor(Math.log10(n)) - 1); return Math.round(n / k) * k; }

// Things that dig while you watch. each: power per second
export const HELPERS = [
  { id: 'worm', name: 'Worm', line: 'Trying its best', cost: 60, each: .9 },
  { id: 'mole', name: 'Mole', line: 'Does this for fun', cost: 1400, each: 9 },
  { id: 'dog', name: 'Dog', line: 'Looking for one specific bone', cost: 36000, each: 95 },
  { id: 'bot', name: 'Dig robot', line: 'Has asked what happens afterwards', cost: 1.1e6, each: 1300 },
  { id: 'rig', name: 'Drilling rig', line: 'Comes with its own weather', cost: 4.2e7, each: 21000 },
  { id: 'sun', name: 'Pocket sun', line: 'Keep away from the worms', cost: 2.2e9, each: 420000 },
];
export const UPGRADES = [
  { id: 'arms', name: 'Stronger arms', line: 'Each dig +12%', cost: 30, grow: 1.5, max: 60 },
  { id: 'pace', name: 'Faster digging', line: 'Digs per second +7%', cost: 40, grow: 2.1, max: 14 },
  { id: 'price', name: 'Ore salesman', line: 'Ore sells for +12%', cost: 45, grow: 1.6, max: 60 },
  { id: 'eye', name: 'Eye for cracks', line: 'Cracks hit +0.5× harder', cost: 90, grow: 2.3, max: 14 },
  { id: 'nose', name: 'Nose for treasure', line: 'Finds turn up 8% sooner', cost: 120, grow: 2.5, max: 12 },
];

// Real layers, real depths in metres. worth: what ore from here sells for, compared with ore from the top
export const LAYERS = [
  { id: 'topsoil', name: 'Topsoil', from: 0, worth: 1 },
  { id: 'clay', name: 'Clay', from: 1.5, worth: 1.1 },
  { id: 'gravel', name: 'Gravel', from: 8, worth: 1.2 },
  { id: 'limestone', name: 'Limestone', from: 40, worth: 1.3 },
  { id: 'granite', name: 'Granite', from: 800, worth: 1.45 },
  { id: 'basalt', name: 'Basalt', from: 12500, worth: 1.6 },
  { id: 'upper', name: 'Upper mantle', from: 35000, worth: 1.8 },
  { id: 'lower', name: 'Lower mantle', from: 660000, worth: 2 },
  { id: 'outer', name: 'Outer core', from: 2890000, worth: 2.3 },
  { id: 'inner', name: 'Inner core', from: 5150000, worth: 2.6 },
];
// Ore is where the money is: a dig that hits it pays about 20 times as much as plain dirt. Each layer has a common, a better and a rare one. [name, colour, value, a lump rather than a crystal]
const O = (name, color, worth, metal = 0) => ({ name, color, worth, metal });
export const ORES = [
  [O('Flint', '#8b94a3', 1, 1), O('Coal', '#22242b', 2, 1), O('Copper', '#d9763a', 7, 1)], [O('Coal', '#22242b', 1, 1), O('Copper', '#d9763a', 2, 1), O('Silver', '#dfe5ec', 7, 1)], [O('Copper', '#d9763a', 1, 1), O('Iron', '#9a5a48', 2, 1), O('Gold', '#ffc62e', 7, 1)],
  [O('Iron', '#9a5a48', 1, 1), O('Silver', '#dfe5ec', 2, 1), O('Gold', '#ffc62e', 7, 1)], [O('Silver', '#dfe5ec', 1, 1), O('Gold', '#ffc62e', 2, 1), O('Ruby', '#e0183c', 7)], [O('Gold', '#ffc62e', 1, 1), O('Ruby', '#e0183c', 2), O('Sapphire', '#2b62ff', 7)],
  [O('Peridot', '#a4e03a', 1), O('Sapphire', '#2b62ff', 2), O('Diamond', '#d6f6ff', 7)], [O('Diamond', '#d6f6ff', 1), O('Platinum', '#f0eee6', 2, 1), O('Iridium', '#a9b6ff', 7, 1)], [O('Platinum', '#f0eee6', 1, 1), O('Iridium', '#a9b6ff', 2, 1), O('Liquid gold', '#ffdf70', 7, 1)], [O('Iridium', '#a9b6ff', 1, 1), O('Star iron', '#fff6dd', 2, 1), O('Core crystal', '#ff9df2', 7)],
];
export const VEINS = 5, ORE = 1.6, DIRT = .08;
// How much power one metre takes, at these depths. Between them it changes smoothly. Also found by the robot
export const HARD = [[0.1, 30], [0.6, 170], [1.6, 1300], [4, 1900], [10, 7700], [26, 12000], [70, 27000], [220, 25000], [750, 32000], [2600, 36000], [8000, 45000], [20000, 100000], [62000, 61000], [250000, 62000], [900000, 47000], [2200000, 75000], [4200000, 96000], [6371000, 230000]];
export function hardness(d) { let i = 1; while (i < HARD.length - 1 && d > HARD[i][0]) i++; const [a, x] = HARD[i - 1], [b, y] = HARD[i], k = Math.min(1, Math.max(0, Math.log(Math.max(d, a) / a) / Math.log(b / a))); return x * (y / x) ** k; }
// Places people have really been, or things that are really down there
export const MARKS = [
  [.3, 'Deep enough to plant a tulip'], [1.8, 'Six feet under'], [4, 'Deeper than a swimming pool'], [12, 'A nuclear bunker'], [60, 'Deepest swimming pool, Dubai'], [105, 'Deepest metro station, Kyiv'],
  [330, 'The Eiffel Tower would fit'], [828, 'The Burj Khalifa would fit'], [2200, 'Deepest cave, Georgia'], [4000, 'Deepest gold mine, South Africa'], [10935, 'Deepest point of the sea'], [12262, 'Deepest hole ever drilled, Russia'],
  [35000, 'Through the crust'], [100000, 'As deep as space is high'], [410000, 'The rock itself changes shape'], [660000, 'Lower mantle'], [1500000, 'Deeper than France is long'], [2890000, 'Liquid iron'], [5150000, 'Solid iron, hot as the Sun’s surface'], [CENTRE, 'The centre of the Earth'],
];
// Finds: [id, name, line, shape, colour, first layer, last layer]. Each new one raises all income by 5% for good
export const FINDS = [
  ['cap', 'Bottle cap', 'Worth one bottle cap.', 'disc', '#c8372d', 0, 1], ['marble', 'Lost marble', 'You had been looking for these.', 'ball', '#3f8fd6', 0, 2], ['bone', 'A bone', 'The dog may not know.', 'bone', '#e9dfc4', 0, 2], ['key', 'Car key', 'Somewhere a car is waiting.', 'key', '#c9ccd1', 0, 2],
  ['coin', 'Roman coin', 'Still not accepted anywhere.', 'disc', '#d9a441', 1, 3], ['pot', 'Old pot', 'Made by someone with better tools.', 'pot', '#b5683c', 1, 3], ['remote', 'TV remote', 'So that is where it went.', 'box', '#26282c', 1, 3],
  ['ammonite', 'Ammonite', '150 million years old. Looks good for it.', 'spiral', '#a98f6a', 2, 4], ['skull', 'Dinosaur tooth', 'The owner is further down.', 'cone', '#efe6cf', 2, 4], ['amber', 'Amber', 'Do not read anything into the mosquito.', 'gem', '#e8901e', 2, 4],
  ['gold', 'Gold nugget', 'The reason most people stop here.', 'lump', '#f5c02c', 3, 5], ['spoon2', 'Somebody else’s spoon', 'You are not the first.', 'spoon', '#d5d8dd', 3, 6], ['quartz', 'Quartz', 'Good for clocks and feelings.', 'gem', '#e9e2f5', 4, 5],
  ['garnet', 'Garnet', 'Common down here. Do not tell anyone.', 'gem', '#b3203a', 4, 6], ['drillbit', 'Russian drill bit', 'From the deepest hole ever drilled. Until now.', 'cone', '#8f979e', 5, 6], ['diamond', 'Diamond', 'Made right here, at 150 km.', 'gem', '#c8f2ff', 6, 7],
  ['ringwood', 'Ringwoodite', 'Blue, and full of water.', 'gem', '#2f56e0', 6, 7], ['planet', 'Piece of another planet', 'It hit us 4.5 billion years ago.', 'lump', '#7b5aa6', 7, 8], ['receipt', 'A receipt', 'For a spoon. Dated tomorrow.', 'box', '#f4f1e8', 7, 9], ['crystal', 'Iron crystal', 'Grew for a billion years. Yours now.', 'gem', '#ffd9a0', 8, 9],
].map(([id, name, line, shape, color, from, to]) => ({ id, name, line, shape, color, from, to }));

export const blank = () => ({ depth: 0, cash: 0, tool: 0, arms: 0, pace: 0, price: 0, eye: 0, nose: 0, help: HELPERS.map(() => 0), found: [], mark: 0, digs: 0, time: 0, trips: 0, sunk: 0, bands: [[0, 0]], earned: 0 });
export class Game {
  constructor(state = {}, seed = 1) { this.s = { ...blank(), ...state }; this.rnd = random(seed); this.wait = 0; this.combo = 0; this.calm = 0; this.crack = null; this.crackIn = 2; this.find = null; this.findIn = 7; this.ores = []; this.oreIn = 0; this.over = this.s.depth >= CENTRE; }
  get tool() { return TOOLS[this.s.tool]; }
  get layer() { return layerAt(this.s.depth); }
  get boost() { return 3 ** this.s.trips; }
  get power() { return this.tool.power * 1.12 ** this.s.arms * this.boost; }
  get rate() { return 3.2 * 1.07 ** this.s.pace; }
  get price() { return LAYERS[this.layer].worth * 1.12 ** this.s.price * (1 + .05 * this.s.found.length); }
  get crackTimes() { return 4 + .5 * this.s.eye + Math.min(this.combo, 10) * .4; }
  get helpPower() { return this.s.help.reduce((n, c, i) => n + c * HELPERS[i].each, 0) * this.boost; }
  cost(kind, i) { const s = this.s; if (kind === 'tool') { i ??= s.tool + 1; return i > s.tool && i < TOOLS.length ? TOOLS[i].cost : Infinity; } if (kind === 'help') return round(HELPERS[i].cost * 1.32 ** s.help[i]); const u = UPGRADES[i]; return s[u.id] >= u.max ? Infinity : round(u.cost * u.grow ** s[u.id]); }
  buy(kind, i) { const c = this.cost(kind, i), s = this.s; if (!(s.cash >= c)) return false; s.cash -= c; if (kind === 'tool') s.tool = i ?? s.tool + 1; else if (kind === 'help') s.help[i]++; else s[UPGRADES[i].id]++; return true; }
  spot(edge = .75) { const a = this.rnd() * 6.283, r = Math.sqrt(this.rnd()) * PIT * edge; return { x: Math.cos(a) * r * .78, z: Math.sin(a) * r }; }   // narrower sideways, so that it fits on a phone held upright
  earn(v) { this.s.cash += v; this.s.earned += v; return v; }
  move(power, did) {
    const s = this.s, old = this.layer; s.depth = Math.min(CENTRE, s.depth + power / hardness(s.depth)); const now = this.layer; if (now !== old) did.push({ is: 'layer', i: now });
    while (s.mark < MARKS.length && s.depth >= MARKS[s.mark][0]) { did.push({ is: 'mark', text: MARKS[s.mark][1], depth: MARKS[s.mark][0] }); s.mark++; }   // only something to read: it pays nothing and unlocks nothing
    if (s.depth >= CENTRE && !this.over) { this.over = true; this.crack = this.find = null; this.ores = []; did.push({ is: 'centre' }); }
  }
  // at: where the player is digging, { x, z } from the middle of the pit, or null. Returns what happened
  step(dt, at) {
    const did = [], s = this.s; if (this.over) return did; s.time += dt; this.wait -= dt; if (this.combo && (this.calm += dt) > 4) { this.combo = 0; did.push({ is: 'calm' }); }
    const help = this.helpPower; if (help) { this.move(help * dt, did); this.earn(help * this.price * dt * .6); } if (this.over) return did;
    for (let i = this.ores.length; i--;) if ((this.ores[i].life -= dt) <= 0) did.push({ is: 'buried', ore: this.ores.splice(i, 1)[0] });
    if (this.ores.length < VEINS && (this.oreIn -= dt) <= 0) { let p, n = 0; do p = this.spot(.85); while (++n < 20 && this.ores.some(o => Math.hypot(p.x - o.x, p.z - o.z) < .45)); const k = this.rnd(), kind = k < .68 ? 0 : k < .94 ? 1 : 2, ore = { ...p, ...ORES[this.layer][kind], kind, left: 3, life: 9 + this.rnd() * 8 }; this.ores.push(ore); this.oreIn = .3; did.push({ is: 'ore', ore }); }
    if (!this.crack && (this.crackIn -= dt) <= 0) { const was = this.last || { x: 9, z: 9 }; let p; do p = this.spot(); while (Math.hypot(p.x - was.x, p.z - was.z) < .7); this.crack = this.last = p; did.push({ is: 'crack' }); }
    if (!this.find && (this.findIn -= dt) <= 0) { const l = this.layer, all = FINDS.filter(f => l >= f.from && l <= f.to), fresh = all.filter(f => !s.found.includes(f.id)), from = fresh.length && this.rnd() < .8 ? fresh : all; this.find = { ...this.spot(.7), ...from[this.rnd() * from.length | 0], left: 4 }; did.push({ is: 'seen' }); }
    if (at && this.wait <= 0) {
      this.wait = 1 / this.rate; s.digs++; const near = REACH + this.tool.size * .3, c = this.crack, crit = !!c && Math.hypot(at.x - c.x, at.z - c.z) < near, times = crit ? this.crackTimes : 1; if (crit) { this.combo++; this.calm = 0; this.crack = null; this.crackIn = .35; }
      const got = []; let cash = this.earn(this.power * this.price * times * DIRT);
      // A hit on a crack shakes loose all ore around it at once
      for (let i = this.ores.length; i--;) { const o = this.ores[i]; if (Math.hypot(at.x - o.x, at.z - o.z) > (crit ? near + .45 : near)) continue; const n = crit ? o.left : 1; o.left -= n; const v = this.earn(Math.max(1, this.power * this.price * o.worth * n * ORE)); cash += v; got.push({ ore: o, cash: v, out: o.left <= 0 }); if (o.left <= 0) this.ores.splice(i, 1); }
      this.move(this.power * times, did); did.push({ is: 'dig', x: at.x, z: at.z, crit, cash, got, combo: this.combo }); if (this.over) return did; const f = this.find;
      if (f && Math.hypot(at.x - f.x, at.z - f.z) < near + .1 && --f.left <= 0) { const fresh = !s.found.includes(f.id), prize = this.earn(round(5 + this.power * this.price * (fresh ? 24 : 12))); if (fresh) s.found.push(f.id); this.find = null; this.findIn = 15 * .92 ** s.nose * (.7 + this.rnd() * .6); did.push({ is: 'found', find: f, fresh, prize }); }
    }
    return did;
  }
  // Helpers keep digging while the page is closed, for an hour at most and at half speed. They never reach the centre without you
  away(seconds) { const p = this.helpPower * Math.min(3600, Math.max(0, seconds)) * .5; if (seconds < 60 || !p || this.over) return 0; return this.earn(Math.min(p * this.price, this.cost('tool') === Infinity ? Infinity : this.cost('tool') * .8)); }
  again() { const { trips, found, digs, time } = this.s; return new Game({ ...blank(), trips: trips + 1, found, digs, time }, trips + 7); }
}
export const layerAt = d => { let i = LAYERS.length - 1; while (d < LAYERS[i].from) i--; return i; };
const UNITS = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No'];
export const short = n => { if (n < 1000) return n < 10 && n % 1 ? n.toFixed(1) : String(Math.floor(n)); const e = Math.min(UNITS.length - 1, Math.floor(Math.log10(n) / 3)), v = n / 1000 ** e; return (v < 10 ? v.toFixed(2) : v < 100 ? v.toFixed(1) : v.toFixed(0)) + UNITS[e]; };
export const deep = m => m < 10 ? `${m.toFixed(2)} m` : m < 1000 ? `${m.toFixed(1)} m` : m < 1e5 ? `${(m / 1000).toFixed(2)} km` : `${Math.floor(m / 1000).toLocaleString('en')} km`;
