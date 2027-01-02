// How it plays, without a picture: a body that walks, jumps, swims and digs, a bag of dirt, a stand that buys it, and the sea that follows.
import { EX, EZ, Ground, HEAD, coast, hill } from './ground.js';
import { BORDER_M, FINDS, GEAR, HELPERS, JOBS, LAYERS, LENGTH, MEDALS, ORES, STAGES, TOOLS, chapter, firstTool, lastTool, layerOf } from './rules.js';
import { SQ, SW, Sea } from './sea.js';
// Things at the stand that you cannot walk through, from its middle: x, z, radius
export const SOLID = [[-1.15, 1.5, .62], [0, 1.5, .62], [1.15, 1.5, .62], [-2.8, 1.3, .6]], VEIN = .85, EYE = 1.6, GIRTH = .34, KILO = 1600;
export const blank = () => ({ v: 4, stage: 0, cash: 0, tool: 0, use: 0, ...Object.fromEntries(GEAR.map(g => [g.id, 0])), help: HELPERS.map(() => 0), jobs: 0, job: [], medals: [], soft: 0, tons: 0, fills: 0, pick: 0, sold: 0, drones: 0, found: [], load: {}, kg: 0, dirt: 0, crew: 0, news: 0, digs: 0, time: 0, trips: 0, seed: 1, mined: [], seeps: [], cuts: [], chips: [], at: null, camp: 44, done: false });

