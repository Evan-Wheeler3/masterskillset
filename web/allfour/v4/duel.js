// One against one. Your rival is either the computer or another player.
// Both fighters use the same moves. A move started by the rival runs with the two swapped (see ctx in core.js), so
// it hits you exactly as yours hits them. Online, each phone decides only what happens to its own fighter: you are
// hit by what you see on your screen, and the other side hears your health.
import { THREE, V, G, GR, ctx, clamp, mix, rnd, damp, angDiff, pick } from './core.js';
import { place, ground, floorH, waterH, uniforms as U } from './world.js';
import { puff, sound, shock, bolt, flash } from './fx.js';
import { near, touch } from './bodies.js';
import { foes, hitFoes, hurt } from './foes.js';
import { me, rig, act, COL, ADV } from './player.js';
import { aim, after, toss, zapHit } from './powers.js';
import { SKILLS } from './moves.js';
import { makeRig, stepRig } from './rig.js';
import { net, send, stop } from './net.js';

export const STYLES = [...COL, ...ADV], WAITS = [5, 7, 9], WINS = 2;
const xyz = (v, k = 100) => [Math.round(v.x * k) / k, Math.round(v.y * k) / k, Math.round(v.z * k) / k], num = (x, d = 0) => Number.isFinite(x) ? x : d;
const body = () => ({ p: V(), v: V(), yaw: 0, on: true, ride: null, stun: 0, air: 0, jumps: 0, act: null, at: 0, face: 0, hand: V(), lh: V(), rh: V(), fl: V(), fr: V(), blink: 0, hitT: -9, rt: 0, hp: 100, style: 0 });
/** Fighting state both sides have beside their body. */
const fresh = () => ({ hp: 100, stun: 0, inv: 0, block: false, blockT: 0, tired: 0, dashT: 0, dashCd: 0, sCd: 0, cds: [0, 0, 0], flash: 0, dash: V(), ice: 0 });
export const op = Object.assign(body(), fresh(), { aim: { p: V(), d: V(0, 0, 1), foe: null, dist: 10, f: V(0, 0, 1) } });
export const D = { on: false, online: false, phase: 'off', t: 0, round: 0, match: 0, wins: [0, 0], first: true, level: 0, name: '', hold: false, end() { } };
let scene, opRig, av, shields = [], ev = [], evN = 0, seen = 0, n = 0, sendT = 0, tgt = null, brain = {};

// ---- Swapping places
const KEYS = Object.keys(body()).filter(k => k !== 'style' && k !== 'hp'), AK = ['p', 'd', 'foe', 'dist', 'f'], real = { p: me.p, v: me.v };
const proxy = { rival: true, k: 1, up: 0, dead: false, froz: 0, burn: 0, down: 0, air: false, spin: V(), rot: new THREE.Quaternion(), hp: 1e9, onHurt: (v, d) => take(me, v, d) };
let kept = [], els = null;
ctx.swap = () => {
  if (!D.on) return; const into = ctx.who === 0; ctx.who = into ? 1 : 0;
  if (into) { proxy.p = real.p = me.p; proxy.v = real.v = me.v; proxy.froz = proxy.burn = 0; }
  for (const k of KEYS) { const a = me[k]; me[k] = op[k]; op[k] = a; } for (const k of AK) { const a = aim[k]; aim[k] = op.aim[k]; op.aim[k] = a; }
  if (into) { kept = foes.splice(0); foes.push(proxy); els = [G.el, G.adv]; G.el = op.style % 4; G.adv = op.style > 3; } else { foes.length = 0; foes.push(...kept); [G.el, G.adv] = els; if (proxy.froz > 0) chill(me); }
};
function chill(F) { if (F.ice > 0 || F.inv > 0 || F.block || D.phase !== 'fight') return; F.ice = 4; F.stun = Math.max(F.stun, .9); puff('snow', V(F.p.x, F.p.y + 1, F.p.z), null, 3, 10); }

