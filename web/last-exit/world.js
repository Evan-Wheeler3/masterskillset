// Roads, city, cars and skies. All geometry is generated.
'use strict';
class Mesh {
  constructor() { this.a = []; }
  v(p, n, c, m, u, w) { this.a.push(p[0], p[1], p[2], n[0], n[1], n[2], c[0], c[1], c[2], m, u, w); }
  tri(a, b, c, col, m = 0, n) { n = n || V.norm(V.cross(V.sub(b, a), V.sub(c, a))); this.v(a, n, col, m, 1, 0); this.v(b, n, col, m, 1, 0); this.v(c, n, col, m, 1, 0); }
  // Corners counter-clockwise seen from outside.
  quad(a, b, c, d, col, m = 0, uv, n) { n = n || V.norm(V.cross(V.sub(b, a), V.sub(d, a))); const t = uv || [[1, 0], [1, 0], [1, 0], [1, 0]]; for (const [p, i] of [[a, 0], [b, 1], [c, 2], [a, 0], [c, 2], [d, 3]]) this.v(p, n, col, m, t[i][0], t[i][1]); }
  // Oriented box: centre, half sizes, right and forward directions.
  box(c, h, col, m = 0, r = [1, 0, 0], f = [0, 0, 1], u = [0, 1, 0], glow = 1) {
    const P = (x, y, z) => [0, 1, 2].map(i => c[i] + r[i] * x * h[0] + u[i] * y * h[1] + f[i] * z * h[2]), g = m === 2 ? null : [[glow, 0], [glow, 0], [glow, 0], [glow, 0]];
    const U = (w, k) => g || [[0, 0], [w * 2, 0], [w * 2, k * 2], [0, k * 2]];
    this.quad(P(-1, -1, 1), P(1, -1, 1), P(1, 1, 1), P(-1, 1, 1), col, m, U(h[0], h[1])); this.quad(P(1, -1, -1), P(-1, -1, -1), P(-1, 1, -1), P(1, 1, -1), col, m, U(h[0], h[1]));
    this.quad(P(1, -1, 1), P(1, -1, -1), P(1, 1, -1), P(1, 1, 1), col, m, U(h[2], h[1])); this.quad(P(-1, -1, -1), P(-1, -1, 1), P(-1, 1, 1), P(-1, 1, -1), col, m, U(h[2], h[1]));
    const tm = m === 2 ? 0 : m; this.quad(P(-1, 1, 1), P(1, 1, 1), P(1, 1, -1), P(-1, 1, -1), col, tm, g); if (m !== 2) this.quad(P(-1, -1, -1), P(1, -1, -1), P(1, -1, 1), P(-1, -1, 1), col, tm, g);
  }
  done() { const v = R.vao(new Float32Array(this.a)); this.a = null; return v; }
}

// ---------- skies ----------
const ENV = {
  night: { sun: [.35, .34, 1], sunC: [.34, .40, .62], amb: [.36, .33, .54], top: [.025, .03, .12], mid: [.11, .08, .29], hor: [.50, .20, .46], glow: [.60, .75, 1], fog: .0016, night: 1, city: 1, cloud: .45, sunSize: .13 },
  dusk: { sun: [-.15, .10, 1], sunC: [1.05, .62, .38], amb: [.46, .36, .52], top: [.10, .13, .38], mid: [.62, .28, .46], hor: [1.05, .58, .32], glow: [1.1, .55, .25], fog: .0015, night: .45, city: 1, cloud: .9, sunSize: .17 },
  rain: { sun: [.2, .5, 1], sunC: [.26, .33, .42], amb: [.33, .37, .50], top: [.03, .05, .10], mid: [.09, .13, .22], hor: [.24, .36, .46], glow: [.3, .6, .7], fog: .0030, night: 1, city: .9, cloud: 1, sunSize: 0, rain: 1, wet: 1 },
  dawn: { sun: [.25, .07, 1], sunC: [1.0, .78, .62], amb: [.50, .50, .66], top: [.24, .38, .68], mid: [.72, .62, .76], hor: [1.12, .80, .62], glow: [1.1, .72, .42], fog: .0014, night: .12, city: .8, cloud: .8, sunSize: .15 },
  blank: { sun: [.1, .22, 1], sunC: [.55, .62, .85], amb: [.36, .38, .58], top: [.015, .02, .09], mid: [.05, .07, .27], hor: [.18, .30, .62], glow: [.55, .8, 1], fog: .0011, night: 1, city: 0, cloud: .25, sunSize: .2 },
  sea: { sun: [.0, .055, 1], sunC: [1.15, .85, .60], amb: [.52, .50, .66], top: [.16, .32, .68], mid: [.75, .62, .78], hor: [1.0, .70, .52], glow: [1.0, .66, .38], fog: .0010, night: .05, city: 0, cloud: 1, sunSize: .13, water: 1 },
  toll: { sun: [.3, .45, 1], sunC: [.30, .46, .44], amb: [.28, .38, .42], top: [.01, .05, .07], mid: [.03, .16, .17], hor: [.16, .46, .38], glow: [.4, 1, .75], fog: .0024, night: 1, city: 1, cloud: .6, sunSize: .1 },
};

