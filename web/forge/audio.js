// Sound: recordings for the blows and the fire, synthesis for the small things. The pitch and mix follow the steel.
export class Sound {
  constructor() { this.on = true; this.ctx = null; this.buf = {}; }
  load(files) { this.files = files; } // name -> ArrayBuffer
  start() { // must be called from a tap
    if (this.ctx) { this.ctx.resume?.(); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return; const c = this.ctx = new C(), comp = c.createDynamicsCompressor();
    this.out = c.createGain(); this.out.gain.value = this.on ? .9 : 0; comp.threshold.value = -14; comp.ratio.value = 5; this.out.connect(comp).connect(c.destination);
    const n = c.sampleRate * 1.3, ir = c.createBuffer(2, n, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); let l = 0; for (let i = 0; i < n; i++) { l = l * .6 + (Math.random() * 2 - 1) * .4; d[i] = l * Math.exp(-i / n * 6.5); } }
    const rev = c.createConvolver(), wet = c.createGain(); rev.buffer = ir; wet.gain.value = .32; this.room = c.createGain(); this.room.connect(this.out); this.room.connect(rev).connect(wet).connect(this.out); // a stone room
    const nb = this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate), nd = nb.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    for (const [k, v] of Object.entries(this.files || {})) c.decodeAudioData(v.slice(0), b => { const d = b.getChannelData(0); let p = 0; for (const x of d) p = Math.max(p, Math.abs(x)); for (let i = 0; i < d.length; i++) d[i] /= p || 1; this.buf[k] = b; if (k === 'fire') this.fireLoop(b); }, () => {});
  }
  fireLoop(b) { const c = this.ctx, s = c.createBufferSource(), g = this.fireGain = c.createGain(), l = this.fireTone = c.createBiquadFilter(); l.type = 'lowpass'; l.frequency.value = 1800; s.buffer = b; s.loop = true; g.gain.value = .1; s.connect(l).connect(g).connect(this.room); s.start(); }
  setOn(v) { this.on = v; if (this.ctx) this.out.gain.setTargetAtTime(v ? .9 : 0, this.ctx.currentTime, .05); }
  pause(v) { if (this.ctx) v ? this.ctx.suspend() : this.ctx.resume(); }
  near(v) { if (this.fireGain) { const t = this.ctx.currentTime; this.fireGain.gain.setTargetAtTime(.10 + v * .3, t, .4); this.fireTone.frequency.setTargetAtTime(1500 + v * 7000, t, .4); } }
  play(k, vol, rate = 1) { const b = this.buf[k]; if (!b) return; const c = this.ctx, s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.playbackRate.value = rate; g.gain.value = vol; s.connect(g).connect(this.room); s.start(); }
  tone(f, len, vol, to = f, type = 'sine') { if (!this.ctx) return; const c = this.ctx, t = c.currentTime, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + len); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(g).connect(this.room); o.start(); o.stop(t + len); }
  hiss(f, len, vol, type = 'bandpass', q = .8) { if (!this.ctx) return; const c = this.ctx, t = c.currentTime, s = c.createBufferSource(), l = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; s.loop = true; l.type = type; l.frequency.value = f; l.Q.value = q; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + len * .15); g.gain.exponentialRampToValueAtTime(.0001, t + len); s.connect(l).connect(g).connect(this.room); s.start(t, Math.random()); s.stop(t + len); }
  // Hot steel swallows the blow; cold steel and bare anvil ring
  blow(power, T, miss) {
    if (!this.ctx) return; const r = Math.random, ring = miss ? 1 : Math.min(1, Math.max(0, (880 - T) / 260)), v = .35 + power * .65;
    if (!miss) { this.play('hot' + (1 + (r() * 6 | 0)), v * (1 - ring * .4), .86 + r() * .1 + ring * .2 - power * .06); this.tone(95, .13, .55 * v, 48); }
    this.play('ring' + (1 + (r() * 3 | 0)), v * (.10 + ring * .5), .92 + r() * .08 + ring * .06);
  }
  clank() { this.play('ring4', .09, 1.5 + Math.random() * .2); this.hiss(2600, .12, .12); }
  coals() { this.hiss(900, .3, .25, 'bandpass', .6); this.hiss(3200, .18, .1); }
  sizzle() { this.hiss(6200, .5, .10, 'highpass'); }
  crack() { this.tone(1900, .09, .5, 240, 'square'); this.hiss(3000, .12, .6); }
  perfect(n) { const s = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24][Math.min(n, 10)], f = 660 * 2 ** (s / 12); this.tone(f, .5, .10); this.tone(f * 2.01, .3, .035); }
  pump() { this.hiss(420, .55, .5, 'bandpass', .5); this.hiss(1500, .4, .14); }
  quench() { this.hiss(5200, 2.4, .5, 'highpass', .4); this.hiss(900, 1.7, .55, 'bandpass', .4); this.tone(120, .8, .3, 45); }
  grind(v) { if (!this.ctx || !this.noise) return; if (!this.gr) { const c = this.ctx, s = c.createBufferSource(), l = c.createBiquadFilter(), h = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; s.loop = true; s.playbackRate.value = .7; l.type = 'bandpass'; l.frequency.value = 3400; l.Q.value = 1.1; h.type = 'peaking'; h.frequency.value = 1250; h.gain.value = 13; h.Q.value = 5; g.gain.value = 0; s.connect(l).connect(h).connect(g).connect(this.room); s.start(); this.gr = { g, l }; } this.gr.g.gain.setTargetAtTime(v * .16, this.ctx.currentTime, .05); this.gr.l.frequency.setTargetAtTime(2900 + v * 900 + Math.sin(this.ctx.currentTime * 9) * 160, this.ctx.currentTime, .05); }
  swish() { this.hiss(2400, .22, .4, 'bandpass', .8); }
  chop(q) { this.hiss(700, .16, .9, 'lowpass', .5); this.tone(170, .14, .6, 60); if (q < .4) this.tone(300, .1, .2, 200, 'square'); else this.tone(2600, .5, .05); }
  ding(n = 0) { const f = [1046, 1318, 1568][n] || 1046; this.tone(f, .7, .09); this.tone(f * 2.76, .35, .025); }
  bell() { this.tone(1480, .9, .07); this.tone(2210, .7, .04); setTimeout(() => this.tone(1480, .8, .05), 130); }
  coin() { [0, 70, 140].forEach((d, i) => setTimeout(() => { this.tone(1900 + i * 420, .35, .07); this.tone(2870 + i * 600, .2, .03); }, d)); }
  no() { this.tone(170, .22, .2, 110, 'triangle'); }
  chime() { [523, 659, 784].forEach((f, i) => setTimeout(() => this.tone(f, 1.1, .08), i * 95)); }
}
