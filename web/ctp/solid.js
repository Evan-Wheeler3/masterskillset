// What a disc does when it touches something: the ground, a basket or, once it is down, a tree. No graphics and no randomness. The throw and the flight through the air are in flight.js
export const STEP = 1 / 120;

// How each kind of ground treats a disc, set so a throw runs about as far after landing as it did under the first rules. drag: how much the blades or leaves slow a flat slide. grip: how hard it grabs an edge or a sliding flat plate. up: how much of a landing bounces back. roll: how fast it stops a rolling disc. dig: how much it holds an edge that cuts in. rough: how uneven it is, so no two skips match
export const GROUND = [
  { name: 'grass', drag: 2.55, grip: 1.16, up: 0.3, roll: 0.15, dig: 0.3, rough: 0.09 }, { name: 'pavement', drag: 0.35, grip: 0.5, up: 0.5, roll: 0.05, dig: 0, rough: 0.02 }, { name: 'leaves', drag: 2.9, grip: 1.26, up: 0.17, roll: 0.27, dig: 0.4, rough: 0.15 }, { name: 'long grass', drag: 3.6, grip: 1.57, up: 0.12, roll: 0.45, dig: 0.5, rough: 0.13 },
  { name: 'dry grass', drag: 2.22, grip: 0.95, up: 0.36, roll: 0.114, dig: 0.26, rough: 0.08 }, { name: 'dirt', drag: 2.1, grip: 0.84, up: 0.38, roll: 0.09, dig: 0.25, rough: 0.06 }, { name: 'gravel', drag: 2.35, grip: 1.08, up: 0.32, roll: 0.21, dig: 0.3, rough: 0.18 }, { name: 'water', drag: 9, grip: 2, up: 0, roll: .5, dig: 1, rough: 0 },
];
// Weather changes only the ground. Snow is soft: skips die in it and rolls stop short. Rain makes it slick: skips stay low and slides run long
const soft = g => g.name === 'water' ? g : g.name === 'pavement' ? { ...g, grip: .5, up: .25, roll: .06 } : { ...g, drag: g.drag * 2 + 2, grip: g.grip * 1.45, up: g.up * .4, roll: g.roll * 2.2, dig: g.dig + .15, rough: g.rough * .7 }, slick = g => g.name === 'water' ? g : { ...g, drag: g.drag * .6, grip: g.grip * .66, up: g.up * .75, roll: g.roll * 1.15 };
const UNDER = { snow: GROUND.map(soft), rain: GROUND.map(slick) };
// The lie of each 15 cm of ground. It never changes, so the same throw still lands in the same place
const bump = (x, z, k) => { let h = Math.imul(Math.floor(x / .15), 374761393) ^ Math.imul(Math.floor(z / .15), 668265263) ^ Math.imul(k, 1274126177); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 2147483648 - 1; };

const MASS = .175, INERTIA = .00115, TURN = .0006, G = 9.81;
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = a => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

/* Touching things. In clean air a disc needs only the flight above. Near the ground, a tree or the basket it is a solid spinning plate: each touch is a push at the exact spot on the rim that touched, with grip,
   and the spin decides how it answers. Skips, cut rolls, flips and spit-outs all come out of that, none of them are special cases. L: how much it spins and about which line. n: which way its top faces */
const RIM = .0885, EDGE = .017, DISC = RIM + EDGE, FINE = 8, H = STEP / FINE;
const solid = (s, t) => { if (!s.L) { const w = -t.hand * (70 + 45 * t.power); s.L = s.n.map(k => k * w * INERTIA); } };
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
// Bark: a hard round wall
export const bark = (s, t, nx, nz) => { solid(s, t); return push(s, tip(s, [-nx, 0, -nz]), [nx, 0, nz], .34, .3); };

/* The basket. The steel is solid: pole, tray, band. The chains are not: they are a hanging curtain with weight. They soak up speed for as long as a disc is among them, sag inward from outside, and hold a disc in from inside.
   So a soft putt drops, a firm one in the middle sticks, one near the side spits out, and one thrown too hard cuts through */
