// One against one. Your rival is either the computer or another player.
// Both fighters use the same moves. A move started by the rival runs with the two swapped (see ctx in core.js), so
// it hits you exactly as yours hits them. Online, each phone decides only what happens to its own fighter: you are
// hit by what you see on your screen, and the other side hears your health.
import { THREE, V, G, GR, ctx, clamp, rnd, damp, angDiff, pick } from './core.js';
import { place, floorH, mend } from './world.js';
import { puff, sound, shock, trail } from './fx.js';
import { near, touch } from './bodies.js';
import { foes, hurt } from './foes.js';
import { me, rig, COL } from './player.js';
import { windup, aim, ahead, reflect, press, release, unleash, swapHands, ready, holding } from './powers.js';
import { SKILLS, skill, wait, GCD } from './moves.js';
import { makeRig, stepRig, clipOf, KD, KD_ROLL, HURT } from './rig.js';
import { ring, blob, star, shell, wash, HUE, KIND } from './vfx.js';
import { net, send, stop } from './net.js';

export const STYLES = COL, WINS = 2;
const xyz = (v, k = 100) => [Math.round(v.x * k) / k, Math.round(v.y * k) / k, Math.round(v.z * k) / k], num = (x, d = 0) => Number.isFinite(x) ? x : d;
const body = () => ({ p: V(), v: V(), yaw: 0, on: true, ride: null, stun: 0, air: 0, jumps: 0, act: null, at: 0, an: 0, dur: 0, face: 0, hand: V(), lh: V(), rh: V(), fl: V(), fr: V(), blink: 0, hitT: -9, rt: 0, hp: 100, style: 0 });
/** Fighting state both sides have beside their body. */
const fresh = () => ({ hp: 100, stun: 0, inv: 0, dashT: 0, dashCd: 0, flash: 0, dash: V(), ice: 0, reel: 0, unb: 0, kd: 0, sta: 1, rest: 0, next: 0, gcd: 0, hs: false, tell: 0, cue: 0, slip: 0, airT: 0, landT: 0, mood: null, gd: false, gm: 1, gt: -9, gb: 0, gw: 0 });
/** Breath. A strike costs some and a held one drains it; it returns once you let go. Hammering the button runs you dry. */
const COST = [.3, .14, .2, .24], DRAIN = [0, .36, .42, .45], GAP = [.75, .5, .45, .55];
/** Powers and each element's second move draw on the same breath, so attacks have to be chosen. Defence never costs any. */
export const SPEND = { power: .5, raise: .35 };
/** Guard. Held up, it stops most of a blow and each blow wears it down; worn out, it breaks and leaves you open. Raised at
 *  the last moment it stops everything and sends shots back. Earth stops the most and barely moves, water gives a little
 *  health back, fire has the widest moment, air keeps its feet. */
const KEEP = [.12, .28, .28, .28], TOUGH = [52, 42, 40, 38], JUST = [.24, .24, .36, .24];
/** How this match is going, for the result screen. */
export const tally = { dealt: 0, taken: 0, best: 0, slips: 0, blocks: 0, t: 0 };
export const op = Object.assign(body(), fresh(), { aim: { p: V(), d: V(0, 0, 1), foe: null, dist: 10, f: V(0, 0, 1) } });
export const D = { on: false, online: false, phase: 'off', t: 0, round: 0, match: 0, wins: [0, 0], first: true, level: 0, ease: 0, name: '', end() { } };
/** How well the computer fights. Every loss makes it a little gentler, every win a little less so. */
const grade = () => clamp(D.level - D.ease * .8, -1, 4);
let scene, opRig, av, ev = [], evN = 0, seen = 0, n = 0, sendT = 0, tgt = null, brain = {};

// ---- Swapping places
const KEYS = Object.keys(body()).filter(k => k !== 'style' && k !== 'hp'), AK = ['p', 'd', 'foe', 'dist', 'f'], real = { p: me.p, v: me.v };
const proxy = { rival: true, k: 1, up: 0, dead: false, froz: 0, burn: 0, down: 0, air: false, spin: V(), rot: new THREE.Quaternion(), hp: 1e9, onHurt: (v, d) => ctx.as(0, ctx.cast, () => take(me, v, d)) };   // back in your own place first, so the blow moves you and not the one who threw it
let kept = [], els = null, other = 0, pw = 0;
/** Charge for the giant moves belongs to a fighter, whoever is in charge at the moment. */
const fill = (w, x) => { if (ctx.who === w) G.power = clamp(G.power + x, 0, 2); else pw = clamp(pw + x, 0, 2); }, elOf = w => w ? op.style : ctx.who ? els[0] : G.el;
/** What a landed blow looks like: a star, a burst of the attacker's element, and a held breath. */
function impact(F, q) { const e = F === me ? op.style : G.el, at = V(F.p.x, F.p.y + 1.1, F.p.z), big = clamp(q / 14); star(at, .9 + big * 2.4, HUE[e], .14 + big * .1); shell(at, .8 + big * 1.8, KIND[e], .28 + big * .2); if (q > 6) wash(V(F.p.x, floorH(F.p.x, F.p.z), F.p.z), 2 + big * 3, HUE[e], .45); G.stop = Math.max(G.stop || 0, q > 2 ? .03 + big * .08 : 0); if (q > 2 && !(F.kd > 0)) { F.hurtC = q > 7 ? 'heavy' : Math.random() < .5 ? 'light' : 'head'; F.hurtT = HURT[F.hurtC][1]; } }
/** Tells the screen that a blow landed, and keeps the score. */
function landed(F, q) { if (q <= 0) return; if (F === op) { tally.dealt += q; tally.best = Math.max(tally.best, q); } else tally.taken += q; G.onHit?.(F, q, ctx.cast?.k ?? HIT); }
ctx.swap = () => {
  if (!D.on) return; const into = ctx.who === 0; ctx.who = into ? 1 : 0; swapHands(); [G.unbound, other] = [other, G.unbound]; [G.power, pw] = [pw, G.power];
  if (into) { proxy.p = real.p = me.p; proxy.v = real.v = me.v; proxy.froz = proxy.burn = 0; }
  for (const k of KEYS) { const a = me[k]; me[k] = op[k]; op[k] = a; } for (const k of AK) { const a = aim[k]; aim[k] = op.aim[k]; op.aim[k] = a; }
  if (into) { kept = foes.splice(0); foes.push(proxy); els = [G.el, G.adv]; G.el = op.style; G.adv = false; } else { foes.length = 0; foes.push(...kept); [G.el, G.adv] = els; if (proxy.froz > 0) chill(me); }
};
function chill(F) { if (F.gd || F.ice > 0 || F.inv > 0 || D.phase !== 'fight') return; F.ice = 4; F.stun = Math.max(F.stun, .9); puff('snow', V(F.p.x, F.p.y + 1, F.p.z), null, 3, 10); }

