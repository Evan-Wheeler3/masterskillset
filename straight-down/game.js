// How it plays, without a picture: a body that walks, jumps, flies and digs in the ground, a bag, and a camp that buys what is in it.
import { CORE, EDGE, Ground, hill, noise3 } from './ground.js';
import { CENTRE, FINDS, GEAR, HELPERS, LAYERS, MARKS, ORES, TOOLS, layerOf, real } from './rules.js';
// Things at camp that you cannot walk through: x, z, radius
export const SOLID = [[-1.15, 11.1, .62], [0, 11.1, .62], [1.15, 11.1, .62], [2.75, 10.6, .62], [-2.8, 10.9, .6], [-2.9, 9.7, .42]], CAMP = { x: 0, z: 9.6, r: 3.7 }, VEIN = .85, DIRT = .045, EYE = 1.6, GIRTH = .34;
export const blank = () => ({ cash: 0, tool: 0, use: 0, bag: 0, arms: 0, pace: 0, price: 0, boots: 0, scan: 0, jet: 0, lamp: 0, help: HELPERS.map(() => 0), found: [], load: {}, dirt: 0, crew: 0, mark: 0, deepest: 0, digs: 0, time: 0, trips: 0, seed: 1, mined: [], cuts: [], chips: [], at: null, hole: null, told: 0, fine: 2 });
const round = n => { const k = 10 ** Math.max(0, Math.floor(Math.log10(n)) - 1); return Math.round(n / k) * k; }, hash = (a, b, c, s) => { let h = Math.imul(a, 374761393) + Math.imul(b, 668265263) + Math.imul(c, 2147483647) + Math.imul(s, 1274126177) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); h = Math.imul(h ^ h >>> 16, 2246822519); return ((h ^ h >>> 15) >>> 0) / 4294967296; };
const n3 = { x: 0, y: 0, z: 0 }, SKIN = [[0, -1, 0], [0, 1, 0]]; for (const [y, n] of [[-.7, 6], [0, 8], [.7, 5]]) for (let i = 0; i < n; i++) { const a = i / n * 6.283 + y, c = Math.sqrt(1 - y * y); SKIN.push([Math.cos(a) * c, y, Math.sin(a) * c]); } for (const p of SKIN) for (let i = 0; i < 3; i++) p[i] *= GIRTH;
export class Game {
  constructor(state = {}) {
    this.s = { ...blank(), ...structuredClone(state) }; this.ground = new Ground(); this.ground.replay(this.s.cuts); this.ground.rechip(this.s.chips); this.aim = [0, 0]; this.side = 1; this.mined = new Set(this.s.mined); this.veins = new Map(); this.loose = []; this.wait = 0; this.fuel = this.tank; this.over = false; this.said = 0;
    // Saves from before ore was closer together: whatever would now hang in an open hole counts as found
    if (state.cuts?.length && state.fine !== 2) { this.mined.clear(); this.s.fine = 2; } if (state.cuts?.length && state.fine !== 2) for (let j = -188; j <= 0; j++) for (let k = -23; k < 23; k++) for (let i = -23; i < 23; i++) { const v = this.vein(i, j, k); if (v && this.ground.at(v.x, v.y, v.z) > -.06) { v.gone = true; this.mined.add(v.key); } }
    const p = this.s.at || [0, hill(0, 5.5) + .1, 5.5]; this.me = { x: p[0], y: p[1], z: p[2], vx: 0, vy: 0, vz: 0, ground: false, air: 0, jump: 0 };
  }
  get tool() { return TOOLS[this.s.use]; } get boost() { return 3 ** this.s.trips; } get power() { return this.tool.power * 1.12 ** this.s.arms * this.boost; } get rate() { return this.tool.rate * 1.05 ** this.s.pace; }
  get room() { return Math.floor(8 * 1.35 ** this.s.bag); } get used() { let n = 0; for (const k in this.s.load) n += this.s.load[k][0]; return n; } get price() { return 1.12 ** this.s.price * (1 + .05 * this.s.found.length); }
  get tank() { return this.s.jet ? .9 + this.s.jet * .55 : 0; } get sight() { return this.s.scan ? 2.5 + this.s.scan * 1.5 : 0; } get speed() { return 4 * 1.07 ** this.s.boots; } get layer() { return layerOf(this.me.y); } get depth() { return real(this.me.y); }
  get crewPay() { return this.s.help.reduce((n, c, i) => n + c * HELPERS[i].each, 0) * this.boost; } get atCamp() { return Math.hypot(this.me.x - CAMP.x, this.me.z - CAMP.z) < CAMP.r && this.me.y > -1.5; }
  get haul() { let v = this.s.dirt + this.s.crew; for (const k in this.s.load) v += this.s.load[k][0] * this.s.load[k][1]; return v * this.price; }
  cost(kind, i) { const s = this.s; if (kind === 'tool') return i > s.tool && i < TOOLS.length ? TOOLS[i].cost : Infinity; if (kind === 'help') return round(HELPERS[i].cost * 1.45 ** s.help[i]); const g = GEAR[i]; return s[g.id] >= g.max ? Infinity : round(g.cost * g.grow ** s[g.id]); }
  buy(kind, i) { const c = this.cost(kind, i), s = this.s; if (!(s.cash >= c)) return false; s.cash -= c; if (kind === 'tool') s.tool = s.use = i; else if (kind === 'help') s.help[i]++; else s[GEAR[i].id]++; return true; }
  sell() { const v = this.haul; this.s.cash += v; this.s.load = {}; this.s.dirt = this.s.crew = 0; return v; }

