// All sound is made here: no audio files.
const Snd = {
  c: null, vol: 1,
  start() {
    if (this.c) { this.c.resume(); return; } const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    try { this.c = new C(); } catch { return; } const c = this.c; this.out = c.createGain(); this.out.gain.value = .8 * this.vol; const k = c.createDynamicsCompressor(); this.out.connect(k); k.connect(c.destination);
    const n = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; this.nb = n;
    const w = this.noise(0, 1e9, 1), f = c.createBiquadFilter(), g = c.createGain(); f.type = 'bandpass'; f.frequency.value = 320; f.Q.value = .6; g.gain.value = .035; const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = .13; lg.gain.value = 150; l.connect(lg); lg.connect(f.frequency); l.start(); w.connect(f); f.connect(g); g.connect(this.out); // wind
    this.next = c.currentTime + .1; this.stepN = 0; this.heat = 0;
  },
  mute(m) { this.vol = m ? 0 : 1; if (this.c) this.out.gain.value = .8 * this.vol; },
  noise(t, len, loop) { const s = this.c.createBufferSource(); s.buffer = this.nb; s.loop = !!loop; s.start(t || 0, Math.random()); if (len < 1e8) s.stop(t + len); return s; },
  env(t, a, d, v, pan = 0) { const g = this.c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); if (this.c.createStereoPanner && pan) { const p = this.c.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(this.out); } else g.connect(this.out); return g; },
  tone(f, t, d, v, type = 'triangle', to, pan) { if (!this.c) return; const o = this.c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d); o.connect(this.env(t, .006, d, v, pan)); o.start(t); o.stop(t + d + .05); },
  hiss(t, d, v, f, q = 1, type = 'bandpass', pan) { if (!this.c) return; const b = this.c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; this.noise(t, d + .05).connect(b); b.connect(this.env(t, .004, d, v, pan)); },
  get t() { return this.c ? this.c.currentTime : 0; },
  step(v, wood, pan) { if (!this.c || v < .004) return; const t = this.t, r = .9 + Math.random() * .25; this.tone((wood ? 125 : 80) * r, t, .09, v * .8, 'sine', 50, pan); this.hiss(t, wood ? .05 : .1, v * .5, wood ? 900 * r : 2400 * r, .8, 'bandpass', pan); if (wood && Math.random() < .07) this.creak(v * .5); },
  creak(v = .1) { if (!this.c) return; const t = this.t, o = this.c.createOscillator(), f = this.c.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.setValueAtTime(70, t); o.frequency.linearRampToValueAtTime(130 + Math.random() * 60, t + .25); o.frequency.linearRampToValueAtTime(85, t + .5); f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 5; o.connect(f); f.connect(this.env(t, .1, .42, v * 1.4)); o.start(t); o.stop(t + .6); },
  door() { this.creak(.14); if (this.c) this.hiss(this.t + .42, .08, .18, 300, 1); },
  click() { if (!this.c) return; this.hiss(this.t, .02, .3, 3200, 2); this.tone(700, this.t, .03, .08, 'square'); },
  clunk() { if (!this.c) return; this.tone(150, this.t, .16, .5, 'square', 50); this.hiss(this.t, .08, .4, 900, 1); },
  zap() { if (!this.c) return; const t = this.t; for (let i = 0; i < 9; i++) this.hiss(t + i * .035 + Math.random() * .02, .03, .5, 1500 + Math.random() * 4500, 3); this.tone(120, t, .35, .3, 'sawtooth', 58); },
  fizz(v) { if (this.c) { for (let i = 0; i < 3; i++) this.hiss(this.t + i * .04, .025, v, 3500 + Math.random() * 3000, 4); } },
  powered() { if (!this.c) return; const t = this.t;[262, 330, 392, 523].forEach((f, i) => this.tone(f, t + i * .09, .5, .16)); this.tone(60, t, 1.4, .3, 'sawtooth', 120); },
  smash() { if (!this.c) return; const t = this.t; this.hiss(t, .25, .6, 5200, .7, 'highpass'); for (let i = 0; i < 6; i++) this.tone(2200 + Math.random() * 3500, t + Math.random() * .16, .12, .09, 'sine'); },
  snap() { if (!this.c) return; this.hiss(this.t, .06, .8, 2500, 1); this.tone(900, this.t, .3, .3, 'square', 200); },
  sting() { if (!this.c) return; const t = this.t;[110, 116.5, 220, 311, 330].forEach(f => this.tone(f, t, 1.1, .16, 'sawtooth', f * 1.03)); this.hiss(t, .5, .35, 700, .6); },
  heart() { if (!this.c) return; this.tone(62, this.t, .13, .5, 'sine', 40); this.tone(55, this.t + .19, .13, .35, 'sine', 38); },
  mumble(v, n = 4, up, pan = 0) { // a wordless grumble: buzz through two moving throat filters
    if (!this.c || v < .01) return; let t = this.t; for (let i = 0; i < n; i++) { const d = .1 + Math.random() * .13, o = this.c.createOscillator(); o.type = 'sawtooth'; const f = 88 + Math.random() * 40 + (up ? i * 16 : -i * 5); o.frequency.setValueAtTime(f, t); o.frequency.linearRampToValueAtTime(f * (up ? 1.25 : .85), t + d); const [a, b] = [[500, 900], [320, 800], [650, 1150], [350, 1900], [430, 1050]][Math.floor(Math.random() * 5)]; for (const [q, g] of [[a, 1], [b, .6]]) { const k = this.c.createBiquadFilter(); k.type = 'bandpass'; k.frequency.value = q; k.Q.value = 7; o.connect(k); k.connect(this.env(t, .03, d, v * g * 1.6, pan)); } o.start(t); o.stop(t + d + .1); t += d + .03; } },
  // sneaky pizzicato at rest, a driving bass line when chased, a waltz at the end
  music(mode, heat) {
    if (!this.c) return; this.heat += (heat - this.heat) * .05; const chase = mode === 'chase', waltz = mode === 'waltz', len = waltz ? .2 : chase ? .125 : .24;
    if (this.next < this.t - .5) this.next = this.t + .05;
    while (this.next < this.t + .12) {
      const n = this.stepN++, t = this.next, hz = m => 440 * Math.pow(2, (m - 69) / 12);
      if (waltz) { const bar = Math.floor(n / 6) % 8, ch = [[60, 64, 67], [60, 64, 67], [67, 71, 74], [67, 71, 74], [65, 69, 72], [60, 64, 67], [67, 71, 77], [60, 64, 67]][bar], b = n % 6; if (b === 0) this.tone(hz(ch[0] - 24), t, .5, .22); if (b === 2 || b === 4) ch.forEach(m => this.tone(hz(m), t, .16, .05, 'square')); const mel = [79, 0, 76, 0, 79, 0, 84, 0, 83, 0, 79, 0, 77, 0, 74, 0, 77, 0, 83, 0, 81, 0, 79, 0, 77, 0, 81, 0, 84, 0, 83, 79, 76, 0, 72, 0, 74, 0, 79, 0, 83, 0, 84, 0, 84, 0, 0, 0][n % 48]; if (mel) { this.tone(hz(mel), t, .3, .1, 'sine'); this.tone(hz(mel + 12), t, .2, .035, 'triangle'); } }
      else if (chase) { const r = [38, 38, 41, 37][Math.floor(n / 16) % 4]; this.tone(hz(r + [0, 12, 0, 0, 12, 0, 11, 0][n % 8] ), t, .12, .17, 'sawtooth'); if (n % 4 === 0) { this.tone(110, t, .1, .4, 'sine', 40); } if (n % 4 === 2) this.hiss(t, .04, .12, 7000, 1, 'highpass'); if (n % 16 === 0 || n % 16 === 6 || n % 16 === 11)[r + 24, r + 27, r + 30].forEach(m => this.tone(hz(m), t, .13, .05, 'square')); }
      else { const p = [50, 0, 53, 0, 56, 0, 53, 57, 0, 0, 49, 0, 52, 0, 0, 0, 50, 0, 53, 0, 56, 0, 62, 61, 0, 0, 58, 0, 57, 0, 0, 0][n % 32]; if (p && (Math.floor(n / 32) % 3 !== 2 || this.heat > .3)) this.tone(hz(p), t, .16, .045 + this.heat * .07, 'triangle'); if (n % 16 === 0) this.tone(hz(38), t, 1.6, .05 + this.heat * .1, 'sine'); }
      this.next += len * (n % 2 && !chase && !waltz ? .85 : 1.05);
    }
  }
};
