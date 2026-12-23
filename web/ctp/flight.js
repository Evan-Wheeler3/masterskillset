// How a disc flies. No graphics, and no randomness: the same throw on the same hole always lands in the same place.
// Metres and seconds. x is right, y is up, and the hole runs along -z.
export const FT = 3.28084, MPH = 2.23694, STEP = 1 / 120;

// speed: top release speed. turn: how hard it rolls right when fast. fade: how hard it hooks left as it slows.
export const DISCS = [
  { id: 'putter', name: 'Putter', note: 'Slow and straight', speed: 21.5, cd: .078, cl: .16, turn: .006, fade: .11, color: '#ffd23f' },
  { id: 'mid', name: 'Midrange', note: 'Holds the line you give it', speed: 24, cd: .068, cl: .15, turn: .0045, fade: .09, color: '#3fb8ff' },
  { id: 'fairway', name: 'Fairway driver', note: 'Drifts right, then comes back', speed: 26.5, cd: .058, cl: .13, turn: .007, fade: .15, color: '#ff5a36' },
  { id: 'driver', name: 'Distance driver', note: 'Longest, with a big hook', speed: 29, cd: .051, cl: .12, turn: .006, fade: .21, color: '#c86bff' },
];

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

function air(s, d, hand, wind) {
  const rel = [s.v[0] - wind[0], s.v[1], s.v[2] - wind[1]], V = Math.hypot(...rel); if (V < .01) { s.v[1] -= G * STEP; return; }
  const f = rel.map(k => k / V), a = Math.asin(Math.max(-1, Math.min(1, -dot(f, s.n)))), q = .5 * RHO * V * V * AREA;
  const up = unit(s.n.map((k, i) => k - dot(s.n, f) * f[i])), right = unit(cross(f, s.n));
  const lift = q * Math.max(-.9, Math.min(1.1, d.cl + 2 * a)) / MASS, drag = q * (d.cd + 1.5 * (a + .06) ** 2) / MASS;
  const roll = q * WIDTH * (-d.turn + d.fade * Math.max(-.15, Math.min(.5, a))) / (INERTIA * SPIN);
  for (let i = 0; i < 3; i++) { s.v[i] += (up[i] * lift - f[i] * drag - (i === 1 ? G : 0)) * STEP; s.n[i] -= hand * right[i] * roll * STEP; }
  s.n = unit(s.n);
}

function bounce(s, nx, nz, keep) {
  const k = s.v[0] * nx + s.v[2] * nz; if (k >= 0) return false;
  s.v[0] = (s.v[0] - 1.6 * k * nx) * keep; s.v[2] = (s.v[2] - 1.6 * k * nz) * keep; s.v[1] *= .5;
  s.n = unit([s.n[0] + nx * .35, s.n[1], s.n[2] + nz * .35]); return true;
}

// Advances one step. Calls hear(what, speed) for each thing it touches. Returns false once the disc is at rest.
export function step(s, t, hole, hear = () => {}) {
  if (s.done) return false;
  const speed = Math.hypot(...s.v); s.t += STEP;
  if (s.air) air(s, DISCS[t.disc], t.hand, windAt(t.air, hole.wind, s.t));
  else if (!s.drop) { const slow = Math.max(0, speed - 7.5 * STEP) / (speed || 1); s.v = s.v.map(k => k * slow); }
  else s.v[1] -= G * STEP;
  for (let i = 0; i < 3; i++) s.p[i] += s.v[i] * STEP;
  const [x, y, z] = s.p;

  for (const b of hole.near(x, z)) {
    const dx = x - b.x, dz = z - b.z, r = Math.hypot(dx, dz), h = y - b.y;
    if (h > b.h || h < 0) continue;
    if (r < b.r + .1 && s.air) { s.p[0] = b.x + dx / r * (b.r + .1); s.p[2] = b.z + dz / r * (b.r + .1); if (bounce(s, dx / r, dz / r, .38)) { s.tree = true; hear('tree', speed); } }
    const leaves = b.pine ? h > b.low && r < b.R * (1 - (h - b.low) / (b.h - b.low)) : b.v ? Math.hypot(r / b.R, (h - b.mid) / b.v) < 1 : Math.hypot(r, (h - b.mid) * 1.15) < b.R;
    if (leaves && s.air) { if (!s.leaf || s.t - s.leaf > .25) hear('leaves', speed); s.leaf = s.t; const k = Math.exp(-2.6 * STEP); s.v[0] *= k; s.v[2] *= k; s.v[1] *= k; }
  }

  const { x: bx, y: by, z: bz } = hole.pin, dx = x - bx, dz = z - bz, r = Math.hypot(dx, dz) || .001, h = y - by;
  if (s.air && r < .42 && h < 1.6 && h > 0) {
    const across = Math.abs(dx * s.v[2] - dz * s.v[0]) / (Math.hypot(s.v[0], s.v[2]) || 1);
    if (h > .72 && h < 1.36 && r < .3 && across < .24 && speed < 21) { s.done = s.ace = true; s.p = [bx + dx * .4, by + .74, bz + dz * .4]; s.v = [0, 0, 0]; s.n = [0, 1, 0]; hear('chains', speed); return false; }
    if ((h >= 1.36 || (h > .55 && h < .72) || across >= .24 || speed >= 21) && !s.clang && r < .34) { s.clang = true; bounce(s, dx / r, dz / r, .3); hear('metal', speed); }
    else if (h <= .55 && r < .13 && !s.clang) { s.clang = true; bounce(s, dx / r, dz / r, .3); hear('metal', speed); }
  }

  const g = hole.height(x, z);
  if (y <= g + .02) {
    if (hole.wet(x, z)) { s.done = s.ob = true; s.v = [0, 0, 0]; hear('splash', speed); return false; }
    const nx = hole.height(x - .3, z) - hole.height(x + .3, z), nz = hole.height(x, z - .3) - hole.height(x, z + .3), n = unit([nx, .6, nz]);
    s.p[1] = g + .02;
    const into = dot(s.v, n);
    if (s.air && into < -.9) { const k = s.touched ? .5 : .66; s.v = s.v.map((q, i) => (q - into * n[i]) * k - into * n[i] * .28); s.n = unit(s.n.map((q, i) => q * .4 + n[i])); s.touched = (s.touched || 0) + 1; hear('ground', -into); if (s.touched > 3) s.air = false; }
    else { s.v = s.v.map((q, i) => q - into * n[i]); s.n = n; if (s.air) hear('slide', speed); s.air = false; }
  } else if (!s.air) s.p[1] = g + .02;
  if ((!s.air && Math.hypot(...s.v) < .35) || s.t > 14) { s.done = true; s.ob = hole.out(x, z); s.v = [0, 0, 0]; return false; }
  return true;
}

export function outcome(s, hole) {
  return { ob: !!s.ob, ft: s.ace ? 0 : Math.max(.1, Math.hypot(s.p[0] - hole.pin.x, s.p[2] - hole.pin.z) - .1) * FT, ace: !!s.ace, tree: !!s.tree };
}
export function play(t, hole) { const s = release(t); while (step(s, t, hole)); return { ...outcome(s, hole), s }; }
