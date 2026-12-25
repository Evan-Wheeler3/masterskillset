// The rules, with no graphics, so they can be tested alone and later run on a server.
// Distances in metres, times in seconds. x runs east, z runs south. Only `Game.players` knows which exhibits are
// intruders: `Game.objects` is what the guard may see, and says nothing about it.

export const ROOMS = {
  A: { name: 'Sculpture hall', x0: 0, z0: 0, x1: 14, z1: 10, h: 4.6 },
  B: { name: 'Arms and voyages', x0: 14, z0: 0, x1: 26, z1: 10, h: 4.6 },
  C: { name: 'Store room', x0: 12, z0: 10, x1: 26, z1: 19, h: 4 },
  H: { name: 'Corridor', x0: 7, z0: 10, x1: 12, z1: 19, h: 3.2 },
  G: { name: 'Control room', x0: 0, z0: 10, x1: 7, z1: 16, h: 3 },
};
// A door sits in a wall: along x when `axis` is 'x' (the wall runs east-west), along z when it is 'z'
export const DOORS = [
  { x: 14, z: 5, axis: 'z', w: 2.2 }, { x: 20, z: 10, axis: 'x', w: 2.2 }, { x: 12, z: 14.5, axis: 'z', w: 2.2 }, { x: 9.7, z: 10, axis: 'x', w: 2.2 },
  { x: 2.2, z: 10, axis: 'x', w: 1.4, guard: 0 }, { x: 7, z: 11.6, axis: 'z', w: 1.4, guard: 1 },
];
export const GUARD = { x: 3.5, z: 13.5 };
// The two ways into the control room: where an intruder waits outside, and the first step inside
export const ENTRIES = [{ out: [2.2, 9.1], in: [2.2, 10.9] }, { out: [7.9, 11.6], in: [6.1, 11.6] }];
export const CAMERAS = [
  { room: 'A', name: 'Sculpture west', at: [.45, 3.9, .45], to: [8, .4, 6] },
  { room: 'A', name: 'Sculpture north', at: [13.55, 3.9, .45], to: [6, .4, 6] },
  { room: 'A', name: 'Sculpture south', at: [13.55, 3.9, 9.55], to: [5, .4, 5.6] },
  { room: 'B', name: 'Arms west', at: [14.45, 3.9, .45], to: [21, .4, 6] },
  { room: 'B', name: 'Arms east', at: [25.55, 3.9, 9.55], to: [19, .4, 4] },
  { room: 'C', name: 'Store north', at: [12.45, 3.5, 10.45], to: [19.5, .4, 15.4] },
  { room: 'C', name: 'Store south', at: [25.55, 3.5, 18.55], to: [18.5, .4, 13.6] },
  { room: 'H', name: 'Corridor', at: [11.6, 2.85, 10.4], to: [9, .4, 15.2] },
];
export const FOV = 58, ASPECT = 4 / 3;

export const KINDS = {
  bust: 'Marble bust', lion: 'Bronze lion', horse: 'Horse statue', moonrock: 'Moon rock', shield: 'Kite shield', sword: 'Duelling sword',
  hammer: 'War hammer', ship: 'Model ship', cannon: 'Cannon', chest: 'Treasure chest', sofa: 'Sofa', armchair: 'Armchair', table: 'Table',
  bookshelf: 'Bookshelf', television: 'Television', crate: 'Trunk', cask: 'Oak cask', barrel: 'Oil drum', trash: 'Trash can', box: 'Cardboard box',
  propane: 'Gas bottle', hydrant: 'Fire hydrant',
};
const STOCK = {
  A: ['bust', 'bust', 'lion', 'horse', 'horse', 'moonrock', 'sofa', 'bust', 'lion', 'armchair'],
  B: ['shield', 'sword', 'hammer', 'cannon', 'ship', 'chest', 'cask', 'shield', 'horse', 'chest', 'cask', 'hammer'],
  C: ['armchair', 'sofa', 'table', 'bookshelf', 'television', 'crate', 'crate', 'box', 'box', 'barrel', 'propane', 'hydrant', 'trash', 'cask', 'television'],
  H: ['trash', 'box', 'crate', 'armchair', 'propane'],
};
const COUNT = { A: 13, B: 13, C: 14, H: 3 };