const round = n => { const k = 10 ** Math.max(0, Math.floor(Math.log10(n)) - 1); return Math.round(n / k) * k; }, hash = (a, b, c, s) => { let h = Math.imul(a, 374761393) + Math.imul(b, 668265263) + Math.imul(c, 2147483647) + Math.imul(s, 1274126177) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); h = Math.imul(h ^ h >>> 16, 2246822519); return ((h ^ h >>> 15) >>> 0) / 4294967296; };
const n3 = { x: 0, y: 0, z: 0 }, SKIN = [[0, -1, 0], [0, 1, 0]]; for (const [y, n] of [[-.7, 6], [0, 8], [.7, 5]]) for (let i = 0; i < n; i++) { const a = i / n * 6.283 + y, c = Math.sqrt(1 - y * y); SKIN.push([Math.cos(a) * c, y, Math.sin(a) * c]); } for (const p of SKIN) for (let i = 0; i < 3; i++) p[i] *= GIRTH;
// Up to save 3 there were 29 tools. Their places in the list have changed since, so an older save is told where its tools are now
export const WERE = ['hands spoon bigspoon trowel shovel pickaxe', 'hands canoe truck bus hugespoon dynamite', 'hands tower hotel digger ship rocket', 'hands stadium bridge skyline borer hurricane', 'hands ohio moon blackhole finalspoon'].flatMap((l, at) => l.split(' ').map(id => TOOLS.findIndex(t => t.at === at && t.id === id)));
function moved(s) { if (s.v === 2 || s.v === 3) for (const k of ['tool', 'use']) s[k] = WERE[s[k]] ?? s[k]; return s; }
export const stale = s => !!s.digs && !(s.v > 2 || s.v === 2 && s.stage > 0);
export class Game {
  constructor(state = {}) {
    // A save from the test build, which was another game, starts from the beginning. main.js keeps a copy of it. v 2 was live for a few hours and took over such saves
    this.s = { ...blank(), ...(stale(state) ? {} : moved(structuredClone(state))), v: 4 }; const s = this.s; while (s.help.length < HELPERS.length) s.help.push(0);
    chapter(s.stage); coast.west = this.last ? 1 : 0; coast.south = this.last ? coast.real : null; this.base = s.at || s.cuts.length || s.chips.length ? null : 1;
    this.ground = new Ground(); this.sea = null; if (s.stage) this.before(); this.ground.replay(s.cuts); this.ground.rechip(s.chips); this.sea = new Sea(this.ground, this.last); if (s.stage || s.cuts.length + s.chips.length) { this.sea.probe(0, 0, EX); for (const o of s.seeps) if (this.sea.open[o]) this.sea.fill(o, 1); this.sea.settle(); } this.start = Math.min(.2, this.now.from);
    this.aim = [0, 0]; this.side = 1; this.mined = new Set(s.mined); this.veins = new Map(); this.loose = []; this.wait = 0; this.over = false; this.said = 0; if (s.stage && !s.at) s.camp = this.head - 4; this.camp = { x: s.camp, z: -6, r: 3.4 }; while (s.job.length < 3) this.newJob(s.job.length);
    const x0 = s.stage ? this.head - .4 : HEAD, z0 = s.stage ? -1.5 : -.5, p = s.at || [x0, hill(x0, z0) + .1, z0]; this.me = { x: p[0], y: p[1], z: p[2], vx: 0, vy: 0, vz: 0, ground: false, air: 0, jump: 0 };
  }
  // ---- Chapters. What was dug before is there already, as small as it now is to you
  get now() { return STAGES[this.s.stage]; } get last() { return this.s.stage === STAGES.length - 1; } get head() { return HEAD - LENGTH * this.now.from; }
  before() { for (let x = HEAD + 1.6; x > this.head; x -= .13) this.ground.chip(x, -.02, .05 * Math.sin(x * 1.3), .24, 1, false); }
  // The peach costs everything you have
  grow() { const s = this.s; return new Game({ ...s, cash: 0, stage: s.stage + 1, tool: firstTool(s.stage + 1), use: firstTool(s.stage + 1), news: 0, load: {}, kg: 0, dirt: 0, crew: 0, mined: [], seeps: [], cuts: [], chips: [], at: null, job: [], done: false }); }
  // How much of this chapter is done, how many real metres of the border, and which share of all of it
  get step1() { return this.over ? 1 : Math.min(.9999, this.sea.part); } get metres() { const c = this.now, p = this.step1; return this.over || this.s.done ? c.goal : Math.max(0, c.goal * p); } get part() { return this.s.done || this.over && this.last ? 1 : Math.min(.9999, this.metres / BORDER_M); }
  get tool() { return TOOLS[this.s.use]; } get boost() { return 2 ** this.s.trips; } get wide() { return 1.03 ** this.s.bite; } get power() { return this.tool.power * 1.12 ** this.s.arms * this.boost; } get rate() { return this.tool.rate * 1.04 ** this.s.pace; }
  get room() { return Math.round(90 * 1.4 ** this.s.bag); } get price() { return 1.12 ** this.s.price * (1 + .04 * this.s.found.length); } get full() { return this.s.kg >= this.room - .5; }
  get speed() { return 4 * 1.08 ** this.s.boots; } get layer() { return layerOf(this.me.x); }
  get crewPay() { return this.s.help.reduce((n, c, i) => n + c * HELPERS[i].each, 0) * this.boost * 1.15 ** this.s.boss; } get atCamp() { return Math.hypot(this.me.x - this.camp.x, this.me.z - this.camp.z) < this.camp.r; }
  get haul() { let v = this.s.dirt + this.s.crew; for (const k in this.s.load) v += this.s.load[k][0] * this.s.load[k][1]; return v * this.price; }
  cost(kind, i) { const s = this.s; if (kind === 'tool') return i > s.tool && TOOLS[i]?.at === s.stage ? TOOLS[i].cost : Infinity; if (kind === 'help') return HELPERS[i].at > s.stage || s.help[i] >= 12 ? Infinity : round(HELPERS[i].cost * 1.7 ** s.help[i]); const g = GEAR[i]; return s[g.id] >= g.max || g.at > s.stage ? Infinity : round(g.cost * g.grow ** s[g.id]); }
  buy(kind, i) { const c = this.cost(kind, i), s = this.s; if (!(s.cash >= c)) return false; s.cash -= c; if (kind === 'tool') s.tool = s.use = i; else if (kind === 'help') s.help[i]++; else s[GEAR[i].id]++; return true; }
  // The cheapest tool, still to be bought, of this chapter
  get next() { const t = TOOLS[this.s.tool + 1]; return t?.at === this.s.stage ? t : null; }
  swap(d) { const a = firstTool(this.s.stage), n = this.s.tool - a + 1; this.s.use = a + (this.s.use - a + d + n * 9) % n; }

