// Sounds, all recorded, with distance: far shots arrive late, quiet and dull.
const NAMES = ['shot', 'echo', 'can', 'bolt', 'dirt', 'dirt2', 'metal', 'wind', 'grass', 'steps', 'crawl', 'heart', 'inhale', 'bush', 'engine', 'siren', 'burst', 'radio'];
export const files = NAMES.map(n => `snd_${n}.mp3`);
export class Sound {
  constructor() { this.b = {}; this.loops = {}; this.vol = .9; this.ear = { x: 0, z: 0, yaw: 0 }; }
  async load(bytes) { this.raw = await Promise.all(files.map(async (f, i) => [NAMES[i], await bytes(f)])); }
  /** Browsers only allow sound after a tap, so this is called from the first one. */
  wake() { if (this.ac) { this.ac.resume?.().catch(() => {}); return; } try { const A = window.AudioContext || window.webkitAudioContext; if (!A) return; const ac = this.ac = new A(); this.out = ac.createGain(); this.out.gain.value = this.vol; const c = ac.createDynamicsCompressor(); c.threshold.value = -14; c.ratio.value = 5; this.out.connect(c).connect(ac.destination); ac.resume?.().catch(() => {}); for (const [n, d] of this.raw || []) ac.decodeAudioData(d.slice(0), b => { this.b[n] = b; }, () => {}); } catch { this.ac = null; } }
  volume(v) { this.vol = v; if (this.out) this.out.gain.setTargetAtTime(v, this.ac.currentTime, .05); }
  play(n, { vol = 1, rate = 1, at, delay = 0, dull = 0, offset = 0, dur } = {}) { const ac = this.ac, b = this.b[n]; if (!ac || !b) return; const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; s.playbackRate.value = rate; let v = vol, o = g; if (at) { const dx = at.x - this.ear.x, dz = at.z - this.ear.z, d = Math.hypot(dx, dz); v *= Math.min(1, 26 / (d + 6)) ** .85; delay += d / 340; dull = Math.max(dull, Math.min(1, d / 500)); if (ac.createStereoPanner) { const p = ac.createStereoPanner(), a = Math.atan2(dx, dz) - this.ear.yaw; p.pan.value = -Math.sin(a) * .7 * Math.min(1, d / 8); g.connect(p); o = p; } } g.gain.value = v; if (dull) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 9000 * (1 - dull) ** 2 + 700; s.connect(f).connect(g); } else s.connect(g); o.connect(this.out); s.start(ac.currentTime + delay, offset, dur); return s; }
  /** A continuous sound whose loudness is set every frame. */
  loop(n, v, rate = 1) { const ac = this.ac; if (!ac || !this.b[n]) return; let l = this.loops[n]; if (!l) { if (v < .003) return; const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = this.b[n]; s.loop = true; g.gain.value = 0; s.connect(g).connect(this.out); s.start(0, Math.random() * s.buffer.duration); l = this.loops[n] = { s, g, r: 1 }; } l.g.gain.setTargetAtTime(v, ac.currentTime, .08); if (Math.abs(l.r - rate) > .01) { l.r = rate; l.s.playbackRate.setTargetAtTime(rate, ac.currentTime, .1); } }
  hush() { for (const n in this.loops) this.loop(n, 0); }
}