export const RULES = {
  shift: 300, quiet: 12, // the first seconds, when nothing moves
  battery: 100, recharge: .6, hit: 15, miss: 30, jam: 4, ping: 15, rewind: 8, rewindBack: 20, rewindFor: 3.5, pingFor: 4,
  lunge: 1.6, stare: 6, dark: 2.6, // facing the doors this long makes the lamp fail for a moment, so nobody can just sit and stare at them
  commit: .7, // how far open a control room door must be before an intruder no longer turns back
  creak: 3.6, // how long a control room door takes to open
};
// react: how long an intruder takes to freeze once its camera is watched. rest: how long it waits between moves
export const NIGHTS = [
  { props: 4, react: [.5, 1.2], rest: [4, 10], go: [1, 2.6] },
  { props: 5, react: [.35, .9], rest: [3, 8], go: [1, 2.8] },
  { props: 6, react: [.25, .7], rest: [2, 6], go: [1, 3] },
];

// ---- Geometry
const CELL = .25, W = 26 / CELL, D = 19 / CELL;
export const roomAt = (x, z) => Object.keys(ROOMS).find(k => { const r = ROOMS[k]; return x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1; });
const inDoor = (x, z, d, pad) => d.axis === 'x' ? Math.abs(x - d.x) < d.w / 2 - pad && Math.abs(z - d.z) < .7 : Math.abs(z - d.z) < d.w / 2 - pad && Math.abs(x - d.x) < .7;
function open(x, z, pad) { // clear of walls by `pad`; control room doors count as wall
  if (DOORS.some(d => d.guard === undefined && inDoor(x, z, d, pad))) return true;
  return Object.values(ROOMS).some(r => x > r.x0 + pad && x < r.x1 - pad && z > r.z0 + pad && z < r.z1 - pad);
}
const WALK = new Uint8Array(W * D), SEE = new Uint8Array(W * D);
for (let j = 0; j < D; j++) for (let i = 0; i < W; i++) {
  WALK[j * W + i] = open((i + .5) * CELL, (j + .5) * CELL, .45) && roomAt((i + .5) * CELL, (j + .5) * CELL) !== 'G' ? 1 : 0;
  SEE[j * W + i] = open((i + .5) * CELL, (j + .5) * CELL, .13) ? 1 : 0; // the cells along a wall block the view
}
const cellOf = (x, z) => Math.min(D - 1, Math.max(0, z / CELL | 0)) * W + Math.min(W - 1, Math.max(0, x / CELL | 0));

for (const c of CAMERAS) { // camera axes
  const f = c.to.map((v, i) => v - c.at[i]), n = Math.hypot(...f);
  c.f = f.map(v => v / n);
  const h = Math.hypot(c.f[0], c.f[2]);
  c.r = [-c.f[2] / h, 0, c.f[0] / h];
  c.u = [c.r[1] * c.f[2] - c.r[2] * c.f[1], c.r[2] * c.f[0] - c.r[0] * c.f[2], c.r[0] * c.f[1] - c.r[1] * c.f[0]];
}
/** Where a point lands on a camera's screen: x and y from -1 to 1, and its depth. */
export function project(c, x, y, z) {
  const d = [x - c.at[0], y - c.at[1], z - c.at[2]], dot = a => a[0] * d[0] + a[1] * d[1] + a[2] * d[2];
  const depth = dot(c.f), t = Math.tan(FOV * Math.PI / 360);
  return { x: dot(c.r) / (depth * t * ASPECT), y: dot(c.u) / (depth * t), depth };
}
/** Can this camera see the exhibit? Walls block the view, other exhibits do not. */
export function sees(c, o) {
  const p = project(c, o.x, o.size[1] / 2, o.z);
  if (p.depth < .3 || Math.abs(p.x) > 1.03 || Math.abs(p.y) > 1.1) return false;
  const n = Math.ceil(Math.hypot(o.x - c.at[0], o.z - c.at[2]) / .2);
  for (let i = 1; i < n; i++) if (!SEE[cellOf(c.at[0] + (o.x - c.at[0]) * i / n, c.at[2] + (o.z - c.at[2]) * i / n)]) return false;
  return true;
}