// ---- Being hit
/** What an attack may still do. Everything a fighter does draws on one reserve that refills, so holding a button down
 *  or firing every power at once is never worth more than fighting well. */
const reserve = () => ({ left: 20, max: 20, rate: 4, t: 0 }), pools = [reserve(), reserve()], steady = [0, 1].map(w => ({ left: 1e9, o: null, w }));
G.pool = () => D.on ? steady[ctx.who] : null;
const cast = (n, k) => ({ left: n * .85, o: null, w: ctx.who, mega: n > 30, k });   // a giant move ignores the reserve
function take(F, v, d) {
  if (F === op && D.online) { if (op.inv <= 0 && G.t - (op.sp || 0) > .1) { op.sp = G.t; puff('spark', V(op.p.x, op.p.y + 1.1, op.p.z), null, 4, 3); if (D.phase === 'fight') impact(op, Math.min(2.4, d) * 5); } return; }
  const c = ctx.cast; if (D.phase !== 'fight' || !c || c.left <= 0) return; if (F.inv > 0) { if (F.slip > 0 && d >= .3) slipped(F); return; } const near = G.t - (c.hit ?? -9) < .11; if (near && d <= c.big) return; const D0 = d; if (near) d -= c.big; const P = pools[F === me ? 1 : 0]; P.left = Math.min(P.max, P.left + (G.t - P.t) * P.rate); P.t = G.t; if (!c.mega && P.left < .3) return; if (!near) c.hit = G.t; c.big = D0;
  let q = Math.min(Math.min(d, 2.4) * 9.6, c.left, c.mega ? 99 : P.left); c.left -= q; if (!c.mega) P.left -= q; if (F.unb > 0) q *= .5; if (!D.online) q *= F === me ? .42 + grade() * .11 : 1.25 - grade() * .06; const at = V(F.p.x, F.p.y + 1.1, F.p.z);
  if (F.gd) { const e = elof(F), just = G.t - F.gt < JUST[e] && !c.mega; if (just || G.t - (F.gj ?? -9) < .3 && !c.mega) { if (just) F.gj = G.t; perfect(F); return; } const kept = c.mega ? .5 : KEEP[e], b = q * (1 - kept); q *= kept; if (e === 1) F.hp = Math.min(100, F.hp + b * .15); blocked(F, b); F.gm -= b / TOUGH[e]; F.gw = 1.2; F.hp = Math.max(0, F.hp - q); F.flash = .3; landed(F, q); if (F.hp <= 0) ko(F); else if (F.gm <= 0) broken(F); return; }
  F.hp = Math.max(0, F.hp - q); F.flash = 1; if (!c.mega) { fill(F === me ? 0 : 1, q / 130); fill(F === me ? 1 : 0, q / 110); } puff('spark', at, null, 5, Math.min(4, 1 + q)); landed(F, q); shove(F, v, q);
  if (q > 2 || G.t - (F.imp || 0) > .3) { F.imp = G.t; impact(F, q); } if (q > 3) { if (q > 13 && F.hp > 0 && !(F.unb > 0)) { F.kd = F.stun = KD; F.inv = KD + .35; F.ride = null; F.hurtT = 0; } else if (G.t > F.reel) { F.stun = Math.max(F.stun, (q > 7 ? .38 : .16) * (F === me && !D.online ? .6 : 1)); F.reel = G.t + (F === me && !D.online ? 1.8 : 1); if (q > 7) F.ride = null; } sound('thud', .8, at); if (F === me) { G.pain = Math.min(1, (G.pain || 0) + .25 + q / 50); G.shake = Math.max(G.shake, .4); navigator.vibrate?.(30); } }
  if (F.hp <= 0) ko(F);
}
/** Blows push you back along the ground. They never throw you into the air: at most a hop, and one that lands while you
 *  are airborne brings you down. */