// ---- Being hit
function take(F, v, d) {
  if (F === op && D.online) { if (G.t - (op.sp || 0) > .1) { op.sp = G.t; puff('spark', V(op.p.x, op.p.y + 1.1, op.p.z), null, 4, 3); } return; }
  if (D.phase !== 'fight' || F.inv > 0) return; const c = ctx.cast; if (!c || G.t - (c.hit ?? -9) < .11 || c.left <= 0) return; c.hit = G.t;
  let q = Math.min(Math.min(d, 2.2) * 11 * (c.o ? 1.7 * clamp(1.3 - c.o.distanceTo(F.p) / 17, .35, 1) : 1), c.left); c.left -= q; const at = V(F.p.x, F.p.y + 1.1, F.p.z);
  if (F.block) { const perfect = F.blockT < .25; sound('parry'); shock(at, perfect ? 4 : 2.4, new THREE.Color(STYLES[F === me ? styleOf() : op.style].c).toArray(), .3); if (perfect) { c.left = 0; F.sCd = 0; for (let i = 0; i < 3; i++) F.cds[i] = Math.max(0, F.cds[i] - 1.5); if (F === me) G.say('Perfect block'); return; } q *= .2; v = v.clone().multiplyScalar(.2); }
  F.hp = Math.max(0, F.hp - q); F.flash = 1; puff('spark', at, null, 5, 4); F.v.addScaledVector(v, .62); if (F.v.y > 3) { F.on = false; F.p.y += .08; } const h = Math.hypot(F.v.x, F.v.z); if (h > 19) { F.v.x *= 19 / h; F.v.z *= 19 / h; } F.v.y = Math.min(F.v.y, 13);
  if (q > 3) { F.stun = Math.max(F.stun, q > 7 ? .38 : .16); sound('thud', .8, at); if (F === me) { G.pain = Math.min(1, (G.pain || 0) + .25 + q / 50); G.shake = Math.max(G.shake, .4); navigator.vibrate?.(30); } }
  if (F.hp <= 0) ko(F);
}
function ringOut(F) { sound('gong', .5); F.hp = Math.max(0, F.hp - 20); F.flash = 1; if (F === me) G.say('Out of the ring', '20 damage'); if (F.hp <= 0) { ko(F); } F.v.set(0, 0, 0); F.p.set(0, place.a.h + 5, 0); F.stun = .3; F.inv = 1.2; F.on = false; puff('wind', F.p, null, 4, 10); }
function ko(F) { if (D.phase !== 'fight') return; D.wins[F === me ? 1 : 0]++; finish(); const p = F.p; G.slowmo = 1; G.shake = 1.1; sound('boom'); shock(p, 14, [2, 1.8, 1.2], .8); puff('dust', p, null, 6, 14, 2); F.v.set((p.x - (F === me ? op : me).p.x) * .6, 9, (p.z - (F === me ? op : me).p.z) * .6); F.on = false; F.down = true; F.stun = 3; if (D.online) push(); }
function finish() { D.phase = 'end'; D.t = 2.7; me.block = op.block = false; const [a, b] = D.wins, over = Math.max(a, b) >= WINS; G.say(over ? '' : me.hp > op.hp || !op.down && me.hp > 0 && op.hp <= 0 ? 'Round won' : 'Round lost'); }

