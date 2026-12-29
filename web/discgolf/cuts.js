// The cutscenes of Zebra Mode. Each is a list of things that happen, in order. stage.js says what s can do, and scenes.js says when each may be picked.
// To add one: write it here under its name, and add the name to a pool in scenes.js. Each has a setup, the joke and a payoff, with one thing to look at at a time.
import * as THREE from 'three';
import { up1 } from './up1.js';
import { up2 } from './up2.js';
import { up3 } from './up3.js';
import { up4 } from './up4.js';
import { up5 } from './up5.js';
import { down1 } from './down1.js';
import { down2 } from './down2.js';
import { down3 } from './down3.js';
import { down4 } from './down4.js';
import { down5 } from './down5.js';
import { Stage, ease, mat, mesh, paint, scoreOf, spring } from './stage.js';

const G = (...kids) => { const g = new THREE.Group(); if (kids.length) g.add(...kids); return g; }, ball = (r, m, x, y, z, sx = 1, sy = 1, sz = 1) => { const o = mesh(new THREE.SphereGeometry(r, 20, 14), m, x, y, z); o.scale.set(sx, sy, sz); return o; }, box = (w, h, d, m, x, y, z) => mesh(new THREE.BoxGeometry(w, h, d), m, x, y, z), tube = (a, b, h, m, x, y, z) => mesh(new THREE.CylinderGeometry(a, b, h, 16), m, x, y, z), D = Math.PI / 180;
const thing = (o, g) => { o.traverse(k => { k.frustumCulled = false; }); return o; };