function shove(F, v, q) {
  const h = Math.hypot(v.x, v.z) || 1, s = q > 13 ? 11 : q > 7 ? 7 : q > 2 ? 3.6 : Math.min(h * .12, 1), x = F.v.x + v.x / h * s, z = F.v.z + v.z / h * s, m = Math.max(1, Math.hypot(x, z) / 11.5); F.v.x = x / m; F.v.z = z / m;
  if (!F.on || F.ride) { if (q > 2) F.v.y = Math.min(F.v.y, -2); } else if (q > 7) { F.v.y = q > 13 ? 4.2 : 2; F.on = false; F.p.y += .05; }
}
const elof = F => F === me ? (ctx.who ? els[0] : G.el) : op.style, chestOf = F => V(F.p.x, F.p.y + 1.1, F.p.z);
function blocked(F, b) { if (G.t - (F.bt || -9) < .12) return; F.bt = G.t; const o = F === me ? op : me, d = V(o.p.x - F.p.x, 0, o.p.z - F.p.z).normalize(), at = chestOf(F).addScaledVector(d, .9); star(at, .9 + Math.min(1.2, b / 9), HUE[elof(F)], .14); puff('spark', at, null, 4, 3); sound('thud', .45, at); F.v.addScaledVector(d, -Math.min(2.5, b * .25)); if (F === me) navigator.vibrate?.(10); }
/** A guard raised just in time costs nothing, and gives some of your breath and charge back. */
function perfect(F) { if (G.t - (F.pt || -9) < .3) return; F.pt = G.t; F.gm = 1; F.sta = Math.min(1, F.sta + .5); fill(F === me ? 0 : 1, .12); shock(chestOf(F), 3.6, [2.2, 2, 1.4], .3); star(chestOf(F), 2, [3, 2.6, 1.6], .2); sound('parry'); if (F === me) { tally.blocks++; navigator.vibrate?.([12, 30, 12]); } }
function broken(F) { F.gd = false; F.gm = 0; F.gb = 3; if (!(D.online && F === op)) F.stun = Math.max(F.stun, .7); sound('crack', 1, F.p); sound('heavy', .5); shell(chestOf(F), 2.2, KIND[elof(F)], .5); shock(chestOf(F), 3, [1.8, .8, .5], .3); if (F === me) { G.shake = Math.max(G.shake, .4); navigator.vibrate?.(60); if (D.online) push(); } }
/** Raises or lowers a guard for whoever is in charge. */
function guard(F, on, far) { if (!on) { const was = F.gd; F.gd = false; return was; } if (F.gd) return false; if (!far && (F.gb > 0 || F.gm < .2 || me.stun > 0 || F.kd > 0 || F.dashT > 0 || G.t < F.gn || G.chg && F === me)) return false; if (F === me) { if (holding('strike')) doit(HIT_UP); F.ride = null; } F.gd = true; F.gt = G.t; F.gn = G.t + .8; F.gm -= .15; F.gw = Math.max(F.gw, .6); sound('rise', .35, me.p); return true; }
/** While a guard is fresh, whatever is about to land turns round. */
function turnBack(F) { if (F.gd && !(D.online && F === op) && G.t - F.gt < JUST[elof(F)] && ctx.as(F === me ? 0 : 1, null, reflect)) { perfect(F); if (F === me) note(BACK); } }
/** Online, the other phone says it has sent your shot back; here it is, on its way to you. */
function thrownBack() { const p = V(me.p.x, me.p.y + 1.1, me.p.z), kind = ['rock', 'water', 'fire', 'air'][els[0]]; for (const s of G.shots) if (s.who === 0 && s.p.distanceTo(p) < 7) s.t = 99; G.shots.push({ kind, p, v: V(op.p.x, op.p.y + 1, op.p.z).sub(p).setLength(34), t: 0, r: .5, back: true, cast: { left: 40, o: null, w: 1 } }); shock(p, 3.6, [2.2, 2, 1.4], .3); sound('parry', 1, p); }
/** Rolling through a blow at the last moment gives you your breath back. */
function slipped(F) { F.slip = 0; F.sta = 1; F.rest = 0; fill(F === me ? 0 : 1, .12); shock(V(F.p.x, F.p.y + .9, F.p.z), 3.4, [2, 2, 1.7], .3); if (F === me) { tally.slips++; sound('parry', .8); navigator.vibrate?.(15); } }
function ringOut(F) { sound('gong', .5); F.hp = Math.max(0, F.hp - 20); F.flash = 1; if (F === me) G.say('Ring out'); if (F.hp <= 0) { ko(F); } F.ride = null; F.v.set(0, 0, 0); F.p.set(0, place.a.h + 2.5, 0); F.stun = .3; F.inv = 1.2; F.on = false; puff('wind', F.p, null, 4, 10); }
function ko(F) { if (D.phase !== 'fight') return; D.wins[F === me ? 1 : 0]++; if (!D.online) D.ease = clamp(D.ease + (F === me ? .6 : -.3), 0, 5); finish(); const p = F.p; G.slowmo = 1; G.shake = 1.1; sound('boom'); shock(p, 14, [2, 1.8, 1.2], .8); puff('dust', p, null, 6, 14, 2); { const w = F === me ? op : me, x = p.x - w.p.x, z = p.z - w.p.z, h = Math.hypot(x, z) || 1; F.v.set(x / h * 8, 4.5, z / h * 8); } F.ride = null; F.kd = F.hurtT = 0; F.on = false; F.down = true; F.stun = 3; if (D.online) push(); }
/** Fighters do not stand inside each other. Each phone moves only its own. */
function apart() { const x = me.p.x - op.p.x, z = me.p.z - op.p.z, d = Math.hypot(x, z) || .01, o = .95 - d; if (o <= 0 || Math.abs(me.p.y - op.p.y) > 1.6 || me.dashT > 0) return; me.p.x += x / d * o * .5; me.p.z += z / d * o * .5; if (!D.online) { op.p.x -= x / d * o * .5; op.p.z -= z / d * o * .5; } }
function finish() { D.phase = 'end'; D.t = D.t0 = 3; drop(); const [a, b] = D.wins, over = Math.max(a, b) >= WINS; G.say(over ? '' : me.hp > op.hp || !op.down && me.hp > 0 && op.hp <= 0 ? 'Round won' : 'Round lost'); }

