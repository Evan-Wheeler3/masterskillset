// How a disc flies. No graphics, and no randomness: the same throw on the same hole always lands in the same place.
// Metres and seconds. x is right, y is up, and the hole runs along -z. Taken from Daily CTP, with throws from anywhere, putts and a full bag added.
import { rng } from './hole.js';
import { touch, trunk } from './stand.js';

export const FT = 3.28084, MPH = 2.23694, STEP = 1 / 120;

// Flight numbers, the four on every real disc. Speed: how fast it must be thrown. Glide: how long it stays up. Turn: how far it drifts right while fast, more when below 0. Fade: how hard it hooks left as it slows.
// These become the numbers the air uses. speed: top release speed. cd, cl: drag and lift. turn, fade: how hard the air rolls it each way
const flies = ([s, g, t, f]) => { const n = (x, d) => +x.toFixed(d), v = 20.4 + .74 * s; return { speed: n(v, 2), cd: n(.049 + .045 * Math.exp(-s / 5.5), 4), cl: n(.055 + .017 * g, 4), turn: n((.003 - .0018 * t) * (27 / v) ** 2, 5), fade: n(.05 + .055 * f, 4) }; };
const disc = (name, numbers, color, look, art) => ({ name, kind: numbers[0] < 4 ? 'Putter' : numbers[0] < 7 ? 'Midrange' : numbers[0] < 10 ? 'Fairway' : 'Distance', numbers, color, look, art, ...flies(numbers) });
// name: what its stamp says. look: plastic, swirl, foil, and how metallic the foil is. art: the stamp's picture in disc.js. A saved bag holds places in this list, so add new discs at the end
export const DISCS = [
  disc('Front Porch', [2, 3, 0, 1], '#ffd23f', ['#b98307', '#d9b04a', '#10141d', .3], 12),
  disc('Church Bell', [3, 3, 0, 2], '#f3f0e6', ['#8f8a78', '#d8d4c4', '#7a1420'], 13),
  disc('Cast Iron', [3, 2, 0, 3], '#8b98a8', ['#1c232c', '#4a5a6c', '#ffb866'], 14),
  disc('Sunday Pond', [5, 5, -1, 1], '#3fb8ff', ['#0a3f74', '#2f86b8', '#f1f3f6'], 0),
  disc('Old Fencepost', [5, 4, 0, 3], '#e0a050', ['#6b3d10', '#c98a3c', '#1b120a', .3], 4),
  disc('Barn Swallow', [6, 5, -2, 1], '#f7e06a', ['#c08a06', '#f0cf50', '#12305c'], 5),
  disc('Misty Overlook', [7, 5, 0, 2], '#7fe0a0', ['#0d4a34', '#4fb58a', '#f4e3b0'], 1),
  disc('Porch Light', [7, 6, -2, 1], '#ffb038', ['#a84a04', '#f0a030', '#fff3cf'], 6),
  disc('Forked Trail', [8, 5, -1, 2], '#56d08c', ['#0b3d24', '#2f9a4f', '#e9f0e4'], 7),
  disc('Red Clay', [9, 4, 0, 3], '#ff7a4a', ['#7a2208', '#c4582c', '#f3d6b8'], 8),
  disc('Lightning Bug', [9, 5, -3, 1], '#d6f04a', ['#5c7a06', '#c8e63c', '#16220a', .3], 9),
  disc('Night Train', [11, 5, -1, 3], '#8fa8ff', ['#0c1a52', '#3e5cc0', '#dfe8ff'], 10),
  disc('Hot Chicken', [12, 6, -3, 2], '#ff5a36', ['#9c1206', '#f0480c', '#ffd98a'], 11),
  disc('Twister Season', [12, 5, -1, 3], '#c86bff', ['#35125f', '#a8347f', '#b9f3e6'], 3),
  disc('Falling Star', [13, 5, -1, 3], '#ff78c8', ['#8a1458', '#f0609c', '#ffe9b8'], 2),
];
export const BAG = [0, 2, 3, 5, 6, 8, 9, 10, 13], ROOM = 10;   // the bag you start with, and how many discs a bag holds

