// How a disc flies. No graphics, and no randomness: the same throw on the same hole always lands in the same place.
// Metres and seconds. x is right, y is up, and the hole runs along -z.
import { rng } from './hole.js';
import { bark, STEP, spinOf, step as solidStep, tilted } from './solid.js';
import { touch, trunk } from './stand.js';

export { STEP, spinOf };
export const FT = 3.28084, MPH = 2.23694;

// Flight numbers, the four on every real disc. Speed: how fast it must be thrown. Glide: how long it stays up. Turn: how far it drifts right while fast, more when below 0. Fade: how hard it hooks left as it slows.
// These become the numbers the air uses. speed: top release speed. cd, cl: drag and lift. turn, fade: how hard the air rolls it each way
const flies = ([s, g, t, f]) => { const n = (x, d) => +x.toFixed(d), v = 20.4 + .74 * s; return { speed: n(v, 2), cd: n(.049 + .045 * Math.exp(-s / 5.5), 4), cl: n(.055 + .017 * g, 4), turn: n((.003 - .0018 * t) * (27 / v) ** 2, 5), fade: n(.05 + .055 * f, 4) }; };
const disc = (name, numbers, color) => ({ name, kind: numbers[0] < 4 ? 'Putter' : numbers[0] < 7 ? 'Midrange' : numbers[0] < 10 ? 'Fairway Driver' : 'Distance Driver', numbers, color, ...flies(numbers) });   // name: what its stamp says. kind: what the game calls it
// The first four were used on day 1. Never change or reorder a disc that has had its day: add new ones at the end
export const DISCS = [
  { name: 'Putter', kind: 'Putter', speed: 21.5, cd: .078, cl: .16, turn: .006, fade: .11, color: '#ffd23f' },
  { name: 'Midrange', kind: 'Midrange', speed: 24, cd: .068, cl: .15, turn: .0045, fade: .09, color: '#3fb8ff' },
  { name: 'Fairway driver', kind: 'Fairway Driver', numbers: [9, 5, -1, 2], speed: 26.5, cd: .058, cl: .13, turn: .007, fade: .15, color: '#ff5a36' },
  { name: 'Distance driver', kind: 'Distance Driver', speed: 29, cd: .051, cl: .12, turn: .006, fade: .21, color: '#c86bff' },
  disc('Sunday Pond', [5, 5, -1, 1], '#3fb8ff'),
  disc('Old Fencepost', [6, 5, 0, 2], '#e0a050'),
  disc('Barn Swallow', [6, 5, -2, 1], '#ffd23f'),
  disc('Misty Overlook', [7, 5, 0, 2], '#7fe0a0'),
  disc('Porch Light', [7, 6, -2, 1], '#ffb038'),
  disc('Forked Trail', [8, 5, -1, 2], '#56d08c'),
  disc('Red Clay', [9, 4, 0, 3], '#ff7a4a'),
  disc('Lightning Bug', [9, 5, -3, 1], '#d6f04a'),
  disc('Night Train', [11, 5, -1, 3], '#8fa8ff'),
  disc('Hot Chicken', [12, 6, -3, 2], '#ff5a36'),
  disc('Twister Season', [12, 5, -1, 3], '#c86bff'),
  disc('Falling Star', [13, 5, -1, 3], '#ff78c8'),
];