  // ---- Jobs: three at a time. Each pays about a tenth of the next tool
  newJob(k, seed = Math.random()) { const s = this.s, has = s.job.map(j => j?.id), open = JOBS.filter(j => !has.includes(j.id) && (j.id !== 'soft' || s.luck > 0)), j = open[Math.floor(seed * open.length)] || JOBS[2], u = seed * 97 % 1, pay = round(Math.max(6, .1 * (this.next || TOOLS[lastTool(s.stage)]).cost * (.8 + u * .5))), [a, b] = j.range, n = j.id === 'dig' ? +(a + (b - a) * u).toFixed(3) : j.id === 'sell' ? round(pay * 4) : Math.round(a + (b - a) * u); s.job[k] = { id: j.id, n, at: this.tally(j.id), pay }; }
  tally(id) { const s = this.s; return id === 'dig' ? this.sea?.part ?? 0 : id === 'load' ? s.fills : id === 'digs' ? s.digs : id === 'ore' ? s.pick : id === 'soft' ? s.soft : s.sold; }
  jobPart(j) { return Math.min(1, (this.tally(j.id) - j.at) / j.n); }
  chores(did) { const s = this.s; for (let k = 0; k < 3; k++) { const j = s.job[k]; if (!j) { this.newJob(k); continue; } if (this.jobPart(j) >= 1) { s.cash += j.pay; s.jobs++; did.push({ is: 'job', job: j }); s.job[k] = null; this.newJob(k); } } for (const m of MEDALS) if (!s.medals.includes(m.id) && m.test(this, s)) { s.medals.push(m.id); did.push({ is: 'medal', medal: m }); } }
  // Something a helper dug up and brought: worth what it earns in 40 seconds. Paid at once
  gift(id) { const i = HELPERS.findIndex(h => h.id === id), v = HELPERS[i].each * Math.max(1, this.s.help[i]) * this.boost * 1.15 ** this.s.boss * 40 * this.price; this.s.cash += v; this.s.gifts = (this.s.gifts || 0) + 1; return v; }
  sell() { const v = this.haul; this.s.cash += v; this.s.sold += v; this.s.load = {}; this.s.kg = this.s.dirt = this.s.crew = 0; return v; }