// ---- Moves
export const styleOf = () => G.el + (G.adv ? 4 : 0);
// Every button is a numbered action, so the other phone can repeat it: 0–2 powers, then these.
const HIT = 10, HIT_UP = 11, RAISE = 12, RAISE_UP = 13, MEGA = 14, ALL = 15, CHARGE = 16, CHARGE4 = 17, GUARD = 18, GUARD_UP = 19, BACK = 20, SIZE = [18, 22, 26];
/** Does an action for whoever is in charge. far: it was already allowed on the other phone. */
function act1(k, far) {
  if (k === BACK) { if (far) thrownBack(); return true; }
  if (k >= GUARD) return guard(ctx.who ? op : me, k === GUARD, far);
  if (!far && (ctx.who ? op : me).gd && k !== HIT_UP && k !== RAISE_UP) return false;
  if (k >= CHARGE) { if (far) { op.tell = 1; me.stun = 0; ready(); windup(k === CHARGE4 ? 'four' : 'mega'); } return true; }
  const F = ctx.who ? op : real1(); if (far) { me.stun = 0; ready(); } if (k < 3) { if (!far && G.t < F.gcd) return false; if (!far && F.sta < SPEND.power) { if (!ctx.who) G.spent = .25; return false; } const ok = ctx.as(ctx.who, cast(SIZE[k], k), () => far ? (sound('drum', .6), SKILLS[styleOf()][k][1](), true) : skill(k)); if (ok) { F.gcd = G.t + GCD; if (!far && !(G.unbound > 0)) { F.sta -= SPEND.power; F.rest = .9; } } return ok; }
  if (k === HIT_UP) { F.hs = false; release('strike'); return true; }
  if (k === HIT && !far) { const e = G.el; if (F.sta < COST[e] || G.t < F.next || F.kd > 0) { if (!ctx.who && F.sta < COST[e]) G.spent = .25; return false; } if (!ctx.as(ctx.who, steady[ctx.who], () => press('strike'))) return false; F.sta -= COST[e]; F.rest = .6; F.next = G.t + GAP[e]; F.hs = true; return true; } if (k === RAISE_UP) { release('raise'); return true; }
  if (k === RAISE && !far) { if (F.sta < SPEND.raise) { if (!ctx.who) G.spent = .25; return false; } if (!ctx.as(ctx.who, cast(24, k), () => press('raise'))) return false; if (G.unbound <= 0) { F.sta -= SPEND.raise; F.rest = .8; } return true; }
  return ctx.as(ctx.who, k === MEGA ? cast(36, k) : k === ALL ? cast(16, k) : k === RAISE ? cast(24, k) : steady[ctx.who], () => k === HIT ? press('strike') : k === RAISE ? press('raise') : k === MEGA ? press('mega') : unleash(far));
}
/** Your own buttons. */
export function doit(k) { if (k !== HIT_UP && k !== RAISE_UP && k !== GUARD_UP && D.phase !== 'fight') return false; const ok = act1(k); if (ok) note(k); return ok; }
/** A giant move is gathered first, which the other phone also shows. */
const real1 = () => me, big = k => { if (D.phase !== 'fight' || me.gd) return false; const f = k === 'four', ok = windup(k, () => doit(f ? ALL : MEGA)); if (ok) me.hs = false; if (ok) note(f ? CHARGE4 : CHARGE); return ok; };
export const duelPress = k => k === 'mega' || k === 'four' ? big(k) : doit({ strike: HIT, raise: RAISE, guard: GUARD }[k]), duelRelease = k => doit({ strike: HIT_UP, raise: RAISE_UP, guard: GUARD_UP }[k]);
/** Lets go of whatever is held. */
export function drop() { if (holding('strike')) doit(HIT_UP); if (holding('raise')) doit(RAISE_UP); if (me.gd) doit(GUARD_UP); }
/** Your own roll: the way the stick points, or straight back. It also gets you off the ground early after a knockdown. */
export function roll(x, z) {
  if (!D.on || D.phase !== 'fight' || me.dashCd > 0 || G.unbound > 0) return false; if (me.kd > 0) { if (me.kd > KD - KD_ROLL) return false; me.kd = me.stun = 0; } else if (me.stun > .2) return false; if (me.ride) me.ride = null; if (me.gd) doit(GUARD_UP); if (holding('strike')) doit(HIT_UP);
  if (Math.hypot(x, z) < .1) { const a = V(me.p.x - op.p.x, 0, me.p.z - op.p.z); x = a.x; z = a.z; } dodge(me, x, z); navigator.vibrate?.(12); if (D.online) push(); return true;
}
export const ROLL = 1.7;
function dodge(F, x, z) { F.gd = false; F.dash.set(x, 0, z).normalize(); F.dashT = .26; F.dashCd = ROLL; F.inv = .4; F.slip = .3; F.stun = 0; F.yaw = Math.atan2(F.dash.x, F.dash.z); sound('whoosh', .8, F.p); puff('wind', F.p, null, 3, 6, 1.2); puff('dust', F.p, null, 2, 4, .8); }
/** Is it the computer that is acting? */
G.bot = () => D.on && !D.online && ctx.who === 1;
const note = k => { if (!D.online) return; ev.push([++evN, k, ...xyz(aim.p), ...xyz(me.p), styleOf(), aim.foe ? 1 : 0]); if (ev.length > 12) ev.shift(); push(); };

