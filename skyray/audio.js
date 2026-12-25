// All sound is synthesised: wind, water, rain, thunder, a pad that follows the chapter, and chimes.
export class Sound {
  constructor() { this.on = true; this.ctx = null; }
  start() { // must be called from a tap
    if (this.ctx) { this.ctx.resume?.(); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    const c = this.ctx = new C(), out = this.out = c.createGain(), comp = c.createDynamicsCompressor(); out.gain.value = this.on ? .8 : 0; const mf = this.muffle = c.createBiquadFilter(); mf.type = 'lowpass'; mf.frequency.value = 18000; out.connect(mf).connect(comp).connect(c.destination);
    const n = c.sampleRate * 3, buf = this.buf = c.createBuffer(1, n, c.sampleRate), d = buf.getChannelData(0); let b = 0; for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; b = .97 * b + .03 * w; d[i] = w * .5 + b * 3; }
    for (let i = 0; i < 4000; i++) { const k = i / 4000; d[n - 4000 + i] = d[n - 4000 + i] * (1 - k) + d[i] * k; }
    const loop = (type, f, q) => { const s = c.createBufferSource(), l = c.createBiquadFilter(), g = c.createGain(); s.buffer = buf; s.loop = true; l.type = type; l.frequency.value = f; l.Q.value = q; g.gain.value = 0; s.connect(l).connect(g).connect(out); s.start(0, Math.random() * 2); return { l, g }; };
    this.wind = loop('bandpass', 420, .5); this.sea = loop('bandpass', 2600, .6); this.rain = loop('highpass', 3200, .3); this.low = loop('lowpass', 120, .4);
    // Echo for chimes and pad
    const dl = c.createDelay(1), fb = c.createGain(), wet = this.wet = c.createGain(); dl.delayTime.value = .31; fb.gain.value = .46; wet.gain.value = .5; wet.connect(dl).connect(fb).connect(dl); dl.connect(out);
    const pf = this.pf = c.createBiquadFilter(); pf.type = 'lowpass'; pf.frequency.value = 700; const pg = this.pg = c.createGain(); pg.gain.value = 0; pf.connect(pg); pg.connect(out); pg.connect(wet);
    this.pad = [0, 1, 2, 3].map(i => { const v = [-4, 4].map(det => { const o = c.createOscillator(); o.type = i ? 'triangle' : 'sawtooth'; o.detune.value = det + i; const g = c.createGain(); g.gain.value = i ? .09 : .05; o.connect(g).connect(pf); o.start(); return o; }); return v; });
  }
  setOn(v) { this.on = v; if (this.ctx) this.out.gain.setTargetAtTime(v ? .8 : 0, this.ctx.currentTime, .05); }
  pause(v) { if (this.ctx) v ? this.ctx.suspend() : this.ctx.resume(); }
  chord(notes) { this.notes = notes; if (this.ctx) this.pad.forEach((p, i) => p.forEach(o => o.frequency.setTargetAtTime(notes[i] * (i ? .5 : .25), this.ctx.currentTime, 1.4))); }
  dive(v) { if (this.ctx) this.muffle.frequency.setTargetAtTime(v ? 750 : 18000, this.ctx.currentTime, .07); }
  gate() { const n = this.notes || [220, 330, 440]; for (let i = 0; i < 8; i++) setTimeout(() => this.tone(n[i % 5] * (i > 4 ? 4 : 2), 1.8, .11, 'triangle'), i * 90); this.tone(55, 2.6, .5, 'sine', 82); this.hiss(200, 2.4, .4, 0, 6000); }
  click() { this.tone(660, .09, .07, 'triangle'); }
  tap(best) { this.tone(best ? 1320 : 880, .28, .16, 'triangle'); if (best) this.tone(1980, .4, .09); }
  near() { this.tone(52, 2.6, .5, 'sine', 90); this.hiss(200, 2.6, .5, 0, 2400); }
  charge() { this.tone(110, .9, .16, 'sawtooth', 440); this.hiss(400, .9, .25, 0, 4200); }
  boost() { [0, 2, 4].forEach((i, k) => setTimeout(() => this.tone((this.notes || [220, 277, 330, 370, 440])[i] * 2, .6, .10, 'triangle'), k * 65)); }
  whoosh() { this.hiss(700, .4, .6, 0, 5200); }
  cast(e) { const t = { Tide: () => { this.hiss(1800, .8, .8, 0, 300); }, Flame: () => { this.hiss(900, .9, .9, 0, 2600); this.tone(90, .7, .25, 'sawtooth', 50); }, Frost: () => { [2100, 2600, 3300, 1900].forEach((f, i) => setTimeout(() => this.tone(f, .3, .06), i * 45)); this.hiss(7000, .5, .3); }, Bloom: () => { [660, 880, 1100, 1320].forEach((f, i) => setTimeout(() => this.tone(f, .35, .06, 'triangle'), i * 50)); this.hiss(3000, .5, .3); }, Storm: () => { this.hiss(6500, .35, 1, 0, 900); this.tone(1400, .25, .14, 'square', 90); }, Shade: () => { this.tone(300, .8, .25, 'sawtooth', 40); this.tone(311, .8, .2, 'sawtooth', 42); }, Star: () => { [523, 784, 1047, 1568].forEach((f, i) => setTimeout(() => this.tone(f, .9, .09, 'triangle'), i * 45)); } }[e]; t?.(); }
  hit2(k) { this.hiss(2600, .28 + .15 * k, .55 * k, 0, 140); this.tone(170, .3, .4 * k, 'sine', 44, false); }
  boom() { this.hiss(1500, 1.8, 1.2, 0, 60); this.tone(70, 1.5, .9, 'sine', 26, false); this.tone(220, .7, .25, 'square', 40); }
  fall() { this.tone(330, 1.3, .16, 'triangle', 82); this.tone(247, 1.6, .12, 'triangle', 61); }
  cry() { this.tone(420, .5, .2, 'sawtooth', 760); this.tone(640, .7, .10, 'triangle', 1100); }
  warp() { this.hiss(200, 2.8, 1, 0, 7000); this.tone(60, 2.8, .5, 'sawtooth', 480); this.tone(90, 2.8, .2, 'triangle', 1440); }
  // A driving pulse under a duel
  battle(on) { clearInterval(this.loop); this.loop = 0; if (!on) return; let i = 0; this.loop = setInterval(() => { if (!this.ctx || this.ctx.state !== 'running') return; const n = this.notes || [220, 330, 440], s = i++ % 16, b = [0, 0, 1, 0, 2, 0, 1, 3][(i >> 1) % 8]; if (s % 4 === 0) this.tone(96, .22, .42, 'sine', 40, false); if (s % 8 === 4) this.hiss(2400, .13, .22, 0, 700); if (s % 2) this.hiss(8000, .04, .07); this.tone(n[b] / 2, .16, .085, 'sawtooth', n[b] / 2, false); if (s % 8 === 6) this.tone(n[(i >> 3) % 5] * 2, .5, .035, 'triangle'); }, 107); }
  roar() { this.tone(74, 2.2, .5, 'sawtooth', 31); this.tone(111, 1.6, .22, 'square', 40); this.hiss(700, 2.0, .7, 0, 90); }
  strike() { this.hiss(5200, .5, .9, 0, 200); this.tone(320, .6, .4, 'square', 60); this.tone(46, 1.2, .8, 'sine', 28, false); setTimeout(() => this.roar(), 160); }
  shot() { this.tone(520, .35, .12, 'sawtooth', 130); }
  ready() { const n = this.notes || [220, 330, 440]; this.tone(n[4 % n.length] * 2, .5, .12, 'triangle'); }
  frame(speed, skim, rain, surge, alive) {
    if (!this.ctx) return; const t = this.ctx.currentTime, s = (p, v, k = .15) => p.setTargetAtTime(v, t, k);
    s(this.wind.g.gain, alive * (.05 + speed * .0013 + surge * .16)); s(this.wind.l.frequency, 260 + speed * 6 + surge * 500); s(this.sea.g.gain, .012 + skim * .15, .07); s(this.sea.l.frequency, 1900 + skim * 1300);
    s(this.rain.g.gain, rain * .10, .5); s(this.low.g.gain, .10 + rain * .22, .5); s(this.pg.gain, .55, 1.5); s(this.pf.frequency, 480 + surge * 1500 + skim * 260, .3);
  }
  tone(f, len, vol, type = 'sine', to = f, echo = true) { if (!this.ctx) return; const c = this.ctx, t = c.currentTime, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(g); g.connect(this.out); if (echo) g.connect(this.wet); o.start(); o.stop(t + len + .05); }
  hiss(f, len, vol, delay = 0, to = f) { if (!this.ctx) return; const c = this.ctx, t = c.currentTime + delay, s = c.createBufferSource(), l = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.buf; s.loop = true; l.type = 'lowpass'; l.frequency.setValueAtTime(f, t); l.frequency.exponentialRampToValueAtTime(to, t + len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .03); g.gain.exponentialRampToValueAtTime(.0001, t + len); s.connect(l).connect(g).connect(this.out); s.start(t, Math.random() * 2); s.stop(t + len + .1); }
  mote(k) { const n = this.notes || [220, 330, 440], up = Math.min(k, 14), f = n[up % 5] * (2 + (up / 5 | 0)); this.tone(f, .7, .13); this.tone(f * 2.76, .22, .03); }
  hit() { this.hiss(900, .7, .9, 0, 60); this.tone(150, .5, .5, 'sine', 38, false); }
  surge() { this.hiss(300, 1.1, .5, 0, 5200); this.tone(110, .9, .22, 'sawtooth', 330); }
  bonus() { const n = this.notes || [220, 330, 440]; [0, 2, 4].forEach((i, k) => setTimeout(() => this.tone(n[i % n.length] * 2, .8, .09, 'triangle'), k * 70)); }
  splash() { this.hiss(3000, 1.8, .7, 0, 200); }
  thunder(delay) { this.hiss(520, 3.6, 1.1, delay, 50); this.hiss(2600, .3, .3, delay); }
  whale() { this.tone(180, 2.4, .16, 'sine', 96); setTimeout(() => this.tone(120, 2.2, .14, 'sine', 210), 900); }
}
