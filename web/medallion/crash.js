// What happens when cars touch: boxes that push, spin, slide and dent. No graphics.
// A body is { x, z, a, vx, vz, w, long, wide, mass, dent }. a = 0 faces +z and grows towards +x; long and wide are half sizes; dent is how crushed each side is, 0 to 1: front, back, left, right. at is where along that side, -1 to 1
const MAX = Math.max, MIN = Math.min, dir = a => [Math.sin(a), Math.cos(a)];
export const SIZE = [{ long: 2.4, wide: .9, mass: 1450 }, { long: 2.69, wide: .98, mass: 1850 }, { long: 2.6, wide: 1.0, mass: 2300 }];
const corners = b => { const [s, c] = dir(b.a), out = []; for (const f of [1, -1]) for (const r of [1, -1]) out.push([b.x + s * f * b.long + c * r * b.wide, b.z + c * f * b.long - s * r * b.wide]); return out; };
const inside = (b, [x, z]) => { const [s, c] = dir(b.a), dx = x - b.x, dz = z - b.z; return Math.abs(dx * s + dz * c) <= b.long + .02 && Math.abs(dx * c - dz * s) <= b.wide + .02; };
// Do two boxes overlap? Then: which way to push a, how deep, and where they touch
export function touch(a, b) {
  const dx = a.x - b.x, dz = a.z - b.z; if (dx * dx + dz * dz > (a.long + b.long + .6) ** 2) return null; let deep = 1e9, nx = 0, nz = 0;
  for (const q of [a, b]) { const [s, c] = dir(q.a); for (const [ux, uz] of [[s, c], [c, -s]]) { let r = 0; for (const p of [a, b]) { const [ps, pc] = dir(p.a); r += p.long * Math.abs(ps * ux + pc * uz) + p.wide * Math.abs(pc * ux - ps * uz); } const d = dx * ux + dz * uz, o = r - Math.abs(d); if (o <= 0) return null; if (o < deep) { deep = o; const g = d < 0 ? -1 : 1; nx = ux * g; nz = uz * g; } } }
  const hit = [...corners(a).filter(p => inside(b, p)), ...corners(b).filter(p => inside(a, p))]; let x = 0, z = 0; if (hit.length) for (const p of hit) { x += p[0] / hit.length; z += p[1] / hit.length; } else { x = (a.x + b.x) / 2; z = (a.z + b.z) / 2; } return { nx, nz, deep, x, z };
}
// The blow. Returns how fast they came together
export function strike(a, b, t) {
  const A = [t.x - a.x, t.z - a.z], B = [t.x - b.x, t.z - b.z], vx = a.vx + a.w * A[1] - b.vx - b.w * B[1], vz = a.vz - a.w * A[0] - b.vz + b.w * B[0], into = -(vx * t.nx + vz * t.nz), share = b.mass / (a.mass + b.mass);
  a.x += t.nx * t.deep * share; a.z += t.nz * t.deep * share; b.x -= t.nx * t.deep * (1 - share); b.z -= t.nz * t.deep * (1 - share); if (into <= 0) return 0;
  const Ia = a.mass * (a.long ** 2 + a.wide ** 2) / 3, Ib = b.mass * (b.long ** 2 + b.wide ** 2) / 3, turn = (r, x, z) => r[1] * x - r[0] * z, soft = (x, z) => 1 / a.mass + 1 / b.mass + turn(A, x, z) ** 2 / Ia + turn(B, x, z) ** 2 / Ib;
  const push = (x, z, j) => { a.vx += x * j / a.mass; a.vz += z * j / a.mass; a.w += turn(A, x, z) * j / Ia; b.vx -= x * j / b.mass; b.vz -= z * j / b.mass; b.w -= turn(B, x, z) * j / Ib; };
  const j = into * 1.12 / soft(t.nx, t.nz), tx = -t.nz, tz = t.nx, slip = vx * tx + vz * tz, f = MAX(-.4 * j, MIN(.4 * j, -slip / soft(tx, tz))); push(t.nx, t.nz, j); push(tx, tz, f); const cap = 3.2; a.w = MAX(-cap, MIN(cap, a.w)); b.w = MAX(-cap, MIN(cap, b.w)); return into;
}
// Crush the side that was hit. Parking taps leave nothing, 30 mph leaves a wreck
export function dent(b, x, z, into) { const k = MAX(0, into - 1.4) * .05; if (!k) return; const [s, c] = dir(b.a), dx = x - b.x, dz = z - b.z, f = (dx * s + dz * c) / b.long, r = (dx * c - dz * s) / b.wide; b.dent ||= [0, 0, 0, 0]; b.at ||= [0, 0, 0, 0]; const put = (i, k, at) => { const was = b.dent[i]; b.at[i] = (b.at[i] * was + MAX(-1, MIN(1, at)) * k) / (was + k); b.dent[i] = MIN(1, was + k); }, n = Math.abs(f) > .8 ? (f > 0 ? 0 : 1) : r > 0 ? 2 : 3; put(n, k, n < 2 ? r : f); if (Math.abs(f) > .6 && Math.abs(r) > .6) { const m = n < 2 ? (r > 0 ? 2 : 3) : f > 0 ? 0 : 1; put(m, k * .35, m < 2 ? r : f); } }
// A car nobody is steering slides to a stop. Returns true while it still moves
export function slide(b, dt) { b.x += b.vx * dt; b.z += b.vz * dt; b.a += b.w * dt; const v = Math.hypot(b.vx, b.vz), [s, c] = dir(b.a), along = Math.abs(b.vx * s + b.vz * c) / (v || 1), k = MAX(0, v - (8.5 - 4.5 * along) * dt) / (v || 1); b.vx *= k; b.vz *= k; b.w *= Math.exp(-2.6 * dt); if (v < .6) b.w *= Math.exp(-9 * dt); return v > .15 || Math.abs(b.w) > .04; }