// ---- Online
const push = () => { sendT = 0; send({ n: ++n, m: D.match, r: D.round, l: D.wins[1], h: Math.round(me.hp * 10) / 10, p: xyz(me.p), v: xyz(me.v), y: Math.round(me.yaw * 100) / 100, a: xyz(aim.p), o: me.on ? 1 : 0, k: aim.foe ? 1 : 0, g: me.gd ? 1 : 0, w: me.ride || 0, u: G.unbound > 0 ? 1 : 0, t: me.stun > 0 ? 1 : 0, d: me.dashT > 0 ? 1 : me.kd > 0 ? 2 : 0, e: styleOf(), x: ev }); };
const vec = (a, out) => Array.isArray(a) && a.length >= 3 ? out.set(clamp(num(a[0]), -200, 200), clamp(num(a[1]), -40, 200), clamp(num(a[2]), -200, 200)) : out;
net.hooks.state = s => {
  if (!D.on || !D.online) return; tgt = { m: num(s.m), r: num(s.r), l: num(s.l), p: vec(s.p, V()), v: vec(s.v, V()), y: num(s.y), at: performance.now() }; op.on = !!s.o; op.stunned = !!s.t; op.lock = !!s.k; if (!s.g) op.gd = false; else if (!op.gd) { op.gd = true; op.gt = -9; } op.ride = RIDES.includes(s.w) ? s.w : null; op.unb = s.u ? 1 : 0; setOp(s.e);
  vec(s.a, op.aim.p); if (tgt.m === D.match && tgt.r === D.round) { const h = clamp(num(s.h, 100), 0, 100); if (h < op.hp - .3) { op.flash = 1; fill(0, (op.hp - h) / 110); landed(op, op.hp - h); } op.hp = h; }
  { const d = num(s.d); if (d === 1 && op.far !== 1) { op.dash.copy(tgt.v).setY(0).normalize(); op.dashT = .26; op.inv = .36; } if (d === 2 && op.far !== 2) { op.kd = KD; op.inv = KD; } if (d !== 2) op.kd = 0; op.far = d; }
  if (Array.isArray(s.x)) for (const e of s.x) { if (!Array.isArray(e) || num(e[0]) <= seen) continue; seen = num(e[0]); if (tgt.m !== D.match || tgt.r !== D.round || D.phase !== 'fight') continue; const k = e[1] | 0; if (!(k >= 0 && k < 3 || k >= HIT && k <= BACK)) continue; vec(e.slice(2, 5), op.aim.p); setOp(e[8]); op.lock = !!e[9]; turnAim(); op.v.copy(tgt.v); ctx.as(1, null, () => act1(k, true)); }
  if (tgt.m === D.match && tgt.l > D.wins[0]) { D.wins[0] = tgt.l; if (D.phase === 'fight') { op.hp = 0; op.down = true; G.slowmo = .8; sound('boom'); shock(op.p, 14, [2, 1.8, 1.2], .8); finish(); } }
};
const RIDES = ['surf', 'skate', 'flash', 'fly', 'ice', 'jet', 'ball'], setOp = e => { const st = clamp(num(e) | 0, 0, 3); if (st !== op.style) { op.style = st; opRig.paint(STYLES[st].c); } };
/** Points the rival's hands. If they have you in their sights, that is you, wherever you are now. */
function turnAim() { if (op.lock) { op.aim.p.set(me.p.x, me.p.y + 1, me.p.z); if (D.online) ahead(op.aim.p, 0, me.v, op.aim.p.distanceTo(op.p)); } const a = op.aim, h = V(op.p.x, op.p.y + 1.3, op.p.z); a.d.subVectors(a.p, h); a.dist = Math.max(.5, a.d.length()); a.d.normalize(); a.f.set(a.d.x, 0, a.d.z).normalize(); a.foe = op.lock ? proxy : null; proxy.p = me.p; proxy.v = me.v; }