  // Ore sits in a loose grid, always in the same place for the same seed. A few of them are things people lost
  vein(i, j, k) {
    const key = (i + 32) + 64 * ((k + 32) + 64 * -j); if (this.veins.has(key)) return this.veins.get(key); let v = null; const q = hash(i, j, k, this.s.seed), y = (j + .2 + .6 * hash(j, k, i, this.s.seed + 1)) * VEIN, x = (i + .15 + .7 * hash(k, i, j, this.s.seed + 2)) * VEIN, z = (k + .15 + .7 * hash(i, k, j, this.s.seed + 3)) * VEIN, edge = EDGE - 1.6;
    if (q < .8 && y < -.2 && Math.abs(x) < edge && Math.abs(z) < edge && Math.hypot(x, y - CORE.y, z) > CORE.r + 1 && !this.mined.has(key)) { const l = layerOf(y), w = hash(i + 9, j, k, this.s.seed + 4), kind = w < .66 ? 0 : w < .93 ? 1 : 2, o = ORES[l][kind]; v = { key, x, y, z, layer: l, kind, name: o.name, color: o.color, metal: o.metal, worth: o.worth * LAYERS[l].worth, n: 3 + (hash(k, j, i, 5) * 3 | 0), r: .17 + kind * .035, gift: q < .03, turn: q * 90 }; } this.veins.set(key, v); return v;
  }
  near(x, y, z, r, out = []) { out.length = 0; const f = v => Math.floor(v / VEIN); for (let j = f(y - r); j <= Math.min(0, f(y + r)); j++) for (let k = f(z - r); k <= f(z + r); k++) for (let i = f(x - r); i <= f(x + r); i++) { const v = this.vein(i, j, k); if (v && !v.gone && Math.hypot(v.x - x, v.y - y, v.z - z) < r) out.push(v); } return out; }
  // How wide the marked circle is, in metres. Nothing outside it is dug
  get mark() { const t = this.tool; if (t.how === 'throw') return t.r * (.15 + .85 * Math.min(1, TOOLS[10].power * 1.12 ** this.s.arms * this.boost / LAYERS[this.layer].hard) ** .6); return t.chip ? Math.max(.58, t.r * 1.9) : t.r; }
  // Which way the next bite goes. Small tools take whatever sticks out most inside the circle round the aimed spot, so the hole
  // comes out clean and wide enough to drop into. Big tools always go dead centre
  choose(ox, oy, oz, a, b, c) {
    const t = this.tool, d = this.ground.ray(ox, oy, oz, a, b, c, t.reach), mid = [a, b, c]; if (!t.chip || d < 0) return mid; const x = ox + a * d, y = oy + b * d, z = oz + c * d, n = this.ground.slope(x, y, z, n3, .4), nx = n.x, ny = n.y, nz = n.z;
    let ux = Math.abs(ny) < .9 ? -nz : 1, uz = Math.abs(ny) < .9 ? nx : 0, uy = 0; const k = ux * nx + uz * nz; ux -= nx * k; uy -= ny * k; uz -= nz * k; const ul = Math.hypot(ux, uy, uz) || 1; ux /= ul; uy /= ul; uz /= ul; const vx = ny * uz - nz * uy, vy = nz * ux - nx * uz, vz = nx * uy - ny * ux, room = Math.max(0, this.mark - t.r); let best = -1e9, way = mid;
    for (let i = 0; i < 19; i++) { const R = i ? i < 7 ? room * .55 : room : 0, w = i < 7 ? i * 1.047 + this.s.digs * .7 : (i - 7) * .5236 + this.s.digs * .4, p = Math.cos(w) * R, q = Math.sin(w) * R, sx = x + ux * p + vx * q, sy = y + uy * p + vy * q, sz = z + uz * p + vz * q;
      // Looked at from straight above the spot, so that a rim left standing round a hole is found and taken down
      const down = this.ground.ray(sx + nx * .6, sy + ny * .6, sz + nz * .6, -nx, -ny, -nz, 1.2), up = down < 0 ? -.6 : .6 - down, dx = sx + nx * up - ox, dy = sy + ny * up - oy, dz = sz + nz * up - oz, l = Math.hypot(dx, dy, dz), e = this.ground.ray(ox, oy, oz, dx / l, dy / l, dz / l, t.reach); if (e < 0) continue;
      const hx = ox + dx / l * e - x, hy = oy + dy / l * e - y, hz = oz + dz / l * e - z, high = hx * nx + hy * ny + hz * nz, out = Math.hypot(hx - nx * high, hy - ny * high, hz - nz * high); if (out > room + .06) continue; const rank = high - out * .1; if (rank > best) { best = rank; way = [dx / l, dy / l, dz / l]; } }
    return way;
  }
  // Sends one bite out of the ground along a line. Returns where it landed, or null
  bite(ox, oy, oz, a, b, c, did) {
    const t = this.tool, far = t.reach, d = this.ground.ray(ox, oy, oz, a, b, c, far); if (d < 0) { did.push({ is: 'miss' }); return null; } const s = this.s, x = ox + a * d, y = oy + b * d, z = oz + c * d; if (Math.hypot(x - CAMP.x, z - CAMP.z - .6) < 3.5 && y > -4) { did.push({ is: 'camp', x, y, z }); return null; } const l = layerOf(y), e = Math.min(1, this.power / LAYERS[l].hard), r = t.r * (.8 + .2 * e), deep = Math.max(.012, t.dig * Math.sqrt(e)); this.ground.slope(x, y, z, n3);
    // The ball goes in against the surface and a little along the view, so that digging sideways makes a tunnel
    const ux = n3.x * .6 - a * .4, uy = n3.y * .6 - b * .4, uz = n3.z * .6 - c * .4, ul = Math.hypot(ux, uy, uz) || 1, size = r - noise3(x * 1.9, y * 1.9, z * 1.9) * Math.min(.16, r * .22), fair = Math.PI * deep * deep * (r - deep / 3) * .8; let gone = 0, px = x, py = y, pz = z;
    // Small tools: one piece, half of it in the ground. Harder ground gives smaller pieces
    if (t.chip) { const R = Math.max(.07, t.r * Math.cbrt(e)); px = x + n3.x * R * .12; py = y + n3.y * R * .12; pz = z + n3.z * R * .12; gone = this.ground.chip(px, py, pz, R, t.chip - 1); const o = this.ground.adrift(px, py, pz, R); if (o) gone += this.ground.chip(o.x, o.y, o.z, o.r, 0); s.dirt += gone * LAYERS[l].worth * DIRT * 26; s.digs++; const hit = { is: 'dig', x, y, z, nx: n3.x, ny: n3.y, nz: n3.z, r: R, deep: R, layer: l, gone, soft: e, chip: true, side: this.side }; did.push(hit); this.free(px, py, pz, R + .5, did); return hit; }
    // A shallow bite can fall between the points of the grid, so it goes on, a little deeper each time, until it has what it should
    for (let q = 0; q < 12 && gone < fair; q++) { const k = (r - deep - q * .03) / ul, n = this.ground.cuts.length; px = x + ux * k; py = y + uy * k; pz = z + uz * k; const got = this.ground.carve(px, py, pz, size); gone += got; if (!got) this.ground.cuts.length = n; }
    s.dirt += gone * LAYERS[l].worth * DIRT * 10 / t.r; s.digs++;
    const hit = { is: 'dig', x, y, z, nx: n3.x, ny: n3.y, nz: n3.z, r, deep, layer: l, gone, soft: e }; did.push(hit); this.free(px, py, pz, r + .6, did); return hit;
  }
  // Ore that no longer sits in the ground comes loose
  free(x, y, z, r, did) { for (const v of this.near(x, y, z, r, this.list ??= [])) if (this.ground.at(v.x, v.y, v.z) > -.1) { v.gone = true; this.mined.add(v.key); if (v.gift) { const all = FINDS.filter(f => v.layer >= f.from && v.layer <= f.to), fresh = all.filter(f => !this.s.found.includes(f.id)), f = (fresh.length ? fresh : all)[this.s.digs % (fresh.length || all.length)], isNew = fresh.length > 0, prize = LAYERS[v.layer].worth * 12 * this.price; if (isNew) this.s.found.push(f.id); this.s.cash += prize; did.push({ is: 'found', find: f, fresh: isNew, prize, x: v.x, y: v.y, z: v.z }); } else { did.push({ is: 'loose', vein: v }); for (let i = 0; i < v.n; i++) this.loose.push({ x: v.x + (i % 2 - .5) * .15, y: v.y, z: v.z + (i % 3 - 1) * .12, vx: (i % 2 - .5) * 1.6, vy: 1.6 + i * .3, vz: (i % 3 - 1) * 1.2, name: v.name, color: v.color, metal: v.metal, kind: v.kind, worth: v.worth, age: 0 }); } } }