  // Shells, golf balls and coins sit in a loose grid, always in the same place for the same seed. A few are things people lost
  vein(i, j, k) {
    const key = (i + 128) + 256 * ((k + 32) + 64 * -j); if (this.veins.has(key)) return this.veins.get(key); let v = null; const q = hash(i, j, k, this.s.seed), y = (j + .2 + .6 * hash(j, k, i, this.s.seed + 1)) * VEIN, x = (i + .15 + .7 * hash(k, i, j, this.s.seed + 2)) * VEIN, z = (k + .15 + .7 * hash(i, k, j, this.s.seed + 3)) * VEIN;
    if (q < .7 && y < hill(x, z) - .2 && Math.abs(x) < 50 && Math.abs(z) < EZ - 1.6 && !this.mined.has(key)) { const l = layerOf(x), w = hash(i + 9, j, k, this.s.seed + 4), kind = w < .66 ? 0 : w < .93 ? 1 : 2, o = ORES[this.s.stage][kind]; v = { key, x, y, z, layer: l, kind, name: o.name, color: o.color, metal: o.metal, worth: o.worth * LAYERS[l].worth, n: 2 + (hash(k, j, i, 5) * 2 | 0), r: .1 + kind * .015, gift: q < .035, turn: q * 90 }; } this.veins.set(key, v); return v;
  }
  near(x, y, z, r, out = []) { out.length = 0; const f = v => Math.floor(v / VEIN); for (let j = f(y - r); j <= Math.min(0, f(y + r)); j++) for (let k = f(z - r); k <= f(z + r); k++) for (let i = f(x - r); i <= f(x + r); i++) { const v = this.vein(i, j, k); if (v && !v.gone && Math.hypot(v.x - x, v.y - y, v.z - z) < r) out.push(v); } return out; }
  // How big the marked circle is, in metres: just as wide as the piece that comes out next
  get mark() { const t = this.tool, e = Math.min(1, this.power / LAYERS[layerOf(this.spot?.x ?? this.me.x)].hard); return this.wide * (t.how === 'throw' ? t.r * (.3 + .7 * e ** .6) : t.chip ? Math.max(.07, t.r * Math.cbrt(e)) * .95 : t.r * (.8 + .2 * e)); }
  // this.spot: where the next bite lands. Always dead centre, where the crosshair points
  choose(ox, oy, oz, a, b, c) { const d = this.ground.ray(ox, oy, oz, a, b, c, this.tool.reach); this.spot = d < 0 ? null : { x: ox + a * d, y: oy + b * d, z: oz + c * d }; return [a, b, c]; }
  // Dirt goes in the bag until that is full. Digging goes on, but the rest is left behind
  take(gone, l, did, times = 1) { const s = this.s, w = gone * KILO, got = Math.min(w, Math.max(0, this.room - s.kg)); const was = this.full; s.kg += got; s.dirt += got * LAYERS[l].worth * times; s.digs++; s.tons += w / 1000 * this.now.scale ** 3; if (!was && this.full) s.fills++; if (got < w && this.said <= 0) { this.said = 5; did.push({ is: 'full' }); } }
  // Sends one bite out of the ground along a line. Returns where it landed, or null
  bite(ox, oy, oz, a, b, c, did) {
    const t = this.tool, d = this.ground.ray(ox, oy, oz, a, b, c, t.reach); if (d < 0) { did.push({ is: 'miss' }); return null; } const x = ox + a * d, y = oy + b * d, z = oz + c * d; if (this.barred(x, z)) { did.push({ is: 'camp', x, y, z }); return null; } const l = layerOf(x), e = Math.min(1, this.power / LAYERS[l].hard); this.ground.slope(x, y, z, n3); const nx = n3.x, ny = n3.y, nz = n3.z; let gone = 0, r = t.r * this.wide * (.8 + .2 * e), R = r, px = x, py = y, pz = z;
    if (t.chip) { this.side = -this.side; r = R = Math.max(.07, t.r * this.wide * Math.cbrt(e)); px += nx * R * .12; py += ny * R * .12; pz += nz * R * .12; gone = this.ground.chip(px, py, pz, R, t.chip - 1); const o = this.ground.adrift(px, py, pz, R); if (o) gone += this.ground.chip(o.x, o.y, o.z, o.r, 0); }
    else { const deep = t.dig * this.wide * Math.sqrt(e), k = r - deep, ux = nx * .6 - a * .4, uy = ny * .6 - b * .4, uz = nz * .6 - c * .4, ul = Math.hypot(ux, uy, uz) || 1; px += ux / ul * k; py += uy / ul * k; pz += uz / ul * k; gone = this.ground.carve(px, py, pz, r); }
    const lucky = gone > 0 && Math.random() < .02 * this.s.luck; this.take(gone, l, did, lucky ? 5 : 1); if (lucky) this.s.soft++; const hit = { is: 'dig', x, y, z, nx, ny, nz, r: R, layer: l, gone, soft: e, chip: !!t.chip, side: this.side, lucky }; did.push(hit); this.after(px, py, pz, R, did); return hit;
  }
  barred(x, z) { return Math.hypot(x - this.camp.x, z - this.camp.z - .6) < 3; }
  // Right at the coast water seeps into the first hole, so that the sea arrives even if it was dug a step inland. The ground itself never moves: only digging does that
  seep(x, z) { const S = this.sea; if (S.got > 12) return; for (let u = -.2; u <= .2; u += .2) for (let w = -.2; w <= .2; w += .2) { const X = x + u, Z = z + w, o = Math.floor((X + EX) / SQ) + SW * Math.floor((Z + EZ) / SQ); if (!S.open[o] || S.from[o] || this.ground.at(X, -.2, Z) < 0) continue; for (let a = -1.5; a <= 1.5; a += .2) for (let b = -1.5; b <= 1.5; b += .2) if (X + a > 0 && Math.hypot(a, b) < 1.5 && S.wet(X + a, Z + b)) { this.s.seeps.push(o); return S.fill(o, 1); } } }
  // A word of advice: this spot is done, or this hole is too far from the water
  advise(x, y, z, r, did) { const S = this.sea; if (S.wet(x, z) && y < -.45) { if ((this.deep = (this.deep || 0) + 1) === 5) did.push({ is: 'deep' }); } else if (!S.wet(x, z) && this.ground.at(x, -.3, z) > 0) { if ((this.dry = (this.dry || 0) + 1) === 4) did.push({ is: 'dry' }); } else this.deep = this.dry = 0; }
  after(x, y, z, r, did) { this.sea.probe(x, z, r + .3); this.seep(x, z); this.advise(x, y, z, r, did); this.free(x, y, z, r + .5, did); }
  // What no longer sits in the ground comes loose
  free(x, y, z, r, did) { for (const v of this.near(x, y, z, r, this.list ??= [])) if (this.ground.at(v.x, v.y, v.z) > -.06) { v.gone = true; this.mined.add(v.key); if (v.gift) { const fresh = FINDS.filter(f => f.at <= this.s.stage && !this.s.found.includes(f.id)), all = FINDS.filter(f => f.at === this.s.stage), f = (fresh.length ? fresh : all)[this.s.digs % (fresh.length || all.length)], prize = LAYERS[v.layer].worth * 150 * this.price; if (fresh.length) this.s.found.push(f.id); this.s.cash += prize; did.push({ is: 'found', find: f, fresh: fresh.length > 0, prize, x: v.x, y: v.y, z: v.z }); } else { did.push({ is: 'loose', vein: v }); for (let i = 0; i < v.n; i++) this.loose.push({ x: v.x + (i % 2 - .5) * .15, y: v.y, z: v.z + (i % 3 - 1) * .12, vx: (i % 2 - .5) * 1.6, vy: 1.6 + i * .3, vz: (i % 3 - 1) * 1.2, name: v.name, color: v.color, metal: v.metal, kind: v.kind, worth: v.worth, age: 0 }); } } }