// Days before RIGID in day.js were played with simpler skips, slides and chains, and keep them so every throw of a day is judged alike. Those rules are GROUND, basket and plain below. All later days use solid.js
// How each kind of ground treats a disc. keep: speed left after a skip. up: how high it bounces. slide: how fast it stops, m/s2. rough: how uneven it is, so no two skips match
export const GROUND = [
  { name: 'grass', keep: .62, up: .26, slide: 8.5, rough: .09 }, { name: 'pavement', keep: .8, up: .4, slide: 4, rough: .025 }, { name: 'leaves', keep: .5, up: .16, slide: 10.5, rough: .17 }, { name: 'long grass', keep: .42, up: .1, slide: 14, rough: .15 },
  { name: 'dry grass', keep: .7, up: .32, slide: 6.8, rough: .09 }, { name: 'dirt', keep: .74, up: .34, slide: 5.6, rough: .07 }, { name: 'gravel', keep: .58, up: .3, slide: 9, rough: .22 }, { name: 'water', keep: .2, up: 0, slide: 30, rough: 0 },
];
// Weather changes only the ground. Snow is soft: skips die in it and slides stop short. Rain makes it slick: skips stay low and slides run long
const soft = g => g.name === 'water' ? g : g.name === 'pavement' ? { ...g, keep: .7, up: .26, slide: 6 } : { ...g, keep: g.keep * .7, up: g.up * .45, slide: g.slide * 1.7, rough: g.rough * .7 }, slick = g => g.name === 'water' ? g : { ...g, keep: Math.min(.86, g.keep * 1.1), up: g.up * .7, slide: g.slide * .62 };
const UNDER = { snow: GROUND.map(soft), rain: GROUND.map(slick) };
// The lie of each 15 cm of ground. It never changes, so the same throw still lands in the same place
const bump = (x, z, k) => { let h = Math.imul(Math.floor(x / .15), 374761393) ^ Math.imul(Math.floor(z / .15), 668265263) ^ Math.imul(k, 1274126177); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 2147483648 - 1; };

const AREA = .035, WIDTH = .211, MASS = .175, INERTIA = .00115, SPIN = 105, G = 9.81, RHO = 1.2;
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = a => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

// A throw may carry air, one change in the wind on the way: { at, rise, stay, x, z } in seconds and m/s. It grows from at over rise, then lasts stay seconds and dies away, or lasts for good if stay is 0
export function windAt(a, w, t) {
  if (!a || t <= a.at) return w; let k = Math.min(1, (t - a.at) / a.rise); if (a.stay) k = Math.min(k, Math.max(0, 1 - (t - a.at - a.rise - a.stay) / a.rise));
  return [w[0] + a.x * k, w[1] + a.z * k];
}

// throw: { disc, power 0-1, aim in degrees (right is +), tilt in degrees (right edge down is +), loft in degrees above level, hand 1 backhand or -1 forehand }
export function release(t) {
  const d = DISCS[t.disc], aim = t.aim * Math.PI / 180, tilt = t.tilt * Math.PI / 180, loft = t.loft * Math.PI / 180;
  const speed = d.speed * (.42 + .58 * t.power);
  const f = [Math.sin(aim) * Math.cos(loft), Math.sin(loft), -Math.cos(aim) * Math.cos(loft)], r = [Math.cos(aim), 0, Math.sin(aim)], u = cross(r, f);
  return { p: [0, 1.25, 0], v: f.map(k => k * speed), n: unit(u.map((k, i) => k * Math.cos(tilt) + r[i] * Math.sin(tilt) - f[i] * .02)), t: 0, air: true };
}

function air(s, d, hand, wind, spin = 0) {   // spin: how fast it turns once it has touched something. A slower one is easier for the air to tip
  const rel = [s.v[0] - wind[0], s.v[1], s.v[2] - wind[1]], V = Math.hypot(...rel); if (V < .01) { s.v[1] -= G * STEP; return; }
  const f = rel.map(k => k / V), a = Math.asin(Math.max(-1, Math.min(1, -dot(f, s.n)))), q = .5 * RHO * V * V * AREA;
  const up = unit(s.n.map((k, i) => k - dot(s.n, f) * f[i])), right = unit(cross(f, s.n));
  const lift = q * Math.max(-.9, Math.min(1.1, d.cl + 2 * a)) / MASS, drag = q * (d.cd + 1.5 * (a + .06) ** 2) / MASS;
  const roll = q * WIDTH * (-d.turn + d.fade * Math.max(-.15, Math.min(.5, a))) / (INERTIA * (spin || SPIN)) * (spin && s.n[1] < 0 ? Math.max(.04, 1 + s.n[1] * 1.05) : 1);
  for (let i = 0; i < 3; i++) { s.v[i] += (up[i] * lift - f[i] * drag - (i === 1 ? G : 0)) * STEP; s.n[i] -= hand * right[i] * roll * STEP; }
  s.n = unit(s.n);
}