  // now: { x, y: walking, from -1 to 1; yaw, pitch: looking; jump, run, dig: held }. Returns what happened
  step(dt, now) {
    const did = [], s = this.s, m = this.me, G = this.ground; if (this.over) return did; s.time += dt; s.crew = Math.min(s.crew + this.crewPay * dt, this.crewPay * 900);
    const sy = Math.sin(now.yaw), cy = Math.cos(now.yaw), v = this.speed * (now.run ? 1.45 : 1), wx = (now.x * cy - now.y * sy) * v, wz = (-now.x * sy - now.y * cy) * v, grip = 1 - Math.exp(-(m.ground ? 13 : 3.5) * dt); m.vx += (wx - m.vx) * grip; m.vz += (wz - m.vz) * grip;
    const core = Math.hypot(m.x, m.y + 1 - CORE.y, m.z), light = Math.min(1, Math.max(.06, (core - 6) / 9)); m.air = m.ground ? 0 : m.air + dt; m.jump = now.jump && !this.held ? .12 : m.jump - dt; this.held = now.jump;
    if (m.jump > 0 && m.air < .12) { m.vy = 5.9 * 1.06 ** s.boots; m.jump = 0; m.air = 1; did.push({ is: 'jump' }); }
    this.flying = !!(now.jump && s.jet && this.fuel > 0 && m.air > .16); if (this.flying) { m.vy = Math.min(7, m.vy + 34 * dt); this.fuel -= dt; } else if (m.ground) this.fuel = Math.min(this.tank, this.fuel + dt * 2.5); if (now.jump && light < .9) m.vy += 7 * dt;
    m.vy = Math.max(-17, m.vy - 17 * light * dt * (m.vy < 0 ? 1.15 : 1)); if (light < .5) { m.vy *= Math.exp(-dt * .9); }
    const fall = m.vy, steps = Math.max(1, Math.ceil(Math.hypot(m.vx, m.vy, m.vz) * dt / .15)), was = m.ground; m.ground = false;
    for (let n = 0; n < steps; n++) {
      m.x += m.vx * dt / steps; m.y += m.vy * dt / steps; m.z += m.vz * dt / steps; const lim = EDGE - 1.5; m.x = Math.max(-lim, Math.min(lim, m.x)); m.z = Math.max(-lim, Math.min(lim, m.z));
      // Three balls make the body. Distances are only exact close to the surface, so each ball asks at points on its skin
      for (let q = 0; q < 4; q++) { let moved = false; for (const h of [GIRTH, .88, 1.45]) { if (G.at(m.x, m.y + h, m.z) >= GIRTH) continue; let low = -.004, at = null; for (const p of SKIN) { const d = G.at(m.x + p[0], m.y + h + p[1], m.z + p[2]); if (d < low) { low = d; at = p; } } if (!at) continue; moved = true;
        G.slope(m.x + at[0], m.y + h + at[1], m.z + at[2], n3); if (n3.x * at[0] + n3.y * at[1] + n3.z * at[2] > 0) { n3.x = -at[0] / GIRTH; n3.y = -at[1] / GIRTH; n3.z = -at[2] / GIRTH; } const push = Math.min(.12, -low); if (n3.y > .55 && !now.x && !now.y && G.at(m.x, m.y - .12, m.z) < 0) { n3.x = n3.z = 0; n3.y = 1; } m.x += n3.x * push; m.y += n3.y * push; m.z += n3.z * push; if (n3.y > .5) m.ground = true; const into = m.vx * n3.x + m.vy * n3.y + m.vz * n3.z; if (into < 0) { m.vx -= n3.x * into; m.vy -= n3.y * into; m.vz -= n3.z * into; } } if (!moved) break; }
    }
    if (m.y > -1 && m.y < 1.3) for (const [x, z, r] of SOLID) { const dx = m.x - x, dz = m.z - z, d = Math.hypot(dx, dz), R = r + GIRTH * .8; if (d < R && d > 0) { m.x = x + dx / d * R; m.z = z + dz / d * R; } }
    if (!was && m.ground && fall < -4) did.push({ is: 'land', hard: Math.min(1, -fall / 15) }); if (was && !m.ground && m.vy <= .5 && m.vy > -3 && G.at(m.x, m.y + .1, m.z) < .12) m.ground = true;
    // Loose ore falls, and comes to you when there is room
    let used = this.used; const room = this.room; for (let i = this.loose.length; i--;) { const o = this.loose[i], dx = m.x - o.x, dy = m.y + .9 - o.y, dz = m.z - o.z, d = Math.hypot(dx, dy, dz); o.age += dt; if (used < room && d < 5.5 && o.age > .28) { const k = 26 * dt / (d + .3); o.vx += dx * k * 2; o.vy += dy * k * 2; o.vz += dz * k * 2; const f = Math.exp(-dt * 5); o.vx *= f; o.vy *= f; o.vz *= f; o.pull = true; if (d < .75) { const e = s.load[o.name] ??= [0, 0]; e[1] = (e[0] * e[1] + o.worth) / (e[0] + 1); e[0]++; used++; this.loose.splice(i, 1); did.push({ is: 'got', ore: o, full: used >= room }); continue; } } else { o.pull = false; o.vy -= 12 * dt; if (d < 2 && used >= room && this.said <= 0) { this.said = 4; did.push({ is: 'full' }); } } o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; if (!o.pull && G.at(o.x, o.y, o.z) < .09) { G.slope(o.x, o.y, o.z, n3); o.x += n3.x * .04; o.y += n3.y * .04; o.z += n3.z * .04; o.vx *= .6; o.vz *= .6; o.vy = Math.max(0, -o.vy * .25); } } this.said -= dt; if (this.loose.length > 150) this.loose.splice(0, this.loose.length - 150);
    if ((this.wait -= dt) <= 0 && now.dig) { this.wait = 1 / this.rate; const cp = Math.cos(now.pitch); if (this.tool.how === 'throw') did.push({ is: 'throw' }); else { const ox = m.x, oy = m.y + EYE, oz = m.z, [x, y, z] = this.choose(ox, oy, oz, -Math.sin(now.yaw) * cp, Math.sin(now.pitch), -Math.cos(now.yaw) * cp); this.bite(ox, oy, oz, x, y, z, did); } }
    const d = this.depth; if (d > s.deepest) { s.deepest = d; while (s.mark < MARKS.length - 1 && d >= MARKS[s.mark][0]) { did.push({ is: 'mark', text: MARKS[s.mark][1], depth: MARKS[s.mark][0] }); s.mark++; } } if (this.layer !== this.was) { if (this.was !== undefined) did.push({ is: 'layer', i: this.layer, first: this.layer > (s.told || 0) }); this.was = this.layer; s.told = Math.max(s.told || 0, this.layer); }
    if (core < 3.4) { this.over = true; s.deepest = CENTRE; s.mark = MARKS.length; did.push({ is: 'centre' }); } return did;
  }
  blast(x, y, z, did) { const t = this.tool, l = layerOf(y), e = Math.min(1, TOOLS[10].power * 1.12 ** this.s.arms * this.boost / LAYERS[l].hard), r = TOOLS[10].r * (.15 + .85 * e ** .6), gone = this.ground.carve(x, y, z, r); this.s.dirt += gone * LAYERS[l].worth * DIRT * 5; this.s.digs++; did.push({ is: 'dig', x, y, z, nx: 0, ny: 1, nz: 0, r, deep: r, layer: l, gone, soft: e, boom: true }); this.free(x, y, z, r + .6, did); }
  // The rope: up to camp from anywhere, and back down to where you left
  rope() { const m = this.me, s = this.s; m.vx = m.vy = m.vz = 0; if (m.y < -2) { s.hole = [m.x, m.y, m.z]; m.x = 0; m.z = 6.6; m.y = Math.max(hill(0, 6.6), -.3) + .05; for (let y = m.y; y < 3 && this.ground.at(0, y + .4, 6.6) < .34; y += .1) m.y = y; return 'up'; } if (s.hole) { [m.x, m.y, m.z] = s.hole; m.y += .1; return 'down'; } return ''; }
  away(seconds) { if (seconds < 60) return 0; const got = this.crewPay * Math.min(3600, seconds) * .5; this.s.crew += got; return got * this.price; }
  save() { const m = this.me; this.s.at = [m.x, m.y, m.z].map(v => +v.toFixed(2)); this.s.cuts = this.ground.cuts; this.s.chips = this.ground.chips; this.s.mined = [...this.mined]; return this.s; }
  again() { const { trips, found, digs, time } = this.s; return new Game({ trips: trips + 1, found, digs, time, seed: trips + 7 }); }
}
