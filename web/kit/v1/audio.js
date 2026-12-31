// Sound that works on iPhones: it starts on the first touch, stops in a hidden tab and never blocks loading.
//   const sound = audio(); await sound.load({ hit: 'sounds/hit.mp3' }); sound.play('hit', { volume: .8, rate: 1.1 }); sound.tone(440, .1);
export function audio({ volume = .8 } = {}) {
  let ctx, out, on = true; const raw = {}, clips = {};
  const wake = () => { if (!ctx) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return; ctx = new C(); out = ctx.createGain(); out.gain.value = on ? volume : 0; const lim = ctx.createDynamicsCompressor(); out.connect(lim); lim.connect(ctx.destination); for (const n in raw) decode(n); } if (ctx.state !== 'running' && !document.hidden) ctx.resume().catch(() => { }); };
  const decode = n => ctx.decodeAudioData(raw[n].slice(0)).then(b => { clips[n] = b; }, () => { });
  for (const t of ['pointerup', 'touchend', 'keydown', 'click']) addEventListener(t, wake, { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => { if (ctx) document.hidden ? ctx.suspend() : ctx.resume().catch(() => { }); });
  return {
    get ctx() { return ctx; }, get out() { return out; }, get on() { return on; },
    async load(list) { await Promise.all(Object.entries(list).map(async ([n, u]) => { try { const r = await fetch(u); if (!r.ok) throw r.status; raw[n] = await r.arrayBuffer(); if (ctx) await decode(n); } catch (e) { console.warn('sound', n, e); } })); },
    play(n, { volume: v = 1, rate = 1, loop = false, pan = 0 } = {}) { if (!ctx || !clips[n]) return null; const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = clips[n]; s.playbackRate.value = rate; s.loop = loop; g.gain.value = v; s.connect(g); if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(out); } else g.connect(out); s.start(); return { stop(t = .1) { g.gain.setTargetAtTime(0, ctx.currentTime, t / 3); s.stop(ctx.currentTime + t); }, gain: g.gain, rate: s.playbackRate }; },
    tone(hz, seconds = .12, { type = 'sine', volume: v = .2, to = hz } = {}) { if (!ctx) return; const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(hz, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + seconds); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + seconds); o.connect(g); g.connect(out); o.start(t); o.stop(t + seconds); },
    set(v) { on = !!v; out?.gain.setTargetAtTime(on ? volume : 0, ctx.currentTime, .05); },
  };
}