function bounce(s, nx, nz, keep) {
  if (s.L) return bark(s, null, nx, nz) > 0;   // already down: a spinning plate against a round wall
  const k = s.v[0] * nx + s.v[2] * nz; if (k >= 0) return false;
  s.v[0] = (s.v[0] - 1.6 * k * nx) * keep; s.v[2] = (s.v[2] - 1.6 * k * nz) * keep; s.v[1] *= .5;
  s.n = unit([s.n[0] + nx * .35, s.n[1], s.n[2] + nz * .35]); return true;
}

// The basket, checked every 2 cm so nothing slips through. All of it stays solid, however often it is hit: the pole, the tray, the band and its top. Only the chains catch.
const DISC = .1, POLE = .03, TRAY = .335, BAND = .272;
function basket(s, was, pin, hear) {
  const n = Math.ceil(Math.hypot(s.p[0] - was[0], s.p[1] - was[1], s.p[2] - was[2]) / .02);
  for (let i = 1; i <= n; i++) {
    const p = was.map((q, k) => q + (s.p[k] - q) * i / n), dx = p[0] - pin.x, dz = p[2] - pin.z, r = Math.hypot(dx, dz) || .001, h = p[1] - pin.y; if (r > TRAY + DISC || h < -.3 || h > 1.53) continue;
    const speed = Math.hypot(...s.v), across = Math.abs(dx * s.v[2] - dz * s.v[0]) / (Math.hypot(s.v[0], s.v[2]) || 1), inward = dx * s.v[0] + dz * s.v[2] < 0;
    if (s.air && h > .83 && h < 1.36 && r < .3) {
      if (across < .24 && speed < (s.rattle ? 9 : 21) || h < .87 && r < .24 && s.v[1] < 0) { s.done = s.ace = true; s.p = [pin.x + dx * .4, pin.y + .74, pin.z + dz * .4]; s.v = [0, 0, 0]; s.n = [0, 1, 0]; hear('chains', speed); return; }   // stopped by the chains, or dropped into the tray
      if (!s.rattle) { s.rattle = true; s.v = s.v.map(k => k * .6); hear('chains', speed); }   // too hard or too wide: it cuts through the chains and loses speed
    }
    if (s.air && h > .8 && h <= .86 && r >= .24 && s.v[1] < 0) { s.p = [p[0], pin.y + .865, p[2]]; s.v = [s.v[0] * .7, -s.v[1] * .35, s.v[2] * .7]; hear('metal', speed); return; }   // the rim of the tray
    const wall = h < 1.5 && r < POLE + DISC ? POLE : h > .6 && h <= .83 && r > .2 ? TRAY : h >= 1.36 && h < 1.48 && r > .15 && r < BAND + DISC ? BAND : 0;
    if (wall && (inward || r < wall + DISC - .001)) { s.p = [pin.x + dx / r * (wall + DISC), p[1], pin.z + dz / r * (wall + DISC)]; bounce(s, dx / r, dz / r, .35); s.clang = true; if (speed > .6) hear('metal', speed); return; }
    if (h > .5 && h <= .6 && r < TRAY && s.v[1] > 0) { s.p = p; s.v[1] *= -.3; hear('metal', speed); return; }
    if (h >= 1.48 && r < BAND + .03 && s.v[1] < 0) { s.p = [p[0], pin.y + 1.53, p[2]]; s.v = [s.v[0] * .6 + dx / r * .7, -s.v[1] * .3, s.v[2] * .6 + dz / r * .7]; hear('metal', speed); return; }
  }
}

