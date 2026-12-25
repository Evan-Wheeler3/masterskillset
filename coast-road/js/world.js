// The road and the land around it. Pure maths, shared by the graphics and the physics.
// A road is grown from a recipe (seed, bends, slope, setting) metre by metre, so it can be any length or never end.
const P = new Uint8Array(65536);
{ let s = 99; for (let i = 0; i < 65536; i++) { s = (Math.imul(s, 1103515245) + 12345) >>> 0; P[i] = s >>> 16; } }
export const hash = (x, y) => P[(Math.imul(x, 374761393) + Math.imul(y, 668265263) >>> 7) & 65535] / 255;
export const noise = (x, y) => {
  const a = Math.floor(x), b = Math.floor(y); let u = x - a, v = y - b;
  u = u * u * u * (u * (u * 6 - 15) + 10); v = v * v * v * (v * (v * 6 - 15) + 10);
  const p = hash(a, b), q = hash(a + 1, b), r = hash(a, b + 1), s = hash(a + 1, b + 1);
  return p + (q - p) * u + (r - p) * v + (p - q - r + s) * u * v;
};
const fbm = (x, y, o) => { let s = 0, a = .5; for (let i = 0; i < o; i++) { s += a * (noise(x, y) * 2 - 1); const t = x * 1.6 + y * 1.2 + 7.3; y = -x * 1.2 + y * 1.6 + 3.1; x = t; a *= .5; } return s; };
const ridge = (x, y, o) => { let s = 0, a = .55, p = 1; for (let i = 0; i < o; i++) { let n = 1 - Math.abs(noise(x, y) * 2 - 1); n *= n; s += a * n * p; p = Math.min(1, n * 1.6); const t = x * 1.64 + y * 1.18 + 5.7; y = -x * 1.18 + y * 1.64 + 1.9; x = t; a *= .48; } return s; };
export const smooth = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };

export const HALF = 3.9;
export let FINISH = 1200;
export const CLASSIC = { seed: 1, theme: 'coast', classic: true, length: 1200, grade: .05, radius: 60, bends: 1 };
export let W = null;

// ---------- the road, one entry per metre from S0 on
const S0 = -400; let N = 0, A = 0, RX, RY, RK, st;
const classicX = s => {
  const f = Math.max(0, s - 230), far = f < 800 ? .00042 * f * f : .00042 * 640000 + .672 * (f - 800);
  return -15 * (1 - Math.cos(s / 50)) * (1 - .45 * smooth(150, 420, s)) + 8.5 * Math.sin((s - 95) / 28) * smooth(95, 190, s) * (1 - smooth(1180, 1300, s)) + far;
};
const classicY = s => 66 - .052 * Math.min(s, 1000) - .02 * Math.max(0, s - 1000) - 1.2 * Math.sin(s / 60) * (1 - smooth(900, 1000, s));
const room = n => { if (n <= A) return; const a = Math.max(n, A * 2, 16384), g = o => { const t = new Float64Array(a); if (o) t.set(o.subarray(0, N)); return t; }; RX = g(RX); RY = g(RY); RK = g(RK); A = a; };
const rnd = () => (st.r = (Math.imul(st.r, 1664525) + 1013904223) >>> 0) / 4294967296;
// Bends are smooth swells of curvature. The heading always leans back towards straight ahead, so a road never loops.
function nextBend() {
  const w = W, t = st.th, lim = .60, hard = smooth(0, 1, st.n / 9) * (w.endless ? 1 + Math.min(.5, st.s / 14000) : 1);
  let sign = rnd() < .8 ? -st.sign : st.sign; if (Math.abs(t) > .3) sign = -Math.sign(t);
  const R = Math.max(26, w.radius / hard0(hard) * (1 + 2.2 * rnd() * rnd())), room = lim + (sign > 0 ? -t : t);
  const turn = Math.min(room * .95, (.22 + .75 * rnd()) * (.6 + .4 * Math.min(1, w.bends)));
  st.sign = sign; st.n++; st.amp = sign / R; st.len = Math.max(24, 2 * turn * R); st.at = st.s; st.gap = st.at + st.len + (4 + 90 * rnd() * rnd()) / w.bends;
}
const hard0 = h => .55 + .45 * h;
function grow(to) {
  const n = Math.ceil(to - S0) + 2; if (n <= N) return; room(n);
  for (let i = N; i < n; i++) {
    const s = S0 + i; st.s = s;
    if (W.classic && s < 1140) { RX[i] = classicX(s); RK[i] = classicX(s + .5) - classicX(s - .5); RY[i] = classicY(s); st.th = Math.atan(RK[i]); st.y = RY[i]; st.g = -(classicY(s + .5) - classicY(s - .5)); st.gap = s + 20; continue; }
    if (s < 30) { RX[i] = 0; RK[i] = 0; } else {
      if (s >= st.gap) nextBend();
      const u = (s - st.at) / st.len; if (u < 1) { const c = st.amp * Math.sin(Math.PI * u) ** 2; st.th += c / Math.cos(st.th); }
      RK[i] = Math.tan(st.th); RX[i] = RX[i - 1] + (RK[i] + RK[i - 1]) / 2;
    }
    // slope: rolls gently round the level's own grade; the coast eases off as it nears the water
    let want = W.grade * (.95 + .9 * (noise(s * .0055 + 3, W.seed * 7.7) - .5) + .5 * (noise(s * .021, W.seed * 3.1 + 9) - .5)) * smooth(-80, 40, s);
    if (W.sea) want *= smooth(8, 62, st.y); if (!W.endless && s > W.length) want *= 1 - .7 * smooth(W.length, W.length + 120, s);
    st.g += (want - st.g) * .06; st.y -= st.g; RY[i] = st.y;
  }
  N = n;
}
export function setWorld(spec) {
  W = { theme: 'coast', seed: 1, length: 1500, grade: .05, radius: 80, bends: 1, endless: false, ...spec }; W.sea = W.theme === 'coast'; W.rail = { coast: { r: 1, h: .74 }, alpine: { r: 1, h: .74 }, forest: {}, canyon: {}, city: { l: 1, r: 1, h: .16, curb: 1 } }[W.theme];
  FINISH = W.endless ? Infinity : W.length; N = 0; const L = W.endless ? 5200 : W.length;
  st = { r: (W.seed * 7919 + 13) >>> 0, th: 0, sign: 1, n: 0, amp: 0, len: 1, at: -9999, gap: 34, s: 0, g: 0, y: W.sea ? 22 + L * W.grade * .9 : 300 };
  if (st.r & 1) st.sign = -1; grow(9500); return W;
}
const at = (T, s) => { let u = s - S0; if (u < 0) u = 0; if (u > N - 3) grow(s + 4000); const i = u | 0, f = u - i; return T === 0 ? RX[i] + (RX[i + 1] - RX[i]) * f - f * (1 - f) * (RK[i + 1] - RK[i]) * .5 : T === 1 ? RK[i] + (RK[i + 1] - RK[i]) * f : RY[i] + (RY[i + 1] - RY[i]) * f; };
// s = metres down the road (world z = -s). d = metres right of the centre line.
export const roadX = s => at(0, s);
export const roadDX = s => at(1, s);
export const roadY = s => at(2, s);
export const roadSlope = s => (roadY(s - 2) - roadY(s + 2)) / 4;
// how hard the hill pulls: a long coast ride flattens near the sea, but the ride keeps its pace
export const pull = s => { const g = roadSlope(s); return W.classic && s < 1100 ? g : Math.max(g, W.grade * .82); };
export const curvature = s => { const k = roadDX(s); return (roadDX(s + 1.5) - roadDX(s - 1.5)) / 3 / Math.pow(1 + k * k, 1.5); };
export const place = (s, d) => { const k = roadDX(s), l = Math.hypot(1, k); return [roadX(s) + d / l, -s + d * k / l]; };
export const roadD = (x, z) => { const s = -z, k = roadDX(s); return (x - roadX(s)) / Math.sqrt(1 + k * k); };