// ---- Moves
export const styleOf = () => G.el + (G.adv ? 4 : 0);
const hand = () => V(me.p.x, me.p.y + 1.25, me.p.z).addScaledVector(aim.d, .9);
const shot = (kind, sp, r, off = 0, home = 2.6) => { const p = hand(), v = aim.d.clone().applyAxisAngle(V(0, 1, 0), off).multiplyScalar(sp); G.shots.push({ kind, p, v, t: 0, r, home }); }; let fist = 0;
const two = (a, b, t = .28) => act(fist ^= 1 ? a : b, t);
// [seconds between, most damage, what happens]
const STRIKES = [
  [.55, 9, () => { two('eHit', 'eHold'); const p = hand(); G.shots.push({ kind: 'rock', p, v: toss(p, aim.p, 36), t: 0, r: .5, home: 2 }); sound('thud', .8); sound('whoosh', .5); puff('dust', p, null, 1.5, 3); }],
  [.36, 6, () => { two('wA', 'wB'); shot('water', 34, .75); sound('splash', .5); }],
  [.38, 7, () => { two('fA', 'fB'); shot('fire', 37, .35); sound('flame', .6); }],
  [.32, 5, () => { two('aA', 'aB'); shot('air', 42, .8); sound('gust', .5); }],
  [.62, 10, () => { two('eHit', 'fA'); shot('magma', 32, .5, 0, 2); sound('fireburst', .7); sound('flame', .6); }],
  [.42, 7, () => { act('spear', .25); for (const o of [-.07, 0, .07]) shot('ice', 44, .3, o); sound('ice', .5); }],
  [.46, 6, () => { act('zap', .25); const a = hand(), b = a.clone().addScaledVector(aim.d, Math.min(17, aim.dist)); shock(b, 1.6, [.7, 1, 4], .16); after(.13, () => { bolt(a, b, .07, .2, 2); sound('zap', .6, b); flash(b, '#a08cff', 200); hitFoes(b, 1.25, aim.d, 9, .6, .3); puff('spark', b, null, 5, 4); }); }],
  [.48, 8, () => { act('cut', .28); shot('blade', 36, .6); sound('slice', .7); sound('gust', .4); }],
];
const cap = (style, i) => ({ left: i < 0 ? STRIKES[style][1] : [20, 24, 28][i], o: i < 0 ? null : me.p.clone() });
/** Runs a move for whoever is in charge. i: -1 strike, 0–2 powers. */
function perform(style, i) { const c = cap(style, i); ctx.as(ctx.who, c, () => { if (i < 0) STRIKES[style][2](); else { sound('drum', .6); SKILLS[style][i][1](); } }); }
const ready = () => D.phase === 'fight' && me.stun <= 0 && !me.block && me.dashT <= 0;
export function strike() { if (!ready() || me.sCd > 0) return; const s = styleOf(); me.sCd = STRIKES[s][0]; perform(s, -1); note(-1); }
export function power(i) { if (!ready() || me.cds[i] > 0) return false; me.cds[i] = WAITS[i]; navigator.vibrate?.(30); perform(styleOf(), i); note(i); return true; }
export function block(on) { if (on && (D.phase !== 'fight' || me.tired > 0 || me.stun > 0)) return; if (on && !me.block) { me.blockT = 0; sound('whoosh', .4); } if (!on && me.block) me.tired = .35; me.block = on; }
export function dash(x, z) { if (D.phase !== 'fight' || me.stun > .2 || me.dashCd > 0) return; if (Math.hypot(x, z) < .1) { x = -aim.f.x; z = -aim.f.z; } me.block = false; dodge(me, x, z); note(9); }
function dodge(F, x, z) { F.dash.set(x, 0, z).normalize(); F.dashT = .2; F.dashCd = 1.1; F.inv = .3; sound('whoosh', .8, F.p); puff('wind', F.p, null, 3, 6, 1.2); puff('dust', F.p, null, 2, 4, .8); }
const note = k => { if (!D.online) return; ev.push([++evN, k, ...xyz(aim.p), ...xyz(me.p)]); if (ev.length > 10) ev.shift(); push(); };