// Real trees: the trunk is round and solid, branches clip the disc, which turns it a little and costs speed, and leaves slow it, more where they are thick. It cuts through what it can: only the trunk stops it
const LEAF = [0, .9, 2.1, 2.1];
function woods(s, was, wood, speed, hear) {
  let [x, y, z] = s.p, thick = 0;
  for (const t of wood.near(x, z)) {
    const b = trunk(t, y); if (b) {   // checked along the whole step, so a fast disc never passes through
      const vx = x - was[0], vz = z - was[2], l = Math.hypot(vx, vz) || 1e-6, ax = was[0] - b[0], az = was[2] - b[1], along = -(ax * vx + az * vz) / l, miss2 = ax * ax + az * az - along * along, wall = b[2] + DISC;
      if (miss2 < wall * wall) {
        const e = Math.max(0, along - Math.sqrt(wall * wall - miss2)); if (e <= l && along > 0) {   // where the rim first touches the bark
          const dx = ax + vx / l * e, dz = az + vz / l * e, r = Math.hypot(dx, dz) || .001; x = s.p[0] = b[0] + dx / r * wall; z = s.p[2] = b[1] + dz / r * wall; if (bounce(s, dx / r, dz / r, .38)) { s.tree = true; hear('tree', speed); }
        }
      }
    }
    if (!s.air) continue; const c = touch(t, x, y, z); if (c > thick) thick = c;
    if (c === 3) { const spot = t.id * 4096 + Math.floor((x - t.x) / t.sx * 2) * 97 + Math.floor((y - t.y) / t.sy * 2) * 31 + Math.floor((z - t.z) / t.sx * 2) * 7; if (spot !== s.twig) { s.twig = spot; const a = rng(spot >>> 0)(); if (a < .45 && s.t - (s.clip || -1) > .08) { const g = (a / .45 - .5) * .7, k = .66 + a * .3, [vx, , vz] = s.v; s.v[0] = (vx - vz * g) * k; s.v[2] = (vz + vx * g) * k; s.v[1] = s.v[1] * k - .4; { const n = unit([s.n[0] - vz / 60 * g, s.n[1], s.n[2] + vx / 60 * g]); if (s.L) tilted(s, n); else s.n = n; } s.clip = s.t; s.tree = true; hear('tree', speed * .6); } } }   // not every branch in a clump is in the way
  }
  if (thick) { if (!s.leaf || s.t - s.leaf > .25) hear('leaves', speed); s.leaf = s.t; const k = Math.exp(-LEAF[thick] * STEP); s.v[0] *= k; s.v[2] *= k; s.v[1] *= Math.sqrt(k); }
}

function trees(s, was, hole, speed, hear) {
  const [x, y, z] = s.p;
  if (hole.wood && !hole.old) woods(s, was, hole.wood, speed, hear);
  else for (const b of hole.near(x, z)) {
    const dx = x - b.x, dz = z - b.z, r = Math.hypot(dx, dz), h = y - b.y;
    if (h > b.h || h < 0) continue;
    if (r < b.r + .1) { s.p[0] = b.x + dx / r * (b.r + .1); s.p[2] = b.z + dz / r * (b.r + .1); if (bounce(s, dx / r, dz / r, .38)) { s.tree = true; hear('tree', speed); } }
    const leaves = b.pine ? h > b.low && r < b.R * (1 - (h - b.low) / (b.h - b.low)) : b.v ? Math.hypot(r / b.R, (h - b.mid) / b.v) < 1 : Math.hypot(r, (h - b.mid) * 1.15) < b.R;
    if (leaves && s.air) { if (!s.leaf || s.t - s.leaf > .25) hear('leaves', speed); s.leaf = s.t; const k = Math.exp(-2.6 * STEP); s.v[0] *= k; s.v[2] *= k; s.v[1] *= k; }
  }
}