// ---- The computer
function think(dt) {
  const L = grade(), F = op, d = V().subVectors(me.p, F.p), dist = Math.hypot(d.x, d.z) || 1, x = d.x / dist, z = d.z / dist, b = brain; b.t = (b.t || 0) - dt; b.s = (b.s || 1) * (Math.random() < dt * .55 ? -1 : 1);
  if (b.t < 0) { b.t = rnd(.5, 1.4); b.want = pick([6, 8, 10, 12]); if (Math.random() < .12 && F.on) { F.v.y = 9; F.on = false; F.p.y += .1; } }
  F.lock = false; const go = clamp((dist - (b.want || 9)) / 3, -1, 1), sp = (5 + L * .5) * (F.gd ? .4 : 1); let vx = x * go - z * b.s * .85, vz = z * go + x * b.s * .85; const R = place.a.R - 2.5; if (Math.hypot(F.p.x + vx * 2, F.p.z + vz * 2) > R) { b.s *= -1; vx -= F.p.x / R * 1.2; vz -= F.p.z / R * 1.2; } const m = Math.max(1, Math.hypot(vx, vz));
  if (F.stun <= 0) { F.v.x = damp(F.v.x, vx / m * sp, F.on ? 9 : 2, dt); F.v.z = damp(F.v.z, vz / m * sp, F.on ? 9 : 2, dt); }
  // It aims where you were a moment ago; better opponents are less late and lead you a little.
  const lead = L * .25 * Math.min(.55, dist / 40); F.aim.p.lerp(V(me.p.x + me.v.x * lead, me.p.y + 1, me.p.z + me.v.z * lead), Math.min(1, dt * (3 + L * 1.7))); turnAim(); F.aim.foe = F.aim.p.distanceTo(V(me.p.x, me.p.y + 1, me.p.z)) < 1.5 ? proxy : null; F.yaw += angDiff(F.yaw, Math.atan2(x, z)) * Math.min(1, dt * 10);
  b.seen = Math.max(0, (b.seen || 0) - dt); if (b.seen <= 0 && F.stun <= 0) for (const s of G.shots) { if (s.who) continue; const q = V(F.p.x, F.p.y + 1, F.p.z).sub(s.p), l = q.length(); if (l < 7 && q.dot(s.v) > 0) { b.seen = .7; if (Math.random() < .08 + L * .08 && F.dashCd <= 0) dodge(F, -z * b.s, x * b.s); else if (Math.random() < .14 + L * .1) b.gu = rnd(.05, .3); break; } }
  if (G.chg > .3 && !b.gd && !(b.gu > 0) && Math.random() < dt * (.3 + L * .5)) b.gu = .05; if (b.gu > 0 && (b.gu -= dt) <= 0 && F.stun <= 0 && !(b.hold > 0) && !(b.prep > 0)) { if (ctx.as(1, null, () => act1(GUARD))) b.gd = rnd(.5, 1.1); } if (b.gd > 0 && ((b.gd -= dt) <= 0 || !F.gd)) { b.gd = 0; F.gd = false; b.cd = Math.max(b.cd ?? 0, .35); }
  const go1 = k => ctx.as(1, null, () => act1(k)); if (pw >= 1 && F.stun <= 0 && Math.random() < dt * (.1 + L * .07)) ctx.as(1, null, () => { const f = G.power >= 2; if (windup(f ? 'four' : 'mega', () => act1(f ? ALL : MEGA))) op.tell = 1; }); b.cd = (b.cd ?? 1) - dt; if (b.hold > 0) { if ((b.hold -= dt) <= 0) { go1(HIT_UP); b.cd = (2.5 - L * .27) * rnd(.7, 1.3); } }
  else if (b.cd < 0 && F.stun <= 0 && F.dashT <= 0 && !F.gd) { const q = Math.random(); if (q < .14 + L * .04) { ctx.as(1, null, () => { me.stun = 0; const free = [0, 1, 2].filter(i => wait[op.style][i] <= 0); if (free.length) act1(pick(free)); }); b.cd = 1.9 - L * .15; } else if (q < .26 + L * .04) { go1(RAISE); b.free = .4; b.cd = 1.3; } else { b.prep = op.cue = .5 - L * .04; b.cd = 9; } }
  // A strike is always shown first: light gathers at its hands
  if (b.prep > 0) { star(op.hand, .5 + (.5 - b.prep) * 1.6, HUE[op.style], .06); if (F.stun > 0) { b.prep = op.cue = 0; b.cd = .8; } else if ((b.prep -= dt) <= 0) { go1(HIT); b.hold = rnd(.25, .6 + L * .1); } }
  if (b.free > 0 && (b.free -= dt) <= 0) go1(RAISE_UP);
}
const nn = V(), qq = V();
/** Rock coming up underfoot tips a fighter off to the side instead of carrying them up. */
function aside(F, b) { let x = F.p.x - b.p.x, z = F.p.z - b.p.z; const h = Math.hypot(x, z) || 1; if (h < .1) x = 1; F.p.x += x / h * .2; F.p.z += z / h * .2; F.v.x = x / h * 6; F.v.z = z / h * 6; }
function move(F, dt) {
  F.v.y -= GR * dt; if (F.stun > 0) { const k = Math.exp(-dt * (F.on ? 4 : .6)); F.v.x *= k; F.v.z *= k; } F.p.addScaledVector(F.v, dt); const fl = floorH(F.p.x, F.p.z); F.on = false; if (F.p.y <= fl + .02 && F.p.y > fl - 1.5) { F.p.y = fl; if (F.v.y < 0) F.v.y = 0; F.on = true; }
  for (const b of near(F.p.x, F.p.z, 1.5)) { if (b.held || b.st === 1) continue; const d = touch(qq.set(F.p.x, F.p.y + .6, F.p.z), .42, b, nn); if (d > 0) { if (b.up) aside(F, b); else if (nn.y > .55) { F.p.y += d; F.v.y = Math.max(0, F.v.y); F.on = true; } else F.p.addScaledVector(nn, d); } }
}

// ---- Each frame
/** Thrown rocks carry their owner. One that reaches the other fighter lands. */
function rocks() { for (const [F, w, f] of [[me, 1, proxy], [op, 0, av]]) for (const b of near(F.p.x, F.p.z, 2)) { if (b.st !== 1 || b.who !== w || b.held || b.age < .06 || !b.cast || b.v.length() < 9 || b.p.distanceTo(qq.set(F.p.x, F.p.y + .9, F.p.z)) > b.r + .75) continue; if (F.gd && G.t - F.gt < JUST[elof(F)]) { if (D.online && F === op) continue; perfect(F); if (F === me) note(BACK); b.who = w ? 0 : 1; b.cast = { left: 60, o: null, w: b.who }; b.v.multiplyScalar(-1.15); b.v.y = 5; b.age = 0; continue; } ctx.as(w, b.cast, () => hurt(f, b.v.clone().multiplyScalar(.35).setY(5), clamp(b.r * .85, .35, 1.7))); b.v.multiplyScalar(-.25); b.cast = { left: 0 }; } }
function timers(F, dt) {
  for (const k of ['inv', 'dashCd', 'ice', 'slip', 'rest', 'tell', 'cue', 'gb', 'gw']) F[k] = Math.max(0, F[k] - dt); F.flash = Math.max(0, F.flash - dt * 6);
  const e = F === me ? G.el : op.style; if (F.hs && DRAIN[e] && F.sta > 0 && !(F.unb > 0)) { F.sta -= DRAIN[e] * dt; F.rest = .35; if (F.sta <= 0) { F.sta = 0; F.rest = .8; if (F === me) { G.spent = .25; doit(HIT_UP); } else { ctx.as(1, null, () => act1(HIT_UP)); brain.hold = 0; brain.cd = 1.4; } } } else if (F.rest <= 0) F.sta = Math.min(1, F.sta + dt * .4);
  if (F.gd) { F.gm -= dt * .12; if (F.stun > 0 || F.kd > 0 || F.down) F.gd = false; else if (F.gm <= 0) { if (F !== op || !D.online) broken(F); } else shield(F); if (F === me && !F.gd && D.online) push(); } else if (F.gw <= 0 && F.gb <= 0) F.gm = Math.min(1, F.gm + dt * .22); if (F.gb > 0) F.gm = 1 - F.gb / 3;
  if (F.dashT > 0) { F.dashT -= dt; const s = F.dashT > 0 ? 21 : 7; F.v.x = F.dash.x * s; F.v.z = F.dash.z * s; if (Math.random() < .6) puff('wind', V(F.p.x, F.p.y + .9, F.p.z), null, 1, 1, 1); } }
