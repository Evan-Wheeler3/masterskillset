// The bar without its picture. Same seed and same actions give the same night.
export const ITEMS = { // night: when it arrives. Colours are for the liquid
  ale: { name: 'Ale', color: 0xe09a2c, night: 1 }, whisky: { name: 'Whisky', color: 0xb5651d, night: 1 }, orange: { name: 'Orange', color: 0xffa62b, night: 1 }, berry: { name: 'Berry', color: 0xc42a4f, night: 1 },
  gin: { name: 'Gin', color: 0xcfe6ea, night: 2 }, tonic: { name: 'Tonic', color: 0xa9d9e8, night: 2 }, honey: { name: 'Honey', color: 0xf2b632, night: 2 }, tea: { name: 'Tea', color: 0x9a5324, night: 2 },
  rum: { name: 'Rum', color: 0x8a3f1c, night: 3 }, coffee: { name: 'Coffee', color: 0x3b2015, night: 4 },
};
export const EXTRAS = { ice: { name: 'Ice', night: 1 }, slice: { name: 'Slice', night: 1 }, lime: { name: 'Lime', night: 2 }, mint: { name: 'Mint', night: 3 }, shake: { name: 'Shake', night: 3 } };
export const GLASSES = { mug: { name: 'Mug' }, short: { name: 'Short' }, tall: { name: 'Tall' }, stem: { name: 'Stem', night: 4 } };
export const DRINKS = {
  ale: { name: 'Amber ale', glass: 'mug', pour: { ale: .85 }, night: 1 }, whisky: { name: 'Whisky on ice', glass: 'short', ice: 1, pour: { whisky: .5 }, night: 1 },
  sunrise: { name: 'Sunrise', note: 'no alcohol', glass: 'tall', ice: 1, pour: { orange: .55, berry: .2 }, top: 'slice', night: 1 }, gt: { name: 'Gin and tonic', glass: 'tall', ice: 1, pour: { gin: .25, tonic: .5 }, top: 'lime', night: 2 },
  toddy: { name: 'Hot toddy', glass: 'mug', pour: { whisky: .25, honey: .15, tea: .4 }, night: 2, hot: 1 }, smash: { name: 'Garden smash', glass: 'short', ice: 1, pour: { rum: .3, tonic: .35 }, top: 'mint', night: 3 },
  harbor: { name: 'Old harbor', glass: 'short', pour: { rum: .35, orange: .2, berry: .15 }, shake: 1, top: 'slice', night: 3 }, midnight: { name: 'Midnight coffee', glass: 'stem', pour: { rum: .3, coffee: .4 }, shake: 1, night: 4 }, tea: { name: 'Honey tea', note: 'no alcohol', glass: 'mug', pour: { honey: .2, tea: .6 }, night: 2, hot: 1 },
};
export const REGULARS = { dot: 'ale', theo: 'sunrise', wick: 'whisky', okoro: 'gt', priya: 'toddy' }, NAMES = { dot: 'Dot', theo: 'Theo', wick: 'Wick', okoro: 'Mr. Okoro', priya: 'Priya' };
export const NIGHTS = [['dot', 0, 'theo', 0, 'wick'], [0, 'okoro', 0, 'dot', 'priya', 0], ['theo', 0, 'wick', 0, 'okoro', 'priya', 0], ['dot', 0, 'priya', 'theo', 0, 'wick', 'okoro'], [0, 'dot', 'theo', 0, 'priya', 'okoro', 'wick']];
export const SHOP = { fern: { name: 'A big fern', price: 18 }, lights: { name: 'Fairy lights', price: 30 }, rug: { name: 'A soft rug', price: 24 }, books: { name: 'Shelves of books', price: 36 }, cat: { name: 'A cat called Biscuit', price: 45 }, neon: { name: 'A neon moon', price: 55 } };
export const RULES = { seats: 3, flow: .34, close: .045, shake: 1.4, sip: 9, walk: 2.6, gap: [5, 9] };
export const random = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const open = (list, night) => Object.keys(list).filter(k => (list[k].night || 1) <= night), empty = () => ({ glass: null, ice: false, pour: {}, order: [], level: 0, shake: 0, top: null, spill: 0 });
// From 0 to 1, and what a kind guest would mention
export function judge(d, want) {
  const w = DRINKS[want]; let s = 1; const said = []; const off = (n, m) => { s -= n; said.push(m); }; if (d.glass !== w.glass) off(.3, 'glass');
  for (const k of new Set([...Object.keys(w.pour), ...Object.keys(d.pour)])) { const e = Math.abs((d.pour[k] || 0) - (w.pour[k] || 0)); if (!w.pour[k]) { if (e > .02) off(.3, 'extra'); } else if (!d.pour[k]) off(.35, k); else if (e > RULES.close) off(Math.min(.3, (e - RULES.close) * 2.2), d.pour[k] > w.pour[k] ? 'more' : 'less'); }
  if (!!w.ice !== d.ice) off(.15, 'ice'); if ((w.top || null) !== d.top) off(.15, 'top'); if (!!w.shake !== d.shake >= 1) off(.2, 'shake'); if (d.spill > .02) off(.1, 'spill'); return { score: Math.max(0, s), said };
}
export const stars = s => s >= .9 ? 3 : s >= .6 ? 2 : 1;
// What to do next for this drink, or null when it is ready
export function nextStep(d, want) { const w = DRINKS[want]; if (!d.glass) return { do: 'glass', id: w.glass }; if (w.ice && !d.ice) return { do: 'extra', id: 'ice' }; for (const k in w.pour) if ((d.pour[k] || 0) < w.pour[k] - RULES.close) return { do: 'pour', id: k, to: d.level + w.pour[k] - (d.pour[k] || 0) }; if (w.shake && d.shake < 1) return { do: 'shake', id: 'shake' }; if (w.top && d.top !== w.top) return { do: 'extra', id: w.top }; return null; }
export class Night {
  constructor(night = 1, seed = 1) {
    this.night = night; this.rnd = random(seed * 97 + night); this.t = 0; this.wait = 1.5; this.guests = []; this.made = empty(); this.tips = 0; this.served = 0; this.perfect = 0; this.over = false; this.hold = false; let id = 0, last = '';
    const list = NIGHTS[night - 1] || Array.from({ length: 8 }, () => 0), can = Object.keys(DRINKS).filter(k => DRINKS[k].night <= night), fresh = can.filter(k => DRINKS[k].night === night);
    this.queue = list.map((who, i) => { let want = who && REGULARS[who]; if (!want) do want = i % 2 && fresh.length ? fresh[this.rnd() * fresh.length | 0] : can[this.rnd() * can.length | 0]; while (want === last && can.length > 1); last = want; return { id: id++, who: who || null, look: this.rnd() * 1e6 | 0, want, state: 'away', seat: -1, t: 0, stars: 0 }; }); this.total = this.queue.length;
  }
  get waiting() { return this.guests.filter(g => g.state === 'waiting'); }
  step(dt) {
    const did = []; if (this.over) return did; this.t += dt; const free = [1, 0, 2].filter(s => !this.guests.some(g => g.seat === s && g.state !== 'gone'));
    if (this.queue.length && !this.hold && free.length && (this.wait -= dt) <= 0) { const g = this.queue.shift(); g.seat = free[0]; g.state = 'coming'; g.t = 0; this.guests.push(g); this.wait = RULES.gap[0] + this.rnd() * (RULES.gap[1] - RULES.gap[0]); did.push({ enter: g }); }
    for (const g of this.guests) { g.t += dt; if (g.state === 'coming' && g.t > RULES.walk) { g.state = 'waiting'; g.t = 0; did.push({ order: g }); } else if (g.state === 'drinking' && g.t > RULES.sip && this.hold !== g.id) { g.state = 'going'; g.t = 0; did.push({ leave: g }); } else if (g.state === 'going' && g.t > RULES.walk) g.state = 'gone'; }
    this.guests = this.guests.filter(g => g.state !== 'gone'); if (!this.queue.length && !this.guests.length) { this.over = true; did.push({ over: true }); } return did;
  }
  glass(id) { if (this.made.glass || !GLASSES[id]) return false; this.made.glass = id; return true; }
  // Returns 'pour', 'full' or false. Call it for as long as the bottle is held
  pour(id, dt) { const m = this.made; if (!m.glass || !ITEMS[id] || m.shake >= 1) return false; const n = Math.min(RULES.flow * dt, 1 - m.level); if (!m.pour[id]) { m.pour[id] = 0; m.order.push(id); } m.pour[id] += n; m.level += n; if (m.level >= .999) { m.spill += dt; return 'full'; } return 'pour'; }
  extra(id) { const m = this.made; if (!m.glass) return false; if (id === 'ice') { if (m.ice) return false; m.ice = true; return true; } if (m.top === id) return false; m.top = id; return true; }
  shake(dt) { const m = this.made; if (!m.glass || !m.level || m.shake >= 1) return false; m.shake = Math.min(1, m.shake + dt / RULES.shake); return m.shake >= 1 ? 'done' : 'shake'; }
  bin() { const had = !!this.made.glass; this.made = empty(); return had; }
  // Who would like this drink most
  best() { return this.waiting.map(g => [judge(this.made, g.want).score, g]).sort((a, b) => b[0] - a[0] || b[1].t - a[1].t)[0]?.[1] || null; }
  serve(g = this.best()) { const m = this.made; if (!g || g.state !== 'waiting' || m.level < .05) return null; const { score, said } = judge(m, g.want); g.stars = stars(score); g.state = 'drinking'; const quick = g.t < 30, tip = 1 + g.stars * 2 + (quick && g.stars === 3 ? 1 : 0); g.t = 0; g.drink = m; this.tips += tip; this.served++; this.perfect += g.stars === 3; this.made = empty(); return { guest: g, score, said, stars: g.stars, tip }; }
}