// Advances one step. Calls hear(what, speed, ground) for each thing it touches. Returns false once the disc is at rest.
export const step = (s, t, hole, hear = () => {}) => hole.plain ? plain(s, t, hole, hear) : solidStep(s, t, hole, hear, (part, hand, spin) => air(s, DISCS[t.disc], hand, windAt(t.air, hole.wind, s.t).map(w => w * part), spin), (was, speed) => trees(s, was, hole, speed, hear));
function plain(s, t, hole, hear) {
  if (s.done) return false;
  const speed = Math.hypot(...s.v), was = [...s.p], on = (UNDER[hole.sky] || GROUND)[hole.surface?.(s.p[0], s.p[2]) || 0]; s.t += STEP;
  if (s.air) air(s, DISCS[t.disc], t.hand, windAt(t.air, hole.wind, s.t));
  else if (!s.drop) { const slow = Math.max(0, speed - on.slide * STEP) / (speed || 1); s.v = s.v.map(k => k * slow); }
  else s.v[1] -= G * STEP;
  for (let i = 0; i < 3; i++) s.p[i] += s.v[i] * STEP;
  if (Math.hypot(s.p[0] - hole.pin.x, s.p[2] - hole.pin.z) < 1) { basket(s, was, hole.pin, hear); if (s.done) return false; }
  const [x, y, z] = s.p;

  trees(s, was, hole, speed, hear);

  const g = hole.height(x, z);
  if (y <= g + .02) {
    if (hole.wet(x, z)) { s.done = s.ob = true; s.v = [0, 0, 0]; hear('splash', speed); return false; }
    const nx = hole.height(x - .3, z) - hole.height(x + .3, z), nz = hole.height(x, z - .3) - hole.height(x, z + .3), skip = s.air && s.v[1] < 0, k0 = skip ? on.rough * .6 : 0, n = unit([nx + bump(x, z, 1) * k0, .6, nz + bump(x, z, 2) * k0]);
    s.p[1] = g + .02;
    const into = dot(s.v, n);
    if (s.air && into < -.9) { 
      const k = on.keep * (s.touched ? .78 : 1) * (1 + bump(x, z, 3) * on.rough), up = on.up * (1 + bump(x, z, 4) * .5), flat = Math.hypot(s.v[0], s.v[2]), lean = [s.n[0] - n[0], s.n[2] - n[2]];
      s.v = s.v.map((q, i) => (q - into * n[i]) * k - into * n[i] * up); s.v[0] += lean[0] * flat * .16; s.v[2] += lean[1] * flat * .16;   // it kicks toward the edge that digs in
      s.n = unit(s.n.map((q, i) => q * .4 + n[i])); s.touched = (s.touched || 0) + 1; hear('ground', -into, on); if (s.touched > 3) s.air = false; }
    else { s.v = s.v.map((q, i) => q - into * n[i]); s.n = n; if (s.air) hear('slide', speed, on); s.air = false; }
  } else if (!s.air) s.p[1] = g + .02;
  if ((!s.air && Math.hypot(...s.v) < .35) || s.t > 14) { s.done = true; s.ob = hole.out(x, z); s.v = [0, 0, 0]; return false; }
  return true;
}

export function outcome(s, hole) {
  return { ob: !!s.ob, ft: s.ace ? 0 : Math.max(.1, Math.hypot(s.p[0] - hole.pin.x, s.p[2] - hole.pin.z) - .1) * FT, ace: !!s.ace, tree: !!s.tree };
}
export function play(t, hole) { const s = release(t); while (step(s, t, hole)); return { ...outcome(s, hole), s }; }
// The first half of the path a throw would take in still air with nothing in the way: points, each with the tilt of the disc there and how far along it is, 0 to 1. carry: how far away it first comes down, in metres. The end, where a disc fades, and the wind are left for the player to judge
export function arch(t, hole) {
  const s = release(t), all = [[...s.p, ...s.n, 0]], down = () => s.p[1] < hole.height(s.p[0], s.p[2]) + .1; let long = 0;
  for (let i = 1; i < 1700 && !down(); i++) { air(s, DISCS[t.disc], t.hand, [0, 0]); for (let k = 0; k < 3; k++) s.p[k] += s.v[k] * STEP; if (i % 5 === 0 || down()) { const b = all.at(-1); long += Math.hypot(s.p[0] - b[0], s.p[1] - b[1], s.p[2] - b[2]); all.push([...s.p, ...s.n, long]); } }
  const path = all.filter(p => p[6] <= long / 2).map(p => [...p.slice(0, 6), long ? p[6] / long * 2 : 0]); path.carry = Math.hypot(s.p[0], s.p[2]); return path;
}