// How each kind of ground treats a disc. drag: how much the blades or leaves slow a flat slide. grip: how hard it grabs an edge or a sliding flat plate. up: how much of a landing bounces back. roll: how fast it stops a rolling disc. dig: how much it holds an edge that cuts in. rough: how uneven it is, so no two skips match
export const GROUND = [
  { name: 'grass', drag: .55, grip: .66, up: .3, roll: .05, dig: .1, rough: .09 }, { name: 'pavement', drag: 0, grip: .36, up: .5, roll: .024, dig: 0, rough: .02 }, { name: 'leaves', drag: .9, grip: .72, up: .17, roll: .09, dig: .2, rough: .15 }, { name: 'long grass', drag: 1.6, grip: .9, up: .12, roll: .15, dig: .3, rough: .13 },
  { name: 'dry grass', drag: .22, grip: .54, up: .36, roll: .038, dig: .06, rough: .08 }, { name: 'dirt', drag: .1, grip: .48, up: .38, roll: .03, dig: .05, rough: .06 }, { name: 'gravel', drag: .35, grip: .62, up: .32, roll: .07, dig: .1, rough: .18 }, { name: 'water', drag: 9, grip: 2, up: 0, roll: .5, dig: 1, rough: 0 },
];
// Weather changes only the ground. Snow is soft: skips die in it and rolls stop short. Rain makes it slick: skips stay low and slides run long
const soft = g => g.name === 'water' ? g : g.name === 'pavement' ? { ...g, grip: .5, up: .25, roll: .06 } : { ...g, drag: g.drag * 2 + .4, grip: g.grip * 1.35, up: g.up * .45, roll: g.roll * 2.2, dig: g.dig + .15, rough: g.rough * .7 }, slick = g => g.name === 'water' ? g : { ...g, drag: g.drag * .6, grip: g.grip * .66, up: g.up * .75, roll: g.roll * 1.15 };
const UNDER = { snow: GROUND.map(soft), rain: GROUND.map(slick) };
// The lie of each 15 cm of ground. It never changes, so the same throw still lands in the same place
const bump = (x, z, k) => { let h = Math.imul(Math.floor(x / .15), 374761393) ^ Math.imul(Math.floor(z / .15), 668265263) ^ Math.imul(k, 1274126177); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 2147483648 - 1; };

const AREA = .035, WIDTH = .211, MASS = .175, INERTIA = .00115, TURN = .0006, SPIN = 105, G = 9.81, RHO = 1.2;
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = a => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

// The other ways to throw. Each starts the disc at its own tilt, and the same air and ground do the rest: nothing about where they end up is scripted
// tilt: where the disc starts, by hand, and give: how far either way it can lean from there. loft: lowest, highest and where it starts. high: how far up it leaves the hand. pace: speed next to a flat throw. spin: turns, next to a flat throw
export const WAYS = {
  roll: { name: 'roller', tilt: 62, give: 22, loft: [0, 25, 4], high: 1.25, pace: .86, spin: 1 },
  tomahawk: { name: 'Tomahawk', hand: -1, tilt: -90, give: 40, loft: [5, 60, 28], high: 2, pace: .9, spin: .28 },
  thumber: { name: 'Thumber', hand: 1, tilt: 90, give: 40, loft: [5, 60, 28], high: 2, pace: .9, spin: .28 },
  grenade: { name: 'Grenade', hand: -1, tilt: 180, give: 40, loft: [30, 75, 55], high: 1.4, pace: .85, spin: .6 },
};
export const FLAT = { tilt: 0, give: 70, loft: [0, 30, 5], high: 1.25, pace: 1, spin: 1 }, wayOf = t => WAYS[t.way] || FLAT, baseOf = t => t.way === 'roll' ? WAYS.roll.tilt * t.hand : wayOf(t).tilt, highOf = t => t.putt ? 1.3 : wayOf(t).high;

// way: one of WAYS, or nothing for a flat throw
// throw: { disc, power 0-1, aim in degrees (0 is the way from the tee to the pin, right is +), tilt in degrees (right edge down is +), loft in degrees above level, hand 1 backhand or -1 forehand, putt: a soft push from standing }
// from: { x, z } where it is thrown from. The tee is 0, 0
export const PUTT = [3.2, 16.6], pace = t => t.putt ? PUTT[0] + (PUTT[1] - PUTT[0]) * t.power : DISCS[t.disc].speed * (.3 + .7 * t.power) * wayOf(t).pace;
export function release(t, from = { x: 0, z: 0 }, hole) {
  const aim = t.aim * Math.PI / 180, tilt = t.tilt * Math.PI / 180, loft = t.loft * Math.PI / 180, speed = pace(t), y = (hole ? hole.height(from.x, from.z) : 0) + highOf(t);
  const f = [Math.sin(aim) * Math.cos(loft), Math.sin(loft), -Math.cos(aim) * Math.cos(loft)], r = [Math.cos(aim), 0, Math.sin(aim)], u = cross(r, f);
  return { p: [from.x, y, from.z], v: f.map(k => k * speed), n: unit(u.map((k, i) => k * Math.cos(tilt) + r[i] * Math.sin(tilt) - f[i] * .02)), t: 0, air: true };
}