/** What a raised guard looks like: the element standing between you and your rival. */
function shield(F) { const e = elof(F), o = F === me ? op : me, d = V(o.p.x - F.p.x, 0, o.p.z - F.p.z).normalize(), at = chestOf(F).addScaledVector(d, .75), fresh = clamp(1 - (G.t - F.gt) / .3); F.act = 'hold'; F.at = Math.max(F.at || 0, .12); F.dur = .3; if (fresh === 1) F.an++; F.yaw += angDiff(F.yaw, Math.atan2(d.x, d.z)) * .3; blob(at, .85 + fresh * .35, KIND[e]); ring(V(F.p.x, Math.max(floorH(F.p.x, F.p.z), F.p.y - 3), F.p.z), 1.5 + fresh * .5, HUE[e], clamp(F.gm)); }
function edge(F) { const r = Math.hypot(F.p.x, F.p.z), R = place.a.R; if (F.p.y < place.a.h - 1.7 || r > R + 9) { ringOut(F); return; } const top = place.a.h + 8; if (F.p.y > top) { F.p.y = top; F.v.y = Math.min(0, F.v.y); } if (r > R + .35 && (F.ride || r < R + 3 && F.p.y > place.a.h - .8)) { F.p.x *= (R + .35) / r; F.p.z *= (R + .35) / r; const o = (F.v.x * F.p.x + F.v.z * F.p.z) / (R + .35) ** 2; if (o > 0) { F.v.x -= F.p.x * o; F.v.z -= F.p.z * o; } } }
export function stepDuel(dt, wall) {
  G.help = D.online ? 1 : 1.3 - grade() * .1; if (!D.on) return; if (D.phase === 'fight') G.slowmo = 0; me.unb = G.unbound; if (!D.online) op.unb = other; timers(me, dt); timers(op, dt); D.t -= wall; op.at -= dt; if (op.at <= 0) op.act = null;
  if (D.phase === 'wait' && (!D.online || tgt && tgt.m === D.match && tgt.r === D.round)) { D.phase = 'count'; D.t = D.t0 = D.round ? 1.7 : 3; G.say(`Round ${D.round + 1}`, D.round ? '' : D.name, D.t * 1000 - 500); sound('gong', .8); me.mood = op.mood = D.round ? null : 'fold'; }
  if (D.phase === 'count' && D.t < .9) me.mood = op.mood = null;
  if (D.phase === 'count' && D.t <= 0) { D.phase = 'fight'; G.say('Fight', '', 700); sound('gong', 1); sound('drum'); }
  if (D.phase === 'fight') { tally.t += wall; apart(); } if (D.phase === 'end' && D.t < 1.7) for (const F of [me, op]) if (!F.down && F.on) { F.mood = 'fold'; F.ride = null; }
  if (D.phase === 'end' && D.t <= 0) { if (Math.max(...D.wins) >= WINS) { D.phase = 'over'; D.end(D.wins[0] > D.wins[1] ? 'win' : D.wins[0] < D.wins[1] ? 'lose' : 'draw'); if (D.online) push(); } else { D.round++; stage(); } }
  G.live = D.phase === 'fight' || D.phase === 'end'; if (G.live) mend(dt);
  if (D.phase === 'fight' || D.phase === 'end') { edge(me); if (!D.online) edge(op); }
  if (D.online) { if (tgt) { const age = Math.min(.2, (performance.now() - tgt.at) / 1000), w = qq.copy(tgt.p).addScaledVector(tgt.v, age); if (tgt.r === D.round && tgt.m === D.match || D.phase === 'end') { const far = op.p.distanceTo(w) > 5; if (far && op.ride === 'flash') { const a = V(op.p.x, op.p.y + 1, op.p.z), z = V(w.x, w.y + 1, w.z); ctx.as(1, steady[1], () => G.blink(a, z)); } op.p.lerp(w, far ? 1 : 1 - Math.exp(-dt * 16)); op.v.copy(tgt.v); op.yaw += angDiff(op.yaw, tgt.y) * Math.min(1, dt * 14); } } op.stun = op.stunned ? .1 : 0; if ((sendT += wall) > .045) push(); }
  else { op.stun = Math.max(0, op.stun - dt); if (D.phase === 'fight' && !D.noai) think(dt); else { op.v.x *= Math.exp(-dt * 5); op.v.z *= Math.exp(-dt * 5); op.yaw += angDiff(op.yaw, Math.atan2(me.p.x - op.p.x, me.p.z - op.p.z)) * Math.min(1, dt * 6); } move(op, dt); }
  if (D.phase === 'fight') { fill(0, dt / 42); if (!D.online) fill(1, dt / (54 - D.level * 4)); turnBack(me); turnBack(op); rocks(); if (op.ride) riding(dt); }
}
/** The other player on a ride: what you see of it. */
function riding(dt) {
  const v = op.v, sp = Math.hypot(v.x, v.z), h = V(v.x, 0, v.z).normalize(), w = op.ride, back = v.clone().multiplyScalar(-.25), foot = V(op.p.x - h.x * .6, op.p.y + .1, op.p.z - h.z * .6);
  puff({ surf: 'dust', skate: 'snow', ice: 'snow', jet: 'fire', ball: 'wind', fly: 'wind', flash: 'zap' }[w], foot, back, 1, w === 'jet' ? 1.6 : .7, w === 'jet' ? .5 : 1);
}
/** Ribbons of the element that follow the hands through a move. */
export const swing = (R, el) => () => { if (R.st && G.t - R.st < .16) return; R.st = G.t; const c = HUE[el()]; for (const h of [R.lh, R.rh]) trail(.06, c, .5, 1, (t, p) => { p.copy(h); return t < .3; }); };
/** The rival stands in a ring of their colour and glows a little, so they never get lost in the smoke. */
const RIM = HUE.map(c => { const m = Math.max(...c); return c.map(x => x / m * 1.8); });
const POSES = { surf: 'surf', skate: 'surf', ice: 'surf', jet: 'jet', ball: 'ball', fly: 'fly', flash: 'fall' };
function draw(dt) {
  const sp = Math.hypot(op.v.x, op.v.z); stepRig(opRig, { clip: clipOf(op, dt), pose: op.unb > 0 ? 'all' : op.ride ? POSES[op.ride] : !op.on ? 'fall' : 'idle', act: op.at > 0 && !op.down && !(op.kd > 0) ? op.act : null, an: op.an, dur: op.dur, free: !!op.ride, run: op.on && !op.down && !op.ride ? clamp(sp / 7) : 0, sp, pitch: 0, face: true, dt, p: op.p, yaw: op.yaw, v: op.v, t: G.t, lean: 0 });
  if (D.phase !== 'over' && !op.down) ring(V(op.p.x, Math.max(floorH(op.p.x, op.p.z), op.p.y - 6), op.p.z), 1.15, RIM[op.style], 0);
  op.lh.copy(opRig.lh); op.rh.copy(opRig.rh); op.hand.addVectors(op.lh, op.rh).multiplyScalar(.5); op.fl.copy(opRig.fl); op.fr.copy(opRig.fr); { const c = RIM[op.style], f = op.flash; opRig.mat.emissive.setRGB(c[0] * .1 + f * 1.1, c[1] * .1 + f * 1.05, c[2] * .1 + f * .9); } { const c = RIM[G.el], f = me.flash; rig.mat.emissive.setRGB(c[0] * .05 + f * .95, c[1] * .05 + f * .16, c[2] * .05 + f * .1); } if (op.ice > 3) opRig.mat.emissive.setRGB(.1, .4, .6); if (me.ice > 3) rig.mat.emissive.setRGB(.1, .4, .6);
  if (op.unb > 0) { puff('fire', op.lh, null, 1, .6, .5); puff('spray', op.rh, null, 1, .6, .7); puff('wind', op.p, null, 2, .6, 1); }
}

