// How to play: a few short pages over the real park. The flights shown are real ones, worked out by the same physics as the game.
import * as THREE from 'three';
import { DISCS, release, step } from './flight.js';
import { blow } from './real.js';

const FT = 3.28084, calm = blow({ mph: 0, deg: 0 }), num = n => String(n).replace('-', '\u2212');
const fly = (disc, label, color, o = {}) => ({ label, color, wind: o.wind, lane: o.lane, t: { disc, hand: 1, power: .82, aim: 0, tilt: 0, loft: 8, ...o, wind: undefined, lane: undefined } });
const BLUE = '#9db2ff', PINK = '#ff9fd0', MINT = '#7fe3c0', GOLD = '#ffd75a', WIND = { loft: 11, power: .8 };
// view: tee (behind the disc), sky (above the hole; top (higher still, where a flight with a lane is drawn as a straight line of its real length), pin, or rings (above the pin). demo: what the disc on the tee does
export const PAGES = [
  { title: 'One throw a day', view: 'pin', text: 'Everyone gets the same hole and the same disc. You get one throw. Land closest to the pin.' },
  { title: 'Aim', view: 'tee', demo: 'aim', text: 'Drag left or right to point your throw. The path shows how it leaves your hand.' },
  { title: 'Nose angle', view: 'top', html: '<p>The <b>Low</b> to <b>High</b> slider. A higher nose angle climbs more, but lands shorter.</p><p>A lower one goes farther. Just don\u2019t throw it into the ground.</p>', flights: [fly(2, 'High nose', BLUE, { power: .84, loft: 12, lane: -9 }), fly(2, 'Low nose', GOLD, { power: .84, loft: 3, lane: 9 })] },
  { title: 'Hyzer and anhyzer', view: 'sky', html: '<p><b>Hyzer</b> means a harder fade.</p><p><b>Anhyzer</b> means a harder turn.</p>', flights: [fly(2, 'Hyzer', BLUE, { tilt: -22, aim: 6 }), fly(2, 'Flat', GOLD), fly(2, 'Anhyzer', PINK, { tilt: 20, aim: -5 })] },
  { title: 'Throw', view: 'tee', demo: 'pull', text: 'Tap <b>Set line</b>. Then pull back for power and let go. Pull farther to throw harder.' },
  { title: 'Types of disc', view: 'sky', text: 'Putters and midranges go short and straight. Drivers go farther, but hook more at the end. The disc changes every day.', flights: [fly(0, 'Putter', GOLD, { power: 1, aim: -14 }), fly(4, 'Midrange', MINT, { power: 1, aim: -5 }), fly(9, 'Fairway Driver', BLUE, { power: 1, aim: 5 }), fly(15, 'Distance Driver', PINK, { power: 1, aim: 15 })] },
  { title: 'Speed and glide', view: 'sky', numbers: [0, 1], flights: [fly(6, 'Speed 6', MINT, { power: 1, aim: -7 }), fly(15, 'Speed 13', PINK, { power: 1, aim: 9 })] },
  { title: 'Turn and fade', view: 'sky', numbers: [2, 3], flights: [fly(10, 'High fade', BLUE, { power: 1, loft: 7, aim: -4 }), fly(11, 'High turn', PINK, { power: 1, loft: 7, aim: -1 })] },
  { title: 'Wind', view: 'top', html: '<p><b>Headwind</b> blows at you. The disc drops short.</p><p><b>Tailwind</b> blows from behind. The disc flies farther.</p>', flights: [fly(11, '\u2193 Headwind', BLUE, { ...WIND, lane: -9, tilt: -9, wind: { mph: 12, deg: 180 } }), fly(11, '\u2191 Tailwind', GOLD, { ...WIND, lane: 9, tilt: 4, wind: { mph: 12, deg: 0 } })] },
  { title: 'Your result', view: 'rings', html: '<ul id="zones"><li data-z="0"><span><b>Ace</b><br>In the basket</span></li><li data-z="1"><span><b>Bullseye</b><br>Inside 10 ft</span></li><li data-z="2"><span><b>C1</b><br>Inside 33 ft</span></li><li data-z="3"><span><b>C2</b><br>Inside 66 ft</span></li><li data-z="4"><span><b>Fairway</b><br>Farther, on the grass</span></li><li data-z="5"><span><b>Off fairway</b><br>In the rough or trees</span></li><li data-z="6"><span><b>OB</b><br>On pavement</span></li></ul>' },
  { title: 'Try it', view: 'pin', last: true, text: 'Practice on a short, easy hole with no wind. Nothing here counts.' },
];