// The air on the disc for one moment, dt. spin: turns a second, in radians. A disc that turns slower is easier for the air to tip
function air(s, d, hand, wind, dt = STEP, spin = SPIN) {
  const rel = [s.v[0] - wind[0], s.v[1], s.v[2] - wind[1]], V = Math.hypot(...rel); if (V < .01) { s.v[1] -= G * dt; return; }
  const f = rel.map(k => k / V), a = Math.asin(Math.max(-1, Math.min(1, -dot(f, s.n)))), q = .5 * RHO * V * V * AREA;
  const up = unit(s.n.map((k, i) => k - dot(s.n, f) * f[i])), right = unit(cross(f, s.n));
  const lift = q * Math.max(-.9, Math.min(1.1, d.cl + 2 * a)) / MASS, drag = q * (d.cd + 1.5 * (a + .06) ** 2) / MASS;
  const settle = s.n[1] < 0 ? Math.max(.04, 1 + s.n[1] * 1.05) : 1;   // the twist dies away as a disc turns onto its back, so an overhead throw settles upside down
  const roll = settle * q * WIDTH * (-d.turn + d.fade * Math.max(-.15, Math.min(.5, a))) / (INERTIA * spin);
  for (let i = 0; i < 3; i++) { s.v[i] += (up[i] * lift - f[i] * drag - (i === 1 ? G : 0)) * dt; s.n[i] -= hand * right[i] * roll * dt; }
  s.n = unit(s.n);
}

/* Touching things. In clean air a disc needs only the flight above. Near the ground, a tree or the basket it is a solid spinning plate: each touch is a push at the exact spot on the rim that touched, with grip,
   and the spin decides how it answers. Skips, cut rolls, flips and spit-outs all come out of that, none of them are special cases. L: how much it spins and about which line. n: which way its top faces */