  // now: { x, y: walking, from -1 to 1; yaw, pitch: looking; jump, run, dig: held }. Returns what happened
  step(dt, now) {
    const did = [], s = this.s, m = this.me, G = this.ground; if (this.over) { this.sea.step(dt); return did; } s.time += dt; s.crew = Math.min(s.crew + this.crewPay * dt, this.crewPay * 900);
    const swim = m.y < -.55 && this.sea.wet(m.x, m.z), sy = Math.sin(now.yaw), cy = Math.cos(now.yaw), v = this.speed * (now.run ? 1.45 : 1) * (swim ? .6 : 1), wx = (now.x * cy - now.y * sy) * v, wz = (-now.x * sy - now.y * cy) * v, grip = 1 - Math.exp(-(m.ground ? 13 : 3.5) * dt); m.vx += (wx - m.vx) * grip; m.vz += (wz - m.vz) * grip;
    m.air = m.ground || swim ? 0 : m.air + dt; m.jump = now.jump && !this.held ? .12 : m.jump - dt; this.held = now.jump; if (m.jump > 0 && m.air < .12) { m.vy = (swim ? 6.6 : 5.9) * 1.06 ** s.boots; m.jump = 0; m.air = 1; did.push({ is: 'jump' }); }
    // Water carries you: the head always stays above it
    m.vy = Math.max(-17, m.vy - 17 * dt * (m.vy < 0 ? 1.15 : 1)); if (swim && m.vy < 3) { m.vy += Math.min(1, (-.55 - m.y) * 2.2) * 40 * dt; m.vy *= Math.exp(-dt * 3.5); } if (swim !== this.swam) { if (swim && m.vy < -2) did.push({ is: 'splash', x: m.x, z: m.z }); this.swam = swim; }
    const fall = m.vy, steps = Math.max(1, Math.ceil(Math.hypot(m.vx, m.vy, m.vz) * dt / .15)), was = m.ground, x0 = m.x, y0 = m.y, z0 = m.z; let touch = 0, hold = 0; m.ground = false;
    for (let n = 0; n < steps; n++) {
      m.x += m.vx * dt / steps; m.y += m.vy * dt / steps; m.z += m.vz * dt / steps; m.x = Math.max(4 - EX, Math.min(EX - 4, m.x)); m.z = Math.max(1.5 - EZ, Math.min(EZ - 1.5, m.z));
      // Three balls make the body. Distances are only exact close to the surface, so each ball asks at points on its skin
      for (let q = 0; q < 4; q++) { let moved = false; for (const h of [GIRTH, .88, 1.45]) { if (G.at(m.x, m.y + h, m.z) >= GIRTH) continue; let low = -.004, at = null; for (const p of SKIN) { const d = G.at(m.x + p[0], m.y + h + p[1], m.z + p[2]); if (d < low) { low = d; at = p; } } if (!at || low > -.012) { if (at) touch++; continue; } moved = true; touch++;
        G.slope(m.x + at[0], m.y + h + at[1], m.z + at[2], n3); if (n3.x * at[0] + n3.y * at[1] + n3.z * at[2] > 0) { n3.x = -at[0] / GIRTH; n3.y = -at[1] / GIRTH; n3.z = -at[2] / GIRTH; } const push = Math.min(.12, -low - .006) * (q ? .6 : 1); hold += n3.y; if (n3.y > .55 && !now.x && !now.y && G.at(m.x, m.y - .12, m.z) < 0) { n3.x = n3.z = 0; n3.y = 1; } m.x += n3.x * push; m.y += n3.y * push; m.z += n3.z * push; if (n3.y > .5) m.ground = true; const into = m.vx * n3.x + m.vy * n3.y + m.vz * n3.z; if (into < 0) { m.vx -= n3.x * into; m.vy -= n3.y * into; m.vz -= n3.z * into; } } if (!moved) break; }
    }
    // In a narrow place two walls push in turn. So nobody goes faster than they really got, a body that cannot sink any further stands, and one that is held and
    // does not walk stays exactly where it is
    if (touch) { const real = 1 / dt, dx = m.x - x0, dy = m.y - y0, dz = m.z - z0; if (Math.abs(m.vx) > Math.abs(dx * real)) m.vx = dx * real; if (Math.abs(m.vz) > Math.abs(dz * real)) m.vz = dz * real; if (m.vy < 0 && dy > m.vy * dt * .4) { m.vy = Math.min(0, dy * real); if (hold > .15 || dy > -.002) m.ground = true; }
      if (!now.x && !now.y && m.vy < .5 && Math.hypot(dx, dy, dz) < .006) { m.x = x0; m.y = y0; m.z = z0; m.vx = m.vy = m.vz = 0; m.ground = true; }
      // Walking into a corner: a small step straight back is a wall answering, not a walk, so it is left out
      const px = m.x - x0, py = m.y - y0, pz = m.z - z0, far = Math.hypot(px, py, pz), l = this.went; if (l && far < .03 && px * l[0] + py * l[1] + pz * l[2] < 0) { m.x = x0; m.y = y0; m.z = z0; this.went = null; } else if (far > 1e-5) this.went = [px, py, pz]; } else this.went = null;
    if (!this.sea.wet(m.x, m.z) || m.y > -.3) for (const [a, b, r] of SOLID) { const x = this.camp.x + a, z = this.camp.z + b, dx = m.x - x, dz = m.z - z, d = Math.hypot(dx, dz), R = r + GIRTH * .8; if (d < R && d > 0) { m.x = x + dx / d * R; m.z = z + dz / d * R; } }
    if (!was && m.ground && fall < -4) did.push({ is: 'land', hard: Math.min(1, -fall / 15) }); if (was && !m.ground && m.vy <= .5 && m.vy > -3 && G.at(m.x, m.y + .1, m.z) < .12) m.ground = true;
    for (let i = this.loose.length; i--;) { const o = this.loose[i], dx = m.x - o.x, dy = m.y + .9 - o.y, dz = m.z - o.z, d = Math.hypot(dx, dy, dz); o.age += dt; if (d < 5.5 + 2.5 * s.magnet && o.age > .28) { const k = 26 * dt / (d + .3); o.vx += dx * k * 2; o.vy += dy * k * 2; o.vz += dz * k * 2; const f = Math.exp(-dt * 5); o.vx *= f; o.vy *= f; o.vz *= f; o.pull = true; if (d < .75) { s.pick++; const e = s.load[o.name] ??= [0, 0]; e[1] = (e[0] * e[1] + o.worth) / (e[0] + 1); e[0]++; this.loose.splice(i, 1); did.push({ is: 'got', ore: o }); continue; } } else { o.pull = false; o.vy -= 12 * dt; } o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; if (!o.pull && G.at(o.x, o.y, o.z) < .09) { G.slope(o.x, o.y, o.z, n3); o.x += n3.x * .04; o.y += n3.y * .04; o.z += n3.z * .04; o.vx *= .6; o.vz *= .6; o.vy = Math.max(0, -o.vy * .25); } } this.said -= dt; if (this.loose.length > 150) this.loose.splice(0, this.loose.length - 150);
    if ((this.wait -= dt) <= 0 && now.dig) { this.wait = 1 / this.rate; const cp = Math.cos(now.pitch); if (this.tool.how === 'throw') did.push({ is: 'throw' }); else { const ox = m.x, oy = m.y + EYE, oz = m.z, [x, y, z] = this.choose(ox, oy, oz, -Math.sin(now.yaw) * cp, Math.sin(now.pitch), -Math.cos(now.yaw) * cp); this.bite(ox, oy, oz, x, y, z, did); } }
    // The sea, the news, and a stand that keeps up with you
    const ran = this.sea.step(dt); if (ran) did.push({ is: 'flow', n: ran, at: this.sea.front }); if (this.sea.joined) { this.over = true; if (this.last) s.done = true; did.push({ is: this.last ? 'free' : 'grown' }); return did; } if ((this.chore = (this.chore ?? 0) - dt) <= 0) { this.chore = .25; this.chores(did); } const NEWS = this.now.news; while (s.news < NEWS.length && this.sea.part >= NEWS[s.news][0]) { did.push({ is: 'news', news: NEWS[s.news] }); s.news++; } if (this.layer !== this.was) { if (this.was !== undefined) did.push({ is: 'layer', i: this.layer }); this.was = this.layer; }
    const f = this.sea.front; if (f && f.x < this.camp.x - 7 && Math.hypot(m.x - this.camp.x, m.z - this.camp.z) > 4.5) { const x = Math.max(this.last ? -44 : -40, f.x - 1); if (x < this.camp.x - 1 && Math.hypot(m.x - x, m.z - this.camp.z) > 3.2) { this.camp.x = s.camp = x; did.push({ is: 'moved' }); } }
    // The drone takes a full bag away. It has to rest in between
    if (s.drone) { this.rest = (this.rest ?? 0) - dt; if (this.full && this.rest <= 0 && !this.atCamp) { this.rest = 75 * .7 ** (s.drone - 1); const v = this.sell(); s.drones++; did.push({ is: 'drone', v }); } }
    return did;
  }
  blast(x, y, z, did) { const l = layerOf(x), e = Math.min(1, this.power / LAYERS[l].hard), r = this.tool.r * this.wide * (.3 + .7 * e ** .6); if (this.barred(x, z)) return; const gone = this.ground.carve(x, y, z, r); this.take(gone, l, did); did.push({ is: 'dig', x, y, z, nx: 0, ny: 1, nz: 0, r, layer: l, gone, soft: e, boom: true }); this.after(x, y, z, r, did); }
  // Back to the Georgia side when you are in the canal
  get down() { return this.me.y < hill(this.me.x, this.me.z) - .8; }
  rope() { const m = this.me; if (!this.down) return ''; for (let z = m.z; z > 1.6 - EZ; z -= .2) { const y = hill(m.x, z) + .06; if (this.ground.at(m.x, y + .4, z) > .33 && this.ground.at(m.x, y - .2, z) < 0) { m.z = z; m.y = y; m.vx = m.vy = m.vz = 0; return 'up'; } } return ''; }
  away(seconds) { if (seconds < 60) return 0; const got = this.crewPay * Math.min(3600, seconds) * .5; this.s.crew += got; return got * this.price; }
  save() { const m = this.me; this.s.at = [m.x, m.y, m.z].map(v => +v.toFixed(2)); this.s.cuts = this.ground.cuts; this.s.chips = this.ground.chips; this.s.mined = [...this.mined]; return this.s; }
  again() { const { trips, found, digs, time, medals, jobs, soft, tons } = this.s; return new Game({ v: 4, trips: trips + 1, found, digs, time, medals, jobs, soft, tons, seed: trips + 7 }); }
}