/* Things */
// A rat that stands on its back legs, facing +z. arm: the one that gives the thumbs up
function rat() {
  const fur = mat('#7d7269'), pale = mat('#b8aca0'), pink = mat('#e59aa0'), dark = mat('#15110f', { roughness: .2 }), body = ball(.09, fur, 0, .15, 0, .95, 1.35, .9), tummy = ball(.075, pale, 0, .14, .035, .85, 1.25, .75), head = G(ball(.062, fur, 0, 0, 0, 1, .95, 1.05), ball(.036, pale, 0, -.012, .058, .9, .75, 1.3), ball(.013, pink, 0, -.002, .108)); head.position.set(0, .305, .02);
  for (const s of [-1, 1]) { head.add(ball(.034, fur, s * .056, .058, -.012, 1, 1, .35), ball(.024, pink, s * .056, .058, -.001, 1, 1, .3), ball(.0155, mat('#fff', { roughness: .2 }), s * .026, .02, .05), ball(.0095, dark, s * .026, .021, .0605)); for (const a of [-.3, .1]) { const w = tube(.0008, .0008, .09, dark, s * .06, -.014 + a * .03, .078); w.rotation.z = Math.PI / 2 + a * s; head.add(w); } } head.add(box(.016, .02, .006, mat('#fffbe8'), 0, -.042, .088));
  const arm = s => { const a = G(tube(.0145, .017, .1, fur, 0, -.05, 0), ball(.021, pink, 0, -.105, 0)); a.position.set(s * .078, .222, .02); a.rotation.z = s * .5; return a; }, R = arm(1), L = arm(-1), thumb = tube(.0075, .0085, .042, pink, 0, -.105, .03); thumb.rotation.x = Math.PI / 2; thumb.visible = false; R.add(thumb); const feet = [-1, 1].map(s => ball(.03, pink, s * .05, .018, .03, .8, .5, 1.6)), tail = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, .06, -.07], [.03, .02, -.16], [-.05, .02, -.25], [.03, .05, -.33]].map(p => new THREE.Vector3(...p))), 20, .0085, 8), pink);
  const g = thing(G(body, tummy, head, R, L, ...feet, tail)); Object.assign(g, { head, R, L, thumb, tail }); g.scale.setScalar(1.25); return g;
}
const bill = () => paint(256, 112, (k, w, h) => { k.fillStyle = '#5f9a58'; k.fillRect(0, 0, w, h); k.strokeStyle = '#dcebc8'; k.lineWidth = 7; k.strokeRect(9, 9, w - 18, h - 18); k.fillStyle = '#dcebc8'; k.beginPath(); k.ellipse(w / 2, h / 2, 36, 40, 0, 0, 7); k.fill(); k.fillStyle = '#34632f'; k.font = '700 58px sans-serif'; k.textAlign = 'center'; k.fillText('$', w / 2, h / 2 + 21); k.font = '700 30px sans-serif'; for (const [x, y] of [[36, 42], [220, 42], [36, 92], [220, 92]]) { k.fillStyle = '#dcebc8'; k.fillText('1', x, y); } });
// Sunglasses far too big for the face. They fit over the ones the golfers wear
function bigShades() { const gold = mat('#ffc928', { metalness: .85, roughness: .25 }), dark = mat('#0a0612', { roughness: .08 }), g = G(); for (const s of [-1, 1]) { const f = mesh(new THREE.TorusGeometry(.052, .01, 10, 5), gold, s * .062, 0, 0); f.rotation.z = Math.PI / 2; const l = mesh(new THREE.CylinderGeometry(.05, .05, .008, 5), dark); l.rotation.x = Math.PI / 2; l.position.copy(f.position); l.rotation.y = 0; const arm = box(.006, .012, .13, gold, s * .108, .01, .065); g.add(f, l, arm); } g.add(box(.03, .012, .012, gold, 0, .012, 0)); return thing(g); }
function cardboard(text) { const t = paint(640, 440, (k, w, h) => { k.fillStyle = '#b98d5a'; k.fillRect(0, 0, w, h); k.globalAlpha = .13; for (let i = 0; i < 90; i++) { k.fillStyle = i % 2 ? '#fff' : '#5a3a18'; k.fillRect(0, i * 5, w, 1 + i % 3); } k.globalAlpha = 1; k.fillStyle = '#1b130c'; k.textAlign = 'center'; k.font = '700 118px "Barlow Condensed", "Arial Narrow", sans-serif'; const words = text.split(' '), lines = []; let l = ''; for (const x of words) { if (k.measureText(`${l} ${x}`).width > w - 60 && l) { lines.push(l); l = x; } else l = l ? `${l} ${x}` : x; } lines.push(l); lines.forEach((s, i) => { k.save(); k.translate(w / 2, h / 2 + 42 + (i - (lines.length - 1) / 2) * 128); k.rotate((i % 2 ? 1 : -1) * .025); k.fillText(s, 0, 0); k.restore(); }); }), side = mat('#8d6538'), g = new THREE.Mesh(new THREE.BoxGeometry(.72, .5, .014), [side, side, side, side, new THREE.MeshStandardMaterial({ map: t, roughness: .95 }), side]); g.frustumCulled = false; return g; }
const news = () => paint(512, 640, (k, w, h) => { k.fillStyle = '#e9e4d4'; k.fillRect(0, 0, w, h); k.fillStyle = '#1c1a17'; k.textAlign = 'center'; k.font = '700 62px Georgia, serif'; k.fillText('THE DAILY PUTT', w / 2, 74, w - 40); k.fillRect(24, 92, w - 48, 4); k.font = '700 44px Georgia, serif'; k.fillText('LOCAL GOLFER', w / 2, 146); k.fillText('ASKED TO STOP', w / 2, 194); k.fillStyle = '#a9a496'; k.fillRect(40, 222, 200, 170); k.fillStyle = '#77736a'; for (let c = 0; c < 2; c++) for (let y = c ? 226 : 412; y < h - 30; y += 15) k.fillRect(40 + c * 226, y, c ? 206 - (y * 7) % 40 : 200 - (y * 5) % 44, 6); });
// A school bus that drives toward -x. The wheels turn
function bus() {
  const yellow = mat('#f2a900', { roughness: .45, emissive: '#6b4700' }), black = mat('#15171a'), glass = mat('#1d2b36', { roughness: .1, metalness: .3 }), chrome = mat('#cfd4d6', { metalness: .9, roughness: .25 }), g = G(box(7.4, 1.95, 2.3, yellow, .6, 1.75, 0), box(7.5, .3, 2.34, yellow, .6, 2.78, 0), box(1.5, 1.1, 2.1, yellow, -3.75, 1.2, 0), box(9.1, .09, 2.36, black, -.1, 1.28, 0), box(7.4, .07, 2.36, black, .6, 1.62, 0), box(.2, .3, 2.4, black, -4.55, .72, 0), box(.05, .62, 1.6, chrome, -4.52, 1.22, 0), box(.08, .85, 1.95, glass, -3.12, 2.2, 0));
  for (let i = 0; i < 7; i++) for (const s of [-1, 1]) g.add(box(.72, .62, .05, glass, -2.35 + i * .95, 2.2, s * 1.155)); for (const s of [-1, 1]) { g.add(ball(.15, mat('#fff6c8', { emissive: '#ffe9a0', emissiveIntensity: .8 }), -4.5, 1.25, s * .86, .5, 1, 1)); }
  const sign = paint(512, 80, (k, w) => { k.fillStyle = '#f2a900'; k.fillRect(0, 0, w, 80); k.fillStyle = '#15171a'; k.font = '700 66px "Barlow Condensed", "Arial Narrow", sans-serif'; k.textAlign = 'center'; k.fillText('SCHOOL BUS', w / 2, 62); }); for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(2.4, .3), new THREE.MeshStandardMaterial({ map: sign, roughness: .5 })); p.position.set(.6, 2.72, s * 1.185); if (s < 0) p.rotation.y = Math.PI; g.add(p); }
  g.wheels = []; for (const x of [-3.2, 2.7]) for (const s of [-1, 1]) { const w = G(tube(.52, .52, .32, black), tube(.24, .24, .34, chrome), box(.1, .36, .4, chrome)); w.rotation.x = Math.PI / 2; const a = G(w); a.position.set(x, .52, s * 1.02); g.add(a); g.wheels.push(a); } return thing(g);
}
const SHOCK = ['#fff3c4', '#ffd23f', '#ffffff'];
const beat = (s, on) => s.go(function* () { let i = 0; while (on()) { const n = i++ % 8; if (n % 4 === 0 || n === 3) s.sfx('kick', { v: .7 }); if (n === 2 || n === 6) s.sfx('clap', { v: .55 }); s.sfx('hat'); if (n % 2 === 0 || n === 3) s.sfx('bass', { rate: [1, 1, 1.19, .89][(i >> 3) % 4] }); yield .185; } });

