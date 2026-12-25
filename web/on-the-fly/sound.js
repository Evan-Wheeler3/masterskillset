// Everything you hear. Recordings are CC0 (credits.json); the music is made by sounds.py.
import * as THREE from 'three';
const p = new THREE.Vector3(), q = new THREE.Quaternion(), f = new THREE.Vector3(), u = new THREE.Vector3();
export function makeSound(info, blob) {
  let ctx, out, muted = false; const buf = {}, live = {}, s = {};
  s.start = async () => {
    if (ctx) { ctx.resume(); return; }
    ctx = new (window.AudioContext || window.webkitAudioContext)(); out = ctx.createDynamicsCompressor(); s.master = ctx.createGain(); s.master.gain.value = muted ? 0 : .9; out.connect(s.master).connect(ctx.destination);
    await Promise.all(info.names.map(async n => { buf[n] = await ctx.decodeAudioData(await blob(n + '.mp3').arrayBuffer()); }));
    for (const n of ['buzz', 'birds', 'crickets', 'tv', 'tick', 'munch', 'music_calm', 'music_tense']) loop(n);
    const o = ctx.createOscillator(), g = ctx.createGain(), l = ctx.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.value = 190; l.type = 'lowpass'; l.frequency.value = 1500; g.gain.value = 0; o.connect(l).connect(g).connect(out); o.start(); s.hum = { o, g, l };
    s.ready = true;
  };
  function panner(at, ref = .5) { const n = ctx.createPanner(); n.panningModel = 'HRTF'; n.distanceModel = 'inverse'; n.refDistance = ref; n.rolloffFactor = .9; move(n, at); return n; }
  function move(n, at) { at.getWorldPosition(p); const t = ctx.currentTime; if (n.positionX) { n.positionX.setTargetAtTime(p.x, t, .02); n.positionY.setTargetAtTime(p.y, t, .02); n.positionZ.setTargetAtTime(p.z, t, .02); } else n.setPosition(p.x, p.y, p.z); }
  function loop(n) { const src = ctx.createBufferSource(), g = ctx.createGain(); src.buffer = buf[n]; src.loop = true; src.loopStart = .06; src.loopEnd = Math.min(buf[n].duration, .06 + info.loops[n]); g.gain.value = 0; src.connect(g); if (n === 'tv' || n === 'tick') { const pn = live['pan_' + n] = ctx.createPanner(); pn.panningModel = 'HRTF'; pn.refDistance = n === 'tv' ? .7 : .45; pn.rolloffFactor = 1.1; if (n === 'tv') { const b = ctx.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = 1100; b.Q.value = .6; g.connect(b).connect(pn).connect(out); } else g.connect(pn).connect(out); } else g.connect(out); src.start(0, .06); live[n] = { src, g }; }
  /** Play once at an object. Returns how open a mouth saying it would be. */
  s.at = (n, at, vol = 1, rate = 1) => { if (!s.ready) return () => 0; const src = ctx.createBufferSource(), g = ctx.createGain(), a = ctx.createAnalyser(), d = new Uint8Array(256); src.buffer = buf[n]; src.playbackRate.value = rate * (.96 + Math.random() * .08); g.gain.value = vol; a.fftSize = 256; src.connect(g).connect(a); a.connect(panner(at)).connect(out); src.start(); let on = true; src.onended = () => on = false; return () => { if (!on) return 0; a.getByteTimeDomainData(d); let m = 0; for (const v of d) m = Math.max(m, Math.abs(v - 128)); return Math.min(1, m / 70); }; };
  s.play = (n, vol = 1, rate = 1) => { if (!s.ready) return; const src = ctx.createBufferSource(), g = ctx.createGain(); src.buffer = buf[n]; src.playbackRate.value = rate; g.gain.value = vol; src.connect(g).connect(out); src.start(); };
  /** Short plucked notes for the interface. */
  s.notes = (list, vol = .16) => { if (!s.ready) return; list.forEach((m, i) => { const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + i * .085; o.type = 'triangle'; o.frequency.value = 440 * 2 ** ((m - 69) / 12); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .008); g.gain.exponentialRampToValueAtTime(.0008, t + .45); o.connect(g).connect(out); o.start(t); o.stop(t + .5); }); };
  s.level = (n, v, rate) => { const l = live[n]; if (!l) return; l.g.gain.setTargetAtTime(v, ctx.currentTime, .06); if (rate) l.src.playbackRate.setTargetAtTime(rate, ctx.currentTime, .04); };
  s.buzz = (v, pitch, slow) => { if (!s.ready) return; s.level('buzz', v * .5, pitch * slow); const t = ctx.currentTime; s.hum.g.gain.setTargetAtTime(v * .045, t, .03); s.hum.o.frequency.setTargetAtTime(185 * pitch * slow, t, .03); s.hum.l.frequency.setTargetAtTime(700 + 1300 * pitch, t, .05); };
  s.listen = (cam, tv, clock) => { if (!s.ready) return; cam.getWorldPosition(p); cam.getWorldQuaternion(q); f.set(0, 0, -1).applyQuaternion(q); u.set(0, 1, 0).applyQuaternion(q); const l = ctx.listener, t = ctx.currentTime; if (l.positionX) { l.positionX.setTargetAtTime(p.x, t, .02); l.positionY.setTargetAtTime(p.y, t, .02); l.positionZ.setTargetAtTime(p.z, t, .02); l.forwardX.setTargetAtTime(f.x, t, .02); l.forwardY.setTargetAtTime(f.y, t, .02); l.forwardZ.setTargetAtTime(f.z, t, .02); l.upX.setTargetAtTime(u.x, t, .02); l.upY.setTargetAtTime(u.y, t, .02); l.upZ.setTargetAtTime(u.z, t, .02); } else { l.setPosition(p.x, p.y, p.z); l.setOrientation(f.x, f.y, f.z, u.x, u.y, u.z); } move(live.pan_tv, tv); move(live.pan_tick, clock); };
  s.mute = m => { muted = m; if (s.master) s.master.gain.setTargetAtTime(m ? 0 : .9, ctx.currentTime, .03); };
  s.pause = x => { if (ctx) x ? ctx.suspend() : ctx.resume(); };
  return s;
}