// ---- Online
const push = () => { sendT = 0; send({ n: ++n, m: D.match, r: D.round, l: D.wins[1], h: Math.round(me.hp * 10) / 10, p: xyz(me.p), v: xyz(me.v), y: Math.round(me.yaw * 100) / 100, a: xyz(aim.p), o: me.on ? 1 : 0, b: me.block ? 1 : 0, t: me.stun > 0 ? 1 : 0, e: styleOf(), x: ev }); };
const vec = (a, out) => Array.isArray(a) && a.length >= 3 ? out.set(clamp(num(a[0]), -200, 200), clamp(num(a[1]), -40, 200), clamp(num(a[2]), -200, 200)) : out;
net.hooks.state = s => {
  if (!D.on || !D.online) return; tgt = { m: num(s.m), r: num(s.r), l: num(s.l), p: vec(s.p, V()), v: vec(s.v, V()), y: num(s.y), at: performance.now() }; op.on = !!s.o; op.stunned = !!s.t; if (!!s.b && !op.block) op.blockT = 0; op.block = !!s.b; const st = clamp(num(s.e) | 0, 0, 7); if (st !== op.style) { op.style = st; opRig.paint(STYLES[st].c); }
  vec(s.a, op.aim.p); if (tgt.m === D.match && tgt.r === D.round) { const h = clamp(num(s.h, 100), 0, 100); if (h < op.hp - .3) op.flash = 1; op.hp = h; }
  if (Array.isArray(s.x)) for (const e of s.x) { if (!Array.isArray(e) || num(e[0]) <= seen) continue; seen = num(e[0]); if (tgt.m !== D.match || tgt.r !== D.round || D.phase !== 'fight') continue; const k = e[1] | 0; if (k === 9) { op.inv = .3; puff('wind', op.p, null, 3, 6, 1.2); sound('whoosh', .6, op.p); continue; } if (k < -1 || k > 2) continue; vec(e.slice(2, 5), op.aim.p); turnAim(); op.v.copy(tgt.v); ctx.as(1, null, () => perform(op.style, k)); }
  if (tgt.m === D.match && tgt.l > D.wins[0]) { D.wins[0] = tgt.l; if (D.phase === 'fight') { op.hp = 0; op.down = true; G.slowmo = .8; sound('boom'); shock(op.p, 14, [2, 1.8, 1.2], .8); finish(); } }
};
function turnAim() { const a = op.aim, h = V(op.p.x, op.p.y + 1.3, op.p.z); a.d.subVectors(a.p, h); a.dist = Math.max(.5, a.d.length()); a.d.normalize(); a.f.set(a.d.x, 0, a.d.z).normalize(); a.foe = proxy; proxy.p = me.p; proxy.v = me.v; }

