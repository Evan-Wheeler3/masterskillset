// All sound is synthesised here; there are no files to load.
let A = null, out, noise, wind, rumble, howl; export let muted = false;
export function start() {
  if (A) { A.resume(); return; } const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; A = new AC();
  out = A.createDynamicsCompressor(); const m = A.createGain(); m.gain.value = muted ? 0 : .8; out.connect(m).connect(A.destination); out.master = m;
  noise = A.createBuffer(1, A.sampleRate * 3, A.sampleRate); const d = noise.getChannelData(0); let b = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; b = b * .97 + w * .03; d[i] = w * .35 + b * 3; }
  const layer = (type, f, q) => { const s = A.createBufferSource(), fl = A.createBiquadFilter(), g = A.createGain(); s.buffer = noise; s.loop = true; fl.type = type; fl.frequency.value = f; fl.Q.value = q; g.gain.value = 0; s.connect(fl).connect(g).connect(out); s.start(0, Math.random() * 2); return { fl, g }; };
  wind = layer('bandpass', 420, .6); rumble = layer('lowpass', 95, .8); howl = layer('bandpass', 700, 9);
}
export function setMuted(v) { muted = v; if (A) out.master.gain.setTargetAtTime(v ? 0 : .8, A.currentTime, .05); }
export const sleep = v => { if (A) v ? A.suspend() : A.resume(); };
export function storm(power, near, t) {              // the freight train
  if (!A) return; const n = A.currentTime, s = (g, v) => g.setTargetAtTime(v, n, .15), w = .5 + .5 * Math.sin(t * 1.7) * Math.sin(t * .63);
  s(wind.g.gain, near * (.16 + power * .035)); s(wind.fl.frequency, 330 + power * 40 + w * 260); s(rumble.g.gain, near * (.35 + power * .16)); s(howl.g.gain, near * (.03 + .05 * w)); s(howl.fl.frequency, 480 + w * 420);
}
let last = {};
function burst(type, f0, f1, len, vol, q = 1) { if (!A || muted) return; const n = A.currentTime, s = A.createBufferSource(), f = A.createBiquadFilter(), g = A.createGain(); s.buffer = noise; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, n); f.frequency.exponentialRampToValueAtTime(f1, n + len); g.gain.setValueAtTime(vol, n); g.gain.exponentialRampToValueAtTime(.0008, n + len); s.connect(f).connect(g).connect(out); s.start(n, Math.random() * 2, len + .1); }
function tone(type, pts, len, vol, delay = 0) { if (!A || muted) return; const n = A.currentTime + delay, o = A.createOscillator(), f = A.createBiquadFilter(), g = A.createGain(); o.type = type; f.type = 'lowpass'; f.frequency.value = 1100; o.frequency.setValueAtTime(pts[0], n); pts.slice(1).forEach((p, i) => o.frequency.linearRampToValueAtTime(p, n + len * (i + 1) / (pts.length - 1))); g.gain.setValueAtTime(0, n); g.gain.linearRampToValueAtTime(vol, n + Math.min(.08, len * .2)); g.gain.setValueAtTime(vol, n + len * .7); g.gain.linearRampToValueAtTime(0, n + len); o.connect(f).connect(g).connect(out); o.start(n); o.stop(n + len + .05); }
const limit = (k, gap) => { if (!A) return true; if (A.currentTime - (last[k] || -9) < gap) return true; last[k] = A.currentTime; };
export function crack(kind, k) {
  if (limit(kind, kind === 'big' ? .12 : .06)) return; const r = .8 + Math.random() * .5;
  if (kind === 'glass') burst('highpass', 3800 * r, 6000, .22, .16 * k + .03); else if (kind === 'metal') { burst('bandpass', 1500 * r, 500, .3, .4 * k + .05, 7); burst('bandpass', 2300 * r, 1900, .2, .2 * k, 14); }
  else if (kind === 'stone') burst('lowpass', 700 * r, 90, .4, .8 * k + .08); else if (kind === 'big') { burst('lowpass', 1100 * r, 60, .8, .9 * k + .1); burst('bandpass', 900 * r, 200, .35, .5 * k, 2); } else burst('bandpass', 1100 * r, 260, .16, .65 * k + .06, 1.4);
}
export function thunder(dist) { if (!A) return; setTimeout(() => { if (dist < .35) burst('highpass', 900, 2600, .16, .5); burst('lowpass', 420 - dist * 260, 38, 2.8, 1.5 - dist * .9); }, dist * 1400); }
export function boom() { burst('lowpass', 900, 30, 2.2, 1.9); burst('bandpass', 500, 80, .7, .9); }
export function whoosh() { burst('bandpass', 260, 1900, .55, .9, 1.2); }
export function moo() { if (limit('moo', .5)) return; const p = .85 + Math.random() * .4; tone('sawtooth', [150 * p, 205 * p, 190 * p, 130 * p], .95, .16); }
export function siren() { if (!A) return; tone('triangle', [180, 520, 540, 540, 200], 9, .07); tone('triangle', [178, 512, 533, 533, 196], 9, .06, .2); }
export function rank() { [220, 330, 440].forEach((f, i) => tone('sawtooth', [f, f], .5, .06, i * .09)); }
export function buy() { [392, 523, 659].forEach((f, i) => tone('triangle', [f, f], .22, .13, i * .06)); }
export function gust() { burst('bandpass', 180, 1200, .8, 1.3, .8); burst('lowpass', 300, 50, .9, 1); }
