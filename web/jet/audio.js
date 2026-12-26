// Everything you hear is synthesised: the engine, the air, the city below, things that pass you by, and music that follows the flying.
const CHORDS = { day: [[50, 57, 62, 66, 69], [45, 57, 61, 64, 69], [47, 54, 62, 66, 71], [43, 55, 59, 62, 69]], night: [[47, 54, 62, 66, 69], [43, 55, 59, 62, 66], [50, 57, 61, 66, 69], [45, 52, 61, 64, 71]] }, hz = m => 440 * 2 ** ((m - 69) / 12);
export class Sound {
  constructor() { this.on = true; this.music = true; this.mood = 0; this.duck = 1; }
  start() { // from a tap
    if (this.ctx) { this.ctx.resume(); return; } const C = window.AudioContext || window.webkitAudioContext; if (!C) return; const c = this.ctx = new C(), out = this.out = c.createGain(), comp = c.createDynamicsCompressor(); out.gain.value = this.on ? .8 : 0; out.connect(comp).connect(c.destination);
    this.air = c.createGain(); this.cab = c.createBiquadFilter(); this.cab.type = 'lowpass'; this.cab.frequency.value = 18000; this.air.connect(this.cab).connect(out); this.fx = c.createGain(); this.fx.gain.value = 1.15; this.fx.connect(out); this.tune = c.createGain(); this.tune.gain.value = 0; this.soft = c.createBiquadFilter(); this.soft.type = 'lowpass'; this.soft.frequency.value = 900; this.soft.connect(this.tune).connect(out);
    { const d = c.createDelay(1), g = c.createGain(), w = c.createGain(); d.delayTime.value = .4688; g.gain.value = .36; w.gain.value = .35; this.soft.connect(d); d.connect(g).connect(d); d.connect(w).connect(this.tune); }
    const n = c.sampleRate * 4, b = this.buf = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; l = .985 * l + .015 * w; d[i] = w * .4 + l * 4.5; } for (let i = 0; i < 6000; i++) { const k = i / 6000; d[n - 6000 + i] = d[n - 6000 + i] * (1 - k) + d[i] * k; }
    const loop = (type, f, q, rate = 1, to = this.air) => { const s = c.createBufferSource(), k = c.createBiquadFilter(), g = c.createGain(); s.buffer = b; s.loop = true; s.playbackRate.value = rate; k.type = type; k.frequency.value = f; k.Q.value = q; g.gain.value = 0; s.connect(k).connect(g).connect(to); s.start(0, Math.random() * 3); return { s, k, g }; };
    this.roar = loop('lowpass', 420, .6, .7); this.burn = loop('bandpass', 210, .8, .5); this.wind = loop('bandpass', 1400, .5, 1.3); this.city = loop('lowpass', 240, .3, .45); this.river = loop('highpass', 2600, .3, 1);
    this.far = [['lowpass', 520, .8], ['bandpass', 380, .5]].map(([t, f, r]) => { const p = this.spot(900); p.connect(this.fx); const o = loop(t, f, .7, r, p); o.p = p; return o; });
    { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = 1.6; g.gain.value = .5; o.connect(g).connect(this.far[1].g.gain); o.start(); this.far[1].beat = g; g.gain.value = 0; }
    this.whine = [1, 1.503].map(m => { const o = c.createOscillator(), g = c.createGain(); o.type = 'triangle'; g.gain.value = 0; o.connect(g).connect(this.air); o.start(); return { o, g, m }; }); this.beat = 0; this.next = c.currentTime + .2;
    { const g = this.gun = loop('lowpass', 1500, 1.2, .8, this.fx), a = c.createGain(), o = c.createOscillator(), m = c.createGain(); g.g.disconnect(); g.g.connect(a).connect(this.fx); a.gain.value = .5; o.type = 'sawtooth'; o.frequency.value = -20; m.gain.value = .5; o.connect(m).connect(a.gain); o.start(); const b = c.createOscillator(); b.type = 'square'; b.frequency.value = 20; const l = c.createBiquadFilter(); l.type = 'lowpass'; l.frequency.value = 190; const v = c.createGain(); v.gain.value = .55; b.connect(l).connect(v).connect(g.g); b.start(); }
  }
  spot(ref = 40) { const p = this.ctx.createPanner(); p.panningModel = 'equalpower'; p.distanceModel = 'inverse'; p.refDistance = ref; p.rolloffFactor = 1.4; return p; }
  move(p, v) { if (p.positionX) { p.positionX.value = v.x; p.positionY.value = v.y; p.positionZ.value = v.z; } else p.setPosition(v.x, v.y, v.z); }
  setOn(v) { this.on = v; if (this.ctx) this.out.gain.setTargetAtTime(v ? .8 : 0, this.ctx.currentTime, .05); }
  hush(v) { if (this.ctx) v ? this.ctx.suspend() : this.ctx.resume(); }
  frame(o) { // speed, boost, pull, low, town, water, heat, night, cam, plane, boat
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime, s = (p, v, k = .12) => p.setTargetAtTime(v, t, k), r = o.speed / 290;
    s(this.roar.g.gain, .13 + r * .22 + o.boost * .2 + o.low * .14); s(this.roar.k.frequency, 260 + r * 700 + o.boost * 500); s(this.burn.g.gain, o.boost * .62); s(this.wind.g.gain, .02 + r * .09 + o.pull * .13); s(this.wind.k.frequency, 900 + r * 1500 + o.pull * 700); for (const w of this.whine) { s(w.o.frequency, (900 + r * 1100 + o.boost * 200) * w.m, .25); s(w.g.gain, .005 + r * .005); }
    s(this.city.g.gain, o.town * .34, .5); s(this.river.g.gain, o.water * .09, .3); const L = c.listener, q = o.cam.matrixWorld.elements; if (L.positionX) { L.positionX.value = q[12]; L.positionY.value = q[13]; L.positionZ.value = q[14]; L.forwardX.value = -q[8]; L.forwardY.value = -q[9]; L.forwardZ.value = -q[10]; L.upX.value = q[4]; L.upY.value = q[5]; L.upZ.value = q[6]; } else { L.setPosition(q[12], q[13], q[14]); L.setOrientation(-q[8], -q[9], -q[10], q[4], q[5], q[6]); }
    s(this.cab.frequency, o.inside ? 750 : 18000, .08); s(this.air.gain, o.inside ? .85 : 1, .08); // the canopy keeps the hiss out and lets the rumble in
    [o.plane, o.boat].forEach((p, i) => { const f = this.far[i]; if (p) { this.move(f.p, p); const d = Math.hypot(p.x - q[12], p.y - q[13], p.z - q[14]), v = f.d && o.dt ? Math.max(-250, Math.min(250, (d - f.d) / o.dt)) : 0; f.d = d; s(f.s.playbackRate, [.8, .5][i] * 340 / (340 + v), .1); } else f.d = 0; s(f.g.gain, p ? [1.3, .5][i] : 0, .3); if (i) s(f.beat.gain, p ? .4 : 0); });
    this.mood += (o.heat - this.mood) * (1 - Math.exp(-o.dt * .72)); this.duck += (1 - this.duck) * (1 - Math.exp(-o.dt * 1.2)); s(this.tune.gain, this.music ? .5 * this.duck : 0, .15); s(this.soft.frequency, 700 + this.mood * 5200 - o.night * 250, .4); this.play(o.night > .5 ? 'night' : 'day');
  }
  // music at 96 beats a minute, written a moment ahead: chords always, then bass, then plucked notes, then drums as things heat up
  play(key) {
    const c = this.ctx, S = 60 / 96 / 4; if (this.next < c.currentTime - .5) this.next = c.currentTime + .05; if (!this.music) { this.next = c.currentTime + .05; return; }
    while (this.next < c.currentTime + .22) { const b = this.beat++, t = this.next, q = b % 16, bar = (b / 16 | 0), ch = CHORDS[key][(bar / 2 | 0) % 4], m = this.mood; this.next += S;
      if (b % 32 === 0) for (const [i, n] of ch.slice(1).entries()) this.note(hz(n), t, S * 34, .032, 'sawtooth', 1.4, (i - 1.5) * 5);
      if (m > .22 && (q === 0 || q === 6 || q === 10)) this.note(hz(ch[0] - 12 + (q === 10 ? 12 : 0)), t, S * 4, .13, 'triangle', .01); if (m > .34 && (q % 2 === 0 || m > .8)) this.note(hz(ch[[1, 3, 2, 4, 3, 2, 4, 1][(q + bar * 3) % 8]] + (q % 8 > 4 ? 12 : 0)), t, .34, .04 + .03 * (q % 4 === 0), 'triangle', .004);
      if (m > .5 && q % 4 === 2) this.drum('highpass', 7000, .05, .10, t); if (m > .62 && (q === 0 || q === 8 || (q === 11 && bar % 2))) { this.note(120, t, .26, .5, 'sine', .003, 0, 42); } if (m > .72 && (q === 4 || q === 12)) this.drum('bandpass', 1900, .16, .26, t); }
  }
  note(f, t, len, vol, type, rise, cents = 0, to = f) { const c = this.ctx, o = c.createOscillator(), g = c.createGain(); o.type = type; o.detune.value = cents; o.frequency.setValueAtTime(f, t); if (to !== f) o.frequency.exponentialRampToValueAtTime(to, t + len * .6); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + rise); if (rise > .5) { g.gain.setValueAtTime(vol, t + len - 1.2); g.gain.linearRampToValueAtTime(0, t + len); } else g.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(g).connect(this.soft); o.start(t); o.stop(t + len + .05); }
  drum(type, f, len, vol, t) { const c = this.ctx, s = c.createBufferSource(), l = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.buf; l.type = type; l.frequency.value = f; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + len); s.connect(l).connect(g).connect(this.tune); s.start(t, Math.random() * 3, len + .05); }
  tone(f, len, vol, type = 'sine', to = f, wait = 0) { if (!this.ctx) return; const c = this.ctx, t = c.currentTime + wait, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(g).connect(this.fx); o.start(t); o.stop(t + len + .05); }
  hiss(f, len, vol, to, at, wait = 0, ref) { if (!this.ctx) return; const c = this.ctx, t = c.currentTime + wait, s = c.createBufferSource(), l = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.buf; l.type = 'lowpass'; l.frequency.setValueAtTime(f, t); l.frequency.exponentialRampToValueAtTime(to, t + len); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + (at ? .05 : .004)); g.gain.exponentialRampToValueAtTime(.0001, t + len); s.connect(l).connect(g); if (at) { const p = this.spot(ref); this.move(p, at); g.connect(p).connect(this.fx); } else g.connect(this.fx); s.start(t, Math.random()); s.stop(t + len); }
  ring(i) { this.duck = .7; const f = 293.66 * 2 ** ([0, 2, 4, 7, 9][i % 5] / 12 + Math.floor(i / 5) % 2); this.tone(f * 2, .5, .16, 'triangle'); this.tone(f * 3, .3, .06); this.hiss(2400, .35, .22, 500); }
  tap() { this.tone(1175, .05, .045, 'triangle'); }
  miss() { this.tone(220, .4, .14, 'triangle', 140); }
  found() { this.duck = .35; [587, 740, 880, 1175].forEach((f, i) => this.tone(f, .7, .13, 'triangle', f, i * .09)); }
  bank(n) { const k = Math.min(4, 1 + n / 1500 | 0); for (let i = 0; i <= k; i++) this.tone(587.33 * 2 ** ([0, 4, 7, 9, 12][i] / 12), .28, .08, 'triangle', undefined, i * .06); }
  count(go) { this.tone(go ? 880 : 440, go ? .6 : .18, .16, 'triangle'); }
  win() { this.duck = .15; [587, 740, 880, 1175, 1480].forEach((f, i) => { this.tone(f, 1, .13, 'triangle', f, i * .12); this.tone(f / 2, 1, .08, 'sine', f / 2, i * .12); }); }
  crash() { this.duck = 0; this.mood = 0; this.burst(1.5); [.13, .3, .52].forEach(w => this.hiss(1300, .9, .7, 60, null, w)); for (let i = 0; i < 9; i++) this.tone(700 + Math.random() * 1900, .07, .05, 'square', 300, .5 + Math.random() * 1.3); }
  burst(v, at, wait = 0) { this.hiss(9000, .16, v, 700, at, wait, 260); this.hiss(1900, 1.5, v * 1.2, 55, at, wait, 260); this.hiss(320, 3, v * .9, 38, at, wait + .08, 260); if (!at) this.tone(78, 1.8, .9, 'sine', 24, wait); }
  gunfire(on) { if (!this.ctx || this.shooting === on) return; this.shooting = on; this.gun.g.gain.setTargetAtTime(on ? .75 : 0, this.ctx.currentTime, on ? .006 : .025); if (!on) this.hiss(900, .5, .25, 90); }
  missile() { this.tone(140, .12, .25, 'square', 60); this.hiss(700, .2, .5, 3000); this.hiss(4200, 1.8, .85, 240, null, .2); }
  locked() { this.tone(1320, .07, .08, 'square'); this.tone(1320, .07, .08, 'square', 1320, .11); }
  ping() { this.tone(2100, .06, .07, 'triangle', 1500); }
  rumble(at, v) { this.hiss(420, 3.2, Math.min(1.6, .5 + v * .5), 40, at, .1, 320); this.hiss(1500, 1.6, .35, 160, at, .5, 260); }
  shot(rate) { rate > .5 ? (this.tone(1800, .22, .16, 'sawtooth', 90), this.hiss(7000, .3, .5, 500)) : this.tone(760, .10, .07, 'square', 240); }
  zap(at) { this.hiss(3400, .12, .5, 700, at, 0, 120); }
  hurt(shield) { shield ? this.tone(520, .16, .12, 'triangle', 260) : this.hiss(1500, .3, .7, 120); }
  alarm() { for (const t of [0, .16, .32]) this.tone(980, .09, .09, 'square', 980, t); }
  charge(k) { const l = k === 'sun' ? 2 : .8; this.tone(90, l, .3, 'sawtooth', 620); this.tone(180, l, .12, 'triangle', 1900); }
  dock() { this.duck = .4; [294, 392, 440, 587].forEach((f, i) => this.tone(f, 1.6, .10, 'triangle', f, i * .16)); this.hiss(1200, 1.4, .35, 200, null, .5); }
  buy() { [880, 1175, 1760].forEach((f, i) => this.tone(f, .25, .09, 'triangle', f, i * .07)); }
  splash() { this.duck = 0; this.mood = 0; this.hiss(5000, 1.6, 1.1, 300); this.tone(70, .7, .5, 'sine', 35); }
  pass(at) { this.hiss(2600, .6, .9, 240, at, 0, 26); }
  boom(at, cam, v = 1.1) { const d = Math.hypot(at.x - cam.position.x, at.y - cam.position.y, at.z - cam.position.z); if (d < 3500) this.burst(v, at, d / 340); } // sound takes its time
}