// ---- The computer
function think(dt) {
  const L = D.level, F = op, d = V().subVectors(me.p, F.p), dist = Math.hypot(d.x, d.z) || 1, x = d.x / dist, z = d.z / dist, b = brain; b.t = (b.t || 0) - dt; b.s = (b.s || 1) * (Math.random() < dt * .55 ? -1 : 1);
  if (b.t < 0) { b.t = rnd(.5, 1.4); b.want = pick([6, 8, 10, 12]); if (Math.random() < .16 && F.on) { F.v.y = 11; F.on = false; F.p.y += .1; } }
  const go = clamp((dist - (b.want || 9)) / 3, -1, 1), sp = F.block ? 2.4 : 5.6 + L * .55; let vx = x * go - z * b.s * .85, vz = z * go + x * b.s * .85; const R = place.a.R - 2.5; if (Math.hypot(F.p.x + vx * 2, F.p.z + vz * 2) > R) { b.s *= -1; vx -= F.p.x / R * 1.2; vz -= F.p.z / R * 1.2; } const m = Math.max(1, Math.hypot(vx, vz));
  if (F.stun <= 0) { F.v.x = damp(F.v.x, vx / m * sp, F.on ? 9 : 2, dt); F.v.z = damp(F.v.z, vz / m * sp, F.on ? 9 : 2, dt); }
  // It aims where you were a moment ago; better opponents are less late and lead you a little.
  F.aim.p.lerp(V(me.p.x + me.v.x * L * .035, me.p.y + 1, me.p.z + me.v.z * L * .035), Math.min(1, dt * (4 + L * 3))); turnAim(); F.yaw += angDiff(F.yaw, Math.atan2(x, z)) * Math.min(1, dt * 10);
  b.seen = Math.max(0, (b.seen || 0) - dt); if (b.seen <= 0 && F.stun <= 0) for (const s of G.shots) { if (s.who) continue; const q = V(F.p.x, F.p.y + 1, F.p.z).sub(s.p), l = q.length(); if (l < 7 && q.dot(s.v) > 0) { b.seen = .7; if (Math.random() < .12 + L * .13) { if (Math.random() < .45 && F.dashCd <= 0) dodge(F, -z * b.s, x * b.s); else { F.block = true; F.blockT = 0; b.hold = rnd(.3, .7); } } break; } }
  if (F.block && (b.hold -= dt) < 0) F.block = false; b.cd = (b.cd ?? 1) - dt; if (b.cd < 0 && !F.block && F.stun <= 0 && F.dashT <= 0) { const k = [0, 1, 2].filter(i => F.cds[i] <= 0), use = k.length && Math.random() < .2 + L * .06 ? pick(k) : -1; if (use >= 0) F.cds[use] = WAITS[use] * (1.7 - L * .14); b.cd = use >= 0 ? 1.1 : STRIKES[F.style][0] * (2.6 - L * .32) * rnd(.8, 1.5); ctx.as(1, null, () => perform(F.style, use)); }
}
const nn = V(), qq = V();
function move(F, dt) {
  F.v.y -= GR * dt; if (F.stun > 0) { const k = Math.exp(-dt * (F.on ? 4 : .6)); F.v.x *= k; F.v.z *= k; } F.p.addScaledVector(F.v, dt); const fl = floorH(F.p.x, F.p.z); F.on = false; if (F.p.y <= fl + .02 && F.p.y > fl - 1.5) { F.p.y = fl; if (F.v.y < 0) F.v.y = 0; F.on = true; }
  for (const b of near(F.p.x, F.p.z, 1.5)) { if (b.held || b.st === 1) continue; const d = touch(qq.set(F.p.x, F.p.y + .6, F.p.z), .42, b, nn); if (d > 0) { if (nn.y > .55) { F.p.y += d; F.v.y = Math.max(0, F.v.y); F.on = true; } else F.p.addScaledVector(nn, d); } }
}