// ---------- the land. Each setting: height at a point, given the distance from the road and the road's own height
const LAND = {
  coast(x, z, s, d, yr) {
    let h;
    if (d < 0) {
      const e = Math.max(0, -d - 4.7);
      h = yr - .35 * smooth(0, 1.2, e) * (1 - smooth(1.6, 4, e)) + .2 * Math.max(0, e - 2) * smooth(1, 14, e);
      const m = smooth(26, 620, e);
      if (e > 20) h += m * (150 + 330 * ridge(x * .0017 + 3.1, z * .0017 + 8.2, 8)) + smooth(60, 200, e) * ridge(x * .009, z * .009, 5) * 30 * (1 - m * .4);
      h += smooth(12, 90, e) * (fbm(x * .02, z * .02, 5) * 9) + smooth(2, 8, e) * fbm(x * .16, z * .16, 4) * .7;
    } else {
      const e = Math.max(0, d - 4.7), edge = 9 + 9 * noise(s * .012 + 4, 1.5) + 5 * fbm(s * .05, 3, 3);
      h = yr - .20 * e * smooth(0, 7, e) + smooth(1.5, 7, e) * fbm(x * .16, z * .16, 4) * .6;
      const t = smooth(0, 1, (e - edge) / (26 + yr * .55));
      if (t > 0) h -= (yr + 9) * t + Math.sin(t * Math.PI) * (ridge(x * .045, z * .045, 6) * 20 - 7);
    }
    // headlands across the water
    if (d > 60 || d < -60) {
      const g = (cx, cz, rx, rz, a) => { const u = (x - cx) / rx, v = (z - cz) / rz, q = u * u + v * v; return q > 4 ? 0 : a * Math.exp(-q * 1.7) * (.45 + ridge(x * .0014 + cx, z * .0014, 7)); };
      const f = smooth(60, 600, Math.abs(d));
      if (W.classic && s < 9000) { if (s > 600) h += smooth(600, 1200, s) * f * (g(1900, -4300, 1500, 900, 430) + g(3600, -6300, 1900, 900, 520)); }
      else if (d > 0) { const i = Math.floor(s / 3800); for (let k = i - 1; k <= i + 1; k++) { if (k < 0) continue; const c = (k + .75 + .3 * hash(k, 7)) * 3800; h += f * g(roadX(c) + 1500 + 900 * hash(k, 3), -c, 1100 + 500 * hash(k, 5), 800, 330 + 200 * hash(k, 9)); } }
    }
    return h;
  },
  forest(x, z, s, d, yr) {
    const e = Math.max(0, Math.abs(d) - 4.7); let h = yr - .30 * smooth(0, 1.1, e) * (1 - smooth(1.5, 3.4, e)) + smooth(1.5, 7, e) * fbm(x * .19, z * .19, 4) * .55;
    const q = noise(s * .0042 + 11, W.seed), bank = d < 0 ? .34 * q + .10 : -.42 * (1 - q) + .10;
    h += bank * Math.max(0, e - 2) * smooth(2, 16, e) * (1 - .55 * smooth(40, 200, e));
    if (e > 10) h += smooth(10, 70, e) * fbm(x * .024, z * .024, 4) * 7;
    if (e > 60) h += smooth(60, 900, e) * (d < 0 ? 40 + 210 * ridge(x * .0013 + 5, z * .0013, 6) : -30 + 200 * smooth(300, 1500, e) * ridge(x * .0012, z * .0012 + 4, 6));
    return h;
  },
  canyon(x, z, s, d, yr) {
    const a = Math.abs(d), e = Math.max(0, a - 4.7), side = d < 0 ? 0 : 40; let h = yr - .22 * smooth(0, 1, e) * (1 - smooth(1.5, 4, e)) + smooth(1.5, 8, e) * fbm(x * .11, z * .11, 4) * .55;
    // walls close in and open out along the way; where they open, the desert runs to far mesas
    const open = smooth(.40, .58, noise(s * .0052 + side, W.seed * 1.9 + 3)), edge = 10 + 26 * noise(s * .017 + side, 5) + 7 * fbm(s * .06, side, 3) + open * 330;
    const t = (e - edge) / 46;
    if (t > 0) { const H = 52 + 95 * noise(x * .004, z * .004 + 2), k = Math.min(1, t) * 4.2 + .55 * fbm(x * .02, z * .02, 4), f = Math.floor(k), r = k - f; h += H * Math.min(1.12, Math.max(0, (f + smooth(.50, .95, r) * .92 + .08 * r) / 4.2)) * smooth(0, .12, t) + smooth(.1, .6, t) * ridge(x * .05, z * .05, 5) * 5; }
    if (open > 0 && e > 14) h += open * (smooth(14, 60, e) * fbm(x * .012, z * .012, 4) * 5 * (1 - smooth(0, .2, t)));
    if (e > 420) { const m = noise(x * .0011 + 7, z * .0011 + 1) + .22 * fbm(x * .006, z * .006, 4); h = h * (1 - smooth(420, 700, e)) + smooth(420, 700, e) * (yr - 26 + 34 * noise(x * .003, z * .003) + 150 * smooth(.50, .56, m) + 95 * smooth(.62, .67, m)); }
    return h;
  },
  alpine(x, z, s, d, yr) {
    if (d < 0) {
      const e = Math.max(0, -d - 4.7); let h = yr - .28 * smooth(0, 1.2, e) * (1 - smooth(1.6, 4, e)) + smooth(2, 8, e) * fbm(x * .15, z * .15, 4) * .6;
      h += .46 * Math.max(0, e - 3) * smooth(3, 22, e) + smooth(9, 40, e) * ridge(x * .022, z * .022, 5) * 13; if (e > 40) h += smooth(40, 900, e) * 720 * ridge(x * .00125 + 2, z * .00125 + 5, 8) - .25 * Math.max(0, e - 80);
      return h;
    }
    const e = Math.max(0, d - 4.7), edge = 7 + 8 * noise(s * .013 + 8, 2.5), t = smooth(0, 1, (e - edge) / 230); let h = yr - .16 * e * smooth(0, 6, e) + smooth(1.5, 7, e) * fbm(x * .15, z * .15, 4) * .5;
    if (t > 0) h -= 150 * t - Math.sin(t * Math.PI) * ridge(x * .02, z * .02, 6) * 26; if (e > 420) h += .16 * Math.min(e, 420) + smooth(420, 2600, e) * (230 + 860 * ridge(x * .00085 + 9, z * .00085, 8));
    return h;
  },
  city(x, z, s, d, yr) {
    const e = Math.abs(d) - 4.32; return e < 60 ? yr + .155 * smooth(0, .03, e) : yr + .155 - 14 * smooth(60, 400, e) + 26 * smooth(700, 3000, e) * noise(x * .001, z * .001);
  }
};
export function height(x, z) { const s = -z, d = roadD(x, z); return LAND[W.theme](x, z, s, d, roadY(s)) - .1 * (1 - smooth(4.2, 5.2, Math.abs(d))) * (W.theme === 'city' && Math.abs(d) > 4.32 ? 0 : 1); }
setWorld(CLASSIC);
