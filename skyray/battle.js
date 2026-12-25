// The stage: how a wild creature arrives, how a duel looks and plays, and showing one creature on its own. The rules are in duel.js.
import * as THREE from 'three';
import { Creature, shape } from './creatures.js';
import { Duel, fighter, bulkOf } from './duel.js';
import { ROSTER, COLOR, TRICKS, edge } from './roster.js';
import { clamp, mix, smooth } from './shapes.js';

const $ = id => document.getElementById(id), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), A = .46, SEP = 21, rnd = (a = 1) => (Math.random() * 2 - 1) * a, arr = v => [v.x, v.y, v.z];
export const STYLE = { Tide: { kind: 8, col: [.22, .75, 1.15] }, Shade: { kind: 5, col: [1.0, .22, 1.35] }, Flame: { kind: 1, col: [2.0, .62, .13] }, Frost: { kind: 3, col: [.38, 1.0, 1.6] }, Bloom: { kind: 4, col: [1.25, .34, .62], alt: [.45, 1.0, .25] }, Storm: { kind: 6, col: [.62, .75, 2.0] }, Star: { kind: 7, col: [2.0, 1.45, .55] }, plain: { kind: 0, col: [1.1, 1.0, .85] } };
const easeOut = q => 1 - Math.pow(1 - q, 3), easeIn = q => q * q * q, both = q => q * q * (3 - 2 * q);

