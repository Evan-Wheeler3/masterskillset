// Recorded sounds, in sounds/. sounds.py makes them, and the about page credits them. The chains are a real disc golf basket.
const FILES = ['throw', 'ace', 'chains', 'band', 'tray', 'pole', 'ground1', 'ground2', 'ground3', 'slide', 'tree', 'leaves', 'splash'], EDGE = .1;   // the loops repeat this much of themselves at each end, so the join is never heard
let ac, feed, calm, out, tune, skid, last = 0; const got = {}, raw = {}, on = { sound: 1, music: 0, buzz: true };
// Fetched early and quietly, so the first throw already has its sound. The music waits for a tap
const pull = n => raw[n] ||= fetch(`sounds/${n}.mp3`).then(r => { if (!r.ok) throw Error(r.status); return r.arrayBuffer(); }).catch(() => { delete raw[n]; });
export const load = () => { FILES.forEach(pull); };
const open = async n => { const b = await pull(n); if (b && !got[n]) got[n] = await new Promise((yes, no) => ac.decodeAudioData(b.slice(0), yes, no)); return got[n]; };
export function wake() {
  if (ac) { if (ac.state !== 'running') ac.resume().catch(() => {}); return; }
  const A = self.AudioContext || self.webkitAudioContext; if (!A) return; ac = new A(); if (ac.state !== 'running') ac.resume().catch(() => {});
  calm = ac.createDynamicsCompressor(); calm.threshold.value = -10; calm.ratio.value = 6; calm.attack.value = .002; calm.release.value = .15; calm.connect(ac.destination);   // several hits at once stay clean
  out = ac.createGain(); out.gain.value = on.sound ** 2; out.connect(calm); tune = ac.createGain(); tune.gain.value = 0; tune.connect(ac.destination);
  for (const n of FILES) open(n).then(b => { if (n === 'slide' && b) { skid = ac.createGain(); skid.gain.value = 0; skid.connect(out); loop(b, skid, 1.25); } }).catch(() => {});
  tuned();
}
function loop(b, to, long) { const s = ac.createBufferSource(); s.buffer = b; s.loop = true; s.loopStart = EDGE; s.loopEnd = EDGE + long; s.connect(to); s.start(0, EDGE); return s; }
let playing = null;
// Both from 0 to 1. The music is never loud: half way is a quiet background
function tuned() { if (!ac) return; if (on.music && !playing) playing = open('music').then(b => { if (b) loop(b, tune, 64); else playing = null; }).catch(() => { playing = null; }); tune.gain.setTargetAtTime(on.music ** 2 * .36, ac.currentTime, .25); out.gain.setTargetAtTime(on.sound ** 2, ac.currentTime, .02); }
// What is being heard, for a replay's video
export function voice() { if (!ac || !on.sound && !on.music) return null; try { if (!feed) { feed = ac.createMediaStreamDestination(); calm.connect(feed); tune.connect(feed); } return feed.stream.getAudioTracks()[0].clone(); } catch { return null; } }
export function volume(sound, music) { on.sound = sound; on.music = music; tuned(); }
export const buzz = yes => { on.buzz = yes; };
function hit(n, vol = 1, rate = 1) { const b = got[n]; if (!b || vol < .01) return; const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; s.playbackRate.value = rate; g.gain.value = vol; s.connect(g).connect(out); s.start(); }
// what: throw, ace, chains, band, tray, pole, ground, tree, leaves or splash. speed: how hard, in m/s
export function play(what, speed = 10) {
  if (!ac || !on.sound) return; const k = Math.min(1, speed / 18), vary = .95 + Math.random() * .1;
  if (what === 'throw') hit('throw', .55 + .45 * k);
  else if (what === 'ground') { hit(`ground${1 + (last = (last + 1) % 3)}`, Math.min(1, .16 + speed / 9), vary); }
  else if (what === 'ace') hit('ace', 1); else if (what === 'splash') hit('splash', .8); else if (what === 'leaves') hit('leaves', .25 + .5 * k, vary);
  else hit(what, .3 + .7 * k, vary);
}
// Called while the disc moves: how fast it slides on the ground, or 0
export function slide(speed) { if (skid) skid.gain.setTargetAtTime(Math.min(.42, speed * .035), ac.currentTime, speed ? .03 : .06); }
// A small tap in the hand. Android phones buzz. iPhones only have the tick of a switch being flipped, and may ignore it
let flip; export function tap(ms) {
  if (!on.buzz) return;
  if (navigator.vibrate) { try { navigator.vibrate(ms); } catch {} return; } if (!/iP(hone|ad|od)/.test(navigator.userAgent)) return;
  if (!flip) { flip = document.createElement('label'); flip.setAttribute('aria-hidden', 'true'); flip.style.cssText = 'position:fixed;left:-99px;opacity:0;pointer-events:none'; flip.innerHTML = '<input type="checkbox" switch tabindex="-1">'; document.body.append(flip); } flip.click();
}
document.addEventListener('visibilitychange', () => { if (ac) (document.hidden ? ac.suspend() : ac.resume()).catch(() => {}); });