const RIM = .0885, EDGE = .017, DISC = RIM + EDGE, FINE = 8, H = STEP / FINE;
const solid = (s, t) => { if (!s.L) { const w = -t.hand * (t.putt ? 55 : (70 + 45 * t.power) * wayOf(t).spin); s.L = s.n.map(k => k * w * INERTIA); } };
const spun = s => { const k = dot(s.L, s.n), a = 1 / INERTIA - 1 / TURN; return s.L.map((q, i) => q / TURN + a * k * s.n[i]); };
export const spinOf = s => s.L ? dot(s.L, s.n) / INERTIA : 0;
// A touch at r from the middle of the disc, pushing along N. e: bounce. grip: friction. Returns how hard it pushed
// Written out in plain numbers because it runs thousands of times a throw
const IT = 1 / TURN, IX = 1 / INERTIA - 1 / TURN, IM = 1 / MASS;
function push(s, r, N, e, grip) {
  const [rx, ry, rz] = r, [Nx, Ny, Nz] = N, [nx, ny, nz] = s.n, L = s.L, v = s.v, k = (L[0] * nx + L[1] * ny + L[2] * nz) * IX, wx = L[0] * IT + k * nx, wy = L[1] * IT + k * ny, wz = L[2] * IT + k * nz;
  const ux = v[0] + wy * rz - wz * ry, uy = v[1] + wz * rx - wx * rz, uz = v[2] + wx * ry - wy * rx, un = ux * Nx + uy * Ny + uz * Nz; if (un >= 0) return 0;
  const free = (x, y, z) => { const cx = ry * z - rz * y, cy = rz * x - rx * z, cz = rx * y - ry * x, q = cx * nx + cy * ny + cz * nz; return IM + (cx * cx + cy * cy + cz * cz) * IT + q * q * IX; };   // how easily it moves when pushed there
  const j = -(1 + (un < -.45 ? e : 0)) * un / free(Nx, Ny, Nz), tx = ux - un * Nx, ty = uy - un * Ny, tz = uz - un * Nz, slip = Math.sqrt(tx * tx + ty * ty + tz * tz); let x = Nx * j, y = Ny * j, z = Nz * j;
  if (slip > 1e-4) { const a = -tx / slip, b = -ty / slip, c = -tz / slip, f = Math.min(grip * j, slip / free(a, b, c)); x += a * f; y += b * f; z += c * f; }
  v[0] += x * IM; v[1] += y * IM; v[2] += z * IM; L[0] += ry * z - rz * y; L[1] += rz * x - rx * z; L[2] += rx * y - ry * x; return j;
}
// Turns the disc for a moment. A plate that wobbles swings about the line of its spin
function swing(s, dt) {
  const L = s.L, [x, y, z] = s.n, l2 = L[0] * L[0] + L[1] * L[1] + L[2] * L[2]; if (l2 < 1e-14) return; const m = L[0] * x + L[1] * y + L[2] * z, wob = l2 - m * m; if (wob < l2 * 1e-9) return;
  const l = Math.sqrt(l2), a = l / TURN * dt, kx = L[0] / l, ky = L[1] / l, kz = L[2] / l, c = Math.cos(a), q = Math.sin(a), d = m / l * (1 - c); s.n = unit([x * c + (ky * z - kz * y) * q + kx * d, y * c + (kz * x - kx * z) * q + ky * d, z * c + (kx * y - ky * x) * q + kz * d]);
  const p = dot(L, s.n), calm = 1 - dt * 5; for (let i = 0; i < 3; i++) L[i] = s.n[i] * p + (L[i] - s.n[i] * p) * calm;   // the air calms a wobble
}
// The spot on the rim that is farthest along d, seen from the middle
const tip = (s, d) => { const k = dot(d, s.n), f = unit(d.map((q, i) => q - k * s.n[i])), side = k < 0 ? -1 : 1; return f.map((q, i) => q * RIM + d[i] * EDGE * (Math.abs(k) > .999 ? 0 : 1) + (Math.abs(k) > .999 ? s.n[i] * side * EDGE : 0)); };
// Six spots around the rim against a flat surface: N points out of it, and high is how far the middle of the disc is above it. Returns how hard it pressed
const RING = [0, 1, -1, 2, -2, 3].map(i => [Math.cos(i * Math.PI / 3), Math.sin(i * Math.PI / 3)]);
function plate(s, N, high, e, grip, lose = 0) {
  if (high > DISC) return 0; const k = dot(N, s.n), low = Math.abs(k) > .99999 ? unit(cross(s.n, [0, 0, 1])) : unit(N.map((q, i) => k * s.n[i] - q)), side = cross(s.n, low); let deep = 0, hard = 0;
  const flat = dot(low, N) * RIM, base = high - EDGE - .0015; for (const [c, q] of RING) { if (base + flat * c > 0) continue; const r = [(low[0] * c + side[0] * q) * RIM - N[0] * EDGE, (low[1] * c + side[1] * q) * RIM - N[1] * EDGE, (low[2] * c + side[2] * q) * RIM - N[2] * EDGE], gap = base + .0015 + flat * c; if (gap < -deep) deep = -gap; hard += push(s, r, N, e, grip); }
  if (deep > .001) for (let i = 0; i < 3; i++) s.p[i] += N[i] * (deep - .001) * .5;
  if (hard && lose) { const w = spun(s), l = Math.hypot(...w); if (l > .01) { const m = Math.min(1, lose * hard * DISC / (l * INERTIA)); for (let i = 0; i < 3; i++) s.L[i] *= 1 - m; } }
  return hard;
}
const bark = (s, t, nx, nz) => { solid(s, t); return push(s, tip(s, [-nx, 0, -nz]), [nx, 0, nz], .34, .3); };

/* The basket. The steel is solid: pole, tray, band. The chains are not: they are a hanging curtain with weight. They soak up speed for as long as a disc is among them, sag inward from outside, and hold a disc in from inside.
   So a soft putt drops, a firm one in the middle sticks, one near the side spits out, and one thrown too hard cuts through */
