// Creatures that eat wool. Every attack is announced by a wind-up; a blocked or dodged charge leaves its owner open.
import { Puppet, mix, clamp } from './felt.js';
import * as M from './models.js';
import { groundY, bump, LANDS } from './world.js';
import { sfx } from './sound.js';
const { sin, cos, hypot, atan2, random, PI } = Math;
export const KINDS = {
  grub: { hp: 3, speed: 2.7, r: .55, range: 3.4, wind: .6, dash: 9, dashT: .38, rest: 1.1, loot: 3, sc: 1, puff: '#e9dcb8', model: () => M.grub() },
  burr: { hp: 4, speed: 3.1, r: .5, range: 8, wind: .75, dash: 11.5, dashT: .85, rest: 1.4, loot: 4, sc: 1, puff: '#8b9a4c', model: () => M.burr() },
  moth: { hp: 2, speed: 4, r: .5, fly: 1.35, range: 5.5, wind: .65, dash: 10, dashT: .65, rest: 1.2, loot: 3, sc: .8, puff: '#d8c7a4', model: () => M.moth() },
  bristle: { name: 'Old Bristle', boss: 0, hp: 40, speed: 3.4, r: 1.5, range: 13, wind: .8, dash: 15, dashT: .95, rest: 1.15, loot: 30, sc: 3.1, puff: '#c0562f', moves: ['dash', 'dash', 'ring', 'bolts'], brood: 'burr', model: () => M.burr({ col: '#a8472a', dark: '#4f241c', tip: '#f0c34b' }) },
  mother: { name: 'The Grub Mother', boss: 1, hp: 46, speed: 2.8, r: 1.7, range: 12, wind: .85, dash: 13, dashT: .7, rest: 1.2, loot: 30, sc: 3, puff: '#a45cc4', moves: ['dash', 'brood', 'bolts', 'ring'], brood: 'grub', model: () => M.grub({ col: '#b98ad0', dark: '#54306e', boss: '#7fd0b0' }) },
  pale: { name: 'The Pale Moth', boss: 2, hp: 44, speed: 5, r: 1.3, fly: 2, range: 14, wind: .75, dash: 16, dashT: .85, rest: 1.1, loot: 30, sc: 2.3, puff: '#dfeaf2', moves: ['dash', 'bolts', 'dash', 'ring'], brood: 'moth', model: () => M.moth({ col: '#f4f6f8', wing: '#bcd6e6', spot: '#4a6f94', ring: '#fff' }) },
  king: { name: 'The Moth King', boss: 3, hp: 105, speed: 5.4, r: 1.9, fly: 2.4, range: 18, wind: .7, dash: 18, dashT: .85, rest: .95, loot: 60, sc: 3.5, puff: '#6a4f58', moves: ['dash', 'ring', 'bolts', 'dash', 'brood', 'bolts'], brood: 'moth', model: () => M.moth({ col: '#6f5560', wing: '#43303c', spot: '#1c1118', ring: '#e5432f', eye: '#ff5a36', crown: 1 }) },
};
const models = {}, pool = {};
export async function sculptFoes(tick) { let i = 0; for (const k in KINDS) { models[k] = KINDS[k].model(); await tick(++i / 7); } }
export class Foe {
  constructor(g, kind, x, z) {
    Object.assign(this, { g, kind, K: KINDS[kind], x, z, hx: x, hz: z, y: groundY(x, z), yaw: random() * 6, state: 'idle', t: random() * 2, a: random() * 9, kx: 0, kz: 0, hot: 0, step: 0, grow: 0 }); this.hp = this.max = this.K.hp; this.air = this.K.fly ? this.K.fly : 0;
    this.P = pool[kind]?.pop() ?? new Puppet(models[kind], this.K.sc); g.scene.add(this.P.root); this.pose(0, 99);
  }
  free() { this.g.scene.remove(this.P.root); this.P.flash(0); (pool[this.kind] ??= []).push(this.P); }
  go(s) { this.state = s; this.t = 0; }
  hurt(n, dx, dz) {
    if (this.dead || this.grow < .5) return false; this.hp -= n; this.hot = 1; const f = this.K.boss != null ? 1.2 : 7; this.kx = dx * f; this.kz = dz * f; this.g.puffs(this.x, this.y + this.air + this.K.r, this.z, this.K.puff, 9, this.K.r); sfx.hit();
    if (this.K.boss == null && this.state !== 'dash') this.go('rest'); else if (this.state === 'idle') this.go('chase'); if (this.hp <= 0) { this.dead = true; this.t = 0; this.g.slain(this); } return true;
  }
  update(dt) {
    const { g, K } = this, h = g.hero, dx = h.x - this.x, dz = h.z - this.z, d = hypot(dx, dz), boss = K.boss != null, mad = boss && this.hp < this.max * .5 ? 1.35 : 1; this.t += dt * (this.state === 'wind' || this.state === 'rest' ? mad : 1); this.a += dt; this.grow = Math.min(1, this.grow + dt * 2.5); this.hot = Math.max(0, this.hot - dt * 5);
    if (this.dead) { this.P.root.scale.setScalar(K.sc * Math.max(.01, 1 - this.t * 2.4)); this.P.root.rotation.z += dt * 6; return this.t < .4; }
    const face = r => { let q = atan2(dx, dz) - this.yaw; q = atan2(sin(q), cos(q)); this.yaw += clamp(q, -r * dt, r * dt); }; let mv = 0; const low = K.fly && (this.state === 'dash' ? .35 : this.state === 'rest' ? .5 : K.fly);
    if (this.state === 'idle') { if (this.t > 3) { this.t = 0; this.yaw += random() * 3 - 1.5; } mv = this.t < 1.4 ? K.speed * .3 : 0; if (hypot(this.x - this.hx, this.z - this.hz) > 5) this.yaw = atan2(this.hx - this.x, this.hz - this.z); if (d < (boss ? 60 : 13) && !h.down) { this.go('chase'); sfx.warn(); } }
    else if (this.state === 'chase') { face(5); mv = d > K.r + 1.4 ? K.speed * mad : 0; if (h.down || !boss && (d > 24 || hypot(this.x - this.hx, this.z - this.hz) > 34)) this.go('idle'); else if (d < K.range && this.t > (boss ? .7 / mad : .35)) { this.move = K.moves ? K.moves[this.step++ % K.moves.length] : 'dash'; this.go('wind'); sfx.warn(); } }
    else if (this.state === 'wind') { face(this.move === 'dash' ? 7 : 3); if (this.t > K.wind) { this.go(this.move); this.did = false; if (this.move === 'dash') { this.dx = sin(this.yaw); this.dz = cos(this.yaw); sfx.swing(0); } } }
    else if (this.state === 'dash') { mv = K.dash * (1 - this.t / K.dashT * .5); if (this.t > K.dashT) this.go('rest'); }
    else if (this.state === 'ring') { if (this.t > .32 && !this.did) { this.did = true; g.ring(this.x, this.z, K.puff); if (mad > 1) setTimeout(() => !this.dead && g.ring(this.x, this.z, K.puff), 480); } if (this.t > .7) this.go('rest'); }
    else if (this.state === 'bolts') { const n = K.boss === 3 ? 9 : 6; if (!this.did) { this.did = true; for (let i = 0; i < n; i++) { const a = this.yaw + (i - (n - 1) / 2) * (mad > 1 ? .42 : .3); g.bolt(this.x + sin(a) * K.r, this.y + this.air * .5 + 1, this.z + cos(a) * K.r, sin(a) * 9, cos(a) * 9, K.puff); } sfx.bolt(); } if (this.t > .5) this.go('rest'); }
    else if (this.state === 'brood') { if (!this.did) { this.did = true; const kids = g.foes.filter(f => f.brood).length; for (let i = kids; i < 3; i++) { const a = this.yaw + i * 2.1, f = new Foe(g, K.brood, this.x + sin(a) * 4, this.z + cos(a) * 4); f.brood = true; f.state = 'chase'; g.foes.push(f); g.puffs(f.x, f.y + .5, f.z, K.puff, 8, .5); } } if (this.t > .6) this.go('rest'); }
    else if (this.state === 'rest' && this.t > K.rest) this.go('chase');
    const vx = sin(this.yaw) * mv + this.kx, vz = cos(this.yaw) * mv + this.kz; this.kx *= 1 - Math.min(1, dt * 7); this.kz *= 1 - Math.min(1, dt * 7);
    const p = { x: this.x + vx * dt, z: this.z + vz * dt }; if (!boss) bump(p, K.r * .7, this.y); for (const o of g.foes) if (o !== this && !o.dead) { const a = p.x - o.x, b = p.z - o.z, q = hypot(a, b), m = (o.K.r + K.r) * .9; if (q < m && q > .01) { p.x += a / q * (m - q) * .5; p.z += b / q * (m - q) * .5; } }
    if (boss) { const L = LANDS[K.boss], a = p.x - L.x, b = p.z - L.z, q = hypot(a, b), R = 21; if (q > R) { p.x = L.x + a / q * R; p.z = L.z + b / q * R; if (this.state === 'dash') this.go('rest'); } if (K.boss < 3 && q < 2.6 + K.r && q > .01) { p.x = L.x + a / q * (2.6 + K.r); p.z = L.z + b / q * (2.6 + K.r); } }
    if (groundY(p.x, p.z) > -.2 || K.fly) { this.x = p.x; this.z = p.z; } this.y = Math.max(groundY(this.x, this.z), K.fly ? 0 : -9); if (K.fly) this.air += (low - this.air) * Math.min(1, dt * (this.state === 'dash' ? 9 : 3));
    if (this.grow > .9 && !h.down) { const reach = K.r + .42, up = Math.abs(h.y - this.y) < K.r * 1.6 + .5 + this.air * .4; if (d < reach && up) { if (this.state === 'dash') { if (g.strike(1, dx / d, dz / d, this)) this.go('rest'); } else if (d > .01 && !h.ride) { h.x += dx / d * (reach - d); h.z += dz / d * (reach - d); } } }
    this.pose(mv, d); return true;
  }
  pose(mv, d) {
    const { P, K, a, state, t } = this, b = P.b, w = state === 'wind' ? clamp(t / K.wind) : 0, s = K.sc * (.2 + .8 * this.grow), fast = state === 'dash' ? 26 : 11, sw = sin(a * fast) * Math.min(1, mv / 2.5);
    P.root.position.set(this.x, this.y + this.air + (state === 'ring' && t < .32 ? sin(t / .32 * PI) * 2.2 : 0), this.z); P.root.rotation.set(0, this.yaw, 0); P.root.scale.set(s * (1 + w * .14), s * (1 - w * .22), s * (1 + w * .1)); P.flash(Math.max(this.hot * .7, w > .5 ? .22 + .18 * sin(t * 40) : 0)); P.lod(K.boss != null ? d * .4 : d);
    if (b.butt) { const f = state === 'dash' ? .9 : sin(a * 17) * .75; b.wl.rotation.z = f; b.wr.rotation.z = -f; b.wl2.rotation.z = f * .8; b.wr2.rotation.z = -f * .8; b.butt.rotation.x = -.2 + sin(a * 3) * .15; b.a.position.y = b.a.rest.y + sin(a * 2.4) * .12; b.a.rotation.x = state === 'dash' ? .35 : w * -.5; b.head.rotation.x = sin(a * 2) * .1; }
    else if (b.ball) { b.ball.rotation.x = state === 'dash' ? b.ball.rotation.x + .42 : mix(b.ball.rotation.x % (PI * 2) * .8, w * -.45, .3); b.a.position.y = b.a.rest.y + Math.abs(sw) * .09; b.a.rotation.z = sw * .1; b.fl.rotation.x = sw; b.fr.rotation.x = -sw; }
    else { const q = sin(a * fast * .7) * (.1 + Math.min(.22, mv * .04)); b.a.rotation.x = -q - w * .25; b.b.rotation.x = q * 1.6 + w * .5; b.c.rotation.x = -q * 1.8; b.head.rotation.x = q - w * .3; b.head.rotation.y = sin(a * 1.7) * .16; b.a.position.y = b.a.rest.y + Math.abs(q) * .3; }
  }
}