// ---- Setting up
export function buildDuel(s) {
  scene = s;
  av = { rival: true, k: 1, up: 0, dead: false, t: 0, spin: V(), rot: new THREE.Quaternion(), hp: 1e9, p: op.p, v: op.v, froz: 0, burn: 0, down: 0, cd: 9, air: false, onHurt: (v, d) => take(op, v, d), draw };
}
/** Puts both fighters in place for the round. */
function stage() {
  G.live = false;  G.rebuild(place.a.id); const z = D.first ? 1 : -1, y = place.a.h; ctx.who = 0; G.unbound = other = 0; for (const p of pools) Object.assign(p, reserve(), { t: G.t }); Object.assign(me, fresh(), { ice: 0, down: false, ride: null, yaw: z > 0 ? Math.PI : 0 }); me.on = true; me.act = null; if (!D.round) Object.assign(tally, { dealt: 0, taken: 0, best: 0, slips: 0, blocks: 0, t: 0 }); me.p.set(0, y, 8 * z); me.v.set(0, 0, 0); Object.assign(op, fresh(), { down: false, stunned: false, act: null, yaw: z > 0 ? 0 : Math.PI, on: true }); op.p.set(0, y, -8 * z); op.v.set(0, 0, 0); op.aim.p.copy(me.p); op.ride = null; op.lock = false; if (!D.online) opRig.paint(STYLES[op.style = D.first1 ?? op.style].c); brain = {}; ev = [];
  foes.length = 0; foes.push(av); me.hurtT = op.hurtT = me.rollT = op.rollT = 0; me.en = 1; G.look(me.yaw, -.3); D.phase = 'wait'; G.heat = 1; turnAim(); if (D.online) push();
}
/** o: { online, first, name, skin, style, level, arena } */
export function startDuel(o) {
  if (!opRig) opRig = makeRig(scene, { skin: o.skin, trim: STYLES[o.style].c }); Object.assign(D, { on: true, online: !!o.online, first: o.first !== false, name: o.name, level: o.level || 0, round: 0, match: 0, wins: [0, 0] }); opRig.wear(o.skin); opRig.paint(STYLES[o.style].c); opRig.show(true); op.style = o.style; D.first1 = o.online ? undefined : o.style; G.power = pw = 0; opRig.swing = swing(opRig, () => op.style); seen = o.online ? 0 : seen; evN = 0; n = 0; tgt = null; G.mode = 'duel'; G.unbound = 0; G.rebuild(o.arena); stage();
}
export function rematch(arena) { D.match++; D.round = 0; D.wins = [0, 0]; G.rebuild(arena); stage(); }
/** For tests: the rival uses a power now. */
export const asRival = (s, i) => { setOp(s); op.lock = true; turnAim(); ctx.as(1, null, () => act1(i, true)); };
/** The rival has asked for another match and is waiting for you. */
export const wanted = () => D.online && !!tgt && tgt.m > D.match;
export function endDuel() { if (!D.on) return; D.on = G.live = false; G.unbound = 0; D.phase = 'off'; if (D.online) stop(); foes.length = 0; opRig?.show(false); me.flash = 0; me.stun = me.kd = me.hurtT = me.dashT = me.inv = 0; me.gd = false; me.mood = null; me.down = false; rig.mat.emissive.setRGB(0, 0, 0); G.mode = null; G.heat = 0; }
