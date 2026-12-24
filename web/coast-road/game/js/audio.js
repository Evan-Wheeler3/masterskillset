// Every sound is made in code: wheels, wind, sea, tyres and passing cars.
export function createAudio() {
  let C, out, wheel, wind, sea, skid, hum, cars = new Map(), muted = false;
  const noiseBuf = () => { const b = C.createBuffer(1, C.sampleRate * 2, C.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; l = .97 * l + .03 * w; d[i] = w * .35 + l * 2.2; } return b; };
  const layer = (buf, type, f, q) => { const s = C.createBufferSource(); s.buffer = buf; s.loop = true; const fl = C.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const g = C.createGain(); g.gain.value = 0; s.connect(fl).connect(g).connect(out); s.start(0, Math.random()); return { s, f: fl, g }; };
  const to = (p, v, t = .08) => p.setTargetAtTime(v, C.currentTime, t);
  return {
    start() { if (C) { C.resume(); return; } const A = window.AudioContext || window.webkitAudioContext; if (!A) return; C = new A(); out = C.createGain(); out.gain.value = muted ? 0 : .8; const k = C.createDynamicsCompressor(); out.connect(k).connect(C.destination); const b = noiseBuf(); this.b = b;
      wheel = layer(b, 'bandpass', 300, .8); hum = layer(b, 'bandpass', 900, 3); wind = layer(b, 'lowpass', 500, .3); sea = layer(b, 'lowpass', 260, .2); skid = layer(b, 'bandpass', 2100, 5); },
    mute(m) { muted = m; if (C) to(out.gain, m ? 0 : .8); },
    pause(p) { if (C) p ? C.suspend() : C.resume(); },
    update(g, t) {
      if (!C) return; const v = g.v, on = g.state !== 'crash' ? 1 : 0;
      to(wheel.g.gain, on * Math.min(.5, .05 + v * .017)); to(wheel.f.frequency, 160 + v * 21 + (g.shake > .3 ? 250 : 0)); to(hum.g.gain, on * Math.min(.2, v * .006)); to(hum.f.frequency, 350 + v * 44);
      to(wind.g.gain, Math.min(.8, v * v * .0011) * (1 + .25 * g.tuck)); to(wind.f.frequency, 250 + v * 38); to(sea.g.gain, .11 + .05 * Math.sin(t * .5)); to(skid.g.gain, on * g.slide * Math.min(.45, v * .03), .04); to(skid.f.frequency, 900 + v * 55 + 260 * Math.sin(t * 31) * g.slide);
      const seen = new Set();
      for (const c of g.cars) { const ds = c.s - g.s; if (Math.abs(ds) > 90) continue; seen.add(c.id); let n = cars.get(c.id);
        if (!n) { n = layer(this.b, 'lowpass', 400, .6); n.p = C.createStereoPanner ? C.createStereoPanner() : null; if (n.p) { n.g.disconnect(); n.g.connect(n.p).connect(out); } cars.set(c.id, n); }
        const dist = Math.hypot(ds, c.d - g.d), rel = (c.dir * c.v - g.v) * Math.sign(ds || 1); to(n.g.gain, Math.min(1.1, 9 / (dist + 5)) * .9, .03); const dop = 343 / (343 + rel * 2.2); n.s.playbackRate.value = .8 * dop; to(n.f.frequency, 300 + 4200 / (1 + dist * .22), .03); if (n.p) n.p.pan.value = Math.max(-1, Math.min(1, (c.d - g.d) / 3)); }
      for (const [k, n] of cars) if (!seen.has(k)) { n.s.stop(); n.g.disconnect(); cars.delete(k); }
    },
    hit(kind, f = 5) { if (!C || (kind === 'thud' && C.currentTime - (this.last || 0) < .07)) return; this.last = C.currentTime; const loud = kind === 'thud' ? Math.min(1.3, f * .22) : kind === 'scrape' ? .7 : kind === 'crash' ? 1.4 : .22, low = kind === 'crash' || kind === 'thud', len = kind === 'crash' ? .7 : kind === 'thud' ? .28 : kind === 'scrape' ? .4 : .16; const s = C.createBufferSource(); s.buffer = this.b; const fl = C.createBiquadFilter(), g = C.createGain(), n = C.currentTime; fl.type = low ? 'lowpass' : 'highpass'; fl.frequency.value = kind === 'crash' ? 700 : kind === 'thud' ? 260 + f * 30 : 3000; g.gain.setValueAtTime(loud, n); g.gain.exponentialRampToValueAtTime(.001, n + len); s.connect(fl).connect(g).connect(out); s.start(n, Math.random()); s.stop(n + .8); }
  };
}