const POLE = .026, TRAY = .335, LIP = .828, FLOOR = .642, BAND = .275, TOP = 1.468, CHAIN = [.8, 1.375];
const drape = h => .036 + .212 * Math.sqrt(clamp01((h - .79) / .57)), clamp01 = x => Math.max(0, Math.min(1, x));
function basket(s, t, pin, hear) {
  const dx = s.p[0] - pin.x, dz = s.p[2] - pin.z, r = Math.hypot(dx, dz) || 1e-4, h = s.p[1] - pin.y; if (r > TRAY + DISC || h > TOP + DISC || h < -.2) return;
  const N = [dx / r, 0, dz / r], In = [-N[0], 0, -N[2]], speed = Math.hypot(...s.v), up = [0, 1, 0], thin = (s.n[0] * N[0] + s.n[2] * N[2]), side = Math.sqrt(1 - Math.min(1, thin * thin)) * RIM + EDGE, tall = Math.sqrt(Math.max(0, 1 - s.n[1] * s.n[1])) * RIM + EDGE;   // how far it reaches sideways and up
  const clang = j => { if (j * 6 > .35) { s.clang = true; if (s.t - (s.rang || -1) > .06) { s.rang = s.t; hear('metal', Math.min(speed, j / MASS)); } } };
  if (h < TOP && r < POLE + side) { const j = push(s, tip(s, In), N, h > .78 && h < 1.36 ? .1 : .35, h > .78 && h < 1.36 ? .06 : .25); s.p[0] = pin.x + N[0] * (POLE + side); s.p[2] = pin.z + N[2] * (POLE + side); clang(j); }
  // in the tray: a floor, a wall, and no way out
  if (s.tray || h < LIP && h > FLOOR - .02 && r < TRAY - side * .6 && s.v[1] < 0) {
    if (!s.tray) { s.tray = s.t; s.ace = true; } const j = plate(s, up, h - FLOOR, .15, .3, .1); if (j * 6 > .5 && !s.sat) { s.sat = true; hear('metal', speed); }
    if (r > TRAY - side && h < LIP + tall) { push(s, tip(s, N), In, .2, .25); s.p[0] = pin.x + N[0] * (TRAY - side); s.p[2] = pin.z + N[2] * (TRAY - side); }
    const k = Math.exp(-H * 3); for (let i = 0; i < 3; i++) { s.v[i] *= k; s.L[i] *= k; } if (s.t - s.tray > .25 && speed < .12 && Math.hypot(...spun(s)) < 4 || s.t - s.tray > 1.6) s.done = true; return;
  }
  // the rim of the tray: a wire that holds up whatever part of the disc is over it, so a disc can balance, tip in or tip out
  const off = Math.abs(r - TRAY), over = h - LIP;
  if (off < RIM && over < tall + .01 && over > -tall) { const q = [N[0] * (TRAY - r), 0, N[2] * (TRAY - r)], face = s.n[1] < 0 ? s.n.map(k => -k) : s.n, gap = face[1] > .2 ? over + (q[0] * face[0] + q[2] * face[2]) / face[1] : 9; if (gap < EDGE && gap > -.045) { q[1] = -over; const j = push(s, q, face, .3, .3); s.p[1] += Math.max(0, EDGE - gap - .001) * .4; clang(j); if (j) return; } }
  if (h > FLOOR - .03 - tall * .5 && h < LIP - .004 && r > TRAY - .06 && r < TRAY + side) { const j = push(s, tip(s, In), N, .3, .3); s.p[0] = pin.x + N[0] * (TRAY + side); s.p[2] = pin.z + N[2] * (TRAY + side); clang(j); }   // the outside of the cage
  if (h > .5 && h < FLOOR - .01 && r < TRAY && s.v[1] > 0 && h + tall > FLOOR - .02) clang(push(s, [0, EDGE, 0], [0, -1, 0], .25, .3));   // the underside
  // the band above the chains
  if (h > 1.38 - tall && h < TOP && Math.abs(r - BAND) < side) { const out = r > BAND || s.in === false, d = out ? N : In, j = push(s, tip(s, out ? In : N), d, .3, .3); if (j) { const w = out ? BAND + side : BAND - side; s.p[0] = pin.x + N[0] * w; s.p[2] = pin.z + N[2] * w; } clang(j); }
  if (h >= TOP - .02 && r < BAND + RIM && s.v[1] < 0) { clang(plate(s, unit([N[0] * .12, 1, N[2] * .12]), h - TOP, .3, .22)); return; }
  // the chains
  const R = drape(h), reach = r - side; if (h > CHAIN[0] && h < CHAIN[1] && reach < R) {
    if (!s.rattle) { s.rattle = true; s.in = false; s.chain = [s.v[0], s.v[2], s.t]; hear('chains', speed); } if (r < R - .01) s.in = true; else if (r > R + side * .75) s.in = false;
    const full = clamp01((R - reach) / (side + R * .6)), k = Math.exp(-H * CATCH * full), m = Math.exp(-H * CATCH * .35 * full), back = s.v[0] * N[0] + s.v[2] * N[2]; s.v[0] *= k; s.v[2] *= k; if (s.v[1] < 0) s.v[1] *= Math.exp(-H * 5 * full); else s.v[1] *= m; { const w = dot(s.L, s.n), c = Math.exp(-H * 40 * full), e = Math.exp(-H * 4 * full); for (let i = 0; i < 3; i++) s.L[i] = s.n[i] * w * e + (s.L[i] - s.n[i] * w) * c; }   // the links wrap it, so it stops tumbling before it stops spinning
    if (s.in && r + side > R) { const pull = HOLD * Math.min(.14, r + side - R) + (back > 0 ? back * 14 : 0); s.v[0] -= N[0] * pull * H; s.v[2] -= N[2] * pull * H; }   // they swing back and hold it
    else if (!s.in && back < 0) { const give = 26 * full; s.v[0] += N[0] * give * H; s.v[2] += N[2] * give * H; }
  }
}
const CATCH = 30, HOLD = 260;

