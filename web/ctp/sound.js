// Every sound is made here, so there is nothing to download.
let ac, out, noise, wind;
export function wake() {
  if (ac) { if (ac.state !== 'running') ac.resume().catch(() => {}); return; }
  const A = self.AudioContext || self.webkitAudioContext; if (!A) return;
  ac = new A(); out = ac.createGain(); out.gain.value = muted ? 0 : .8; out.connect(ac.destination);
  noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const air = hiss('lowpass', 420, .5); wind = air.gain; air.src.loop = true; air.src.start(); wind.gain.value = .02;
}
let muted = false; export function mute(m) { muted = m; if (out) out.gain.value = m ? 0 : .8; }
function hiss(type, freq, q) { const src = ac.createBufferSource(), f = ac.createBiquadFilter(), gain = ac.createGain(); src.buffer = noise; f.type = type; f.frequency.value = freq; f.Q.value = q; src.connect(f).connect(gain).connect(out); return { src, f, gain }; }
function puff(type, freq, q, vol, len, to = freq, at = 0) { const t = ac.currentTime + at, h = hiss(type, freq, q); h.f.frequency.setValueAtTime(freq, t); h.f.frequency.exponentialRampToValueAtTime(to, t + len); h.gain.gain.setValueAtTime(0, t); h.gain.gain.linearRampToValueAtTime(vol, t + .008); h.gain.gain.exponentialRampToValueAtTime(.0008, t + len); h.src.start(t, Math.random()); h.src.stop(t + len + .05); }
function tone(freq, vol, len, to = freq, type = 'sine', at = 0) { const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(to, t + len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .004); g.gain.exponentialRampToValueAtTime(.0008, t + len); o.connect(g).connect(out); o.start(t); o.stop(t + len + .05); }
export function breeze(mph) { if (wind) wind.gain.setTargetAtTime(.015 + mph * .006, ac.currentTime, .8); }
export function play(what, speed = 10) {
  if (!ac || muted) return; const k = Math.min(1, speed / 18);
  if (what === 'throw') { puff('bandpass', 500, 1.2, .5 + k * .4, .32, 2400); puff('bandpass', 1500, 2, .12, 1.4, 500, .1); }
  if (what === 'tree') { tone(210, .7, .13, 90, 'triangle'); puff('bandpass', 1300, 1.5, .7, .07); }
  if (what === 'leaves') { puff('highpass', 2600, .6, .22, .45, 4200); puff('highpass', 3200, .6, .12, .3, 3000, .12); }
  if (what === 'ground') { tone(120, .35 * k + .1, .12, 60); puff('lowpass', 900, .7, .3 * k + .08, .12); }
  if (what === 'slide') puff('bandpass', 1900, .8, .12, .5, 700);
  if (what === 'splash') { puff('lowpass', 1500, .7, .7, .55, 350); puff('bandpass', 900, 1, .3, .8, 1800, .12); tone(300, .2, .2, 90); }
  if (what === 'metal') [1, 1.51, 2.76].forEach((m, i) => tone(640 * m, .2 / (i + 1), .7 - i * .15, 632 * m));
  if (what === 'chains') { for (let i = 0; i < 26; i++) { const at = Math.random() ** 1.7 * .8; tone(1500 + Math.random() * 3600, .11 * (1 - at), .1 + Math.random() * .16, 1400 + Math.random() * 3000, 'triangle', at); } puff('highpass', 4000, .6, .25, .5); tone(170, .3, .2, 110); }
  if (what === 'close') [523, 659, 784].forEach((f, i) => tone(f, .12, .5, f, 'triangle', i * .09));
  if (what === 'ace') [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, .15, .9, f, 'triangle', .35 + i * .1));
}