// ---------- sign atlas ----------
const Signs = {
  N: 32, uv(i) { const x = (i % 4) / 4, y = Math.floor(i / 4) / 8, e = .002; return [[x + e, y + .125 - e], [x + .25 - e, y + .125 - e], [x + .25 - e, y + e], [x + e, y + e]]; },
  make() {
    const cn = document.createElement('canvas'); cn.width = cn.height = 1024; const x = cn.getContext('2d'); x.textAlign = 'center'; x.textBaseline = 'middle';
    const road = [['環状線', 'LOOP LINE', '↑'], ['出口', 'EXIT', '↗'], ['篠ノ目', 'SHINONOME', '↑'], ['料金所', 'TOLL 1km', '↑'], ['出口なし', 'NO EXIT', '↑'], ['海', 'THE SEA', '↖'], ['環状線', 'LOOP LINE', '↺'], ['1999', 'YEAR END', '↑']];
    const J = '"Dela Gothic One","Noto Sans JP","Yu Gothic","Hiragino Sans",sans-serif', L = '900 %px "Saira",Arial,sans-serif';
    const neon = [['ラーメン', '#ff5a3c', '#2a0a10'], ['カラオケ', '#ff4fa8', '#1d0828'], ['夜光', '#4fe0ff', '#061a30'], ['電波', '#7dff9a', '#062018'], ['ホテル', '#ffd23a', '#301408'], ['レコード', '#c98aff', '#170a30'], ['ゲーム', '#5cf0ff', '#26083a'], ['コーヒー', '#ffb070', '#2a1008'], ['MOTO', '#ffffff', '#b81e28'], ['RADIO', '#ffe066', '#103050'], ['TENMA', '#ff6a4a', '#fff0dc'], ['99.9 FM', '#6affc8', '#0a1a2a'], ['大売出し', '#fff', '#d22a3a'], ['銭湯', '#8fe8ff', '#0a2a5a'], ['薬', '#fff', '#1f9a5a'], ['質', '#ffe14a', '#5a1020']];
    for (let i = 0; i < 32; i++) {
      x.save(); x.translate(i % 4 * 256, Math.floor(i / 4) * 128); x.beginPath(); x.rect(0, 0, 256, 128); x.clip();
      if (i < 8) { const [a, b, s] = road[i], c = i === 3 ? '#123a8a' : '#0b6a48'; x.fillStyle = c; x.fillRect(0, 0, 256, 128); x.strokeStyle = '#f4fff4'; x.lineWidth = 5; x.strokeRect(7, 7, 242, 114); x.fillStyle = '#f4fff4'; x.font = '52px ' + J; x.fillText(a, 108, 48, 180); x.font = L.replace('%', 27); x.fillText(b, 108, 97, 180); x.font = '900 62px Arial'; x.fillText(s, 216, 64); }
      else if (i < 24) { const [a, f, g] = neon[i - 8]; x.fillStyle = g; x.fillRect(0, 0, 256, 128); x.strokeStyle = f; x.lineWidth = 7; x.strokeRect(10, 10, 236, 108); x.shadowColor = f; x.shadowBlur = 16; x.fillStyle = f; x.font = '68px ' + J; x.fillText(a, 128, 68, 212); x.fillText(a, 128, 68, 212); }
      else if (i < 28) { const g = x.createLinearGradient(0, 0, 256, 128), q = [['#ff6a3a', '#5a1060'], ['#18a0c8', '#101a50'], ['#ffd050', '#e03a5a'], ['#e8f0ff', '#6a80c0']][i - 24]; g.addColorStop(0, q[0]); g.addColorStop(1, q[1]); x.fillStyle = g; x.fillRect(0, 0, 256, 128); x.fillStyle = '#fff'; x.font = '900 italic 34px "Saira",Arial'; const t = [['GO SOMEWHERE', '海へ行こう'], ['STAY A WHILE', 'ずっと、ここに'], ['HAPPY 1999!', '謹賀新年'], ['SLEEP WELL', 'おやすみ']][i - 24]; x.fillText(t[0], 128, 88, 230); x.font = '44px ' + J; x.fillText(t[1], 128, 42, 230); }
      else if (i === 28) { x.fillStyle = '#141420'; x.fillRect(0, 0, 256, 128); x.fillStyle = '#ffd23a'; for (let k = 0; k < 3; k++) { x.beginPath(); const o = k * 80 + 20; x.moveTo(o, 12); x.lineTo(o + 34, 12); x.lineTo(o + 74, 64); x.lineTo(o + 34, 116); x.lineTo(o, 116); x.lineTo(o + 40, 64); x.fill(); } }
      else if (i === 29) { for (let k = 0; k < 8; k++) for (let j = 0; j < 4; j++) { x.fillStyle = (k + j) % 2 ? '#f8f8f8' : '#101018'; x.fillRect(k * 32, j * 32, 32, 32); } }
      else if (i === 30) { x.fillStyle = '#0a1c18'; x.fillRect(0, 0, 256, 128); x.fillStyle = '#7dffc0'; x.font = '54px ' + J; x.fillText('停止', 128, 46); x.font = L.replace('%', 30); x.fillText('PLEASE STOP', 128, 98); }
      else { x.fillStyle = '#f6efe0'; x.fillRect(0, 0, 256, 128); x.fillStyle = '#c2272d'; x.font = '900 54px "Saira",Arial'; x.fillText('ARAO 33', 128, 68, 230); }
      x.restore();
    }
    R.setAtlas(cn);
  },
};

// ---------- track ----------
// A road is a list of sections; it becomes a chain of samples 4 m apart that everything else reads.
class Track {
  constructor(sections, o = {}) {
    this.o = o; this.step = 4; const S = this.S = []; let x = o.x || 0, y = o.y || 0, z = o.z || 0, h = o.h || 0, s = 0, hw = o.hw || 9; this.marks = [];
    for (const q of sections) {
      const len = q.len, n = Math.max(1, Math.round(len / 4)), turn = (q.turn || 0) * Math.PI / 180, ds = len / n; if (q.hw) hw = q.hw; const y0 = y;
      if (q.note || q.id) this.marks.push({ s, q });
      for (let i = 0; i < n; i++) {
        const t = (i + .5) / n, k = q.hard ? turn / len : turn / len * (t < .25 ? t / .25 : t > .75 ? (1 - t) / .25 : 1) / .75;
        S.push({ p: [x, y, z], h, k, hw, gap: q.gap ? 1 : 0, kick: q.kick || 0, tun: q.tunnel ? 1 : 0, style: q.style ?? (o.style || 0), boost: q.boost ? 1 : 0, s, q });
        h += k * ds; x -= Math.sin(h) * ds; z += Math.cos(h) * ds; s += ds; const T = (i + 1) / n; y = y0 + (q.rise || 0) * (T * T * (3 - 2 * T)) + (q.kick || 0) * T * T;
      }
      if (q.kick) y = y0; // Kickers drop away again after the lip.
      if (q.drop) y -= q.drop;
    }
    S.push({ ...S[S.length - 1], p: [x, y, z], h, s }); this.len = s; const N = S.length;
    // Smooth the banking so curves lean in.
    let b = 0; for (let i = 0; i < N; i++) { b = lerp(b, clamp(-S[i].k * 14, -.22, .22) * (o.bank ?? 1), .12); S[i].bank = b; }
    for (let i = N - 1, c = 0; i >= 0; i--) { c = lerp(c, S[i].bank, .12); S[i].bank = c; }
    for (let i = 0; i < N; i++) {
      const a = S[Math.max(0, i - 1)], c = S[Math.min(N - 1, i + 1)]; let f = V.norm(V.sub(c.p, a.p)); if (S[i].gap !== (c.gap) || S[i].kick && !c.kick) f = V.norm(V.sub(S[i].p, a.p)); if (!V.len(f) || !isFinite(f[0])) f = [-Math.sin(S[i].h), 0, Math.cos(S[i].h)];
      const r0 = V.norm(V.cross(f, [0, 1, 0])), u0 = V.cross(r0, f), cb = Math.cos(S[i].bank), sb = Math.sin(S[i].bank);
      S[i].f = f; S[i].r = V.norm(V.add(V.mul(r0, cb), V.mul(u0, sb))); S[i].u = V.cross(S[i].r, f); // r points right as you drive
    }
  }
  // Looking down +z the right-hand side is -x, so a positive turn bends toward -x: right on screen, and right on the stick.
  at(s) {
    const S = this.S, x = clamp(s, 0, this.len - .01) / this.len * (S.length - 1); let i = Math.floor(x); while (i > 0 && S[i].s > s) i--; while (i < S.length - 2 && S[i + 1].s <= s) i++;
    const a = S[i], b = S[i + 1] || a, t = clamp((s - a.s) / ((b.s - a.s) || 1), -20, 20), over = s > this.len ? s - this.len : 0;
    return { i, p: over ? V.mad(b.p, b.f, over) : V.mix(a.p, b.p, t), f: V.norm(V.mix(a.f, b.f, clamp(t))), r: V.norm(V.mix(a.r, b.r, clamp(t))), u: V.norm(V.mix(a.u, b.u, clamp(t))), k: lerp(a.k, b.k, clamp(t)), hw: a.hw, gap: a.gap, tun: a.tun, boost: a.boost, kick: a.kick, q: a.q, style: a.style };
  }
  // Largest bend in the stretch ahead, used by drivers and pace notes.
  ahead(s, d) { let m = 0; for (let x = s; x < s + d; x += 12) { const k = this.at(x).k; if (Math.abs(k) > Math.abs(m)) m = k; } return m; }
}

