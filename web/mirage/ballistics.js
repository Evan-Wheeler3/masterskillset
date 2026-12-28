// Bullets fall, slow down and drift. Everything that flies uses this one rule.
const G = 9.81;
/** Move a bullet on by dt seconds. s = {x,y,z, vx,vy,vz}. */
export function step(s, dt, drag, wind) { const rx = s.vx - wind.x, ry = s.vy, rz = s.vz - wind.z, k = drag * Math.sqrt(rx * rx + ry * ry + rz * rz); s.vx -= k * rx * dt; s.vy -= (k * ry + G) * dt; s.vz -= k * rz * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; return s; }
const still = { x: 0, z: 0 };
/** Where the bullet is after travelling `range` metres, and how long that took. */
export function fly(o, d, v, drag, wind, range) { const s = { x: o.x, y: o.y, z: o.z, vx: d.x * v, vy: d.y * v, vz: d.z * v }; let t = 0; const r2 = range * range; for (let i = 0; i < 900; i++) { const dt = Math.min(.01, Math.max(.0008, (range - Math.hypot(s.x - o.x, s.y - o.y, s.z - o.z)) / v * .6)); step(s, dt, drag, wind); t += dt; if ((s.x - o.x) ** 2 + (s.y - o.y) ** 2 + (s.z - o.z) ** 2 >= r2) break; } s.t = t; return s; }
const memo = new Map();
/** How far above the line of sight the barrel must point to hit at `zero` metres, in radians. */
export function elevation(v, drag, zero) { const k = v + '|' + drag + '|' + zero; if (memo.has(k)) return memo.get(k); let a = 0; for (let i = 0; i < 6; i++) { const s = fly({ x: 0, y: 0, z: 0 }, { x: Math.cos(a), y: Math.sin(a), z: 0 }, v, drag, still, zero); a -= Math.atan2(s.y, s.x); } memo.set(k, a); return a; }