// Turns the disc to face n, and its spin with it
const tilted = (s, n) => { const was = s.n; s.n = unit(n); if (s.L) { const k = dot(s.L, was); for (let i = 0; i < 3; i++) s.L[i] += (s.n[i] - was[i]) * k; } };

// Real trees: the trunk is round and solid, branches clip the disc, which turns it a little and costs speed, and leaves slow it, more where they are thick. It cuts through what it can: only the trunk stops it
const LEAF = [0, .9, 2.1, 2.1];
function woods(s, th, was, wood, speed, hear) {
  let [x, y, z] = s.p, thick = 0;
  for (const t of wood.near(x, z)) {
    const b = trunk(t, y); if (b) {   // checked along the whole step, so a fast disc never passes through
      const vx = x - was[0], vz = z - was[2], l = Math.hypot(vx, vz) || 1e-6, ax = was[0] - b[0], az = was[2] - b[1], along = -(ax * vx + az * vz) / l, miss2 = ax * ax + az * az - along * along, wall = b[2] + DISC;
      if (miss2 < wall * wall) {
        const e = Math.max(0, along - Math.sqrt(wall * wall - miss2)); if (e <= l && along > 0) {   // where the rim first touches the bark
          const dx = ax + vx / l * e, dz = az + vz / l * e, r = Math.hypot(dx, dz) || .001; x = s.p[0] = b[0] + dx / r * wall; z = s.p[2] = b[1] + dz / r * wall; if (bark(s, th, dx / r, dz / r)) { s.tree = true; hear('tree', speed); }
        }
      }
    }
    if (!s.air) continue; const c = touch(t, x, y, z); if (c > thick) thick = c;
    if (c === 3) { const spot = t.id * 4096 + Math.floor((x - t.x) / t.sx * 2) * 97 + Math.floor((y - t.y) / t.sy * 2) * 31 + Math.floor((z - t.z) / t.sx * 2) * 7; if (spot !== s.twig) { s.twig = spot; const a = rng(spot >>> 0)(); if (a < .45 && s.t - (s.clip || -1) > .08) { const g = (a / .45 - .5) * .7, k = .66 + a * .3, [vx, , vz] = s.v; s.v[0] = (vx - vz * g) * k; s.v[2] = (vz + vx * g) * k; s.v[1] = s.v[1] * k - .4; tilted(s, [s.n[0] - vz / 60 * g, s.n[1], s.n[2] + vx / 60 * g]); s.clip = s.t; s.tree = true; hear('tree', speed * .6); } } }   // not every branch in a clump is in the way
  }
  if (thick) { if (!s.leaf || s.t - s.leaf > .25) hear('leaves', speed); s.leaf = s.t; const k = Math.exp(-LEAF[thick] * STEP); s.v[0] *= k; s.v[2] *= k; s.v[1] *= Math.sqrt(k); }
}