const World = (() => {
  // Road ribbon, walls and lamps for a stretch of samples.
  function roadMesh(m, tr, i0, i1, o) {
    const S = tr.S; const P = (s, d, h) => [0, 1, 2].map(i => s.p[i] + s.r[i] * d + s.u[i] * h);
    for (let i = i0; i < i1; i++) {
      const a = S[i], b = S[i + 1]; if (!b || a.gap) continue; const w = a.hw, st = a.style, c = [w / 40, st ? (a.boost ? .9 : .6) : a.boost ? .9 : 0, o.wet ? 1 : 0];
      const n = 4; for (let k = 0; k < n; k++) { const d0 = lerp(-w, w, k / n), d1 = lerp(-w, w, (k + 1) / n); m.v(P(a, d0, 0), a.u, c, 3, d0, a.s); m.v(P(a, d1, 0), a.u, c, 3, d1, a.s); m.v(P(b, d1, 0), b.u, c, 3, d1, b.s); m.v(P(a, d0, 0), a.u, c, 3, d0, a.s); m.v(P(b, d1, 0), b.u, c, 3, d1, b.s); m.v(P(b, d0, 0), b.u, c, 3, d0, b.s); }
      if (st) { // Drafted road: light rails and a thin underside
        for (const e of [-1, 1]) { const g = [.25, .85, 1.2], q = [[1.1, 0], [1.1, 0], [1.1, 0], [1.1, 0]]; const f = e > 0 ? [P(a, w * e, 0), P(b, w * e, 0), P(b, w * e, .45), P(a, w * e, .45)] : [P(b, w * e, 0), P(a, w * e, 0), P(a, w * e, .45), P(b, w * e, .45)]; m.quad(...f, g, 1, q); m.quad(f[1], f[0], f[3], f[2], g, 1, q); }
        m.quad(P(b, -w, -.5), P(b, w, -.5), P(a, w, -.5), P(a, -w, -.5), [.05, .08, .2], 0); continue;
      }
      const wall = o.wall || [.48, .47, .58];
      for (const e of [-1, 1]) {
        const d = w * e, L = (x, y, z, q, c2, mm = 0, u) => e > 0 ? m.quad(x, y, z, q, c2, mm, u) : m.quad(y, x, q, z, c2, mm, u); const A = (h, k = 0) => P(a, d + e * k, h), B = (h, k = 0) => P(b, d + e * k, h);
        L(B(0), A(0), A(1.0), B(1.0), wall); L(B(1.0), A(1.0), A(1.0, .4), B(1.0, .4), V.mul(wall, 1.2)); L(A(-1.6, .4), B(-1.6, .4), B(1, .4), A(1, .4), V.mul(wall, .7));
        const strip = o.strip || [1, .5, .22]; if (i % 4 < 2) L(B(.62, -.03), A(.62, -.03), A(.76, -.03), B(.76, -.03), strip, 1, [[1.7, 0], [1.7, 0], [1.7, 0], [1.7, 0]]);
      }
      m.quad(P(a, -w - .4, -1.6), P(b, -w - .4, -1.6), P(b, w + .4, -1.6), P(a, w + .4, -1.6), [.2, .19, .28]);
      if (a.tun) { const N = 8, ar = (s, t) => { const an = Math.PI * t; return P(s, -Math.cos(an) * (w + .6), .9 + Math.sin(an) * 7.2); }; for (let k = 0; k < N; k++) { const t0 = k / N, t1 = (k + 1) / N, q = [ar(b, t0), ar(a, t0), ar(a, t1), ar(b, t1)]; m.quad(q[1], q[0], q[3], q[2], (k + (i >> 2)) % 2 ? [.40, .36, .42] : [.34, .31, .40]); m.quad(...q, [.24, .22, .32]); }
        for (const e of [-1, 1]) if (i % 3 === 0) { const y = 6.6, x = e * w * .42; m.quad(P(b, x - .35, y), P(b, x + .35, y), P(a, x + .35, y), P(a, x - .35, y), [1.15, .72, .34], 1, [[2.4, 0], [2.4, 0], [2.4, 0], [2.4, 0]]); m.quad(P(a, x - .35, y), P(a, x + .35, y), P(b, x + .35, y), P(b, x - .35, y), [1.15, .72, .34], 1, [[2.4, 0], [2.4, 0], [2.4, 0], [2.4, 0]]); }
      } else if (i % 10 === 0 && !o.noLamps) for (const e of (i % 20 ? [-1] : [1])) {
        const g = [.34, .34, .44]; m.box(P(a, e * (w + .25), 4.2), [.11, 4.2, .11], g, 0, a.r, a.f); m.box(P(a, e * (w - 1.2), 8.4), [1.6, .09, .09], g, 0, a.r, a.f); m.box(P(a, e * (w - 2.4), 8.28), [.7, .07, .22], o.lampC || [1.25, .78, .42], 1, a.r, a.f, [0, 1, 0], 2.6);
      }
      if (i % 25 === 12 && !o.noPillars) { m.box([a.p[0], a.p[1] - 41, a.p[2]], [1.8, 39.4, 1.4], [.30, .29, .40], 0, a.r, a.f); m.box(P(a, 0, -2.4), [w * .8, .9, 1.4], [.34, .33, .44], 0, a.r, a.f); }
    }
  }
  const gantry = (m, s, sign) => {
    const P = (d, h) => [0, 1, 2].map(i => s.p[i] + s.r[i] * d + s.u[i] * h), w = s.hw + .5; for (const e of [-1, 1]) m.box(P(e * w, 3.9), [.22, 3.9, .22], [.42, .44, .52], 0, s.r, s.f); m.box(P(0, 7.7), [w, .16, .16], [.42, .44, .52], 0, s.r, s.f);
    const list = Array.isArray(sign) ? sign : [sign]; list.forEach((g, i) => { const x = (i - (list.length - 1) / 2) * 7.4, f = V.mul(s.f, -.35), q = (d, h) => V.add(P(d, h), f); m.quad(q(x - 3.4, 5.7), q(x + 3.4, 5.7), q(x + 3.4, 9.1), q(x - 3.4, 9.1), [1.05, 1, 1], 5, Signs.uv(g)); m.quad(P(x + 3.4, 5.7), P(x - 3.4, 5.7), P(x - 3.4, 9.1), P(x + 3.4, 9.1), [.25, .26, .32]); });
  };
  function clear(tr, x, z, r) { for (let i = 0; i < tr.S.length; i += 3) { const p = tr.S[i].p; if ((p[0] - x) ** 2 + (p[2] - z) ** 2 < (r + tr.S[i].hw) ** 2) return false; } return true; }
  const WALLS = [[.36, .33, .50], [.44, .38, .52], [.30, .34, .50], [.52, .42, .50], [.34, .30, .42], [.42, .44, .56]];
  function building(m, rnd, x, z, a, w, d, top, base, near) {
    const r = [Math.cos(a), 0, -Math.sin(a)], f = [Math.sin(a), 0, Math.cos(a)], c = V.mul(WALLS[rnd() * WALLS.length | 0], .75 + rnd() * .4), h = (top - base) / 2; m.box([x, base + h, z], [w, h, d], c, 2, r, f);
    if (rnd() < .5) { const k = .45 + rnd() * .3, e = 4 + rnd() * 16; m.box([x, top + e / 2, z], [w * k, e / 2, d * k], V.mul(c, .9), 2, r, f); top += e; w *= k; d *= k; } else m.box([x, top + .5, z], [w + .3, .5, d + .3], V.mul(c, 1.15), 0, r, f);
    if (rnd() < .5) { m.box([x + r[0] * w * .3, top + 5, z + r[2] * w * .3], [.14, 5, .14], [.5, .4, .5]); m.box([x + r[0] * w * .3, top + 10.2, z + r[2] * w * .3], [.35, .35, .35], [1.4, .2, .25], 1, r, f, [0, 1, 0], 2); }
    if (rnd() < .5) m.box([x - r[0] * w * .3, top + 1.8, z - r[2] * w * .3], [1.8, 1.8, 1.8], [.5, .42, .46], 0, r, f);
    if (near && rnd() < .8) { // Shop signs and billboards face oncoming traffic
      const i = rnd() < .28 ? 24 + (rnd() * 4 | 0) : 8 + (rnd() * 16 | 0), big = i >= 24, sw = big ? Math.min(9, w) : 1.8 + rnd(), sh = big ? sw * .5 : sw * 2.2, y = Math.min(top - sh - 1, near.y + 4 + rnd() * 14);
      const face = near.dir, u = Signs.uv(i), n = V.mul(near.f, -1), rr = V.mul(near.r, 1), ce = [x - near.f[0] * (d + 1) * 0 + near.toRoad[0] * (Math.max(w, d) + 1.2), y, z + near.toRoad[2] * (Math.max(w, d) + 1.2)]; const q = (a2, b2) => [ce[0] + rr[0] * a2, ce[1] + b2, ce[2] + rr[2] * a2];
      if (big) m.quad(q(-sw, -sh), q(sw, -sh), q(sw, sh), q(-sw, sh), [.5, 1, 1], 5, u); else { /* tall signs: the lettering runs sideways */ m.quad(q(-sw * .5, -sh), q(sw * .5, -sh), q(sw * .5, sh), q(-sw * .5, sh), [1.25, 1, 1], 5, [u[1], u[2], u[3], u[0]]); }
      m.quad(q(big ? sw : sw * .5, -sh), q(-(big ? sw : sw * .5), -sh), q(-(big ? sw : sw * .5), sh), q(big ? sw : sw * .5, sh), [.2, .18, .26]);
    }
  }
  function build(tr, envName, o = {}) {
    const env = ENV[envName], rnd = rng(o.seed || 7), chunks = [], per = 25, S = tr.S; o = { wet: env.wet, ...o };
    if (envName === 'toll') Object.assign(o, { strip: [.25, 1, .62], lampC: [.6, 1.2, .9] });
    const used = [];
    for (let i = 0; i < S.length - 1; i += per) {
      const m = new Mesh(); roadMesh(m, tr, i, Math.min(S.length - 1, i + per), o);
      if (!o.noCity) for (let k = i; k < Math.min(S.length - 1, i + per); k += 5) for (const e of [-1, 1]) for (let row = 0; row < 3; row++) {
        const s = S[k]; if (s.tun && row === 0) continue; const w = 6 + rnd() * 8 + row * 4, dd = 6 + rnd() * 8 + row * 4, off = s.hw + 9 + w * 1.4 + row * 46 + rnd() * 14; const x = s.p[0] + s.r[0] * off * e, z = s.p[2] + s.r[2] * off * e; const rad = Math.hypot(w, dd) * .85;
        if (rnd() > .82 || !clear(tr, x, z, rad + 3) || used.some(u => (u[0] - x) ** 2 + (u[1] - z) ** 2 < (u[2] + rad) ** 2 * .6)) continue; used.push([x, z, rad]);
        const top = s.p[1] + (row === 0 ? -8 + rnd() * rnd() * 58 : 6 + rnd() * 70 + row * 14); building(m, rnd, x, z, -s.h + (rnd() < .3 ? .4 : 0), w, dd, top, s.p[1] - 80, row === 0 && top > s.p[1] + 8 ? { y: s.p[1], f: s.f, r: s.r, toRoad: V.mul(s.r, -e), dir: s.h } : null);
      }
      if (o.shards) for (let k = 0; k < 5; k++) { const s = S[Math.min(S.length - 1, i + (rnd() * per | 0))], e = rnd() < .5 ? -1 : 1, off = 50 + rnd() * 240, x = s.p[0] + s.r[0] * off * e, z = s.p[2] + s.r[2] * off * e, y = s.p[1] - 90 + rnd() * 170; if (!clear(tr, x, z, 28)) continue; const w = 5 + rnd() * 10, h = 8 + rnd() * 30, a = rnd() * 6, t = (rnd() - .5) * .9, u = V.norm([t, rnd() < .4 ? -1 : 1, t * .5]), r = V.norm(V.cross(u, [Math.sin(a), 0, Math.cos(a)])), f = V.cross(r, u); m.box([x, y, z], [w, h, w * .8], V.mul(WALLS[rnd() * 6 | 0], .8), 2, r, f, u); if (rnd() < .5) m.box(V.mad([x, y, z], u, -h - 2), [w * .8, 2, w * .6], [.3, .28, .42], 0, r, f, u); }
      chunks.push({ v: m.done(), i });
    }
    // Signs, gates and set dressing placed by the mission.
    const m = new Mesh(); for (const g of o.signs || []) gantry(m, tr.at(g[0] * tr.len), g[1]);
    for (const t of o.tolls || []) tollGate(m, tr.at(t * tr.len));
    if (o.start !== 0) { const s = tr.at(30); if (!s.style) gantry(m, s, [28, 28]); }
    if (o.finish !== 0) { const s = tr.at(tr.len - (o.tail ?? 90)); const P = (d, h) => [0, 1, 2].map(i => s.p[i] + s.r[i] * d + s.u[i] * h); const L = 9; for (const e of [-1, 1]) m.box(P(e * (s.hw + .6), 5), [.35, 5, .35], [1.2, .75, .3], 1, s.r, s.f, [0, 1, 0], 1.6); for (let k = 0; k < 3; k++) { const x = (k - 1) * (s.hw * 2 / 3), w = s.hw / 3; m.quad(P(x - w, 8.2), P(x + w, 8.2), P(x + w, 10), P(x - w, 10), [1.1, 1, 1], 5, Signs.uv(29)); } }
    if (env.water) { const y = o.waterY ?? -12, g = 260; for (let a = -18; a < 18; a++) for (let b = -10; b < 40; b++) m.quad([a * g, y, (b + 1) * g], [(a + 1) * g, y, (b + 1) * g], [(a + 1) * g, y, b * g], [a * g, y, b * g], [0, 0, 0], 7); }
    return { tr, env: { ...env }, chunks, extra: m.done(), per, o };
  }
  function tollGate(m, s) {
    const P = (d, h, z = 0) => [0, 1, 2].map(i => s.p[i] + s.r[i] * d + s.u[i] * h + s.f[i] * z), w = s.hw, c = [.32, .42, .44];
    m.box(P(0, 7.2), [w + 4, .7, 6], c, 0, s.r, s.f); m.box(P(0, 6.42), [w + 3.4, .06, .25], [.4, 1.3, .85], 1, s.r, s.f, [0, 1, 0], 2.2); for (const e of [-1, 1]) { m.box(P(e * (w + 1), 3), [.9, 3, 2.4], [.2, .3, .32], 0, s.r, s.f); m.box(P(e * (w + .6), 3.2), [.55, .7, 1.6], [.6, 1.2, .9], 1, s.r, s.f, [0, 1, 0], 1.3); }
    for (let k = 0; k < 3; k++) { const x = (k - 1) * w * .66; m.quad(P(x - 3, 7.9, -6.1), P(x + 3, 7.9, -6.1), P(x + 3, 10.9, -6.1), P(x - 3, 10.9, -6.1), [1.2, 1, 1], 5, Signs.uv(k === 1 ? 3 : 30)); }
  }
  function free(w) { if (!w) return; w.chunks.forEach(c => R.free(c.v)); R.free(w.extra); }
  function drawStatic(w, s, back = 160, fwd = 1500) { const i = s / w.tr.len * (w.tr.S.length - 1), q = w.tr.step; for (const c of w.chunks) if (c.i + w.per > i - back / q && c.i < i + fwd / q) R.draw(c.v); R.draw(w.extra); }

  // ---------- cars ----------
  // Bodies are lofted: cross-sections along the length, joined into a smooth skin. Rows below the wheel arches are lifted to cut them out.
  const CAR = {};
  const sm = (z, a, b) => ease((z - a) / (b - a)), bump = (z, c, w) => Math.exp(-(((z - c) / w) ** 2));
  function carMesh(k) {
    const t = { hibi: { L0: -2.15, L1: 2.35, wR: -1.32, wF: 1.42, rw: .36, w: z => .90 + .09 * bump(z, -1.3, .75) + .05 * bump(z, 1.4, .6) - .30 * sm(z, 1.5, 2.4) - .06 * sm(-z, 1.5, 2.2), deck: z => .80 - .25 * sm(z, .5, 2.35) + .05 * bump(z, -1.4, .5), sh: z => .64 + .15 * bump(z, -1.3, .6) + .09 * bump(z, 1.4, .5) - .19 * sm(z, 1.5, 2.35), bot: .17, cab: [-1.35, .78, 1.24, .66], fin: 1 },
      juno: { L0: -2.2, L1: 2.3, wR: -1.35, wF: 1.4, rw: .36, w: z => .95 + .05 * bump(z, -1.35, .6) - .24 * sm(z, 1.4, 2.3) - .04 * sm(-z, 1.7, 2.2), deck: z => .90 - .42 * sm(z, -.6, 2.3), sh: z => .72 + .08 * bump(z, -1.35, .7) + .06 * bump(z, 1.4, .5) - .28 * sm(z, .6, 2.3), bot: .14, cab: [-1.5, .95, 1.17, .68], wing: 1 },
      toll: { L0: -2.45, L1: 2.45, wR: -1.45, wF: 1.5, rw: .35, w: z => .93 - .09 * sm(z, 1.9, 2.45) - .07 * sm(-z, 2, 2.45), deck: z => .98 - .10 * sm(z, .8, 2.45), sh: z => .86 - .10 * sm(z, 1.2, 2.45), bot: .18, cab: [-1.75, 1.05, 1.52, .74], lights: 1 },
      taxi: { L0: -2.2, L1: 2.2, wR: -1.3, wF: 1.35, rw: .33, w: z => .86 - .08 * sm(z, 1.7, 2.2) - .06 * sm(-z, 1.8, 2.2), deck: z => .95 - .10 * sm(z, .7, 2.2), sh: z => .84 - .08 * sm(z, 1, 2.2), bot: .2, cab: [-1.6, 1.0, 1.50, .72], sign: 1 } }[k];
    const N = 46, col = [1, 1, 1], prof = z => { // half section from sill to centre
      const w = t.w(z), sh = t.sh(z), dk = t.deck(z), end = Math.min(1, .25 + 1.6 * Math.min(z - t.L0, t.L1 - z) / .3); let lo = t.bot + (z > t.L1 - .35 || z < t.L0 + .35 ? .06 : 0);
      for (const c of [t.wR, t.wF]) { const r = t.rw + .07, q = z - c; if (Math.abs(q) < r) lo = Math.max(lo, t.rw + Math.sqrt(r * r - q * q)); }
      const y = u => Math.max(lo, u), W = w * (.72 + .28 * clamp(end)); return [[W * .93, lo], [W * .99, y(lerp(t.bot, sh, .35))], [W, y(lerp(t.bot, sh, .65))], [W * .985, y(sh - .05)], [W * .93, y(sh)], [W * .72, y(lerp(sh, dk, .7))], [W * .40, y(dk + .012)], [0, y(dk + .025)]];
    };
    const rows = []; for (let i = 0; i <= N; i++) { const z = lerp(t.L0, t.L1, i / N), h = prof(z); rows.push([...h.map(p => [-p[0], p[1], z]), ...h.slice(0, -1).reverse().map(p => [p[0], p[1], z])]); }
    const M = rows[0].length, nrm = rows.map((r, i) => r.map((p, j) => { const a = rows[Math.max(0, i - 1)][j], b = rows[Math.min(N, i + 1)][j], c = r[Math.max(0, j - 1)], d = r[Math.min(M - 1, j + 1)]; let n = V.norm(V.cross(V.sub(b, a), V.sub(d, c))); if (!isFinite(n[0]) || V.len(n) < .5) n = V.norm([p[0], .3, 0]); return n; }));
    const m = new Mesh(), hull = new Mesh();
    const put = (T, i, j, c, mat) => T.v(rows[i][j], nrm[i][j], c, mat, 1, 0);
    for (let i = 0; i < N; i++) for (let j = 0; j < M - 1; j++) { const z = (rows[i][j][2] + rows[i + 1][j][2]) / 2, jm = Math.min(j, M - 2 - j); let mat = 10; if (k === 'hibi' && (jm === 0 || jm === 6 || jm === 5 && z > .8)) mat = 11; if (k === 'juno' && jm < 2) mat = 11; if (k === 'toll' && jm === 2) mat = 11; if (k === 'taxi' && jm === 2) mat = 11; for (const T of [m, hull]) { for (const [a, b] of [[i, j], [i + 1, j], [i + 1, j + 1], [i, j], [i + 1, j + 1], [i, j + 1]]) put(T, a, b, col, mat); } }
    for (const [i, s] of [[0, -1], [N, 1]]) { const r = rows[i], c = [0, s > 0 ? .42 : .5, r[0][2] + (s > 0 ? .10 : 0)]; for (let j = 0; j < M - 1; j++) { const a = r[j], b = r[j + 1], n = [0, 0, s]; const o = s > 0 ? [a, c, b] : [b, c, a]; for (const T of [m, hull]) o.forEach(p => T.v(p, n, [.12, .11, .16], s > 0 ? (k === 'hibi' ? 11 : 10) : 0, 1, 0)); } const a = r[0], b = r[M - 1]; const bl = [0, t.bot, r[0][2]]; }
    // Glasshouse
    const [z0, z1, top, cw] = t.cab, cn = 14, cr = []; for (let i = 0; i <= cn; i++) { const u = i / cn, z = lerp(z0, z1, u), box = k === 'toll' || k === 'taxi', h = box ? Math.min(1, Math.min(u / .2, (1 - u) / .26)) : Math.pow(Math.sin(Math.PI * Math.pow(u, .82)), .62), y0 = t.deck(z) - .02, y = lerp(y0, top, ease(h) * .4 + h * .6), w0 = Math.min(cw + .12, t.w(z) * .86), w1 = lerp(w0, cw * .74, h), q = [[w0, y0], [lerp(w0, w1, .55), lerp(y0, y, .5)], [w1, lerp(y0, y, .88)], [w1 * .7, y], [0, y + .015]]; cr.push([...q.map(p => [-p[0], p[1], z]), ...q.slice(0, -1).reverse().map(p => [p[0], p[1], z])]); }
    const CM = cr[0].length, cnm = cr.map((r, i) => r.map((p, j) => { let n = V.norm(V.cross(V.sub(cr[Math.min(cn, i + 1)][j], cr[Math.max(0, i - 1)][j]), V.sub(r[Math.min(CM - 1, j + 1)], r[Math.max(0, j - 1)]))); return isFinite(n[0]) && V.len(n) > .5 ? n : [0, 1, 0]; }));
    for (let i = 0; i < cn; i++) for (let j = 0; j < CM - 1; j++) { const jm = Math.min(j, CM - 2 - j), u = (i + .5) / cn, roof = jm >= 2 && u > .28 && u < .66, pil = jm < 2 && (Math.abs(u - .30) < .04 || Math.abs(u - .70) < .035 && k !== 'hibi'); const mat = roof || pil ? 10 : 6; for (const [a, b] of [[i, j], [i + 1, j], [i + 1, j + 1], [i, j], [i + 1, j + 1], [i, j + 1]]) { m.v(cr[a][b], cnm[a][b], mat === 6 ? [.10, .14, .24] : col, mat, 1, 0); hull.v(cr[a][b], cnm[a][b], col, 0, 1, 0); } }
    // Under-tray, arches, lights, trim
    m.box([0, .3, 0], [.80, .14, Math.min(-t.L0, t.L1) - .12], [.05, .05, .08]); for (const c of [t.wR, t.wF]) for (const e of [-1, 1]) m.box([e * .60, .36, c], [.16, .2, t.rw + .02], [.03, .03, .05]);
    const rear = t.L0 - .01, front = t.L1; const lamp = (x, y, w, h, c, mt, g) => { m.quad([x + w, y - h, rear - .02], [x - w, y - h, rear - .02], [x - w, y + h, rear - .02], [x + w, y + h, rear - .02], c, mt, [[g, 0], [g, 0], [g, 0], [g, 0]]); };
    const head = (x, y, w, h, z, c, g) => { m.box([x, y, z], [w, h, .05], c, 1, [1, 0, 0], [0, 0, 1], [0, 1, 0], g); };
    if (k === 'hibi') { for (const e of [-1, 1]) { for (const x of [.42, .62]) for (let a = 0; a < 10; a++) { const A = a / 10 * TAU, B = (a + 1) / 10 * TAU, y = .60, q = r => [[e * x, y, rear - .03], [e * x + Math.cos(B) * r, y + Math.sin(B) * r, rear - .03], [e * x + Math.cos(A) * r, y + Math.sin(A) * r, rear - .03]]; const p = q(.082); p.forEach(v => m.v(v, [0, 0, -1], [1.3, .16, .10], 12, 1, 0)); } head(e * .45, .43, .13, .045, 2.37, [1.2, 1.1, .85], 1.5); m.box([e * .24, .30, 2.40], [.16, .05, .06], [.05, .05, .08]); m.box([e * .3, .24, rear], [.06, .05, .08], [.6, .6, .66]); }
      // Swept tail fins
      for (const e of [-1, 1]) { const x = e * .80, A = [x, .72, -1.0], B = [x, .74, -2.05], C = [x + e * .06, 1.10, -2.32], D = [x + e * .03, .92, -1.7]; for (const o of [-.03, .03]) { const q = [A, B, C, D].map(p => [p[0] + o, p[1], p[2]]); (o * 1 > 0) ? m.quad(q[0], q[1], q[2], q[3], col, 11) : m.quad(q[3], q[2], q[1], q[0], col, 11); } m.quad([x - .03, .74, -2.05], [x + .03, .74, -2.05], [C[0] + .03, 1.10, -2.32], [C[0] - .03, 1.10, -2.32], col, 11); m.quad([x + .03, .74, -2.05], [x - .03, .74, -2.05], [C[0] - .03, 1.10, -2.32], [C[0] + .03, 1.10, -2.32], col, 11); m.quad([C[0] - .03, 1.1, -2.32], [C[0] + .03, 1.1, -2.32], [D[0] + .03, .92, -1.7], [D[0] - .03, .92, -1.7], col, 11); hull.quad([x + .03, .72, -1], [x + .03, .74, -2.05], [C[0] + .03, 1.1, -2.32], [D[0] + .03, .92, -1.7], col); hull.quad([D[0] - .03, .92, -1.7], [C[0] - .03, 1.1, -2.32], [x - .03, .74, -2.05], [x - .03, .72, -1], col); }
      const u = Signs.uv(31); m.quad([.24, .40, rear - .03], [-.24, .40, rear - .03], [-.24, .52, rear - .03], [.24, .52, rear - .03], [1, 1, 1], 5, u);
    } else if (k === 'juno') { lamp(0, .70, .82, .045, [1.2, .15, .55], 12, 1); lamp(0, .45, .55, .09, [.07, .06, .10], 0, 1); for (const e of [-1, 1]) { head(e * .48, .38, .18, .022, 2.32, [1.1, .9, 1.3], 2); m.box([e * .62, 1.02, -1.92], [.03, .16, .1], [.2, .18, .28]); m.box([e * .22, .3, rear], [.09, .05, .08], [.6, .6, .66]); } m.box([0, 1.2, -1.98], [.88, .025, .2], col, 10); hull.box([0, 1.2, -1.98], [.88, .025, .2], col);
    } else { for (const e of [-1, 1]) { lamp(e * .66, .72, .2, .07, k === 'toll' ? [.2, 1.3, .8] : [1.3, .18, .12], 12, 1); head(e * .64, .68, .2, .07, t.L1 - .02, k === 'toll' ? [.6, 1.3, 1] : [1.2, 1.1, .85], 1.8); } m.box([0, .42, rear], [.84, .06, .05], [.45, .46, .52]); m.box([0, .42, front], [.84, .06, .05], [.45, .46, .52]); m.box([0, .66, front], [.4, .08, .03], [.2, .2, .26]);
      if (k === 'toll') { m.box([0, top + .06, -.2], [.55, .05, .1], [.35, 1.4, .9], 1, [1, 0, 0], [0, 0, 1], [0, 1, 0], 2.2); } else if (t.sign) m.box([0, top + .1, -.2], [.26, .09, .09], [1.3, 1, .4], 1, [1, 0, 0], [0, 0, 1], [0, 1, 0], 1.6); }
    // Wheels, separate so they can spin and steer
    const wh = new Mesh(), r = t.rw, W2 = .13, seg = 18; for (let i = 0; i < seg; i++) { const a = i / seg * TAU, b = (i + 1) / seg * TAU, A = [Math.cos(a), Math.sin(a)], B = [Math.cos(b), Math.sin(b)]; const na = [0, A[1], A[0]], nb = [0, B[1], B[0]], q = (x, d, k2) => [x, d[1] * r * k2, d[0] * r * k2]; const tc = [.07, .07, .09]; for (const [p, n] of [[q(-W2, A, 1), na], [q(W2, B, 1), nb], [q(W2, A, 1), na], [q(-W2, A, 1), na], [q(-W2, B, 1), nb], [q(W2, B, 1), nb]]) wh.v(p, n, tc, 0, 1, 0);
      for (const e of [-1, 1]) { const f = (p1, p2, p3, c2, mt = 0) => { const o = e > 0 ? [p1, p2, p3] : [p1, p3, p2]; o.forEach(p => wh.v(p, [e, 0, 0], c2, mt, 1, 0)); }; f(q(e * W2, A, 1), q(e * W2, B, .68), q(e * W2, B, 1), tc); f(q(e * W2, A, 1), q(e * W2, A, .68), q(e * W2, B, .68), tc); const sp = Math.floor(i / seg * 10 + .001) % 2 === 0, rc = sp ? [.82, .82, .88] : [.12, .12, .16]; f([e * (W2 - .03), 0, 0], q(e * (W2 + .005), B, .68), q(e * (W2 + .005), A, .68), rc); } }
    return { body: m.done(), hull: hull.done(), wheel: wh.done(), wR: t.wR, wF: t.wF, rw: t.rw, tw: t.w(t.wR) - .12, tail: k === 'hibi' ? [[.52, .60, rear], [-.52, .60, rear]] : [[.66, .7, rear], [-.66, .7, rear]] };
  }
  function truckMesh() { const m = new Mesh(), h = new Mesh(); for (const T of [m, h]) { T.box([0, 2.1, -1.2], [1.25, 1.5, 3.6], [1, 1, 1], 10); T.box([0, 1.55, 3.6], [1.15, 1.05, .95], [1, 1, 1], 11); } m.box([0, .5, 0], [1.1, .2, 4.3], [.1, .1, .13]); m.box([0, 1.95, 4.58], [1.0, .42, .03], [.12, .16, .26], 6); for (const e of [-1, 1]) { m.box([e * .85, .75, -4.82], [.22, .09, .03], [1.3, .18, .12], 12); m.box([e * .8, .8, 4.58], [.18, .12, .03], [1.2, 1.1, .85], 1, [1, 0, 0], [0, 0, 1], [0, 1, 0], 1.7); for (const z of [-3.4, -2.3, 3.2]) m.box([e * 1.02, .5, z], [.16, .48, .48], [.06, .06, .08]); } const u = Signs.uv(27); m.quad([1.1, 1.2, -4.83], [-1.1, 1.2, -4.83], [-1.1, 2.3, -4.83], [1.1, 2.3, -4.83], [.7, 1, 1], 5, u); return { body: m.done(), hull: h.done(), wheel: null, tail: [[.85, .75, -4.8], [-.85, .75, -4.8]] }; }
  function busMesh() { const m = new Mesh(), h = new Mesh(); for (const T of [m, h]) { T.box([0, 1.15, 0], [1.22, .78, 4.7], [1, 1, 1], 11); T.box([0, 2.95, 0], [1.2, .2, 4.65], [1, 1, 1], 10); } m.box([0, 2.32, 0], [1.16, .5, 4.6], [.12, .17, .28], 6); for (let i = 0; i < 7; i++) for (const e of [-1, 1]) m.box([e * 1.18, 2.32, -4.2 + i * 1.4], [.03, .5, .07], [1, 1, 1], 10); for (const e of [-1, 1]) { for (let i = 0; i < 6; i++) m.box([e * 1.185, 2.32, -3.5 + i * 1.4], [.01, .34, .55], [1.1, .85, .5], 1, [1, 0, 0], [0, 0, 1], [0, 1, 0], .75); m.box([e * .9, .95, -4.73], [.2, .13, .03], [1.3, .18, .12], 12); m.box([e * .85, .85, 4.73], [.2, .14, .03], [1.2, 1.1, .85], 1, [1, 0, 0], [0, 0, 1], [0, 1, 0], 1.7); for (const z of [-2.9, 3]) m.box([e * 1.1, .48, z], [.16, .48, .48], [.06, .06, .08]); } m.box([0, .4, 0], [1.05, .14, 4.4], [.1, .1, .13]); const u = Signs.uv(6); m.quad([.8, 2.62, -4.72], [-.8, 2.62, -4.72], [-.8, 3.1, -4.72], [.8, 3.1, -4.72], [.8, 1, 1], 5, u); return { body: m.done(), hull: h.done(), wheel: null, tail: [] }; }
  // The Sweeper: a road-wide machine with a glowing roller where the road goes in.
  function sweepMesh() { const m = new Mesh(), h = new Mesh(); for (const T of [m, h]) { T.box([0, 2.6, .6], [2.9, 1.5, 3.6], [1, 1, 1], 10); T.box([0, 4.6, 2.2], [1.5, .7, 1.3], [1, 1, 1], 11); T.box([0, 1.0, -3.6], [3.5, .25, .5], [1, 1, 1], 11); for (const e of [-1, 1]) T.box([e * 3.1, 1.3, 1], [.5, 1.1, 2.8], [1, 1, 1], 11); } m.box([0, 4.7, 3.52], [1.3, .45, .04], [.5, 1.3, .9], 1); m.box([0, .9, 5], [3.4, .85, .85], [.95, 1.3, 1.2], 1, [1, 0, 0], [0, 0, 1], [0, 1, 0], 1.3); const u = Signs.uv(30); m.quad([2.2, 2.0, -3.04], [-2.2, 2.0, -3.04], [-2.2, 3.8, -3.04], [2.2, 3.8, -3.04], [1, 1, 1], 5, u); for (const e of [-1, 1]) { for (let i = 0; i < 3; i++) m.box([e * 2.55, 1.7 + i * .8, -3.06], [.22, .28, .03], i % 2 ? [1.3, .7, .15] : [1.3, .18, .12], 12); for (let i = 0; i < 4; i++) m.box([e * 3.62, 1.3, -1 + i * 1.3], [.03, .5, .3], [1.2, .9, .2], 1); m.box([e * 1.2, 5.45, 2.2], [.3, .18, .3], [.4, 1.3, .8], 1, [1, 0, 0], [0, 0, 1], [0, 1, 0], 1.8); for (const z of [-2.2, 0, 2.2]) m.box([e * 2.6, .55, z], [.5, .55, .6], [.06, .06, .08]); } return { body: m.done(), hull: h.done(), wheel: null, tail: [] }; }
  const kinds = { rin: { m: 'juno', paint: hex('#ffd83a'), paint2: hex('#22222c') }, first: { m: 'hibi', paint: hex('#fff6e0'), paint2: hex('#d8402e') }, bus: { paint: hex('#c4baa0'), paint2: hex('#3058a8') }, sweep: { paint: hex('#2a4a46'), paint2: hex('#e0a83a') }, hibi: { paint: hex('#f6efe2'), paint2: hex('#f0602a') }, juno: { paint: hex('#c8b8f4'), paint2: hex('#2a1840') }, toll: { paint: hex('#16211f'), paint2: hex('#2c8a62') }, taxi: { paint: hex('#f0b428'), paint2: hex('#2a2a38') }, blue: { m: 'taxi', paint: hex('#3a6ec0'), paint2: hex('#c8ccd8') }, red: { m: 'taxi', paint: hex('#b8384a'), paint2: hex('#e0d8d0') }, white: { m: 'taxi', paint: hex('#d8dce4'), paint2: hex('#6a7080') }, truck: { paint: hex('#c8ccd4'), paint2: hex('#2f8f86') } };
  function drawCar(kind, q) { // q: {p, r, u, f, steer, spin, brake, lean, pitch, fade}
    const K = kinds[kind], mk = K.m || kind, C = CAR[mk] || (CAR[mk] = mk === 'truck' ? truckMesh() : mk === 'bus' ? busMesh() : mk === 'sweep' ? sweepMesh() : carMesh(mk)); let { r, u, f } = q; r = V.mul(r, -1); // model x runs left so that x, y, z stay right-handed
    const ln = q.lean || 0, pt = q.pitch || 0; const r2 = V.norm(V.mad(r, u, ln)), f2 = V.norm(V.mad(f, u, pt)), u2 = V.norm(V.cross(f2, r2)), model = M4.basis(q.p, r2, u2, f2), o = { model, paint: q.paint || K.paint, paint2: K.paint2, brake: q.brake || 0, fade: q.fade ?? 1 };
    if (o.fade >= 1) R.outline(C.hull, o, q.px || 2.1); R.draw(C.body, o);
    if (C.wheel) for (const [z, st] of [[C.wF, q.steer || 0], [C.wR, 0]]) for (const e of [-1, 1]) { const c = Math.cos(st), s = Math.sin(st), wr = V.norm(V.add(V.mul(r, c), V.mul(f, -s))), wf = V.norm(V.add(V.mul(f, c), V.mul(r, s))), a = q.spin || 0, ff = V.norm(V.add(V.mul(wf, Math.cos(a)), V.mul(u, -Math.sin(a)))), uu = V.cross(ff, wr), p = V.add(q.p, V.add(V.mul(r, e * C.tw), V.add(V.mul(u, C.rw), V.mul(f, z)))); R.draw(C.wheel, { model: M4.basis(p, wr, uu, ff), fade: o.fade }); }
    return C;
  }
  // Soft blob under each car
  function shadow(m, p, r, u, f, w = 1.35, l = 2.9) { const P = (a, b) => [0, 1, 2].map(i => p[i] + u[i] * .05 + r[i] * a * w + f[i] * b * l); m.push(...quadV(P(-1, -1), P(1, -1), P(1, 1), P(-1, 1), [0, 0, 0], 14)); }
  function quadV(a, b, c, d, col, mat, g = 1) { const o = []; for (const [p, u, v] of [[a, 0, 0], [b, 1, 0], [c, 1, 1], [a, 0, 0], [c, 1, 1], [d, 0, 1]]) o.push(p[0], p[1], p[2], 0, 1, 0, col[0] * g, col[1] * g, col[2] * g, mat, u, v); return o; }
  function sprite(arr, p, size, col, mat, g = 1) { const r = R.cam.right, u = R.cam.up, P = (a, b) => [0, 1, 2].map(i => p[i] + r[i] * a * size + u[i] * b * size); arr.push(...quadV(P(-1, -1), P(1, -1), P(1, 1), P(-1, 1), col, mat, g)); }
  return { build, free, drawStatic, drawCar, shadow, sprite, quadV, kinds };
})();