export function makeStage(X) {
  const { U, G, sound, fx, calm } = X, dir = V(Math.sin(A), 0, -Math.cos(A)), out = V(Math.cos(A), 0, Math.sin(A));
  const actor = c => ({ c, base: V(), off: 0, up: 0, side: 0, yaw: 0, pitch: 0, roll: 0, k: 1, turn: 0, amp: 1, rate: 1, face: 1, head: V(), pos: V() });
  const me = actor(X.me), foe = actor(X.foe), S = { me, foe, mode: null, duel: null, shot: 'chase', shake: 0, time: 0, spin: 0, spinV: .35 };
  let jobs = [], ring = null, pick = null, skip = false;
  const cur = { f: V(), th: 0, ph: .2, d: 20, lift: 0, k: 4 }, wide = () => X.cam.aspect > 1;

  // ---- time: everything here runs on the game's clock, so pausing works
  const run = (len, fn) => new Promise(done => jobs.push({ t: 0, len, fn, done })), wait = s => run(s, null);
  const to = (a, k, v, len, ease = both) => { const s = a[k]; return run(len, q => { a[k] = mix(s, v, ease(q)); }); };
  const cut = (name, k = 3) => { S.shot = name; const t = shots[name](); cur.f.copy(t.f); cur.th = t.th; cur.ph = t.ph; cur.d = t.d; cur.lift = t.lift ?? 0; cur.k = k; }, move = (name, k = 3) => { S.shot = name; cur.k = k; };

  function headOf(a) { const e = a.c.e, s = a.c.d.size * a.k; const f = a === me ? 1 : -1; return a.head.copy(a.pos).addScaledVector(dir, f * clamp(-e.z0 * s * .62, 0, 5)).add(V(0, clamp(e.g.boundingBox.max.y * s * .42, .4, 2.6), 0)); }
  const long = a => a.c.e ? (a.c.e.z1 - a.c.e.z0) * a.c.d.size : 8, big = a => a.c.e ? Math.max(a.c.e.g.boundingBox.max.x, a.c.e.g.boundingBox.max.y) * a.c.d.size : 4;
  const drift = () => calm ? 0 : Math.sin(S.time * .23) * .09, mid = q => me.base.clone().lerp(foe.base, q);
  const LIFT = () => wide() ? .10 : .20, shots = {
    idle: () => ({ f: mid(wide() ? .44 : .40).add(V(0, wide() ? 1 : .4, 0)), th: A - (wide() ? .50 : .23) + drift() * (wide() ? 1 : .6), ph: (wide() ? .19 : .25) + drift() * .3, d: (wide() ? 25 : 28.5) + clamp(long(me) - 14, 0, 14) * .25, lift: wide() ? .10 : .24 }),
    foe: () => ({ f: headOf(foe).clone(), th: A + .42 + drift(), ph: -.03, d: 8.5 + big(foe) * .7, lift: .02 }),
    foeWide: () => ({ f: foe.pos.clone().add(V(0, 1, 0)), th: A - .15 + drift(), ph: -.02, d: 14 + big(foe) * 1.0, lift: .02 }),
    mine: () => ({ f: headOf(me).clone().lerp(me.pos, .5), th: wide() ? -.95 : -1.16, ph: .03, d: 11 + big(me) * 1.0, lift: .02 }),
    give: () => ({ f: mid(.74).add(V(0, 1.0, 0)), th: A - (wide() ? .30 : .16), ph: .17, d: wide() ? 21 : 26, lift: LIFT() * .6 }),
    take: () => ({ f: mid(wide() ? .30 : .42).add(V(0, 1.0, 0)), th: A - (wide() ? .78 : .20), ph: wide() ? .15 : .24, d: wide() ? 21 : 27, lift: LIFT() * .6 }),
    chase: () => ({ f: me.pos.clone().add(V(0, 1.4, 0)), th: 0, ph: .16, d: wide() ? 16.5 : 20.5, lift: 0 }),
    show: () => { const e = foe.c.e, s = foe.c.d.size, r = Math.max(e.g.boundingBox.max.x * .82, e.g.boundingBox.max.y, Math.min(e.z1 - e.z0, 16) * .42) * s; return { f: foe.base.clone().add(V(0, (e.g.boundingBox.max.y + e.g.boundingBox.min.y) * .5 * s, 0)), th: 0, ph: .07, d: (wide() ? 3.0 : 3.7) * r + 3, lift: wide() ? 0 : .22 }; },
  };
  function settle(a, c, facing) { // puts a creature in the world from its anchor and offsets
    const f = facing, b = S.time * 1.3 + (a === foe ? 2 : 0); a.pos.copy(a.base).addScaledVector(dir, a.off * f).addScaledVector(out, a.side); a.pos.y += a.up + (S.mode === 'meet' ? 0 : Math.sin(b) * .35);
    if (a.path) return; c.place(a.pos.x, a.pos.y, a.pos.z, a.yaw, a.pitch + Math.sin(b * .7) * .03, a.roll, a.k); const u = c.u; u.uTurn.value += (a.turn - u.uTurn.value) * .06;
  }
  const yawTo = d => Math.atan2(-d.x, -d.z), YME = yawTo(dir), YFOE = yawTo(dir.clone().negate());
  function curl(a) { const L = long(a); a.turn = clamp((L - 11) / 16, 0, 1) * (a === me ? -.95 : .55); }   // long tails sweep aside, out of the camera's way

  // ---- effects
  const burst = (p, st, n, sp, size = 1) => { for (let i = 0; i < n; i++) { const d = V(rnd(), rnd(), rnd()).normalize(), v = sp * (.4 + .8 * Math.random()), k = st.kind === 6 ? 7 : st.kind; fx.add({ p: arr(p), v: [d.x * v, d.y * v + 2, d.z * v], len: .5 + .6 * Math.random(), s0: size * (.5 + .7 * Math.random()), s1: k === 1 ? size * 1.9 : size * .15, kind: k, col: st.alt && i % 3 === 0 ? st.alt : st.col, drag: 2.4, grav: k === 8 ? 11 : k === 4 ? 3 : 0, spin: rnd(7), long: k === 3 ? size * 2.2 : 0 }); } };
  const shock = (p, st, s) => { fx.add({ p: arr(p), len: .55, s0: 1, s1: s, kind: 2, col: st.col, rot: 0 }); fx.add({ p: arr(p), len: .28, s0: s * .7, s1: s * .3, kind: 0, col: st.col }); };
  const bolt = (a, b, st, w = 2.2, len = .16, wait = 0) => { const d = b.clone().sub(a), L = d.length(); d.normalize(); fx.add({ p: arr(a.clone().lerp(b, .5)), dir: arr(d), len, s0: w, s1: w, kind: 6, col: st.col, long: L, flat: 1, wait }); };
  function stream(a, b, st, T, len, n, size) { // sends n things from a to b; the first arrives at T
    for (let i = 0; i < n; i++) { const w = i / n * len, fly = .34, p = a.clone().add(V(rnd(.3), rnd(.3), rnd(.3))), q = b.clone().add(V(rnd(1.3), rnd(1.3), rnd(1.3))), v = q.sub(p).divideScalar(fly); fx.add({ p: arr(p), v: arr(v), len: fly * 1.05, wait: Math.max(0, T - fly) + w, s0: size * (.35 + .3 * Math.random()), s1: size * (.9 + .5 * Math.random()), kind: st.kind === 6 ? 0 : st.kind, col: st.alt && i % 3 === 0 ? st.alt : st.col, spin: rnd(9), flat: 1, long: st.kind === 3 ? size * 2.4 : 0 }); }
    if (st.kind === 6) for (let i = 0; i < 7; i++) bolt(a, b.clone().add(V(rnd(), rnd(), rnd())), st, 2.6, .12, Math.max(0, T - .10) + i * len / 7);
  }
  const gather = (a, st, len, n) => { for (let i = 0; i < n; i++) { const d = V(rnd(), rnd(), rnd()).normalize().multiplyScalar(4 + 3 * Math.random()), p = a.clone().add(d); fx.add({ p: arr(p), v: arr(d.clone().multiplyScalar(-1.6 / .6)), len: .6, wait: Math.random() * len, s0: .5, s1: .08, kind: 0, col: st.col }); } fx.add({ p: arr(a), len: len + .3, s0: .2, s1: 2.6, kind: 0, col: st.col, flat: 1 }); };
  const ULT = {
    Tide(p, st) { for (let i = 0; i < 70; i++) { const a = i * .7, r = 1 + 2.5 * Math.random(); fx.add({ p: [p.x + Math.cos(a) * r, .5, p.z + Math.sin(a) * r], v: [rnd(2), 22 + 16 * Math.random(), rnd(2)], grav: 20, len: 1.4, wait: Math.random() * .7, s0: .8, s1: 2.0, kind: 8, col: st.col }); } X.splash(p, 90); },
    Flame(p, st) { for (let i = 0; i < 80; i++) { const a = i * .9, r = 3 * Math.random(); fx.add({ p: [p.x + Math.cos(a) * r, p.y - 9 + 3 * Math.random(), p.z + Math.sin(a) * r], v: [-Math.sin(a) * 6, 14 + 9 * Math.random(), Math.cos(a) * 6], len: 1.1, wait: Math.random() * .7, s0: 1.4, s1: 4.2, kind: 1, col: st.col, spin: rnd(3) }); } },
    Frost(p, st) { for (let i = 0; i < 54; i++) { const d = V(rnd(), rnd(.7), rnd()).normalize(), q = p.clone().addScaledVector(d, 15); fx.add({ p: arr(q), v: arr(d.multiplyScalar(-42)), len: .36, wait: .1 + i * .013, s0: .55, s1: .75, kind: 3, col: st.col, long: 3.6, flat: 1 }); } },
    Bloom(p, st) { for (let i = 0; i < 90; i++) { const a = i * .42, r = 7 - 4 * (i / 90); fx.add({ p: [p.x + Math.cos(a) * r, p.y - 6 + i * .14, p.z + Math.sin(a) * r], v: [-Math.sin(a) * 15, 3, Math.cos(a) * 15], to: arr(p), pull: 1.7, len: 1.3, wait: i * .008, s0: .5, s1: .95, kind: 4, col: i % 3 ? st.col : st.alt, spin: rnd(9) }); } },
    Storm(p, st) { for (let i = 0; i < 12; i++) { const q = p.clone().add(V(rnd(3), rnd(2), rnd(3))); bolt(q.clone().add(V(rnd(14), 60, rnd(10))), q, st, 3.2, .17, i * .075); } },
    Shade(p, st) { fx.add({ p: arr(p), len: 1.1, s0: .4, s1: 8.5, kind: 5, col: st.col, flat: 1, spin: 1 }); for (let i = 0; i < 60; i++) { const d = V(rnd(), rnd(), rnd()).normalize(); fx.add({ p: arr(p.clone().addScaledVector(d, 13)), v: [0, 0, 0], to: arr(p), pull: 3.6, len: .9, wait: Math.random() * .4, s0: .8, s1: .2, kind: i % 3 ? 0 : 5, col: st.col }); } },
    Star(p, st) { for (let i = 0; i < 70; i++) { const a = i / 70 * 40, r = 11; fx.add({ p: [p.x + Math.cos(a) * r, p.y + 16 + rnd(4), p.z + Math.sin(a) * r], v: [-Math.cos(a) * 16, -23, -Math.sin(a) * 16], len: .8, wait: Math.random() * .5, s0: .9, s1: 1.5, kind: 7, col: st.col, spin: rnd(4) }); } shock(p, st, 18); },
  };
  const flash = v => { U.uFlash.value = Math.max(U.uFlash.value, calm ? v * .25 : v); };
  const pt = V(), project = (p, el, dy = 0) => { pt.copy(p); pt.y += dy; pt.project(X.cam); el.style.transform = `translate(${((pt.x * .5 + .5) * innerWidth).toFixed(1)}px,${((.5 - pt.y * .5) * innerHeight).toFixed(1)}px)`; return pt.z < 1; };
  function float(a, text, cls = '') { const e = document.createElement('div'); e.className = 'pop ' + cls; e.innerHTML = '<b></b>'; e.firstChild.textContent = text; $('pops').append(e); project(headOf(a), e, 1); setTimeout(() => e.remove(), 1300); }

  // ---- the timing ring
  function timing(a, T, text) { const e = $('ring'); $('ringtext').textContent = text; e.hidden = false; return new Promise(done => { ring = { a, T, t: 0, done, hit: null }; }); }
  function ringTick(dt) { if (!ring) return; const r = ring, e = $('ring'); r.t += dt; project(r.a.pos, e); { const w = innerWidth, x = clamp((pt.x * .5 + .5) * w, 76, w - 76), y = clamp((.5 - pt.y * .5) * innerHeight, 150, innerHeight - (wide() ? 90 : 230)); e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; $('ringtext').style.left = `${(clamp(x, 135, w - 135) - x).toFixed(0)}px`; } const q = r.t / r.T; $('closing').style.transform = `scale(${Math.max(.75, mix(3.0, 1, q)).toFixed(3)})`; $('closing').style.opacity = clamp(q * 3, 0, 1); if (r.t > r.T + .2) ringEnd('miss'); }
  function ringEnd(q) { const r = ring; ring = null; $('ring').hidden = true; if (q !== 'miss') { sound.tap(q === 'perfect'); float(r.a, q === 'perfect' ? 'Perfect' : 'Good', q); } r.done(q); }
  function tap() { if (S.mode === 'meet') { skip = true; return; } if (!ring) return; const d = Math.abs(ring.t - ring.T); if (ring.t < ring.T - .5) return; ringEnd(d < .085 ? 'perfect' : d < .20 ? 'good' : 'miss'); }

  // ---- the plates and buttons
  const tell = t => { $('tell').textContent = t; };
  function plates() { const d = S.duel; for (const [p, f] of [['foeplate', d.foe], ['myplate', d.me]]) { const e = $(p); e.querySelector('.nm').textContent = f.name; e.querySelector('.lv').textContent = 'Lv ' + f.lvl; const el = e.querySelector('.el'); el.textContent = f.elem; el.style.background = COLOR[f.elem]; const h = e.querySelector('.hp i'), q = f.hp / f.max; h.style.transform = `scaleX(${q})`; h.style.background = q > .5 ? '#7ee08a' : q > .22 ? '#ffd15c' : '#ff6b5c'; e.querySelector('.st').textContent = [f.rally > 0 && 'Attack up', f.weak > 0 && 'Attack down', f.guard > 0 && 'Guarded'].filter(Boolean).join(', '); } $('spirit').style.transform = `scaleX(${d.me.spirit / 100})`; $('hpn').textContent = `${d.me.hp} / ${d.me.max}`; }
  function choices() {
    const d = S.duel, box = $('moves'); box.textContent = ''; d.me.moves.forEach((m, i) => { const b = document.createElement('button'), n = document.createElement('b'), s = document.createElement('span'), ok = d.can(d.me, i), e = m.elem && m.pow ? edge(m.elem, d.foe.elem) : 1; n.textContent = m.name;
      s.textContent = m.kind === 'last' ? ok ? e > 1 ? 'Ready. Strong here' : e < 1 ? 'Ready. Weak here' : 'Ready' : `Needs full spirit` : m.kind === 'trick' ? ok ? TRICKS[m.fx] : 'Resting' : m.kind === 'strike' ? 'Quick. Builds spirit' : e > 1 ? 'Strong here' : e < 1 ? 'Weak here' : m.elem; b.append(n, s); b.style.setProperty('--c', m.kind === 'strike' ? '#e9e2d2' : COLOR[m.elem]); b.disabled = !ok; b.classList.toggle('best', e > 1); b.classList.toggle('ult', m.kind === 'last' && ok); b.onclick = () => answer({ i }); box.append(b); });
    $('swap').hidden = d.team.filter(f => f.hp > 0).length < 2; $('acts').hidden = false; return new Promise(r => { pick = r; });
  }
  const answer = v => { if (!pick) return; const p = pick; pick = null; $('acts').hidden = true; $('bench').hidden = true; sound.click(); p(v); };
  function bench(forced) { const d = S.duel, b = $('benchlist'); b.textContent = ''; $('benchback').hidden = !!forced; $('benchname').textContent = forced ? `${d.me.name} is worn out. Who is next?` : 'Swap to'; d.team.forEach((f, i) => { if (i === d.at || f.hp <= 0) return; const e = document.createElement('button'), v = edge(f.elem, d.foe.elem), w = edge(d.foe.elem, f.elem); e.innerHTML = '<b></b><span></span>'; e.firstChild.textContent = f.name; e.lastChild.textContent = `${f.elem}, ${f.hp} of ${f.max} health${v > 1 ? '. Strong here' : w > 1 ? '. Weak here' : ''}`; e.style.setProperty('--c', COLOR[f.elem]); e.onclick = () => answer({ swap: i }); b.append(e); }); $('acts').hidden = true; $('bench').hidden = false; }
  $('swap').onclick = () => bench(false); $('leave').onclick = () => answer({ leave: 1 }); $('benchback').onclick = () => { $('bench').hidden = true; $('acts').hidden = false; };

  // ---- one move, acted out
  async function act(a, d, i, mine) {
    const D = S.duel, fa = mine ? D.me : D.foe, fd = mine ? D.foe : D.me, m = fa.moves[i], st = STYLE[m.elem || 'plain'], first = S.taps < 3, hint = mine ? first ? 'Tap when the rings meet' : 'Tap' : first ? 'Tap when they meet to dodge' : 'Dodge';
    tell(`${fa.name} uses ${m.name}`); a.c.u.uPulse.value = 1.2; let q = 'good', T = m.kind === 'strike' ? 1.0 : 1.25;
    if (m.kind === 'last') { cut(mine ? 'mine' : 'foe'); a.c.u.uJaw.value = .5; sound.charge(); if (!mine) sound.roar(); gather(headOf(a), st, 1.0, 44); a.amp = 1.6; run(1.1, v => { a.c.u.uPulse.value = 1 + 2.4 * v; S.shake = Math.max(S.shake, v * .5); }); await wait(1.15); cut(mine ? 'give' : 'take'); T = 1.2; }
    else move(mine ? 'give' : 'take', 4.5);
    if (m.kind === 'trick' && !m.pow) { sound.boost(); for (let k = 0; k < 26; k++) { const an = k * .8; fx.add({ p: [a.pos.x + Math.cos(an) * 3, a.pos.y - 3 + k * .05, a.pos.z + Math.sin(an) * 3], v: [0, 5 + 3 * Math.random(), 0], len: 1, wait: k * .018, s0: .5, s1: .1, kind: st.kind === 6 ? 7 : 0, col: st.col }); } shock(a.pos, st, 7); const r = D.use(fa, fd, i); await wait(.6); if (r.heal) float(a, '+' + r.heal, 'heal'); if (m.fx === 'weaken') { stream(headOf(a), d.pos, st, .3, .3, 14, 1); } float(m.fx === 'weaken' ? d : a, { heal: 'Healed', guard: 'Guarded', rally: 'Attack up', weaken: 'Attack down' }[m.fx], 'note'); plates(); a.amp = 1; await wait(.75); return; }
    const reach = me.base.distanceTo(foe.base) - 5 - big(d) * .35, rp = timing(d, T, hint); S.taps++;
    if (m.kind === 'strike') { to(a, 'off', -3, T * .5).then(() => { a.amp = .3; sound.whoosh(); return to(a, 'off', reach, T * .46, easeIn); }); a.c.u.uJaw.value = .1; run(T, v => { a.c.u.uJaw.value = smooth(.4, .95, v) * .6; }); }
    else if (m.kind === 'trick') { stream(d.pos, headOf(a), st, T + .1, .5, 26, .9); a.c.u.uJaw.value = .45; }
    else if (m.kind === 'blast') { gather(headOf(a), st, T * .45, 18); sound.charge(); wait(T - .36).then(() => { a.c.u.uJaw.value = .7; sound.cast(m.elem); to(a, 'off', -1.2, .12).then(() => to(a, 'off', 0, .5)); }); stream(headOf(a).clone(), d.pos.clone(), st, T, .42, 38, 1.25); }
    else { wait(T - .30).then(() => { ULT[m.elem](d.pos.clone(), st); sound.cast(m.elem); }); run(T, v => { S.shake = Math.max(S.shake, v * .7); }); }
    if (!mine) q = 'good'; const [tapq] = await Promise.all([rp, wait(T)]); if (mine) q = tapq; const r = D.use(fa, fd, i, q, mine ? 'miss' : tapq), dodge = !mine && tapq === 'perfect', p = d.pos.clone();
    if (m.kind === 'last') { await wait(.25); flash(.5); shock(p, st, 20); burst(p, st, 60, 22, 1.5); S.shake = 1.6; sound.boom(); } else { flash(m.kind === 'blast' ? .25 : .12); shock(p, st, dodge ? 5 : r.edge > 1 ? 12 : 8); burst(p, st, dodge ? 8 : 26, 13, .9); S.shake = Math.max(S.shake, dodge ? .3 : r.edge > 1 ? 1.1 : .75); sound.hit2(r.edge > 1 ? 1.4 : dodge ? .4 : 1); }
    if (dodge) { const s = Math.random() < .5 ? -1 : 1; to(d, 'side', s * 4, .16, easeOut).then(() => to(d, 'side', 0, .5)); to(d, 'roll', s * Math.PI * 2, .6, easeOut).then(() => { d.roll = 0; }); } else { d.c.u.uHit.value = .85; const back = m.kind === 'last' ? -5 : -2.6; to(d, 'off', back, .10, easeOut).then(() => to(d, 'off', 0, .55)); if (navigator.vibrate && !mine) navigator.vibrate(40); }
    if (m.kind === 'strike') to(a, 'off', 0, .6); a.amp = 1; float(d, String(r.dmg), r.edge > 1 ? 'dmg big' : 'dmg'); if (r.heal) float(a, '+' + r.heal, 'heal'); tell(dodge ? `${fd.name} slips most of it` : r.edge > 1 ? 'It hits hard' : r.edge < 1 ? 'It barely lands' : `${fd.name} takes ${r.dmg}`); plates(); await wait(m.kind === 'last' ? 1.1 : .8);
  }
  async function swapIn(i, forced) { const D = S.duel, st = STYLE.plain; if (!forced) { move('mine', 5); await wait(.3); } burst(me.pos, st, 30, 10, .8); shock(me.pos, st, 9); sound.boost(); await to(me, 'k', .02, .22, easeIn); D.at = i; me.c.set(D.me.id, D.me.rare); me.c.u.uGone.value = 0; curl(me); X.lead(D.me.id); plates(); tell(`Go, ${D.me.name}`); burst(me.pos, st, 20, 8, .8); await to(me, 'k', 1, .35, easeOut); me.c.u.uJaw.value = .5; me.c.u.uPulse.value = 1.5; await wait(.35); }
  const fall = async (a, col) => { const st = { kind: 0, col }; a.c.u.uJaw.value = .5; a.amp = .2; to(a, 'pitch', a === me ? .5 : .5, 1.1); to(a, 'up', -2.5, 1.3, easeIn); run(1.4, v => { a.c.u.uGone.value = v; if (Math.random() < .8) { const p = a.pos.clone().add(V(rnd(3), rnd(2), rnd(3))); fx.add({ p: arr(p), v: [rnd(2), 3, rnd(2)], len: 1.2, s0: .6, s1: .1, kind: 0, col: st.col, ...(a === foe ? { to: arr(me.pos), pull: 1.6 } : {}) }); } }); await wait(1.5); };

  async function duel() {
    const D = S.duel; S.mode = 'duel'; S.taps = X.taps(); $('duel').hidden = false; plates(); move('idle', 2.2);
    for (;;) {
      tell(D.turn ? `What will ${D.me.name} do?` : `${D.foe.name} is ${D.foe.elem}. Choose a move`); const w = await choices(); if (w.leave) { tell('You pull away'); $('duel').hidden = true; foe.c.u.uJaw.value = .6; sound.roar(); return 'left'; }
      const j = D.think(); if (w.swap !== undefined) { await swapIn(w.swap); await act(foe, me, j, false); } else { const mine = D.first(D.me.moves[w.i], D.foe.moves[j]); for (const k of [mine, !mine]) { if (D.me.hp <= 0 || D.foe.hp <= 0) break; await (k ? act(me, foe, w.i, true) : act(foe, me, j, false)); } }
      D.end(); X.saveTaps(S.taps);
      if (D.foe.hp <= 0) { tell(`${D.foe.name} gives in`); $('duel').hidden = true; cut('foeWide', 1.5); sound.fall(); await fall(foe, foe.c.d.pal[6]); sound.gate(); burst(me.pos, { kind: 7, col: foe.c.d.pal[6].map(v => v + .3) }, 40, 12, .8); me.c.u.uPulse.value = 2; move('mine', 4); await wait(.7); return 'won'; }
      if (D.me.hp <= 0) { tell(`${D.me.name} is worn out`); move('take', 3); sound.fall(); await fall(me, [.8, .9, 1]); if (D.lost) { $('duel').hidden = true; foe.c.u.uJaw.value = .7; sound.roar(); move('foe', 4); await wait(1.4); return 'lost'; } bench(true); const v = await new Promise(r => { pick = r; }); me.c.u.uGone.value = 0; me.pitch = 0; me.up = 0; me.amp = 1; await swapIn(v.swap, true); }
      move('idle', 2.6); plates();
    }
  }
  // ---- a wild creature arrives
  async function meet(id, lvl, o, team) {
    S.mode = 'meet'; skip = false; S.time = 0; fx.clear(); const z0 = G.z, x0 = G.x, y0 = G.y; const end = z0 + 34, D = S.duel = new Duel(team, fighter(id, lvl, null, bulkOf(o.guard))); D.foe.rare = o.rare; D.me.spirit = Math.round(G.charge * 60);
    me.base.set(X.centre(end), 12, X.rz(end)); foe.base.copy(me.base).addScaledVector(dir, SEP + (o.guard ? 3 : 0)); foe.base.y = 13; Object.assign(me, { off: 0, up: 0, side: 0, pitch: 0, roll: 0, k: 1, amp: 1 }); Object.assign(foe, { off: 0, up: 0, side: 0, pitch: 0, roll: 0, k: o.guard ? 1.22 : 1, amp: 1, yaw: YFOE }); foe.c.set(id, o.rare); foe.c.u.uGone.value = 0; foe.c.show(true); curl(foe); foe.c.u.uTurn.value = 0;
    // you slow to a hover
    me.pos.set(X.centre(z0) + x0, y0, X.rz(z0)); cur.f.copy(me.pos).add(V(0, 1.4, 0)); cur.th = 0; cur.ph = .16; cur.d = wide() ? 16.5 : 20.5; cur.lift = 0; me.live = 1; const yaw0 = me.c.o.rotation.y;
    run(1.8, q => { const e = 1 - Math.pow(1 - q, 2.4); G.z = z0 + 34 * e; G.x = x0 * (1 - both(q)); G.y = mix(y0, 12, both(q)); G.roll *= .9; me.yaw = mix(yaw0, YME, both(q)); G.vx = G.vy = 0; if (q >= 1) me.live = 0; }).then(() => { curl(me); });
    // it comes in from far off, crosses in front of you, and turns
    const from = foe.base.clone().add(V(-46, 34, -120)), c1 = foe.base.clone().add(V(52, 26, -60)), c2 = foe.base.clone().add(V(30, 6, 6)), at = q => { const p = 1 - q; return V().addScaledVector(from, p * p * p).addScaledVector(c1, 3 * p * p * q).addScaledVector(c2, 3 * p * q * q).addScaledVector(foe.base, q * q * q); }; foe.path = 1; X.warn(id); sound.near();
    S.shot = 'foeWide'; cur.k = 2.0; const fly = run(2.7, q => { const e = 1 - Math.pow(1 - q, 1.6), p = at(e), v = at(Math.min(1, e + .02)).sub(p), t = smooth(.80, 1, q); let y = yawTo(v.lengthSq() > 1e-5 ? v : dir.clone().negate()); let dy = YFOE - y; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); y += dy * t; foe.pos.copy(p); foe.yaw = y; foe.c.place(p.x, p.y, p.z, y, clamp(v.y * .4, -.5, .5) * (1 - t), clamp(-dy, -1, 1) * .7 * (1 - t), foe.k); if (!calm && q < .9) for (let i = 0; i < 2; i++) fx.add({ p: [p.x + rnd(2), p.y + rnd(1), p.z + rnd(2)], len: .9, s0: .9, s1: .1, kind: 0, col: foe.c.d.pal[6].map(v => v * .6) }); if (skip) return true; });
    await fly; foe.path = 0; foe.yaw = YFOE; foe.base.y = 13;
    // face to face: its close-up and name, then yours
    if (!skip) { cut('foe', 1.2); foe.c.u.uPulse.value = 1.5; await wait(.35); X.hush(); $('card').style.setProperty('--c', COLOR[ROSTER[id].elem]); $('cardname').textContent = ROSTER[id].name; $('cardinfo').textContent = `${o.rare ? 'Radiant ' : ''}${ROSTER[id].elem}, level ${lvl}${o.guard ? '. Guardian' : ''}`; $('card').classList.add('on'); sound.roar(); run(1.1, q => { foe.c.u.uJaw.value = .75 * Math.sin(Math.PI * Math.min(1, q * 1.15)); S.shake = Math.max(S.shake, .45 * (1 - q)); foe.c.u.uPulse.value = 1.5; if (skip) return true; }); await run(1.75, () => skip); $('card').classList.remove('on'); }
    if (!skip) { cut('mine', 1.2); me.c.u.uPulse.value = 2; me.c.u.uJaw.value = .6; sound.cry(); shock(me.pos, STYLE[D.me.elem], 9); await run(.95, () => skip); }
    me.live = 0; me.yaw = YME; G.z = end; G.x = 0; G.y = 12; cut('idle', 2.2); return duel();
  }
  async function resume(how) { S.mode = 'resume'; if (how !== 'won') { const s = foe.base.clone(); foe.path = 1; run(1.6, q => { const e = q * q; foe.c.place(s.x + 50 * e, s.y + 40 * e, s.z - 60 * e, YFOE + 2.6 * both(Math.min(1, q * 2)), .3 * q, 0, foe.k); }).then(() => { foe.c.show(false); foe.path = 0; }); } else foe.c.show(false); me.turn = 0; to(me, 'yaw', 0, .9); move('chase', 3.2); await wait(1.0); S.mode = null; }

  function show(id, rare, far = 24) { S.mode = 'show'; jobs = []; fx.clear(); foe.path = 0; S.shot = 'show'; foe.base.set(X.centre(G.z + far), 13, X.rz(G.z + far)); Object.assign(foe, { off: 0, up: 0, side: 0, pitch: 0, roll: 0, k: 1, amp: 1, turn: 0 }); foe.c.set(id, rare); foe.c.u.uGone.value = 0; foe.c.u.uTurn.value = 0; foe.c.show(true); me.c.show(false); S.spin = 0; cut('show', 5); burst(foe.base, { kind: 7, col: foe.c.d.pal[6] }, 18, 9, .6); foe.c.u.uJaw.value = .5; foe.c.u.uPulse.value = 1; }
  Object.defineProperties(S, { ring: { get: () => ring }, asking: { get: () => !!pick } });
  return Object.assign(S, {
    meet, resume, show, tap, clear() { jobs = []; ring = null; pick = null; S.mode = null; fx.clear(); foe.path = 0; foe.c.show(false); me.k = 1; me.c.u.uGone.value = 0; Object.assign(me, { off: 0, up: 0, side: 0, pitch: 0, roll: 0, turn: 0, amp: 1 }); for (const e of ['duel', 'ring', 'acts', 'bench']) $(e).hidden = true; $('card').classList.remove('on'); $('pops').textContent = ''; }, answer,
    update(dt) {
      S.time += dt; for (const j of [...jobs]) { j.t += dt; const q = Math.min(1, j.t / j.len), early = j.fn && j.fn(q) === true; if (q >= 1 || early) { jobs.splice(jobs.indexOf(j), 1); j.done(); } }
      if (S.mode === 'show') { S.spin += dt * S.spinV; foe.yaw = Math.PI - .65 + S.spin; } if (me.live) { me.base.set(X.centre(G.z) + G.x, G.y, X.rz(G.z)); me.roll = G.roll; }
      if (S.mode !== 'show') settle(me, me.c, 1); settle(foe, foe.c, -1); for (const a of [me, foe]) a.c.tick(dt, 1, a.amp); ringTick(dt);
      const t = shots[S.shot](), k = 1 - Math.exp(-dt * cur.k); cur.f.lerp(t.f, k); cur.th += (t.th - cur.th) * k; cur.ph += (t.ph - cur.ph) * k; cur.d += (t.d - cur.d) * k; cur.lift += ((t.lift ?? 0) - cur.lift) * k; S.shake = Math.max(0, S.shake - dt * 2.4);
    },
    view(cp, look) { const c = Math.cos(cur.ph), s = calm ? 0 : S.shake * S.shake * .45, w = S.time * 37; look.set(cur.f.x, cur.f.y - cur.lift * cur.d, cur.f.z); cp.set(look.x - Math.sin(cur.th) * c * cur.d + Math.sin(w) * s, look.y + Math.sin(cur.ph) * cur.d + cur.lift * cur.d * .35 + Math.sin(w * 1.3) * s, look.z + Math.cos(cur.th) * c * cur.d); const sl = S.mode === 'show' && wide() ? .30 * cur.d : 0; cp.x += sl; look.x += sl; if (cp.y < 2) cp.y = 2; },
  });
}