// Advances one step. Calls hear(what, speed, ground) for each thing it touches. Returns false once the disc is at rest. air: it has not settled on the ground yet. roll: it is up on its edge
export function step(s, t, hole, hear = () => {}) {
  if (s.done) return false;
  const speed = Math.hypot(...s.v), was = [...s.p], d = DISCS[t.disc], pin = hole.pin; s.t += STEP;
  const move = dt => { for (let i = 0; i < 3; i++) s.p[i] += s.v[i] * dt; }, blow = dt => { const n = s.n, w = s.L && spinOf(s); air(s, d, s.L ? w > 0 ? -1 : 1 : t.hand, s.roll ? hole.wind.map(k => k * .3) : hole.wind, dt, s.L ? Math.max(30, Math.abs(w)) : SPIN * wayOf(t).spin); if (s.L) { const m = s.n; s.n = n; tilted(s, m); } };
  const by = Math.hypot(s.p[0] - pin.x, s.p[2] - pin.z) < TRAY + DISC + speed * STEP + .02 && s.p[1] - pin.y < TOP + .4, g0 = hole.height(s.p[0], s.p[2]), low = s.p[1] - g0 < DISC + .04 + Math.max(0, -s.v[1]) * STEP * 1.5 + speed * STEP * .3;
  blow(STEP); if (!by && !low) { if (s.L) swing(s, STEP); move(STEP); }
  else {
    solid(s, t); const on = (UNDER[hole.sky] || GROUND)[hole.surface?.(s.p[0], s.p[2]) || 0], fast = clamp01(speed / 6), k0 = on.rough * (s.air ? .55 : .16) * fast, hx = (hole.height(s.p[0] - .3, s.p[2]) - hole.height(s.p[0] + .3, s.p[2])) / .6, hz = (hole.height(s.p[0], s.p[2] - .3) - hole.height(s.p[0], s.p[2] + .3)) / .6, x0 = s.p[0], z0 = s.p[2];
    const N = unit([hx + bump(x0, z0, 1) * k0, 1, hz + bump(x0, z0, 2) * k0]), e = on.up * (1 + bump(x0, z0, 4) * .3 * fast) * (s.air ? 1 : .6), v0 = dot(s.v, N); let hard = 0;
    for (let i = 0; i < FINE && !s.done; i++) {
      swing(s, H); move(H); if (by) basket(s, t, pin, hear);
      if (low && !s.tray) { const high = (s.p[1] - g0 + hx * (s.p[0] - x0) + hz * (s.p[2] - z0)) * N[1], edge = 1 - Math.abs(dot(s.n, N)), j = plate(s, N, high, e, on.grip, on.roll * (1 + Math.max(0, s.t - 11) * .5)); if (j) { const k = Math.max(0, 1 - on.dig * edge * j / MASS / Math.max(1.5, speed)) * Math.exp(-on.drag * (1 - edge) * H); s.v[0] *= k; s.v[2] *= k; } hard += j; }   // an edge that cuts in is held by the ground
    }
    if (hard) {
      if (hole.wet(s.p[0], s.p[2])) { s.done = s.ob = true; s.v = [0, 0, 0]; hear('splash', speed); return false; }
      if (hard / MASS > .7 && s.t - (s.thud ?? -1) > .07) { s.thud = s.t; hear('ground', Math.min(9, hard / MASS), on); } s.touched = (s.touched || 0) + 1; if (s.air && (s.held = (s.held || 0) + 1) > 9) { s.air = false; hear('slide', speed, on); }
    } else if (s.air) s.held = 0;
    const lean = dot(s.n, N); s.roll = !!hard && Math.abs(lean) < .75;
    if (hard && !s.tray && !s.done) { const v = Math.hypot(...s.v), w = Math.hypot(...spun(s)); if (Math.abs(lean) > .985 && v < .22 && v0 > -.4) { s.still = (s.still || 0) + 1; if (s.still > 6 || w < 1) { s.done = true; s.n = lean < 0 ? N.map(q => -q) : N; } } else s.still = v + w * .1 < .12 ? (s.still || 0) + 1 : 0; if (s.still > 40) s.done = true; }
  }
  if (s.done) { if (!s.ace) s.ob = hole.out(s.p[0], s.p[2]); s.v = [0, 0, 0]; return false; }
  const [x, y, z] = s.p;
  if (hole.wood) woods(s, t, was, hole.wood, speed, hear);
  else for (const b of hole.near(x, z)) {
    const dx = x - b.x, dz = z - b.z, r = Math.hypot(dx, dz), h = y - b.y; if (h > b.h || h < 0) continue;
    if (r < b.r + DISC) { s.p[0] = b.x + dx / r * (b.r + DISC); s.p[2] = b.z + dz / r * (b.r + DISC); if (bark(s, t, dx / r, dz / r)) { s.tree = true; hear('tree', speed); } }
    const leaves = b.pine ? h > b.low && r < b.R * (1 - (h - b.low) / (b.h - b.low)) : b.v ? Math.hypot(r / b.R, (h - b.mid) / b.v) < 1 : Math.hypot(r, (h - b.mid) * 1.15) < b.R;
    if (leaves && s.air) { if (!s.leaf || s.t - s.leaf > .25) hear('leaves', speed); s.leaf = s.t; const k = Math.exp(-2.6 * STEP); s.v[0] *= k; s.v[2] *= k; s.v[1] *= k; }
  }
  const g = hole.height(s.p[0], s.p[2]); if (s.p[1] < g + EDGE) { s.p[1] = g + EDGE; if (!s.L) solid(s, t); }
  if (s.t > 24) { s.done = true; s.n = [0, s.n[1] < 0 ? -1 : 1, 0]; s.ob = hole.out(x, z); s.v = [0, 0, 0]; return false; }
  return true;
}