// A flat ribbon along a list of points, w wide. up: how far to lift it off them
function ribbon(points, w, color, up = 0) {
  const p = [], ix = []; points.forEach((a, i) => { const b = points[Math.min(points.length - 1, i + 1)], c = points[Math.max(0, i - 1)], dx = b[0] - c[0], dz = b[2] - c[2], l = Math.hypot(dx, dz) || 1; for (const e of [-w, w]) p.push(a[0] - dz / l * e, a[1] + up, a[2] + dx / l * e); if (i < points.length - 1) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, toneMapped: false, fog: false, side: THREE.DoubleSide, transparent: true, opacity: .95 })); m.frustumCulled = false; m.userData.n = ix.length; return m;
}

export function lesson(scene, tags) {
  let group = null, marks = [], t = 0;
  const wipe = () => { if (group) { scene.remove(group); group.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); } group = null; marks = []; tags.replaceChildren(); };
  const tag = (text, color, at) => { const e = document.createElement('b'); e.textContent = text; e.style.background = color; tags.append(e); marks.push({ e, at: new THREE.Vector3(...at) }); };
  return {
    close: wipe,
    open(page, hole) {
      wipe(); t = 0; group = new THREE.Group(); scene.add(group);
      for (const f of page.flights || []) {
        const s = release(f.t), h = { ...hole, ...calm, ...(f.wind && blow(f.wind)) }, pts = []; let i = 0; do { if (i++ % 4 === 0) pts.push([...s.p]); } while (step(s, f.t, h) && s.air && !s.touched); pts.push([...s.p]);
        if (f.lane !== undefined) for (const p of pts) { p[2] = -Math.hypot(p[0], p[2]); p[0] = f.lane; p[1] = hole.height(p[0], p[2]) + .8; }
        const m = ribbon(pts, f.lane === undefined ? .34 : .9, f.color); m.userData.fly = true; group.add(m); tag(f.label, f.color, pts.at(-1));
      }
      if (page.view === 'rings') for (const [ft, color, label] of [[10, PINK, 'Bullseye'], [33, MINT, 'C1'], [66, BLUE, 'C2']]) {
        const r = ft / FT, at = a => { const x = hole.pin.x + Math.sin(a) * r, z = hole.pin.z + Math.cos(a) * r; return [x, hole.height(x, z), z]; }; group.add(ribbon(Array.from({ length: 97 }, (_, i) => at(i / 96 * Math.PI * 2)), .22, color, .25)); tag(label, color, at(Math.PI));
      }
    },
    // Draws the flights in, one after another, and keeps each name on its end
    tick(dt, cam, W, H, still) {
      t += dt; let i = 0; for (const m of group?.children || []) { const k = still || !m.userData.fly ? 1 : Math.max(0, Math.min(1, (t - .3 - i * .55) / 1.1)); m.geometry.setDrawRange(0, Math.ceil(m.userData.n / 6 * k) * 6); if (marks[i]) marks[i].on = k === 1; i++; }
      const seen = []; for (const m of marks) { const p = m.at.clone().project(cam), x = Math.max(m.e.offsetWidth / 2 + 8, Math.min(W - m.e.offsetWidth / 2 - 8, (p.x * .5 + .5) * W)); let y = Math.max(40, (-p.y * .5 + .5) * H - 8); for (const s of seen) if (Math.abs(s.x - x) < (s.w + m.e.offsetWidth) / 2 + 8 && Math.abs(s.y - y) < 35) y = s.y - 35; seen.push({ x, y, w: m.e.offsetWidth }); m.e.style.opacity = m.on ? 1 : 0; m.e.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`; }
    },
    // How the disc on the tee is held right now
    pose(demo, clock, base) { const w = Math.sin(clock * 1.3), c = clock % 3; return { ...base, tilt: 0, loft: 4, hand: 1, aim: demo === 'aim' ? w * 13 : 0, power: demo === 'pull' ? c < 1.7 ? Math.min(1, c / 1.4) * .85 : c < 1.85 ? .85 * (1 - (c - 1.7) / .15) : 0 : 0 }; },
  };
}
// Only the flight numbers a page is about, with today's values
const WORDS = [['Speed', 'A faster, farther flight, but it needs more power.'], ['Glide', 'More time in the air, but the wind moves it more easily.'], ['Turn', 'A slight drift. To the right on backhands, to the left on forehands.'], ['Fade', 'The end of the flight, as the disc falls to the ground. The higher the fade, the harder it crashes.']];
export const numbers = (d, which) => which.map(i => `<li><i>${num(d[i])}</i><span><b>${WORDS[i][0]}</b>${WORDS[i][1]}</span></li>`).join('');