/* Scenes */
const CUTS = {
  // Good 6. A rat tugs on a pant leg. The player looks around, finds it, and the rat approves
  *rat(s) {
    const g = s.star, r = rat(); s.stand(g, .55, .9, 0, 1); for (const o of s.others) s.turnTo(o, 0, 1); s.frame([.4, .75, 4.4], [.35, .85, .8], { w: 2, h: 2.4 }); s.shade(r, .16, .16, .4); s.put(r, -3, 0, 1.25, Math.PI / 2);
    // It runs in low, on all fours
    let run = 0; s.go(function* () { for (let i = 0; i < 6; i++) { s.sfx('squeak', { v: .25, rate: 1.3 + i % 2 * .2 }); yield .17; } }); yield* s.tween(1.25, k => { run += .5; s.put(r, -3 + 3.32 * k, Math.abs(Math.sin(run)) * .05, 1.25, Math.PI / 2); r.rotation.x = 1.05; r.tail.rotation.y = Math.sin(run) * .3; }); r.rotation.x = 0; s.put(r, .32, 0, 1.2, Math.PI * .72);
    s.frame([-.35, .55, 2.9], [.42, .45, 1], { w: 1, h: 1.15, over: .5 }); yield .45;
    for (let i = 0; i < 3; i++) { s.sfx('squeak'); yield* s.tween(.32, k => { const p = Math.sin(k * Math.PI); r.L.rotation.x = r.R.rotation.x = -1.5 + p * .3; r.rotation.y = s.front + Math.PI * .72 - p * .1; g.over = { rfx: .11 + p * .07, rfy: p * .03 }; g.act('shrugged'); }); }
    g.over = null; s.frame([.45, 1.3, 4.1], [.45, 1.15, .8], { w: 1.7, h: 2.1, over: .4 }); g.act('look'); s.say(g, '?', 1.5, { cls: 'huge' }); s.sfx('boing', { v: .5 }); yield 1.7; g.act('down'); s.say(g, '!', .9, { cls: 'huge' }); s.sfx('pop'); yield .9;
    // Close on the rat
    s.put(r, .32, 0, 1.45, .1); r.L.rotation.set(0, 0, -.5); r.R.rotation.set(0, 0, .5); s.frame([.22, .4, 2.75], [.33, .3, 1.45], { w: .62, h: .72 }); yield .45; r.thumb.visible = true; s.go(function* () { yield* s.tween(.45, k => { const q = spring(k); r.R.rotation.x = -1.75 * q; r.R.rotation.z = .5 - .15 * q; r.head.rotation.z = .16 * q; }); }); s.sfx('sparkle'); s.puff({ at: s.at(.5, .38, 1.65), n: 10, color: SHOCK, speed: .4, up: .3, size: .035, life: .7, grow: .3 }); s.say(r, 'nice shot', 2.3, { up: .5 }); yield .7; for (let i = 0; i < 2; i++) yield* s.tween(.3, k => { r.R.position.y = .222 + Math.sin(k * Math.PI) * .02; r.head.rotation.x = Math.sin(k * Math.PI) * .2; }); yield 1;
    // And one back
    s.put(r, .1, 0, 1.4, Math.PI * .7); s.frame([-1.1, 1.05, 3.9], [.35, .82, 1], { w: 1.7, h: 1.9 }); s.turnTo(g, -.5, 1); g.act('thumb'); g.say_ = 'grin'; s.say(g, 'Thanks, little man', 1.6); yield 1.8;
  },
  // Good 8. Money falls from the sky, on go enormous shades, and then the twerking
  *money(s) {
    const g = s.star, note = bill(); s.stand(g, .8, .9, 0, 1); for (const o of s.others) o.mode = 'stand'; s.frame([.8, 1.25, 4.2], [.8, 1.45, .9], { w: 1.4, h: 1.5 });
    const one = new THREE.Mesh(new THREE.PlaneGeometry(.3, .13, 6, 1), new THREE.MeshStandardMaterial({ map: note, side: THREE.DoubleSide })); one.frustumCulled = false; yield* s.tween(1.5, k => { s.put(one, .8 + Math.sin(k * 9) * .28 * (1 - k), 2.9 - 1.24 * k, .9 + .18, 0); one.rotation.x = -.9 * (1 - k); one.rotation.z = Math.sin(k * 9) * .5 * (1 - k); }); s.sfx('paper', { v: .7 }); g.act('freezeface'); yield .7;
    s.say(g, 'Is that\u2026 cash?', 1.4); yield* s.tween(.5, k => { s.put(one, .8 - k * .5, 1.66 - k * k * 1.6, 1.1 + k * .3, 0); one.rotation.z = k * 4; }); one.visible = false; yield .8;
    s.flutter(note, 340, { w: .21, h: .092, x: .5, z: .2, wide: 3.1, top: 3, spread: 23, fall: 1.7 }); s.sfx('coin'); s.frame([.6, .8, 5.4], [.6, 1.9, .5], { w: 2.8, h: 3.6, over: .8 }); g.act('cheer'); for (const o of s.others) o.act('cheer'); s.say(g, 'IT\u2019S RAINING ONES!', 1.7); yield 1.9;
    // Shades: they drop in, slowly, and land with a glint
    const sh = bigShades(); s.frame([.8, 1.62, 2.55], [.8, 1.62, .9], { w: .7, h: .8 }); g.mode = 'stand'; g.at.copy(s.at(.8, 0, .9)); g.face = s.toward(0, 1); g.act('still'); g.say_ = undefined; yield .1; const at = [0, .142, -.138]; g.bones[3].add(sh); yield* s.tween(1.1, k => sh.position.set(0, at[1] + .55 * (1 - ease(k)), at[2])); s.sfx('clap'); s.sfx('sparkle'); g.say_ = 'grin'; s.puff({ at: s.at(.86, 1.72, 1.12), n: 9, color: '#fff', speed: .5, up: .2, size: .016, life: .6, grow: .2 }); yield .7;
    let on = true; beat(s, () => on); s.turnTo(g, .55, -1); g.face = s.toward(.55, -1); g.act('twerk', Infinity, 1.35); for (const o of s.others) { s.turnTo(o, .6, .6); o.act('cheer'); } s.frame([.1, .85, 4], [.8, .85, .9], { w: 1.7, h: 1.9 }); s.frame([-1.5, .7, 3.4], [.8, .8, .9], { w: 1.5, h: 1.6, over: 2.2 }); yield 2.2; s.shake(.03); s.frame([2.9, .6, 2.8], [.8, .8, .9], { w: 1.4, h: 1.5 }); s.frame([1.6, .75, 3.5], [.8, .8, .9], { w: 1.6, h: 1.7, over: 1.8 }); s.say(g, 'Get that bag!', 1.6); for (let i = 0; i < 5; i++) { s.puff({ at: s.at(.8, .8, 1.15), n: 4, color: '#dff3ff', speed: .8, up: .5, size: .06, life: .4 }); yield .37; }
    s.frame([.7, 1.5, 6.6], [.6, 1.3, 0], { w: 3.4, h: 3.6, over: .9 }); yield 1.7; on = false;
  },
  // Bad 2. A newspaper blanket, a seat by the basket and a cardboard sign
  *dookie(s) {
    const g = s.star; s.stand(g, .3, 1, 0, 1); g.act('down'); s.frame([-1.6, 1.3, 4.2], [.3, .95, 1], { w: 1.8, h: 2.2 }); yield .8;
    // From the back pocket: shown from behind
    s.frame([1.6, 1.25, -1.6], [.3, .98, 1], { w: 1.1, h: 1.3 }); g.act('reachback'); const map = news(), fold = new THREE.Mesh(new THREE.BoxGeometry(.14, .2, .02), new THREE.MeshStandardMaterial({ map, roughness: .9 })); fold.frustumCulled = false; yield .5; s.sfx('pop', { v: .6 }); const hand = g.bones[6]; hand.add(fold); fold.position.set(.12, 0, 0); s.say(g, 'Just need my newspaper\u2026', 1.3); yield 1.2;
    // It shakes out as big as a blanket
    s.frame([.3, 1.25, 4.6], [.3, .95, 1.2], { w: 2.1, h: 2.3 }); hand.remove(fold); g.act('shake'); const W = 1.35, H = 1.55, geo = new THREE.PlaneGeometry(W, H, 14, 16), base = geo.attributes.position.array.slice(), sheet = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map, side: THREE.DoubleSide, roughness: .9 })); sheet.frustumCulled = false; let amp = .09, open = 0, down = 0; const wave = () => { const a = geo.attributes.position; for (let i = 0; i < a.count; i++) { const x = base[i * 3], y = base[i * 3 + 1], u = (H / 2 - y) / H; a.setXYZ(i, x, y, Math.sin(u * 7 - s.t * 15) * amp * u + Math.sin(x * 5 + s.t * 5) * amp * .3); } a.needsUpdate = true; geo.computeVertexNormals(); }; s.flying.push(wave);
    s.go(function* () { for (let i = 0; i < 4; i++) { s.sfx('paper'); yield .4; } }); yield* s.tween(1.5, k => { open = ease(Math.min(1, k * 3)); s.put(sheet, .3, 1.24 + Math.sin(s.t * 17) * .13 * .5 - H / 2 * open, 1.5, 0); sheet.scale.set(.3 + .7 * open, .15 + .85 * open, 1); });
    // Laid down at the foot of the basket
    g.act('lay'); s.sfx('whoosh', { v: .5 }); yield* s.tween(.75, k => { const q = ease(k); amp = .09 * (1 - q) + .004; s.put(sheet, .3, (1.24 - H / 2) * (1 - q) + .035, 1.5 + .15 * q, 0); sheet.rotation.x = -Math.PI / 2 * q; }); s.puff({ at: s.at(.3, .05, 2.1), n: 14, color: '#cdbf9f', speed: 1, up: .3, size: .14, life: .7, a: .5 }); yield .35;
    s.stand(g, .3, 1.35, 0, 1); g.act('sit'); s.sfx('thud', { v: .5 }); s.shake(.02); s.frame([-.5, .8, 4.4], [.25, .55, 1.3], { w: 1.8, h: 1.8 }); yield 1;
    const sign = cardboard('I smell like dookie'); s.sfx('whoosh', { v: .5 }); g.over = { rx: .3, ry: .56, rz: -.52, lx: -.3, ly: .56, lz: -.52, nod: 16 }; g.act('sit'); g.say_ = 'frown'; const tip = -.1; yield* s.tween(.4, k => { const q = spring(k); s.put(sign, .3, .1 + .43 * q, 1.94, 0); sign.rotation.x = tip; sign.scale.setScalar(.2 + .8 * q); }); s.sfx('pop'); s.frame([.3, .78, 4], [.3, .72, 1.6], { w: 1, h: 1.25, over: 1.1 });
    let stink = true; s.go(function* () { while (stink) { s.puff({ at: s.at(.3 + (s.rand() - .5) * .6, .85, 1.25), n: 2, color: ['#9aa52e', '#7d8f2a'], speed: .12, up: .35, size: .16, life: 1.6, a: .55, drag: .3 }); yield .1; } }); const flies = [0, 1, 2, 3].map(() => mesh(new THREE.SphereGeometry(.011, 8, 6), '#14110d')); flies.forEach(f => { f.frustumCulled = false; s.root.add(f); }); s.flying.push(() => flies.forEach((f, i) => f.position.copy(s.at(.3 + Math.sin(s.t * (4 + i) + i * 2) * .4, 1.05 + Math.sin(s.t * (6 + i)) * .16, 1.45 + Math.cos(s.t * (5 - i * .4)) * .25)))); s.sfx('buzz'); yield 1; s.sfx('buzz'); yield 1.4;
    // A passer-by agrees
    const o = s.others[0]; s.stand(o, -2.3, 2, 1, 0); s.walk(o, -.75, 1.75, 1.5, 1, -.2); s.frame([-.35, 1.2, 5.8], [-.2, .92, 1.4], { w: 2.3, h: 2.3, over: .8 }); yield 1.6; s.turnTo(o, 1, -.2); s.say(o, '*sniff* *sniff*', 1.1); s.sfx('paper', { v: .3 }); yield 1.2; o.act('freeze'); s.say(o, 'Yep. That\u2019s dookie.', 1.7); s.sfx('boing'); yield 1.6; o.mode = 'stand'; s.walk(o, -3.4, 2.4, 4.6); g.over = { ...g.over, nod: 34 }; s.sfx('womp', { v: .5 }); yield 1.2; stink = false;
  },
  // Bad 8. A school bus, twice
  *bus(s) {
    const g = s.star, b = bus(), Z = 1.3; s.stand(g, 0, Z, 0, 1); s.others.forEach((o, i) => s.stand(o, [-1.9, 1.9, -2.7, 2.7, .6][i], -1.7 - i * .15, 0, 1)); g.act('down'); s.frame([.2, 1.3, 5], [0, 1.15, Z], { w: 1.7, h: 2.2 }); yield .5; s.say(g, 'Well, at least it can\u2019t get any w\u2014', 2); yield 1.5; s.sfx('horn', { v: 1 }); yield .35; g.act('freeze'); g.face = s.toward(1, .1); yield .45;
    let x = 26; const place = nx => { for (const w of b.wheels) w.rotation.z += (x - nx) / .52; x = nx; s.put(b, x, 0, Z, 0); }; place(26); s.shade(b, 5.4, 1.7, .5); s.sfx('engine'); s.frame([-3.8, 1.5, 8.6], [.6, 1.3, Z], { w: 5.4, h: 4 }); s.sfx('horn', { v: 1 }); let hit = false;
    // Flat: the whole golfer is squashed onto the grass
    const flat = k => { g.root.scale.set(1 + .3 * k, 1 - .93 * k, 1 + .3 * k); s.stand(g, 0, Z + .5 * k, 0, 1); g.act('splat'); g.over = { pitch: -90 * k, lift: 0 }; }, dust = (dx = 0) => s.puff({ at: s.at(x + dx, .15, Z + 1), n: 5, color: '#c9b58d', speed: 1.4, up: .8, size: .34, life: .8, a: .5 });
    s.go(function* () { while (!hit) yield 0; s.sfx('thud', { v: 1 }); s.sfx('splat'); s.shake(.16); s.puff({ at: s.at(0, 1, Z), n: 24, color: SHOCK, speed: 3, up: 1.6, size: .16, life: .45, grow: .3 }); flat(1); s.say(g, 'SPLAT', .7, { up: 1.5, cls: 'huge' }); for (const o of s.others) o.act('freeze'); });
    yield* s.tween(2.3, k => { place(26 - 40 * k); dust(4); if (x < 4.7 && !hit) hit = true; b.rotation.z = x < 3.4 && x > -3.4 ? Math.sin((x + 3.4) * 2.6) * .025 : 0; }); s.sfx('screech'); yield* s.tween(.5, k => place(-14 - 3 * ease(k)));
    // What is left
    flat(1); const mark = paint(64, 256, k => { k.clearRect(0, 0, 64, 256); k.fillStyle = 'rgba(12,12,12,.82)'; for (let y = 0; y < 256; y += 16) { k.fillRect(4, y, 25, 9); k.fillRect(35, y + 7, 25, 9); } }), track = new THREE.Mesh(new THREE.PlaneGeometry(.3, 3.4), new THREE.MeshBasicMaterial({ map: mark, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 })); track.frustumCulled = false; s.put(track, 0, .11, Z + .16, 0); track.rotation.set(-Math.PI / 2, s.front, Math.PI / 2, 'YXZ'); track.renderOrder = 3;
    s.frame([.3, 3.2, 4.4], [0, .1, Z + .35], { w: 2.3, h: 2.6 }); yield .8; const head = new THREE.Object3D(); s.put(head, 0, .1, Z - .8); s.say(head, 'ow', 1.1, { up: .1 }); yield 1.1;
    // Beep, beep, beep
    s.frame([-3.8, 1.7, 8.6], [-.5, 1.1, Z], { w: 5.4, h: 4 }); s.go(function* () { for (let i = 0; i < 5; i++) { s.sfx('beep'); yield .5; } }); yield .4; let two = false; yield* s.tween(2.1, k => { place(-17 + 17.6 * ease(k)); if (x > -3.6 && !two) { two = true; s.sfx('splat'); s.shake(.08); } b.rotation.z = x > -3.6 && x < 3 ? Math.sin((x + 3.6) * 2.3) * .03 : 0; }); b.rotation.z = 0; yield .3;
    const seat = new THREE.Object3D(); s.put(seat, -2.1, 2.45, Z + 1.2); s.frame([-2.4, 2.1, 7.6], [-1.4, 1.75, Z], { w: 4, h: 3.2, over: .4 }); s.say(seat, 'My bad.', 1.6, { up: .1 }); yield 1.8; s.sfx('engine'); s.sfx('horn', { v: .6 }); yield* s.tween(1.3, k => { place(.6 - 26 * k * k); dust(4.4); });
    s.frame([.2, 2.4, 4.2], [0, .3, Z - .4], { w: 2.2, h: 2.4 }); yield .5; s.sfx('boing'); yield* s.tween(.6, k => flat(1 - spring(k))); g.over = null; g.root.scale.setScalar(1); track.visible = false; g.mode = 'stand'; s.stand(g, 0, Z, 0, 1); s.puff({ at: s.at(0, .8, Z), n: 14, color: '#fff', speed: 1, up: .6, size: .16, life: .5 }); s.say(g, 'I\u2019m fine.', 1.1); g.act('shrug'); yield 1.2;
  },
};
for (const f of [up1, up2, up3, up4, up5, down1, down2, down3, down4, down5]) Object.assign(CUTS, f);
export const names = Object.keys(CUTS);
// Starts one. If this page does not know it (an old page and a newer server), the score still plays
export const show = ({ cut, d, one, ...set }) => new Stage({ ...set, seed: cut.seed, score: scoreOf(d, one), act: CUTS[cut.id] || function* (s) { s.star.act(cut.pool === 'up' ? 'cheer' : 'cry'); yield 1.5; } });