// The whole throw at once. last: where it was last in bounds, for the drop after going out
export function play(t, hole, from) {
  const s = release(t, from, hole); let last = [s.p[0], s.p[2]]; while (step(s, t, hole)) if (!hole.out(s.p[0], s.p[2])) last = [s.p[0], s.p[2]];
  return { s, last, ob: !!s.ob, in: !!s.ace, tree: !!s.tree, metal: !!(s.clang || s.rattle), far: Math.hypot(s.p[0] - hole.pin.x, s.p[2] - hole.pin.z) };
}

// The way to face to putt x metres to the right of the pole. MIDDLE is the height of the middle of the chains
export const MIDDLE = .92;
export function toDot(hole, from, x) { const dx = hole.pin.x - from.x, dz = hole.pin.z - from.z, d = Math.hypot(dx, dz) || 1, px = hole.pin.x - dz / d * x, pz = hole.pin.z + dx / d * x; return Math.atan2(px - from.x, -(pz - from.z)) * 180 / Math.PI; }
// The power that brings a putt to the height of the chains by the time it has gone as far as the basket is, and how much either side still carries into the chains
export function putting(t, hole, from, y = MIDDLE) {
  const d = Math.hypot(hole.pin.x - from.x, hole.pin.z - from.z), far = { ...hole, pin: { x: 1e4, y: 0, z: 1e4 }, near: () => [], wood: null }, high = power => { const u = { ...t, power }, s = release(u, from, hole); let on = true, h = s.p[1]; while (on && Math.hypot(s.p[0] - from.x, s.p[2] - from.z) < d) { h = s.p[1]; on = step(s, u, far) && s.air; } return on ? h - hole.pin.y : -9; };
  const all = []; let best = 0; for (let i = 0; i < 99; i++) { all.push(high(.02 + i * .01)); if (Math.abs(all[i] - y) < Math.abs(all[best] - y)) best = i; }
  const good = i => all[i] > .62 && all[i] < 1.24; let a = 0, b = 0; if (good(best)) { while (good(best - a - 1)) a++; while (good(best + b + 1)) b++; } return { power: .02 + best * .01, room: Math.min(a, b) * .01 + .005 };
}
// The height a putt starts at before you change it: a little up, plus the slope to the basket
export const rise = (hole, from) => Math.max(3, Math.min(28, Math.round(9 + Math.atan2(hole.pin.y - hole.height(from.x, from.z), Math.hypot(hole.pin.x - from.x, hole.pin.z - from.z)) * 180 / Math.PI)));
// A putt pulled back dx, dy pixels, where reach is a full pull, d metres from the basket. x: metres right of the pole it points at. Pulling left points right, as a slingshot does
export function pulled(dx, dy, reach, d) { const p = Math.max(0, Math.min(1, (dy - 12) / reach)); return { power: p, x: p ? -Math.max(-1.2, Math.min(1.2, dx / Math.max(dy, 50))) * (.55 + d * .12) : 0 }; }
// The first half of the path (two thirds for a putt) a throw would take in still air with nothing in the way: points, with the tilt of the disc at each. carry: how far away it comes down, or for a roller, where it stops. The end, where a disc fades, is left for you to judge
export function arch(t, hole, from) {
  const still = { ...hole, wind: [0, 0], near: () => [], wood: null, pin: { x: 1e4, y: 0, z: 1e4 } }, s = release(t, from, hole), all = [[...s.p, ...s.n, 0]]; let long = 0, land = 0;
  for (let i = 1, on = true; on && i < 2400; i++) { on = step(s, t, still) && (s.air || t.way === 'roll'); if (on && i % (t.putt ? 2 : 5) === 0) { const b = all.at(-1); long += Math.hypot(s.p[0] - b[0], s.p[1] - b[1], s.p[2] - b[2]); all.push([...s.p, ...s.n, long]); if (s.L && !land) land = long; } }
  const part = t.putt ? 2 / 3 : 1 / 2, shown = t.way === 'roll' && land ? land / part : long, path = all.filter(p => p[6] <= shown * part).map(p => [...p.slice(0, 6), shown ? p[6] / shown / part * (t.way === 'roll' ? .75 : 1) : 0]); path.carry = Math.hypot(all.at(-1)[0] - all[0][0], all.at(-1)[2] - all[0][2]); return path;
}