const STEPS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];
/** Steps towards a goal from every cell, going round exhibits (or squeezing past when there is no other way). */
function field(to, objects, self, start = -1) {
  const cost = new Float32Array(W * D).fill(1);
  for (const o of objects) {
    if (o === self) continue;
    const r = Math.min(o.size[0], o.size[2]) / 2 + Math.max(o.size[0], o.size[2]) / 5 + .3, n = Math.ceil(r / CELL), ci = o.x / CELL | 0, cj = o.z / CELL | 0;
    for (let j = Math.max(0, cj - n); j <= Math.min(D - 1, cj + n); j++) for (let i = Math.max(0, ci - n); i <= Math.min(W - 1, ci + n); i++)
      if (Math.hypot((i + .5) * CELL - o.x, (j + .5) * CELL - o.z) < r) cost[j * W + i] = 14;
  }
  // Dijkstra from the goal, with buckets of 0.2 because a binary heap would be more code
  const dist = new Float32Array(W * D).fill(Infinity), next = new Int32Array(W * D).fill(-1), buckets = [];
  const push = (c, d) => (buckets[d * 5 | 0] ||= []).push(c);
  dist[cellOf(...to)] = 0; push(cellOf(...to), 0);
  for (let b = 0; b < buckets.length; b++) for (let k = 0; buckets[b] && k < buckets[b].length; k++) {
    const c = buckets[b][k], i = c % W, j = c / W | 0;
    if ((dist[c] * 5 | 0) < b) continue;
    for (const [di, dj, l] of STEPS) {
      const a = i + di, e = j + dj, q = e * W + a;
      if (a < 0 || e < 0 || a >= W || e >= D || !WALK[q] && q !== start) continue;
      if (di && dj && (!WALK[j * W + a] || !WALK[e * W + i])) continue;
      const d = dist[c] + l * cost[q];
      if (d < dist[q] - 1e-4) { dist[q] = d; next[q] = c; push(q, d); }
    }
  }
  return { dist, next };
}
function route(from, to, objects, self) {
  const start = cellOf(...from), { next } = field(to, objects, self, start), path = [];
  for (let c = next[start]; c >= 0; c = next[c]) path.push([(c % W + .5) * CELL, ((c / W | 0) + .5) * CELL]);
  path.push(to);
  return path;
}
const WAYS = ENTRIES.map(e => field(e.out, []).dist);
/** Metres on foot from an exhibit to a control room door. */
export const distance = (o, entry) => WAYS[entry][cellOf(o.x, o.z)] * CELL;

// ---- The game
export class Game {
  /** sizes: exhibit kind -> [width, height, depth]; random: a 0..1 generator, for repeatable tests. */
  constructor(night, sizes, random = Math.random) {
    Object.assign(this, { night: NIGHTS[night], sizes, random, time: 0, battery: RULES.battery, jammed: 0, look: 'wall', events: [], over: null, history: [], pinged: -99, rewound: -99 });
    this.doors = [0, 0]; // 0 shut to 1 open
    this.objects = this.layout();
    this.players = this.pick();
  }

