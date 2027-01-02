// Everything you hear. Recorded sounds, many of each kind, and never the same one twice in a row: each is played with its own pitch, level,
// brightness and place. Engines and surroundings are not loops either: short stretches from random places of a long recording, faded into each other
import { KINDS, LONG } from './sound-list.js';
const R = (a, b) => a + Math.random() * (b - a), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
// Which ground sounds like what
export const GROUND = { sand: 'sand', mud: 'mud', clay: 'soil', shell: 'rocks', stone: 'stone' };
export function ears(sound, basic, base = 'sounds/') {
  const clips = new Map(), asked = new Map(), bags = new Map(), long = new Map(), queue = []; let busy = 0;
  const fetchOne = name => { if (asked.has(name)) return asked.get(name); const p = new Promise(ok => queue.push([name, ok])); asked.set(name, p); pump(); return p; };
  // Four at a time, so that they never hold up a model or a picture
  const pump = async () => { if (busy > 3 || !queue.length || !sound.ctx) return; busy++; const [name, ok] = queue.shift(); try { const r = await fetch(`${base}${name}.mp3`); if (!r.ok) throw r.status; clips.set(name, await sound.ctx.decodeAudioData(await r.arrayBuffer())); } catch (e) { console.warn('no sound', name, e); } busy--; ok(clips.get(name)); pump(); };
  // A shuffled pack of cards for every kind. The last one of a pack is never the first of the next
  const draw = kind => { let b = bags.get(kind); const n = KINDS[kind] || 0; if (!b) bags.set(kind, b = { l: [], last: -1 }); for (let t = 0; t < n; t++) { if (!b.l.length) { b.l = Array.from({ length: n }, (_, i) => i + 1); for (let i = n - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [b.l[i], b.l[j]] = [b.l[j], b.l[i]]; } if (n > 1 && b.l[n - 1] === b.last) b.l.reverse(); } const i = b.l.pop(), c = clips.get(kind + i); if (c) { b.last = i; return c; } } return null; };
  const E = {
    ready: kind => clips.has(kind + 1), need: (...kinds) => { for (const k of kinds) for (let i = 1; i <= (KINDS[k] || 0); i++) fetchOne(k + i); },
    hit(kind, { volume = 1, pitch = 1, pan = 0, late = 0, wild = .09, dull = 1, long: most = 6 } = {}) {
      const c = sound.ctx, clip = c && draw(kind); if (!clip) return false; const s = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter(), t = c.currentTime + late; s.buffer = clip; s.playbackRate.value = pitch * R(1 - wild, 1 + wild); f.type = 'lowpass'; f.frequency.value = R(7000, 17000) * dull; const v = 1.4 * volume * R(.78, 1.08); g.gain.setValueAtTime(v, t); const d = Math.min(most, clip.duration / s.playbackRate.value); if (d === most) { g.gain.setValueAtTime(v, t + d * .6); g.gain.linearRampToValueAtTime(0, t + d); }
      s.connect(f).connect(g); const p = clamp(pan + R(-.14, .14), -1, 1); if (c.createStereoPanner) { const o = c.createStereoPanner(); o.pan.value = p; g.connect(o).connect(sound.out); } else g.connect(sound.out); s.start(t); s.stop(t + d + .05); return true;
    },
    // A long sound that goes on as long as it is wanted. level and rate glide; give it every frame
    long(name, level, rate = 1, glide = .3) {
      const c = sound.ctx; if (!c) return; let o = long.get(name); if (!o) { if (level < .003) return; long.set(name, o = { g: c.createGain(), v: [], next: 0, rate: 1, idle: 0 }); o.g.gain.value = 0; o.g.connect(sound.out); fetchOne(name).then(b => { o.b = b; }); }
      o.g.gain.setTargetAtTime(level * 1.5, c.currentTime, glide); o.rate += (rate - o.rate) * .08; const t = c.currentTime; for (const v of o.v) v.s.playbackRate.setTargetAtTime(o.rate * v.k, t, .08); o.v = o.v.filter(v => v.end > t);
      if (level < .003) { if ((o.idle ||= t) && t - o.idle > 40) { for (const v of o.v) v.s.stop(); o.g.disconnect(); long.delete(name); clips.delete(name); asked.delete(name); } return; } o.idle = 0; if (!o.b || t < o.next) return;
      const [a, b] = LONG[name] === 'engine' ? [3, 6] : [9, 17], x = LONG[name] === 'engine' ? .7 : 3, short = o.b.duration < 15, d = short ? R(a, b) : Math.min(R(a, b), o.b.duration * .8), s = c.createBufferSource(), g = c.createGain(); s.buffer = o.b; s.loop = short; const k = LONG[name] === 'engine' ? R(.985, 1.015) : R(.95, 1.05), q = o.rate * k; s.playbackRate.value = q; const at = R(0, Math.max(0, short ? o.b.duration : o.b.duration - d * q * 1.3)); g.gain.setValueAtTime(0, t);
      const up = new Float32Array(17).map((_, i) => Math.sin(i / 16 * Math.PI / 2)), down = up.map((_, i) => up[16 - i]); g.gain.setValueCurveAtTime(up, t, x); g.gain.setValueCurveAtTime(down, t + d - x, x); s.connect(g).connect(o.g); s.start(t, at); s.stop(t + d + .02); o.v.push({ s, k, end: t + d }); o.next = t + d - x - .02;
    },
    quiet() { for (const [n] of long) E.long(n, 0, 1, .15); },
    get count() { return clips.size; },
  };
  // The names the rest of the game uses. Until the recordings are there, the ones made by code
  const MAP = { coin: o => E.hit('coin', { ...o, volume: o.volume * .8 }), click: o => E.hit('tick', o), whoosh: o => E.hit('whoosh', { ...o, pitch: (o.pitch || 1) * .95 }), land: o => E.hit('body', { ...o, volume: o.volume * .9 }) | E.hit('fall', { ...o, volume: o.volume * .3, long: 1 }), blast: o => E.hit('boom', o) | E.hit('rocks', { volume: o.volume * .6, late: .35, pitch: .7 }) | E.hit('rocks', { volume: o.volume * .45, late: .8, pitch: .85, pan: .4 }), door: o => E.hit('creak', o), step: o => E.hit('sgrass', o) };
  E.fx = (name, o = {}) => { o = { volume: .6, pitch: 1, ...o }; if (!MAP[name]?.(o)) basic(name, o); };
  return E;
}
// Now and then something far away: who can be heard where, how often (seconds between) and how loud
export function around(E, list) { const wait = list.map(l => R(2, l.every)); return (dt, on) => { list.forEach((l, i) => { const k = on[l.kind] ?? 0; if (k <= 0 || (wait[i] -= dt) > 0) return; wait[i] = l.every * R(.35, 1.7) / k; const pan = R(-.9, .9), far = R(.35, 1); E.hit(l.kind, { volume: l.loud * far, pan, dull: .35 + far * .65, pitch: l.pitch || 1 }); if (Math.random() < .3) E.hit(l.kind, { volume: l.loud * far * .8, pan, dull: .3 + far * .6, late: R(.8, 2.2), pitch: l.pitch || 1 }); }); }; }
