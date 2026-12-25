// Real recordings, mixed live. Loops follow speed, slide, ground and place; one-shots answer what happens.
// Every loop file carries .15 s of itself at each end, so its loop points sit .1 s in and the join is silent.
const LOOPS = ['roll', 'skid', 'gravel', 'wind', 'cloth', 'car'];
const SHOTS = ['pass', 'horn', 'crash', 'rail', 'board', 'fall1', 'fall2', 'fall3', 'stones', 'woosh', 'scrape', 'bump1', 'bump2', 'bump3', 'coins', 'cone'];
export const SOUND_FILES = [...LOOPS, ...SHOTS].map(n => `a/${n}.mp3`);
// the length of each loop in seconds, as cut: decoders pad files differently, so the file's own length will not do
const LEN = { roll: 6.5, skid: 4, gravel: 3.2, wind: 15.5, sea: 41, cloth: 11, car: 3.97333, birds: 40, dry: 30, cold: 34, town: 42, rain: 26, night: 28 };
// "The Bright Lights of Summer" by Nihilore: a lead-in plays once, then 64 bars go round
const SONG = { intro: 32, loop: 128 };
const PASS_PEAK = 2.15; // seconds into the pass-by recording when the car is alongside
createAudio.files = SOUND_FILES;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// what each place sounds like: up to two recordings, with their loudness standing still
const PLACES = { coast: { sea: .34 }, forest: { birds: .30 }, canyon: { dry: .16 }, alpine: { cold: .30 }, city: { town: .34 } }, NIGHTS = { forestnight: { night: .22 }, moon: { night: .20 }, forestrain: { rain: .42, birds: .06 }, storm: { sea: .34, rain: .14 }, neonrain: { town: .18, rain: .40 }, lastcall: { town: .20, rain: .40 }, whiteout: { cold: .46 } };
export async function createAudio(files, get) {
  const A = window.AudioContext || window.webkitAudioContext, O = window.OfflineAudioContext || window.webkitOfflineAudioContext, B = {};
  const decode = data => new Promise((ok, no) => { const p = new O(1, 1, 44100).decodeAudioData(data, ok, no); p?.catch?.(no); });
  // a sound that will not decode is left out; the game plays on without it
  if (A && O) await Promise.all([...LOOPS, ...SHOTS].map(async n => { try { B[n] = await decode(files[`a/${n}.mp3`]); } catch (e) { console.warn('sound', n, e); } }));
  let C, master, fx, mus, tone, L = {}, cars = new Map(), muted = false, asleep = false, paused = false, last = {}, bumpAt = 0, tuck = 0, music = true, playing = null, loading = null, place = {}, air = {}, airNo = 0;
  const to = (p, v, t = .08) => p.setTargetAtTime(v, C.currentTime, t);
  const filter = (type, f, q = .7) => { const n = C.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; return n; };
  const source = (buf, len) => { const s = C.createBufferSource(); s.buffer = buf; if (len) { s.loop = true; s.loopStart = .1; s.loopEnd = .1 + len; } return s; };
  const pan = () => C.createStereoPanner ? C.createStereoPanner() : null;
  const layer = (n, type, f) => { if (!B[n]) return null; const s = source(B[n], LEN[n]), fl = filter(type, f), g = C.createGain(), p = n === 'car' ? pan() : null; g.gain.value = 0; s.connect(fl).connect(g); p ? g.connect(p).connect(fx) : g.connect(fx); s.start(0, .1 + Math.random() * (LEN[n] - .2)); return { s, f: fl, g, p }; };
  const set = (l, gain, rate, freq, t = .08) => { if (!l) return; to(l.g.gain, gain, t); if (rate) to(l.s.playbackRate, rate, t); if (freq) to(l.f.frequency, freq, t); };
  const shot = (n, { gain = 1, rate = 1, side = 0, at = 0, low = 0, wait = 0 } = {}) => { if (!C || !B[n]) return null; const s = source(B[n]), g = C.createGain(), p = pan(); s.playbackRate.value = rate; g.gain.value = gain; let e = s; if (low) e = e.connect(filter('lowpass', low)); e = e.connect(g); if (p) { p.pan.value = clamp(side, -1, 1); e = e.connect(p); } e.connect(fx); s.start(C.currentTime + wait, at); s.onended = () => { (p || g).disconnect(); }; return { s, g, p }; };
  const vary = (a = .08) => 1 + (Math.random() - .5) * 2 * a;
  // a soft two-note chime for checkpoints, in the same quiet register as the music
  const chime = (notes, gain) => notes.forEach((f, i) => { const o = C.createOscillator(), o2 = C.createOscillator(), g = C.createGain(), t = C.currentTime + i * .11; o.frequency.value = f; o2.frequency.value = f * 2.001; const h = C.createGain(); h.gain.value = .18; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + .008); g.gain.exponentialRampToValueAtTime(.0008, t + .9); o.connect(g); o2.connect(h).connect(g); g.connect(fx); o.start(t); o2.start(t); o.stop(t + 1); o2.stop(t + 1); });
  const play = async () => {
    if (!C || playing || loading) return;
    loading = fetch('a/m_song.mp3').then(async q => { if (!q.ok) throw new Error(q.status); return decode(await q.arrayBuffer()); });
    let buf; try { buf = await loading; } catch (e) { console.warn('music', e); loading = null; return; }
    // the file carries the first .15 s of the loop again at its end, so the jump back lands on the very same sound
    const n = C.createBufferSource(); n.buffer = buf; n.loop = true; n.loopStart = SONG.intro + .05; n.loopEnd = n.loopStart + SONG.loop; n.connect(mus); n.start(); playing = n;
  };
  // the sound of the place: the old one fades out as the new one fades in
  const settleIn = () => { if (!C) return; for (const n in air) if (!place[n]) { const l = air[n]; to(l.g.gain, 0, .3); l.s.stop(C.currentTime + 1.5); delete air[n]; } for (const n in place) if (!air[n] && B[n]) air[n] = layer(n, 'lowpass', 12000); };
  const wake = () => { if (C) asleep ? C.suspend() : C.resume(); };
  return {
    get state() { return { ctx: C?.state, music, playing: !!playing, sounds: Object.keys(B).length, cars: cars.size }; }, get ctx() { return C; }, get master() { return master; },
    // must run inside a tap or key press: browsers only allow sound after one
    start() {
      if (C) { wake(); return; } if (!A) return; C = new A({ latencyHint: 'interactive' });
      const limit = C.createDynamicsCompressor(); limit.threshold.value = -9; limit.knee.value = 6; limit.ratio.value = 12; limit.attack.value = .003; limit.release.value = .18;
      master = C.createGain(); master.gain.value = muted ? 0 : .9; master.connect(limit).connect(C.destination);
      fx = C.createGain(); fx.gain.value = 0; fx.connect(master); tone = filter('lowpass', 18000, .5); mus = C.createGain(); mus.gain.value = 0; mus.connect(tone).connect(master);
      L = { roll: layer('roll', 'lowpass', 900), deep: layer('roll', 'lowpass', 180), skid: layer('skid', 'lowpass', 6000), gravel: layer('gravel', 'lowpass', 7000), wind: layer('wind', 'lowpass', 400), cloth: layer('cloth', 'highpass', 160) };
      settleIn(); play();
    },
    async place(set, look) { place = NIGHTS[look] || PLACES[set]; const no = ++airNo; await Promise.all(Object.keys(place).map(async n => { if (!B[n]) try { B[n] = await decode(await get(`a/${n}.mp3`)); } catch (e) { console.warn('sound', n, e); } })); if (no === airNo) settleIn(); },
    mute(m) { muted = m; if (C) to(master.gain, m ? 0 : .9, .03); },
    pause(p) { paused = p; },
    sleep(v) { asleep = v; wake(); },
    music(v) { music = v; },
    update(g, t, mode) {
      if (!C) return; const v = g.v, crash = g.state === 'crash', on = crash ? 0 : 1, fast = clamp(v / 26, 0, 1), menu = mode === 'menu', quiet = paused || mode === 'over';
      to(fx.gain, paused ? 0 : menu ? .35 : mode === 'over' ? .3 : 1, .12);
      // music: opens up with speed, dives under water when you fall, sits back behind menus
      to(mus.gain, !music ? 0 : menu ? .7 : paused ? .3 : mode === 'over' ? .34 : crash ? .26 : .58 + .14 * fast, !music ? .08 : crash ? .06 : .5);
      to(tone.frequency, crash ? 420 : quiet ? 1100 : menu ? 18000 : 9000 + 9000 * fast, crash ? .05 : .4);
      // wheels: a low hum in the deck and a brighter grain that rises with speed
      const road = on * (g.off ? .25 : 1), lean = Math.abs(g.lean);
      set(L.roll, road * clamp(v * .032, 0, .56) * (1 - .55 * g.slide), .62 + v * .024, 500 + v * 190 + lean * 900);
      set(L.deep, on * clamp(.10 + v * .02, 0, .46), .5 + v * .012, 130 + v * 6);
      set(L.gravel, on * (g.off ? clamp(.25 + v * .04, 0, .95) : 0), .75 + v * .018, 0, .04);
      set(L.skid, on * clamp((g.slide - .08) * 1.15, 0, 1) * clamp(v * .07, 0, .95), .72 + v * .017 + .05 * g.slide, 2200 + v * 260, .035);
      // air: rises with the square of speed; a tuck closes it in, an open stance flaps the jacket
      const gust = 1 + .16 * Math.sin(t * .9) + .10 * Math.sin(t * 2.3 + 1);
      set(L.wind, (.05 + clamp(v * v * .00072, 0, .44) * (1 + .15 * g.tuck)) * (crash ? .4 : 1) * gust, .8 + fast * .5, 300 + v * 115 * (1 - .25 * g.tuck), crash ? .04 : .15);
      set(L.cloth, on * clamp((v - 9) * .022, 0, .34) * (1 - .55 * g.tuck), .85 + fast * .55, 0, .15);
      for (const n in air) set(air[n], (place[n] || 0) * (1 - .45 * fast) * (menu ? 1.5 : 1), 0, 0, .4);
      // the board ticks over cracks and seams
      if (!crash && !g.off && !paused && !menu && v > 3 && g.s > bumpAt) { if (bumpAt && g.s - bumpAt < 30) shot('bump' + (1 + Math.random() * 3 | 0), { gain: .10 + .20 * fast * Math.random(), rate: vary(.18), low: 1500 + v * 90 }); bumpAt = g.s + 6 + Math.random() * 26; } if (g.s < bumpAt - 60) bumpAt = 0;
      if (!crash && !menu && Math.abs(g.tuck - tuck) > .5) { if (g.tuck > tuck) shot('woosh', { gain: .10 + .08 * fast, rate: .75, low: 1800 }); tuck = Math.round(g.tuck); }
      const seen = new Set();
      if (!paused) for (const c of g.cars) {
        const ds = c.s - g.s; if (Math.abs(ds) > 110) continue; seen.add(c.id); let n = cars.get(c.id);
        if (!n) { n = { l: layer('car', 'lowpass', 400) }; cars.set(c.id, n); }
        const dist = Math.hypot(ds, c.d - g.d), near = (g.v - c.dir * c.v) * Math.sign(ds || 1), dop = 340 / (340 - clamp(near, -45, 45)), side = clamp((c.d - g.d) / (2 + Math.abs(ds) * .25), -1, 1);
        set(n.l, clamp(7 / (dist + 5), 0, 1) * (ds < 0 ? .75 : 1) * clamp(c.v / 6, 0, 1), (.72 + c.v * .022) * dop, 350 + 6500 / (1 + dist * .13), .05); if (n.l?.p) to(n.l.p.pan, side, .05);
        // start the pass-by early enough that its loudest moment lands as the car goes past
        const rate = clamp(near / 24, .8, 1.5), eta = ds / Math.max(1, near); if (!n.by && ds > 0 && near > 9 && eta < PASS_PEAK / rate && !crash && !menu) { n.by = shot('pass', { gain: 1.25, rate, side: 0, at: Math.max(0, PASS_PEAK - eta * rate) }); }
        if (n.by?.p) to(n.by.p.pan, side, .05);
        if (n.by && crash) to(n.by.g.gain, 0, .1);
      }
      for (const [k, n] of cars) if (!seen.has(k)) { if (n.l) { to(n.l.g.gain, 0, .05); n.l.s.stop(C.currentTime + .4); } cars.delete(k); }
    },
    hit(kind, f = 5, o = {}) {
      if (!C) return; const now = C.currentTime, gap = { thud: .09, scrape: .25 }[kind] || 0; if (now - (last[kind] ?? -9) < gap) return; last[kind] = now;
      if (kind === 'crash') { const v = clamp(f / 18, .45, 1.2); if (o.car) { shot('crash', { gain: 1.1 * v, rate: vary(.05) }); shot('fall2', { gain: .9 * v, rate: .8 }); } else if (o.rail) { shot('rail', { gain: .85 * v, rate: vary(.05), side: .4 }); shot('fall1', { gain: .8 * v }); } else shot('fall3', { gain: .9 * v, rate: vary() }); if (o.kerb || o.rock) shot('fall2', { gain: .7 * v, rate: .7 }); if (o.gravel || o.rock) shot('stones', { gain: .9 * v, rate: vary() }); shot('board', { gain: 1.0 * v, rate: vary(.06), side: (Math.random() - .5) * .8, wait: .12 }); }
      if (kind === 'thud') { if (o.body) shot('fall' + (1 + Math.random() * 3 | 0), { gain: clamp(f * .13, .12, 1), rate: vary(.12), low: 900 + f * 500 }); else shot('bump' + (1 + Math.random() * 3 | 0), { gain: clamp(f * .14, .08, .8), rate: vary(.2) }); if (o.gravel) shot('stones', { gain: clamp(f * .08, .1, .6), rate: vary(.15) }); }
      if (kind === 'scrape') { shot('scrape', { gain: clamp(.25 + f * .12, .25, .8), rate: vary(.12), side: .6 }); shot('rail', { gain: clamp(f * .06, .06, .3), rate: 1.25, side: .6 }); }
      if (kind === 'horn') shot('horn', { gain: clamp(20 / (o.dist + 8), .16, .7), rate: o.rate * (o.kind === 'suv' ? .86 : o.kind === 'hatch' ? 1.12 : 1), side: o.side, low: 2500 + 30000 / (o.dist + 5) });
      if (kind === 'pass') { shot('woosh', { gain: o.tight ? .5 : .3, rate: vary(.06) * (o.tight ? 1.05 : .9) }); chime([o.tight ? 880 : 659.3], .05); }
      if (kind === 'cone') { shot('cone', { gain: .8, rate: vary(.1) }); shot('board', { gain: .3, rate: 1.3 }); }
      if (kind === 'thump') { shot('bump2', { gain: .9, rate: .7 }); shot('stones', { gain: .4, rate: vary() }); }
      if (kind === 'buy') { shot('coins', { gain: .55 }); chime([740, 1108.7], .07); }
      if (kind === 'check') chime([587.3, 880], .10);
      if (kind === 'done') chime([587.3, 740, 880, 1174.7], .12);
      if (kind === 'warn') chime([311.1, 293.7], .08);
      if (kind === 'tap') shot('bump1', { gain: .22, rate: 1.5 });
    }
  };
}
