// Sound effects made from numbers: nothing to download, and no licence to worry about.
//   const fx = effects(sound); fx('coin'); fx('hit', { volume: .6, pitch: 1.2 });      sound comes from audio.js
//   synth('coin') gives the raw samples, for films and tests. A recipe is one layer or a list of them, mixed together
export const RECIPES = {
  click: { wave: 'sine', hz: 900, to: 500, seconds: .05, decay: 12 }, coin: [{ wave: 'square', hz: 988, seconds: .07, volume: .4 }, { wave: 'square', hz: 1319, seconds: .3, at: .07, decay: 6, volume: .4 }],
  jump: { wave: 'square', hz: 220, to: 620, seconds: .18, decay: 3, volume: .5, cut: 2600 }, land: [{ wave: 'sine', hz: 130, to: 50, seconds: .14, decay: 7 }, { wave: 'noise', seconds: .08, decay: 10, cut: 900, volume: .5 }],
  hit: [{ wave: 'noise', seconds: .12, decay: 9, cut: 5200, cutTo: 500 }, { wave: 'sine', hz: 190, to: 55, seconds: .16, decay: 7 }], slash: { wave: 'noise', seconds: .2, attack: .05, decay: 5, cut: 1800, cutTo: 7600, low: 900, volume: .7 },
  blast: [{ wave: 'noise', seconds: 1.1, decay: 4, cut: 3200, cutTo: 120 }, { wave: 'sine', hz: 95, to: 28, seconds: .8, decay: 4 }], laser: { wave: 'saw', hz: 1500, to: 180, seconds: .22, decay: 4, volume: .4, cut: 6000 },
  whoosh: { wave: 'noise', seconds: .45, attack: .18, decay: 4, cut: 500, cutTo: 2600, low: 200, volume: .8 }, step: { wave: 'noise', seconds: .07, decay: 11, cut: 1300, low: 120, volume: .5 },
  win: [0, 4, 7, 12].map((n, i) => ({ wave: 'tri', hz: 523.25 * 2 ** (n / 12), seconds: i === 3 ? .7 : .16, at: i * .11, decay: i === 3 ? 4 : 3, volume: .5 })), lose: [0, -3, -7].map((n, i) => ({ wave: 'tri', hz: 330 * 2 ** (n / 12), to: 330 * 2 ** ((n - .6) / 12), seconds: .3, at: i * .2, decay: 3, volume: .5 })),
  alarm: [0, 1, 2].map(i => ({ wave: 'square', hz: 740, to: 560, seconds: .22, at: i * .26, decay: 1, volume: .35, cut: 2400 })), power: [{ wave: 'saw', hz: 110, to: 880, seconds: .5, decay: 1.5, volume: .3, cut: 1200, cutTo: 6000 }, { wave: 'sine', hz: 220, to: 1760, seconds: .5, decay: 1.5, volume: .3 }],
  splash: { wave: 'noise', seconds: .6, attack: .02, decay: 5, cut: 4200, cutTo: 700, low: 300 }, door: [{ wave: 'saw', hz: 70, to: 95, seconds: .5, attack: .1, decay: 1, volume: .25, cut: 900, wobble: 9 }, { wave: 'sine', hz: 90, to: 45, seconds: .2, at: .5, decay: 7 }],
};
export function synth(recipe, { pitch = 1, seed = 1, rate = 44100 } = {}) {
  const layers = [typeof recipe === 'string' ? RECIPES[recipe] : recipe].flat(); if (!layers[0]) throw new Error(`no sound called ${recipe}`); const out = new Float32Array(Math.ceil(Math.max(...layers.map(l => (l.at || 0) + l.seconds)) * rate) + 64); let s = seed; const rnd = () => (s = Math.imul(s, 1664525) + 1013904223 | 0) / 2147483648;
  for (const { wave, hz = 440, to = hz, seconds, at = 0, attack = .003, decay = 5, volume = .8, cut = 18000, cutTo = cut, low = 0, wobble = 0 } of layers) {
    let ph = 0, a = 0, b = 0, h = 0; const n = seconds * rate | 0, o = at * rate | 0;
    for (let i = 0; i < n; i++) { const t = i / rate, k = i / n, f = hz * (to / hz) ** k * pitch * (1 + (wobble ? .06 * Math.sin(t * wobble * 6.283) : 0)); ph = (ph + f / rate) % 1; let v = wave === 'noise' ? rnd() : wave === 'square' ? ph < .5 ? 1 : -1 : wave === 'saw' ? ph * 2 - 1 : wave === 'tri' ? 1 - 4 * Math.abs(ph - .5) : Math.sin(ph * 6.2832);
      const c = 1 - Math.exp(-6.283 * Math.min(cut * (cutTo / cut) ** k, rate * .45) / rate); a += c * (v - a); b += c * (a - b); v = b; if (low) { h += (1 - Math.exp(-6.283 * low / rate)) * (v - h); v -= h; } out[o + i] += v * volume * Math.min(1, t / attack) * Math.exp(-decay * k) * Math.min(1, (n - i) / (rate * .004)); }
  }
  let top = 0; for (const v of out) top = Math.max(top, Math.abs(v)); if (top) for (let i = 0; i < out.length; i++) out[i] *= .8 / top; // all equally loud: set the balance with volume
  return out;
}
// Each play is a little different in pitch, so repeats do not sound like a machine
export function effects(sound, { vary = .06 } = {}) { const kept = {}; return (name, { volume = 1, pitch = 1, pan = 0 } = {}) => { const { ctx, out } = sound; if (!ctx) return; const id = typeof name === 'string' ? name : JSON.stringify(name); if (!kept[id]) { const d = synth(name, { rate: ctx.sampleRate }); (kept[id] = ctx.createBuffer(1, d.length, ctx.sampleRate)).copyToChannel(d, 0); } const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = kept[id]; s.playbackRate.value = pitch * (1 + (Math.random() * 2 - 1) * vary); g.gain.value = volume; s.connect(g); if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(out); } else g.connect(out); s.start(); }; }
