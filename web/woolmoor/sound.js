// All sound is synthesised: soft thumps for wool, a music box that wanders with the place and the danger.
let ac, out, music, on = true, nb;
export function wake() {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
  try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
  out = ac.createGain(); out.gain.value = on ? .8 : 0; const lp = ac.createDynamicsCompressor(); out.connect(lp).connect(ac.destination);
  music = ac.createGain(); music.gain.value = .5; const d = ac.createDelay(1), f = ac.createGain(), t = ac.createBiquadFilter(); d.delayTime.value = .37; f.gain.value = .36; t.frequency.value = 1900; music.connect(out); music.connect(d); d.connect(t).connect(f).connect(d); f.connect(out);
  nb = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const a = nb.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1;
}
export const mute = m => { on = !m; if (out) out.gain.value = on ? .8 : 0; };
const env = (g, t, a, d, v) => { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0004, t + a + d); };
function tone(f, d = .3, v = .2, type = 'sine', to, at = 0, dest = out) { if (!ac) return; const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d); env(g, t, .006, d, v); o.connect(g).connect(dest); o.start(t); o.stop(t + d + .05); }
function puff(f, d = .15, v = .3, q = 1, to, at = 0) { if (!ac) return; const t = ac.currentTime + at, s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = nb; b.type = 'bandpass'; b.Q.value = q; b.frequency.setValueAtTime(f, t); if (to) b.frequency.exponentialRampToValueAtTime(to, t + d); env(g, t, .008, d, v); s.connect(b).connect(g).connect(out); s.start(t, Math.random() * .7); s.stop(t + d + .05); }
export const sfx = {
  step: () => puff(300 + Math.random() * 160, .07, .11, .8), jump: () => { puff(500, .16, .2, 1, 1100); tone(260, .14, .06, 'sine', 420); }, land: () => { puff(190, .13, .4, .8); }, roll: () => puff(420, .28, .28, .8, 220),
  swing: n => puff(900 + n * 260, .15, .3, 2.2, 2600), hit: () => { puff(260, .13, .8, .7); tone(150, .12, .3, 'triangle', 70); tone(1900, .07, .06); }, hurt: () => { puff(200, .25, .7, .7); tone(330, .22, .16, 'triangle', 150); }, block: () => { tone(620, .16, .22, 'triangle'); tone(930, .12, .12); },
  warn: () => tone(520, .16, .1, 'triangle', 760), ring: () => { tone(80, .5, .5, 'sine', 38); puff(140, .4, .6, .6); }, bolt: () => puff(1300, .2, .16, 3, 500), burst: () => { puff(700, .3, .5, .6, 200); [660, 880].forEach((f, i) => tone(f, .2, .07, 'sine', 0, i * .05)); },
  tuft: () => tone(880 + Math.random() * 300, .12, .07), heart: () => [523, 784].forEach((f, i) => tone(f, .25, .12, 'sine', 0, i * .08)), button: () => [659, 784, 988, 1319].forEach((f, i) => tone(f, .32, .13, 'triangle', 0, i * .08)), talk: () => tone(300 + Math.random() * 220, .06, .05, 'triangle'),
  ram: () => { [0, .11, .22, .33].forEach(t => tone(250 - t * 90, .1, .13, 'sawtooth', 215, t)); }, fanfare: () => [392, 494, 587, 784, 988, 1175].forEach((f, i) => { tone(f, .9, .15, 'triangle', 0, i * .13); tone(f / 2, .9, .1, 'sine', 0, i * .13); }), down: () => [440, 370, 311, 233].forEach((f, i) => tone(f, .5, .13, 'triangle', 0, i * .17)), ui: () => tone(620, .07, .07),
};
const MODES = { meadow: [0, 2, 4, 7, 9], russet: [0, 2, 3, 7, 9], fen: [0, 3, 5, 6, 10], peaks: [0, 2, 7, 9, 11], keep: [0, 1, 5, 7, 8] }, ROOT = { meadow: 60, russet: 57, fen: 55, peaks: 62, keep: 53 };
let next = 0, beat = 0, at = 7;
export function tune(place, danger) { // called every frame; schedules a little ahead
  if (!ac || !on) return; const now = ac.currentTime; if (next < now) next = now + .05; if (next > now + .15) return;
  const M = MODES[place], r = ROOT[place], hz = n => 440 * 2 ** ((n - 69) / 12), note = d => r + M[((d % 5) + 5) % 5] + 12 * Math.floor(d / 5), len = danger ? .19 : .31, a = next - now, box = (n, v, d = 1.3) => { tone(hz(n), d, v, 'sine', 0, a, music); tone(hz(n) * 3.01, d * .3, v * .22, 'sine', 0, a, music); };
  const bar = beat % 16; if (Math.random() < (bar % 4 === 0 ? .85 : bar % 2 ? .22 : .5)) { at += Math.round((Math.random() - .5) * 4.4); at = Math.max(4, Math.min(13, at)); box(note(at), .15); }
  if (bar === 0 || bar === 8) { const c = [0, 3, 1, 4][(beat >> 4) % 4] - (bar ? 1 : 0); box(note(c) - 12, .17, 2.6); box(note(c + 2) - 12, .1, 2.6); }
  if (danger && bar % 4 === 0) tone(hz(r - 24), .22, .5, 'sine', hz(r - 31), a, music); if (danger && bar % 2) puff(2400, .04, .05, 2, 0, a);
  beat++; next += len * (danger ? 1 : 1 + .06 * Math.sin(beat));
}