const POLE = .026, TRAY = .335, LIP = .828, FLOOR = .642, BAND = .275, TOP = 1.468, CHAIN = [.8, 1.375];
const drape = h => .036 + .212 * Math.sqrt(clamp01((h - .79) / .57)), clamp01 = x => Math.max(0, Math.min(1, x));
function basket(s, t, pin, hear) {
  const dx = s.p[0] - pin.x, dz = s.p[2] - pin.z, r = Math.hypot(dx, dz) || 1e-4, h = s.p[1] - pin.y; if (r > TRAY + DISC || h > TOP + DISC || h < -.2) return;
  const N = [dx / r, 0, dz / r], In = [-N[0], 0, -N[2]], speed = Math.hypot(...s.v), up = [0, 1, 0], thin = (s.n[0] * N[0] + s.n[2] * N[2]), side = Math.sqrt(1 - Math.min(1, thin * thin)) * RIM + EDGE, tall = Math.sqrt(Math.max(0, 1 - s.n[1] * s.n[1])) * RIM + EDGE;   // how far it reaches sideways and up
  const clang = j => { if (j * 6 > .35) { s.clang = true; if (s.t - (s.rang || -1) > .06) { s.rang = s.t; hear('metal', Math.min(speed, j / MASS)); } } };
  if (h < TOP && r < POLE + side) { const j = push(s, tip(s, In), N, h > .78 && h < 1.36 ? .1 : .35, h > .78 && h < 1.36 ? .06 : .25); s.p[0] = pin.x + N[0] * (POLE + side); s.p[2] = pin.z + N[2] * (POLE + side); clang(j); }
  // in the tray: a floor and a wall. A disc that flips up over the rim is out again, and not caught
  if (s.tray && r > TRAY - side && h >= LIP + tall) { s.tray = 0; s.ace = s.sat = false; }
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
const CATCH = 160, HOLD = 1500;   // how hard they slow a disc and hold it in. Set so they catch about as often as the first rules did

// Turns the disc to face n, and its spin with it
export const tilted = (s, n) => { const was = s.n; s.n = unit(n); if (s.L) { const k = dot(s.L, was); for (let i = 0; i < 3; i++) s.L[i] += (s.n[i] - was[i]) * k; } };

// Advances one step. Calls hear(what, speed, ground) for each thing it touches. Returns false once the disc is at rest. air: it has not settled on the ground yet. roll: it is up on its edge
// air: moves it through the air for a moment. woods: what trees do to it
export function step(s, t, hole, hear, air, woods) {
  if (s.done) return false;
  const speed = Math.hypot(...s.v), was = [...s.p], pin = hole.pin; s.t += STEP;
  const move = dt => { for (let i = 0; i < 3; i++) s.p[i] += s.v[i] * dt; }, blow = () => { const n = s.n, w = s.L && spinOf(s); air(s.roll ? .3 : 1, s.L ? w > 0 ? -1 : 1 : t.hand, s.L && Math.max(30, Math.abs(w))); if (s.L) { const m = s.n; s.n = n; tilted(s, m); } };
  const by = Math.hypot(s.p[0] - pin.x, s.p[2] - pin.z) < TRAY + DISC + speed * STEP + .02 && s.p[1] - pin.y < TOP + .4, g0 = hole.height(s.p[0], s.p[2]), low = s.p[1] - g0 < DISC + .04 + Math.max(0, -s.v[1]) * STEP * 1.5 + speed * STEP * .3;
  blow(); if (!by && !low) { if (s.L) swing(s, STEP); move(STEP); }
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
  const [x, , z] = s.p; woods(was, speed);
  const g = hole.height(s.p[0], s.p[2]); if (s.p[1] < g + EDGE) { s.p[1] = g + EDGE; if (!s.L) solid(s, t); }
  if (s.t > 24) { s.done = true; s.n = [0, s.n[1] < 0 ? -1 : 1, 0]; s.ob = hole.out(x, z); s.v = [0, 0, 0]; return false; }
  return true;
}