// ---- Each frame
/** Thrown rocks carry their owner. One that reaches the other fighter lands. */
function rocks() { for (const [F, w, f] of [[me, 1, proxy], [op, 0, av]]) for (const b of near(F.p.x, F.p.z, 2)) { if (b.st !== 1 || b.who !== w || b.held || b.age < .06 || !b.cast || b.v.length() < 9 || b.p.distanceTo(qq.set(F.p.x, F.p.y + .9, F.p.z)) > b.r + .75) continue; ctx.as(w, b.cast, () => hurt(f, b.v.clone().multiplyScalar(.35).setY(5), .7)); b.v.multiplyScalar(-.25); b.cast = { left: 0 }; } }
function timers(F, dt) { for (const k of ['inv', 'tired', 'dashCd', 'sCd', 'ice']) F[k] = Math.max(0, F[k] - dt); for (let i = 0; i < 3; i++) F.cds[i] = Math.max(0, F.cds[i] - dt); F.flash = Math.max(0, F.flash - dt * 5); if (F.block) { F.blockT += dt; if (F.blockT > 1.6 && !(F === op && D.online)) { F.block = false; F.tired = 1.2; } } if (F.dashT > 0) { F.dashT -= dt; F.v.x = F.dash.x * 25; F.v.z = F.dash.z * 25; if (Math.random() < .6) puff('wind', V(F.p.x, F.p.y + .9, F.p.z), null, 1, 1, 1); } }
function edge(F) { const r = Math.hypot(F.p.x, F.p.z), R = place.a.R; if (F.p.y < place.a.h - 1.7 || r > R + 9) { ringOut(F); return; } if (F.stun <= 0 && r > R + .35 && r < R + 2 && F.p.y > place.a.h - .8) { F.p.x *= (R + .35) / r; F.p.z *= (R + .35) / r; } }
/** Called before the player moves: fixes the aim on the rival. */
export function aimAtRival() { if (!D.on) return; aim.foe = av; const T = Math.min(.35, me.p.distanceTo(op.p) / 40); aim.p.set(op.p.x + op.v.x * T * .5, op.p.y + 1, op.p.z + op.v.z * T * .5); aim.d.subVectors(aim.p, qq.set(me.p.x, me.p.y + 1.3, me.p.z)); aim.dist = Math.max(.5, aim.d.length()); aim.d.normalize(); aim.f = V(aim.d.x, 0, aim.d.z).normalize(); G.fwd = aim.f; aim.tor = null; me.face = Math.max(me.face || 0, .1); }
export function stepDuel(dt, wall) {
  if (!D.on) return; if (D.phase === 'fight') G.slowmo = 0; timers(me, dt); timers(op, dt); D.t -= wall; op.at -= dt; if (op.at <= 0) op.act = null;
  if (D.phase === 'wait' && (!D.online || tgt && tgt.m === D.match && tgt.r === D.round)) { D.phase = 'count'; D.t = 2.4; G.say(`Round ${D.round + 1}`, D.round ? '' : D.online ? `You are fighting ${D.name}` : `${D.name}, level ${D.level + 1}`); sound('gong', .8); }
  if (D.phase === 'count' && D.t <= 0) { D.phase = 'fight'; G.say('Fight'); sound('gong', 1); sound('drum'); }
  if (D.phase === 'end' && D.t <= 0) { if (Math.max(...D.wins) >= WINS) { D.phase = 'over'; D.end(D.wins[0] > D.wins[1] ? 'win' : D.wins[0] < D.wins[1] ? 'lose' : 'draw'); if (D.online) push(); } else { D.round++; stage(); } }
  if (D.hold) strike(); if (D.phase === 'fight' || D.phase === 'end') { edge(me); if (!D.online) edge(op); }
  if (D.online) { if (tgt) { const age = Math.min(.2, (performance.now() - tgt.at) / 1000), w = qq.copy(tgt.p).addScaledVector(tgt.v, age); if (tgt.r === D.round && tgt.m === D.match || D.phase === 'end') { const far = op.p.distanceTo(w) > 5; op.p.lerp(w, far ? 1 : 1 - Math.exp(-dt * 16)); op.v.copy(tgt.v); op.yaw += angDiff(op.yaw, tgt.y) * Math.min(1, dt * 14); } } op.stun = op.stunned ? .1 : 0; if ((sendT += wall) > .045) push(); }
  else { op.stun = Math.max(0, op.stun - dt); if (D.phase === 'fight' && !D.noai) think(dt); else { op.v.x *= Math.exp(-dt * 5); op.v.z *= Math.exp(-dt * 5); op.yaw += angDiff(op.yaw, Math.atan2(me.p.x - op.p.x, me.p.z - op.p.z)) * Math.min(1, dt * 6); } move(op, dt); }
  if (D.phase === 'fight') rocks();
}
function draw(dt) {
  const sp = Math.hypot(op.v.x, op.v.z); stepRig(opRig, { pose: op.down || op.stun > .1 && !op.on ? 'hit' : !op.on ? 'fall' : op.block ? 'hold' : 'idle', act: op.at > 0 && !op.down ? op.act : null, run: op.on && !op.down ? clamp(sp / 7) : 0, sp, pitch: 0, face: true, dt, p: op.p, yaw: op.yaw, v: op.v, t: G.t, lean: 0 });
  op.lh.copy(opRig.lh); op.rh.copy(opRig.rh); op.hand.addVectors(op.lh, op.rh).multiplyScalar(.5); op.fl.copy(opRig.fl); op.fr.copy(opRig.fr); opRig.mat.emissive.setRGB(op.flash * .9, op.flash * .4, op.flash * .3); rig.mat.emissive.setRGB(me.flash * .7, me.flash * .2, me.flash * .15); if (op.ice > 3) opRig.mat.emissive.setRGB(.1, .4, .6); if (me.ice > 3) rig.mat.emissive.setRGB(.1, .4, .6);
  [me, op].forEach((F, i) => { const s = shields[i], u = s.material.uniforms; u.a.value = damp(u.a.value, F.block ? 1 : 0, 18, dt); s.visible = u.a.value > .02; u.c.value.set(STYLES[i ? op.style : styleOf()].c); s.position.set(F.p.x, F.p.y + 1, F.p.z); s.scale.setScalar(1.35 * mix(.7, 1, u.a.value)); });
}