// Cartoon sounds for Zebra Mode, made on the spot. v: how loud. rate: how high
let hiss; const noise = () => { if (!hiss) { hiss = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } const s = ac.createBufferSource(); s.buffer = hiss; s.loop = true; return s; };
function tone(type, notes, v, wob) { const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime, end = t + notes.at(-1)[0]; o.type = type; o.frequency.setValueAtTime(notes[0][1], t); for (const [at, f] of notes.slice(1)) o.frequency.exponentialRampToValueAtTime(Math.max(20, f), t + at); if (wob) { const l = ac.createOscillator(), a = ac.createGain(); l.frequency.value = wob[0]; a.gain.value = wob[1]; l.connect(a).connect(o.frequency); l.start(t); l.stop(end); } g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .012); g.gain.setValueAtTime(v, Math.max(t + .013, end - (end - t) * .5)); g.gain.exponentialRampToValueAtTime(.001, end); o.connect(g).connect(out); o.start(t); o.stop(end + .02); }
function rush(long, f0, f1, v, q = 1, type = 'bandpass', delay = 0) { const s = noise(), b = ac.createBiquadFilter(), g = ac.createGain(), t = ac.currentTime + delay; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f0, t); b.frequency.exponentialRampToValueAtTime(f1, t + long); g.gain.setValueAtTime(0, ac.currentTime); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + long); s.connect(b).connect(g).connect(out); s.start(t, Math.random() * .5); s.stop(t + long + .02); }
const later = (s, f) => setTimeout(() => { if (ac?.state === 'running') f(); }, s * 1000), SYNTH = {
  thud: (v, r) => { tone('sine', [[0, 150 * r], [.22, 38]], v); rush(.09, 900, 200, v * .5, .7, 'lowpass'); }, pop: (v, r) => { tone('sine', [[0, 420 * r], [.05, 900 * r], [.1, 500 * r]], v * .35); rush(.05, 3000, 1500, v * .3); },
  fanfare: v => [[0, 523], [.13, 659], [.26, 784], [.4, 1047]].forEach(([d, f], i) => later(d, () => { for (const m of [1, 1.5]) tone('sawtooth', [[0, f * m], [i > 2 ? .9 : .14, f * m]], v * .12, [6, 4]); })), chirp: v => [0, .12, .2, .42, .5].forEach(d => later(d, () => tone('sine', [[0, 2300], [.05, 3500], [.1, 2700]], v * .22))),
  womp: v => [[0, 233, .28], [.32, 220, .28], [.64, 208, .28], [.96, 196, .8]].forEach(([d, f, l]) => later(d, () => tone('sawtooth', [[0, f], [l, f * .97]], v * .2, [l > .5 ? 6 : 1, l > .5 ? 9 : 1]))), doom: v => { tone('sawtooth', [[0, 82], [1.6, 41]], v * .35, [9, 5]); rush(1.5, 300, 90, v * .7, .6, 'lowpass'); SYNTH.womp(v); },
  squeak: (v, r) => tone('triangle', [[0, 1500 * r], [.06, 2300 * r], [.12, 1700 * r]], v * .3), whoosh: v => rush(.4, 400, 2200, v * .6, 1.4), paper: v => { for (const d of [0, .06, .15, .21]) rush(.07, 5200, 2600, v * .45, .8, 'highpass', d); },
  horn: v => { for (const f of [311, 370, 440]) tone('sawtooth', [[0, f], [.95, f * .985]], v * .16); }, beep: v => tone('square', [[0, 1050], [.32, 1050]], v * .1), engine: v => tone('sawtooth', [[0, 58], [.5, 92], [1.4, 66]], v * .3, [23, 14]), screech: v => { tone('sawtooth', [[0, 1700], [.6, 1150]], v * .1, [37, 160]); rush(.6, 2600, 1700, v * .4, 5); },
  clap: v => { for (const d of [0, .012, .024]) rush(.09, 1500, 1000, v * .6, 1.2, 'bandpass', d); }, kick: v => tone('sine', [[0, 165], [.17, 44]], v * .9), bass: (v, r) => tone('triangle', [[0, 55 * r], [.18, 52 * r]], v * .6), hat: v => rush(.045, 8000, 7000, v * .22, .8, 'highpass'), sparkle: v => [0, .07, .14, .21].forEach((d, i) => later(d, () => tone('sine', [[0, 1568 * 1.26 ** i], [.3, 1568 * 1.26 ** i]], v * .14))), buzz: v => tone('sawtooth', [[0, 190], [.4, 230], [.9, 180]], v * .05, [31, 20]), coin: v => { tone('square', [[0, 988], [.07, 988]], v * .1); later(.07, () => tone('square', [[0, 1319], [.35, 1319]], v * .1)); }, splat: v => { rush(.2, 700, 180, v, .8, 'lowpass'); tone('sine', [[0, 210], [.14, 60]], v * .5); }, boing: v => tone('triangle', [[0, 130], [.09, 340], [.5, 190]], v * .4, [16, 45]),
};
export function synth(name, { v = .8, rate = 1 } = {}) { if (!ac || !on.sound || ac.state !== 'running') return; SYNTH[name]?.(v, rate); }