  rnd(a, b) { return a + (b - a) * this.random(); }
  shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = this.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; }

  layout() {
    const out = [];
    for (const [k, r] of Object.entries(ROOMS)) {
      if (!STOCK[k]) continue;
      const spots = [], w = r.x1 - r.x0, d = r.z1 - r.z0;
      const wall = (x, z, rot) => { if (!DOORS.some(q => Math.hypot(q.x - x, q.z - z) < q.w / 2 + 1.2)) spots.push([x, z, rot]); };
      for (let i = 0, n = Math.round((w - 2) / 1.9); i <= n; i++) { const x = r.x0 + 1 + (w - 2) * i / n; wall(x, r.z0 + .75, 0); wall(x, r.z1 - .75, Math.PI); }
      for (let i = 1, n = Math.round((d - 2) / 1.9); i < n; i++) { const z = r.z0 + 1 + (d - 2) * i / n; wall(r.x0 + .75, z, Math.PI / 2); wall(r.x1 - .75, z, -Math.PI / 2); }
      const middle = [];
      if (k !== 'H') for (const u of [.3, .5, .7]) for (const v of [.36, .64]) middle.push([r.x0 + w * u + this.rnd(-.3, .3), r.z0 + d * v + this.rnd(-.3, .3), this.random() * 8 * Math.PI / 4]);
      const mid = this.shuffle(middle).slice(0, 4), all = this.shuffle([...mid, ...this.shuffle(spots).slice(0, COUNT[k] - mid.length)]);
      let stock = [];
      for (const [x, z, rot] of all) {
        if (!stock.length) stock = this.shuffle([...STOCK[k]]);
        let i = stock.findIndex(kind => mid.some(m => m[0] === x) ? kind !== 'bookshelf' : kind !== 'cannon' && kind !== 'table');
        const kind = stock.splice(Math.max(0, i), 1)[0], s = this.sizes[kind];
        // Long exhibits keep their backs to the wall whatever their depth
        const out2 = Math.max(0, s[2] / 2 - .5), px = x + Math.sin(rot) * out2, pz = z + Math.cos(rot) * out2;
        out.push({ id: out.length, kind, size: s, x: px, z: pz, rot, out: false });
      }
    }
    return out;
  }

  pick() {
    const far = this.shuffle(this.objects.filter(o => Math.min(distance(o, 0), distance(o, 1)) > 12));
    const chosen = [];
    for (const o of far) if (chosen.length < this.night.props && !chosen.some(c => c.kind === o.kind)) chosen.push(o);
    return chosen.map(o => ({ o, state: 'rest', t: RULES.quiet + this.rnd(1, 7), seen: 0, clear: 9, entry: null, path: null, moved: 0, react: 0,
      speed: Math.min(1.5, .75 + .55 * Math.cbrt(o.size[0] * o.size[1] * o.size[2])) }));
  }

  get left() { return this.players.filter(p => !p.o.out).length; }
  get clock() { const m = Math.min(360, this.time / RULES.shift * 360 | 0); return `${(m / 60 | 0) || 12}:${String(m % 60).padStart(2, '0')} AM`; }
  emit(type, data = {}) { this.events.push({ type, ...data }); }
  spend(n) { if (this.battery < n) { this.emit('empty'); return false; } this.battery -= n; return true; }

  // ---- What the guard can do. look: 'wall', 'back' or a camera number
  setLook(look) { if (!this.over && look !== this.look) { this.look = look; this.turned = this.time; this.emit('look', { look }); } }
  /** The control room lamp has failed: nobody can see the doors. */
  get dark() { const t = this.look === 'back' ? this.time - this.turned - RULES.stare : -1; return t > 0 && t % (RULES.stare + RULES.dark) < RULES.dark; }
  canCapture() { return !this.over && !this.dark && this.time >= this.jammed && this.battery >= RULES.hit && this.look !== 'wall'; }
  capture(id) {
    const o = this.objects[id];
    if (!this.canCapture() || !o || o.out || this.time - this.rewound < RULES.rewindFor) return null;
    if (this.look === 'back' ? roomAt(o.x, o.z) !== 'G' && !this.atDoor(o) : !sees(CAMERAS[this.look], o)) return null;
    const p = this.players.find(q => q.o === o);
    if (p) {
      this.spend(RULES.hit); o.out = true; p.state = 'out'; p.when = this.clock; p.where = ROOMS[roomAt(o.x, o.z)].name;
      if (p.entry !== null) p.entry = null;
      this.emit('caught', { id });
      if (!this.left) this.finish('caught');
      return true;
    }
    this.battery = Math.max(0, this.battery - RULES.miss); this.jammed = this.time + RULES.jam;
    this.emit('missed', { id });
    return false;
  }
  atDoor(o) { return ENTRIES.some((e, i) => this.doors[i] > .5 && Math.hypot(o.x - e.out[0], o.z - e.out[1]) < 1.6); }
  /** Which cameras cover a room where something moved in the last few seconds. */
  ping() {
    if (this.over || !this.spend(RULES.ping)) return;
    const rooms = new Set(this.players.filter(p => !p.o.out && p.moved && this.time - p.moved < 5).map(p => roomAt(p.o.x, p.o.z)));
    this.pinged = this.time; this.pingRooms = rooms; this.emit('ping', { rooms: [...rooms] });
  }
  rewind() { if (!this.over && typeof this.look === 'number' && this.time - this.rewound > RULES.rewindFor && this.spend(RULES.rewind)) { this.rewound = this.time; this.emit('rewind'); } }
  /** Exhibit positions as they were some seconds ago. */
  past(back) { return this.history[Math.max(0, this.history.length - 1 - Math.round(back * 2))] || null; }
  finish(why, p) { this.over = { why, won: why !== 'killed', killer: p?.o.id ?? null, clock: this.clock }; this.emit('over', this.over); }

  // ---- Time passes
  step(dt) {
    if (this.over) return;
    this.time += dt;
    this.battery = Math.min(RULES.battery, this.battery + RULES.recharge * dt);
    if (this.time * 2 >= this.history.length) this.history.push(this.objects.map(o => [o.x, o.z, o.rot, o.out]));
    for (const i of [0, 1]) if (!this.players.some(p => p.entry === i && (p.state === 'door' || p.state === 'inside'))) this.doors[i] = Math.max(0, this.doors[i] - dt * 1.5);
    for (const p of this.players) { if (!p.o.out) this.think(p, dt); if (this.over) return; }
    if (this.time >= RULES.shift) this.finish('dawn');
  }

  think(p, dt) {
    const o = p.o, inside = p.state === 'inside' || p.state === 'door';
    const watched = inside ? this.look === 'back' && !this.dark : typeof this.look === 'number' && sees(CAMERAS[this.look], o);
    if (watched) { if (!p.seen) p.react = this.rnd(...this.night.react); p.seen += dt; p.clear = 0; } else { p.seen = 0; p.clear += dt; }
    const frozen = watched && p.seen > p.react;
    p.t -= dt;

    if (p.state === 'rest') {
      if (this.time < RULES.quiet || p.t > 0 || watched || p.clear < 1) return;
      if (p.entry === null) {
        const free = [0, 1].filter(i => !this.players.some(q => q.entry === i));
        if (!free.length) { p.t = this.rnd(2, 5); return; } // both doors are spoken for: wait
        p.entry = free.sort((a, b) => distance(o, a) - distance(o, b))[this.random() < .7 ? 0 : free.length - 1];
      }
      p.path = route([o.x, o.z], ENTRIES[p.entry].out, this.objects, o);
      p.state = 'go'; p.t = this.rnd(...this.night.go);
    } else if (p.state === 'go') {
      if (frozen || p.t <= 0) { p.state = 'rest'; p.t = frozen ? this.rnd(.5, 2.5) : this.rnd(...this.night.rest); return; }
      if (this.walk(p, dt, p.speed)) { p.state = 'door'; p.seen = 0; this.emit('creak', { entry: p.entry }); }
    } else if (p.state === 'door') {
      // Looked at too early, it slips away and tries again later; once the door is well open it is committed
      if (frozen && this.doors[p.entry] < RULES.commit) { p.state = 'rest'; p.t = this.rnd(3, 8); this.emit('fled', { entry: p.entry }); return; }
      if (frozen) return;
      this.doors[p.entry] = Math.min(1, this.doors[p.entry] + dt / RULES.creak);
      if (this.doors[p.entry] === 1) { p.state = 'inside'; p.path = [ENTRIES[p.entry].in, [GUARD.x, GUARD.z]]; }
    } else if (p.state === 'inside') {
      if (!frozen) this.walk(p, dt, RULES.lunge);
      if (Math.hypot(o.x - GUARD.x, o.z - GUARD.z) < .95) { p.state = 'won'; this.finish('killed', p); }
    }
  }

  /** Move along p.path. Returns true at the end of it. */
  walk(p, dt, speed) {
    const o = p.o;
    while (p.path.length > 1 && Math.hypot(p.path[0][0] - o.x, p.path[0][1] - o.z) < .35) p.path.shift();
    const [x, z] = p.path[0], dx = x - o.x, dz = z - o.z, d = Math.hypot(dx, dz);
    if (d < .12) return p.path.length === 1;
    const s = Math.min(d, speed * dt);
    o.x += dx / d * s; o.z += dz / d * s; p.moved = this.time;
    // Long exhibits turn to face the way they go, so that they fit through doors
    const long = Math.max(o.size[0], o.size[2]) / Math.min(o.size[0], o.size[2]) > 1.35;
    if (long || p.state === 'inside') {
      const want = Math.atan2(dx, dz) + (o.size[0] > o.size[2] && p.state !== 'inside' ? Math.PI / 2 : 0);
      let turn = (want - o.rot + Math.PI * 9) % (Math.PI * 2) - Math.PI;
      if (o.size[0] > o.size[2] && Math.abs(turn) > Math.PI / 2 && p.state !== 'inside') turn -= Math.sign(turn) * Math.PI; // either end may lead
      o.rot += Math.max(-2 * dt, Math.min(2 * dt, turn));
    }
    return false;
  }
}