// ---- Setting up
export function buildDuel(s) {
  scene = s; for (let i = 0; i < 2; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 18), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...U, c: { value: new THREE.Color() }, a: { value: 0 } }, vertexShader: 'varying vec3 n,v,p; void main(){ p=position; vec4 w=modelMatrix*vec4(position,1.); n=mat3(modelMatrix)*normal; v=cameraPosition-w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }', fragmentShader: 'uniform sampler2D nT; uniform float uT,a; uniform vec3 c; varying vec3 n,v,p; void main(){ float f=pow(1.-abs(dot(normalize(n),normalize(v))),2.2), k=texture2D(nT,vec2(atan(p.z,p.x)/6.283*2.,p.y*.4-uT*.5)).g; gl_FragColor=vec4(c*(1.1+f*1.6),a*(f*.85+.1+smoothstep(.55,.7,k)*.3)); }' })); m.visible = false; m.renderOrder = 5; s.add(m); shields.push(m); }
  av = { rival: true, k: 1, up: 0, dead: false, t: 0, spin: V(), rot: new THREE.Quaternion(), hp: 1e9, p: op.p, v: op.v, froz: 0, burn: 0, down: 0, cd: 9, air: false, onHurt: (v, d) => take(op, v, d), draw };
}
/** Puts both fighters in place for the round. */
function stage() {
  G.rebuild(place.a.id); const z = D.first ? 1 : -1, y = place.a.h; ctx.who = 0; Object.assign(me, fresh(), { ice: 0, down: false, ride: null, yaw: z > 0 ? Math.PI : 0 }); me.p.set(0, y, 8 * z); me.v.set(0, 0, 0); Object.assign(op, fresh(), { down: false, stunned: false, act: null, yaw: z > 0 ? 0 : Math.PI, on: true }); op.p.set(0, y, -8 * z); op.v.set(0, 0, 0); op.aim.p.copy(me.p); brain = {}; ev = []; D.hold = false;
  foes.length = 0; foes.push(av); G.look(me.yaw, -.12); D.phase = 'wait'; G.heat = 1; aimAtRival(); turnAim(); if (D.online) push();
}
/** o: { online, first, name, skin, style, level, arena } */
export function startDuel(o) {
  if (!opRig) opRig = makeRig(scene, { skin: o.skin, trim: STYLES[o.style].c }); Object.assign(D, { on: true, online: !!o.online, first: o.first !== false, name: o.name, level: o.level || 0, round: 0, match: 0, wins: [0, 0] }); opRig.wear(o.skin); opRig.paint(STYLES[o.style].c); opRig.show(true); op.style = o.style; seen = o.online ? 0 : seen; evN = 0; n = 0; tgt = null; G.mode = 'duel'; G.unbound = 0; G.rebuild(o.arena); stage();
}
export function rematch(arena) { D.match++; D.round = 0; D.wins = [0, 0]; G.rebuild(arena); stage(); }
/** For tests: the rival uses a power now. */
export const asRival = (s, i) => { op.style = s; op.aim.p.set(me.p.x, me.p.y + 1, me.p.z); turnAim(); ctx.as(1, null, () => perform(s, i)); };
/** The rival has asked for another match and is waiting for you. */
export const wanted = () => D.online && !!tgt && tgt.m > D.match;
export function endDuel() { if (!D.on) return; D.on = D.hold = false; D.phase = 'off'; if (D.online) stop(); foes.length = 0; opRig?.show(false); shields.forEach(s => s.visible = false); me.flash = 0; me.block = false; me.stun = 0; me.down = false; rig.mat.emissive.setRGB(0, 0, 0); G.mode = null; G.heat = 0; }
