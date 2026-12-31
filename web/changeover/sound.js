// Everything you hear is synthesised: a small band, the projector, rain, the arc lamp and the room.
import { rng } from './vox.js';
const Q = { M: [0, 4, 7], m: [0, 3, 7], '7': [0, 4, 7, 10], M7: [0, 4, 7, 11], m7: [0, 3, 7, 10], M9: [0, 4, 11, 14] };
const hz = n => 440 * 2 ** ((n - 69) / 12);
export const TUNES = {
  booth: { bpm: 72, beats: 4, key: 53, seed: 5, soft: 1, prog: ['0M9', '9m7', '2m7', '7:7', '4m7', '9m7', '2m7', '7:7'] },
  west: { bpm: 104, beats: 4, key: 55, seed: 11, prog: ['0M', '0M', '5M', '0M', '9m', '5M', '7:7', '0M'] },
  moon: { bpm: 84, beats: 3, key: 57, seed: 23, soft: 1, prog: ['0M7', '4m7', '5M7', '4m7', '2m7', '5M7', '7:7', '0M7'] },
  sea: { bpm: 96, beats: 3, key: 50, seed: 31, prog: ['0m', '10M', '8M', '7M', '0m', '3M', '8M', '7:7'] },
  pond: { bpm: 92, beats: 4, key: 52, seed: 41, prog: ['0m', '0m', '5m', '0m', '8M', '3M', '7:7', '0m'] },
  feet: { bpm: 126, beats: 4, key: 58, seed: 53, prog: ['0M', '9:7', '2:7', '7:7', '0M', '0:7', '5M', '7:7'] },
};
export class Sound {
  constructor() { this.on = true; this.level = {}; }
  start() {
    if (this.c) { this.c.resume?.(); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    const c = this.c = new C(), gain = (v, to) => { const g = c.createGain(); g.gain.value = v; g.connect(to); return g; };
    this.out = gain(this.on ? .85 : 0, c.destination); const comp = c.createDynamicsCompressor(); comp.connect(this.out); this.bus = comp;
    const n = c.sampleRate * 2.2 | 0, ir = c.createBuffer(2, n, c.sampleRate); for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3; }
    const cv = c.createConvolver(); cv.buffer = ir; cv.connect(gain(.32, comp)); this.wet = cv;
    this.lp = c.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 1100; this.lp.connect(comp); this.lp.connect(cv); this.music = gain(0, this.lp);
    const nb = this.noise = c.createBuffer(1, c.sampleRate * 3, c.sampleRate), d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const loop = (type, f, q, buf = nb) => { const s = c.createBufferSource(), l = c.createBiquadFilter(), g = gain(0, comp); s.buffer = buf; s.loop = true; l.type = type; l.frequency.value = f; l.Q.value = q; s.connect(l).connect(g); s.start(0, Math.random() * 2); return g; };
    // The projector: 24 soft clicks a second, every fourth a little lower.
    const cb = c.createBuffer(1, c.sampleRate, c.sampleRate), cd = cb.getChannelData(0); for (let k = 0; k < 24; k++) for (let i = 0; i < 900; i++) cd[(k * c.sampleRate / 24 | 0) + i] += (Math.random() * 2 - 1) * Math.exp(-i / (k % 4 ? 90 : 190)) * (k % 2 ? .55 : 1);
    this.loops = { reelA: loop('bandpass', 1500, .7, cb), reelB: loop('bandpass', 1350, .7, cb), arc: loop('bandpass', 240, 6), rain: loop('lowpass', 1300, .2), room: loop('lowpass', 260, .3), crowd: loop('bandpass', 480, 1.1), wind: loop('bandpass', 330, 1.5) };
    for (const [k, v] of Object.entries(this.level)) this.set(k, v, .5);
    this.tune('booth'); setInterval(() => this.pump(), 60);
  }
  set(k, v, t = .8) { this.level[k] = v; if (this.c && this.loops[k]) this.loops[k].gain.setTargetAtTime(v, this.c.currentTime, t); }
  setOn(v) { this.on = v; if (this.c) this.out.gain.setTargetAtTime(v ? .85 : 0, this.c.currentTime, .06); }
  near(v) { if (this.c && v !== this.isNear) { this.isNear = v; this.lp.frequency.setTargetAtTime(v ? 4200 : 1100, this.c.currentTime, .5); } }
  tune(name, vol = .55) {
    this.want = name; if (!this.c || this.now === name) return; const t = this.c.currentTime; this.music.gain.cancelScheduledValues(t); this.music.gain.setTargetAtTime(0, t, .35);
    clearTimeout(this.sw); this.sw = setTimeout(() => { this.now = name; if (!name) { this.T = null; return; } this.T = TUNES[name]; this.beat = 0; this.at = this.c.currentTime + .1; this.write(); this.music.gain.setTargetAtTime(vol, this.c.currentTime, .3); }, 900);
  }
  write() { // one tune of 8 bars: A A' B A, from short repeated figures so it sounds composed
    const T = this.T, r = rng(T.seed), bar = () => { const o = []; for (let i = 0; i < T.beats * 2; i++) o.push(r() < (i % 2 ? .32 : .62) ? r() * 5 | 0 : -1); return o; }, a = bar(), b = bar(), c = bar(), d = bar(); this.fig = [a, b, a, c, d, d, a, b];
  }
  pump() {
    const c = this.c, T = this.T; if (!T || c.state !== 'running') return; if (this.at < c.currentTime - .5) this.at = c.currentTime + .05; const q = 60 / T.bpm;
    while (this.at < c.currentTime + .25) {
      const bar = this.beat / T.beats | 0, b = this.beat % T.beats, [, deg, qual] = T.prog[bar % 8].match(/^(\d+):?(.+)$/), root = T.key + +deg, ch = Q[qual], r = rng(this.beat * 7 + T.seed), rest = bar % 32 > 27;
      if (b === 0 || (T.beats === 4 && b === 2 && !T.soft)) this.key(root - (b ? 5 : 12) - (root > 60 ? 12 : 0), this.at, .19, 1.3);
      if (T.soft ? b === 1 || b === T.beats - 1 && r() < .4 : T.beats === 3 ? b : b % 2) ch.forEach((n, i) => this.key(root + n + (root > 60 ? -12 : 0), this.at + i * .012, .055, T.soft ? 1.6 : .5));
      const f = this.fig[bar % 8]; for (let h = 0; h < 2; h++) { const n = f[b * 2 + h]; if (n < 0 || rest) continue; let m = root + 12 + ch[n % ch.length] + (n >= ch.length ? 12 : 0); while (m > 82) m -= 12; this.key(m, this.at + h * q * (T.beats === 4 ? .6 : .5), .12 + r() * .04, T.soft ? 2 : 1.1); }
      this.at += q; this.beat++;
    }
  }
  key(n, t, v, len) { const c = this.c, g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .006); g.gain.exponentialRampToValueAtTime(.0008, t + len); g.connect(this.music); [['triangle', 1, 1], ['sine', 2.003, .35], ['sine', .5, .25]].forEach(([w, k, a]) => { const o = c.createOscillator(), h = c.createGain(); o.type = w; o.frequency.value = hz(n) * k; h.gain.value = a; o.connect(h).connect(g); o.start(t); o.stop(t + len + .05); }); }
  tone(f, len, v = .1, type = 'sine', to = f, wait = 0) { const c = this.c; if (!c) return; const t = c.currentTime + wait, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .008); g.gain.exponentialRampToValueAtTime(.0006, t + len); o.connect(g); g.connect(this.bus); g.connect(this.wet); o.start(t); o.stop(t + len + .05); }
  hiss(f, len, v = .2, q = 1, wait = 0, to = f) { const c = this.c; if (!c) return; const t = c.currentTime + wait, s = c.createBufferSource(), l = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; l.type = 'bandpass'; l.frequency.setValueAtTime(f, t); l.frequency.exponentialRampToValueAtTime(to, t + len); l.Q.value = q; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0006, t + len); s.connect(l).connect(g); g.connect(this.bus); g.connect(this.wet); s.start(t, Math.random() * 2, len + .1); }
  click(i = 0) { this.hiss(2400 + i * 160, .05, .3, 3); this.tone(520 * 2 ** ([0, 2, 4, 7, 9, 12, 14, 16][i % 8] / 12), .5, .06, 'triangle'); }
  ui() { this.tone(440, .12, .04, 'triangle'); this.hiss(1800, .03, .1, 2); }
  clunk() { this.tone(120, .16, .3, 'triangle', 55); this.hiss(900, .09, .4, 1.5); this.hiss(2600, .05, .2, 3, .07); }
  strike() { for (let i = 0; i < 9; i++) this.hiss(3000 + Math.random() * 3000, .05, .22, 1, i * .05 + Math.random() * .03); this.hiss(900, .8, .2, .8, .3, 240); }
  bell() { [0, .22].forEach(w => { this.tone(1568, 1.3, .07, 'sine', 1568, w); this.tone(3950, .5, .02, 'sine', 3950, w); }); }
  chime() { [0, 4, 7, 12].forEach((n, i) => this.tone(hz(72 + n), 1.5, .06, 'triangle', hz(72 + n), i * .09)); }
  coin() { this.tone(1320, .4, .05, 'triangle'); this.tone(1980, .7, .05, 'triangle', 1980, .09); }
  purr() { for (let i = 0; i < 26; i++) this.hiss(150, .05, .5, 2, i * .055); this.tone(620, .28, .05, 'triangle', 840); }
  sip() { this.hiss(1400, .5, .14, 3, 0, 2800); this.tone(300, .3, .03, 'sine', 210, .7); }
  pour() { this.hiss(700, 1.6, .16, 4, 0, 1700); }
  clap() { for (let i = 0; i < 210; i++) { const t = Math.random() ** 1.5 * 5.2; this.hiss(900 + Math.random() * 1500, .045, .11 * (1 - t / 6), 1.4, t); } }
}
