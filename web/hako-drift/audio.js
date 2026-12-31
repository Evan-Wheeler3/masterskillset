// All sound is synthesised: engine, tyres on wet road, rain, and three songs.
const f = n => 440 * 2 ** ((n - 69) / 12);
// lead: 16th notes, one letter per step; '.' holds, '-' rests. Letters count up the song's scale.
const SONGS = [
  { name: 'Hako Fire', bpm: 154, root: 57, prog: [[0, 3, 7], [-4, 0, 3], [-2, 2, 5], [-5, -1, 2], [0, 3, 7], [-4, 0, 3], [3, 7, 10], [-2, 2, 5]], scale: [0, 2, 3, 5, 7, 8, 10], kind: 'euro',
    lead: ['h..h..j.h.f.e.f.', 'e...c.e.f...h...', 'i..i..h.f.e.f.h.', 'l...k...i.h.f.g.', 'h..h..j.l.j.h.j.', 'm...l.j.h...j...', 'l..j..h.j..h..f.', 'i...h...f.e.f.g.'] },
  { name: 'Rain on Kabuki', bpm: 112, root: 53, prog: [[0, 4, 7, 11], [-1, 2, 7, 9], [-3, 0, 4, 7], [-5, -1, 2, 5], [5, 9, 12, 16], [4, 7, 11, 14], [2, 5, 9, 12], [-5, 0, 2, 5]], scale: [0, 2, 4, 5, 7, 9, 11], kind: 'city',
    lead: ['----i.h.j...h...', '--e.f.g.i.....g.', '----j.i.l...j...', 'i...h.f.g.......', '--l.m.l.j...i...', '--i.j.i.h.g.e...', '--f.g.h.j.i.h.f.', 'g.......--g.h.i.'] },
  { name: 'Bay Liner', bpm: 172, root: 52, prog: [[0, 3, 7, 10], [0, 3, 7, 10], [-4, 0, 3, 7], [-2, 2, 5, 9], [0, 3, 7, 10], [5, 8, 12, 15], [-4, 0, 3, 7], [-5, -1, 2, 7]], scale: [0, 2, 3, 5, 7, 8, 10], kind: 'dnb',
    lead: ['h.......j...l...', 'k.......h.......', 'j.......l...m...', 'l.......i.......', 'o.......n...l...', 'm.......j.......', 'l...j...h...j...', 'i.......--------'] },
];
export class Sound {
  constructor() { this.on = false; this.vol = { music: .8, fx: .9 }; this.song = 0; }
  get ready() { return this.ctx?.state === 'running'; }
  wake() { if (!this.ctx) { try { this.build(); } catch { return; } } if (this.ctx.state !== 'running') this.ctx.resume?.().catch(() => { }); }
  build() {
    const c = this.ctx = new (window.AudioContext || window.webkitAudioContext)(); try { navigator.audioSession.type = 'playback'; } catch { }   // play even with the iPhone's silent switch on
    const G = (v, to) => { const g = c.createGain(); g.gain.value = v; g.connect(to); return g; };
    const lim = c.createDynamicsCompressor(); lim.threshold.value = -12; lim.ratio.value = 8; lim.connect(c.destination); this.master = G(.85, lim); this.fx = G(this.vol.fx, this.master); this.mus = G(this.vol.music * .42, this.master);
    const n = this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const loop = (type, fr, q, v) => { const s = c.createBufferSource(), b = c.createBiquadFilter(), g = G(v, this.fx); s.buffer = n; s.loop = true; b.type = type; b.frequency.value = fr; b.Q.value = q; s.connect(b).connect(g); s.start(); return { b, g }; };
    this.rain = loop('highpass', 3200, .3, .05); this.hiss = loop('bandpass', 1500, 1.2, 0); this.wind = loop('lowpass', 500, .4, 0); this.scrapeN = loop('bandpass', 2600, 4, 0);
    // engine: firing pulses with odd half-orders, through a growling waveshaper
    const eg = this.eg = G(0, this.fx), lp = this.elp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 2; const sh = c.createWaveShaper(); sh.curve = new Float32Array(257).map((_, i) => Math.tanh((i / 128 - 1) * 2.6)); sh.connect(lp).connect(eg); const pre = G(.5, sh);
    this.osc = [[.5, .55, 'sawtooth'], [1, .7, 'sawtooth'], [1.5, .34, 'square'], [2.01, .22, 'sawtooth']].map(([m, v, t]) => { const o = c.createOscillator(); o.type = t; o.connect(G(v, pre)); o.start(); return { o, m }; });
    const sq = this.sq = c.createOscillator(); sq.type = 'triangle'; this.sqg = G(0, this.fx); sq.connect(this.sqg); sq.start(); const wh = this.wh = c.createOscillator(); wh.type = 'sine'; this.whg = G(0, this.fx); wh.connect(this.whg); wh.start();
    const dl = c.createDelay(1), fb = G(.32, dl); dl.connect(fb); dl.connect(this.mus); this.echo = G(.28, dl); this.dl = dl; this.step = 0; this.when = c.currentTime + .1; setInterval(() => this.seq(), 40);
  }
  levels(v) { this.vol = v; if (this.ctx) { this.fx.gain.value = v.fx; this.mus.gain.value = v.music * .42; } }
  engine(o) {   // rpm 0..1, gas, slip, speed, rain, scrape, boost
    if (!this.ctx) return; const t = this.ctx.currentTime, S = (p, v, k = .04) => p.setTargetAtTime(v, t, k), fr = 34 + o.rpm * 150 * (o.pitch || 1);
    for (const { o: q, m } of this.osc) S(q.frequency, fr * m, .03); S(this.elp.frequency, 260 + o.rpm * 1500 + o.gas * 1700); S(this.eg.gain, o.run ? .1 + o.gas * .13 + o.rpm * .04 : 0, .08);
    const sl = Math.min(1, Math.abs(o.slip) * 1.6) * Math.min(1, o.v / 16) * (o.drift ? 1 : .15); S(this.hiss.g.gain, sl * .42); S(this.hiss.b.frequency, 1100 + o.v * 26 + sl * 700); S(this.sqg.gain, sl * .035); S(this.sq.frequency, 620 + o.v * 7 + Math.sin(t * 31) * 24, .02);
    S(this.wind.g.gain, Math.min(.3, o.v * .0048)); S(this.wind.b.frequency, 300 + o.v * 18); S(this.rain.g.gain, .055 * o.rain, .2); S(this.scrapeN.g.gain, o.scrape * .4, .02); S(this.whg.gain, (o.boost ? .05 : 0) + o.gas * o.rpm * .008, .1); S(this.wh.frequency, 1800 + o.rpm * 2600 + (o.boost ? 900 : 0), .12);
  }
  hitN(fr, q, v, len, type = 'bandpass', to = this.fx, t = this.ctx.currentTime) { const c = this.ctx, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; b.type = type; b.frequency.value = fr; b.Q.value = q; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0008, t + len); s.connect(b).connect(g).connect(to); s.start(t, Math.random()); s.stop(t + len); }
  tone(n, len, v, type = 'square', to = this.fx, t = this.ctx.currentTime, det = 0, cut = 0, slide = 0) { const c = this.ctx, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f(n), t); if (slide) o.frequency.exponentialRampToValueAtTime(f(n + slide), t + len); o.detune.value = det; g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + .006); g.gain.setValueAtTime(v, t + len * .6); g.gain.exponentialRampToValueAtTime(.0008, t + len); if (cut) { const b = c.createBiquadFilter(); b.type = 'lowpass'; b.frequency.setValueAtTime(cut, t); b.frequency.exponentialRampToValueAtTime(cut * .35, t + len); o.connect(b).connect(g); } else o.connect(g); g.connect(to); o.start(t); o.stop(t + len + .02); return g; }
  play(n, k = 1) {
    if (!this.ready) return; const t = this.ctx.currentTime;
    if (n === 'crash') { this.hitN(240, .7, 1.1 * k, .5, 'lowpass'); this.hitN(2400, 2, .5 * k, .35); this.tone(34, .25, .6 * k, 'sine', this.fx, t, 0, 0, -12); } else if (n === 'tap') { this.hitN(900, 1.5, .5, .14); this.hitN(3800, 4, .25, .2); } else if (n === 'gear') this.hitN(1500, .9, .3, .13, 'highpass');
    else if (n === 'move') this.tone(76, .06, .14); else if (n === 'ok') { this.tone(76, .07, .16); this.tone(83, .16, .16, 'square', this.fx, t + .07); } else if (n === 'back') this.tone(64, .1, .14); else if (n === 'count') this.tone(69, .22, .3); else if (n === 'go') this.tone(81, .6, .32); else if (n === 'bank') [76, 80, 83, 88].forEach((m, i) => this.tone(m, .1, .13, 'square', this.fx, t + i * .055)); else if (n === 'switch') { this.tone(83, .08, .14); this.tone(90, .12, .14, 'square', this.fx, t + .07); } else if (n === 'nitro') this.hitN(700, .6, .6, .7); else if (n === 'lap') [72, 79, 84].forEach((m, i) => this.tone(m, .16, .18, 'square', this.fx, t + i * .09));
  }
  setSong(i) { this.song = (i + SONGS.length) % SONGS.length; this.step = 0; this.dl && (this.dl.delayTime.value = 45 / SONGS[this.song].bpm); return SONGS[this.song].name; }
  seq() {
    if (!this.ready || !this.vol.music) { this.when = (this.ctx?.currentTime || 0) + .1; return; } const c = this.ctx, S = SONGS[this.song], dt = 15 / S.bpm; if (this.when < c.currentTime - .3) this.when = c.currentTime + .05;
    for (; this.when < c.currentTime + .16; this.when += dt, this.step++) {
      const t = this.when, i = this.step % 16, bar = this.step / 16 | 0, ch = S.prog[bar % 8], sect = (bar >> 3) % 4, full = sect !== 0, m = this.mus, T = (...a) => this.tone(...a), root = S.root + ch[0];
      const kick = v => { this.tone(40, .16, v, 'sine', m, t, 0, 0, -16); this.hitN(3000, 1, v * .15, .02, 'bandpass', m, t); }, snare = v => { this.hitN(1900, .7, v, .16, 'bandpass', m, t); T(54, .08, v * .5, 'triangle', m, t); }, hat = (v, l = .035) => this.hitN(8500, .8, v, l, 'highpass', m, t);
      if (S.kind === 'euro') { if (i % 4 === 0) kick(1); if (i % 8 === 4) snare(.5); hat(i % 4 === 2 ? .28 : .1, i % 4 === 2 ? .09 : .03); T(root - 24 + (i % 4 === 2 ? 12 : i % 2 ? 12 : 0), dt * .85, i % 4 ? .34 : .2, 'sawtooth', m, t, 0, 900); if ([0, 3, 6, 10, 13].includes(i)) for (const n of ch) for (const d of [-9, 9]) T(S.root + n, dt * 2, .055, 'sawtooth', m, t, d, 3200); }
      else if (S.kind === 'city') { if ([0, 7, 10].includes(i)) kick(.9); if (i % 8 === 4) snare(.45); if (i % 2 === 0) hat(i % 4 === 2 ? .2 : .1, .05); if ([0, 3, 6, 8, 11, 14].includes(i)) T(root - 12 + (i === 6 || i === 14 ? 12 : i === 11 ? 7 : 0), dt * 1.7, .4, 'triangle', m, t, 0, 1400); if ([2, 5, 10, 13].includes(i)) for (const n of ch) { T(S.root + 12 + n, dt * 2.4, .075, 'triangle', m, t, 4); T(S.root + 24 + n, dt * 1.2, .018, 'sine', m, t); } }
      else { if ([0, 10].includes(i)) kick(1); if (i === 4 || i === 12) snare(.6); if (i === 7 || i === 9 || i === 15) snare(.13); hat(i % 2 ? .07 : .17); if (i % 8 === 0 || i === 6) for (const d of [-14, 14]) T(root - 24, dt * (i % 8 ? 2 : 5.5), .3, 'sawtooth', m, t, d, 520); if (i === 0) for (const n of ch) T(S.root + 12 + n, dt * 15, .05, 'sawtooth', m, t, n * 2, 1300); T(S.root + 24 + ch[(i * 3) % 4], dt * .8, .045, 'square', m, t, 0, 2400); }
      if (full) { const L = S.lead[bar % 8], q = L[i]; if (q !== '.' && q !== '-') { let n = 1; while (i + n < 16 && L[i + n] === '.') n++; const k = q.charCodeAt(0) - 97, note = S.root + 12 + S.scale[k % 7] + 12 * (k / 7 | 0) - 12, sq = S.kind === 'city' ? 'triangle' : 'sawtooth'; for (const d of [-7, 7]) { const g = T(note + (sect === 3 && S.kind === 'euro' ? 12 : 0), dt * n * .95, sq === 'triangle' ? .15 : .085, sq, m, t, d, 4200); g.connect(this.echo); } } }
    }
  }
}
export const songNames = SONGS.map(s => s.name);
