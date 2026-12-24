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
