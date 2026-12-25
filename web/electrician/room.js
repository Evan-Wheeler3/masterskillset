// Rooms, the open wall, and the parts you handle. Wall space: x across, y up from the floor, z toward you.
// The finished wall face is z = 0; the open bay behind it is recessed to z = -0.35.
const BAYZ = -.35, FACE = 0, TOPY = 4.1;
const PAPERS = {
  red: ['#c4524a', '#b8473f', '#efb060', diamond], green: ['#4a8a68', '#417d5d', '#e2cd6e', leaf], yellow: ['#f0c75a', '#ebbc48', '#dd6f45', dot],
  blue: ['#5fa8cc', '#549cc1', '#ffe58a', star], plum: ['#a9628e', '#9d5682', '#f5cbab', leaf], violet: ['#6f62ae', '#6457a2', '#f0a060', star],
};
const texCache = {};
function texOf(name) { return texCache[name] || (texCache[name] = name in PAPERS ? tex(512, paper(...PAPERS[name])) : tex(512, { wood: planks('#b8713f', '#5f2c18', 6), dark: planks('#8a5236', '#3c1b16', 6), tile: tiles('#f3e6cc', '#cf5a4a', 4, '#8a4038'), raw: planks('#d9a566', '#9c6a38', 5), board: blotch('#a8764c', ['#b98558', '#95643e', '#c0905f'], 90, 10, 50) }[name])); }
function planeMat(name, w, h, scale) { const t = texOf(name).clone(); t.needsUpdate = true; t.repeat.set(w / scale, h / scale); return new T.MeshStandardMaterial({ map: t, roughness: .85 }); }
function panel(name, w, h, scale = 1.7) { const m = new T.Mesh(new T.PlaneGeometry(w, h), planeMat(name, w, h, scale)); m.receiveShadow = true; return m; }

// ---------- furniture ----------
const PROPS = {
  sofa: () => { const c = '#cf6552'; bx(c, 0, .35, 0, 2.3, .45, .95, { r: .12 }); bx(c, 0, .85, -.38, 2.3, .95, .3, { r: .14, rx: -.1 }); for (const s of [-1, 1]) { bx(c, s * 1.15, .5, 0, .3, .75, 1, { r: .14 }); bx('#e58a6c', s * .52, .64, .05, 1, .2, .75, { r: .09 }); } bx('#e8b23a', -.7, .92, -.1, .45, .42, .16, { r: .08, rz: .3, rx: -.3 }); },
  bed: () => { bx('#74412f', 0, .32, 0, 1.7, .3, 1.9); bx('#74412f', 0, .9, -.95, 1.8, 1.6, .14, { t: 1.12 }); bx('#fff0d8', 0, .56, 0, 1.6, .28, 1.85, { r: .1 }); bx('#5a8ab0', 0, .64, .35, 1.68, .3, 1.3, { r: .12 }); for (const s of [-1, 1]) bx('#fff6e6', s * .4, .8, -.6, .68, .2, .42, { r: .1, rx: .15 }); },
  shelf: () => { const c = '#74412f'; bx(c, 0, 1.1, -.16, 1.5, 2.2, .06); for (const s of [-1, 1]) bx(c, s * .75, 1.1, 0, .08, 2.25, .4, { rz: s * .02 }); for (let i = 0; i < 5; i++) { bx(c, 0, .08 + i * .53, 0, 1.5, .06, .4); if (i < 4) { let x = -.68; while (x < .4) { const w = rr(.05, .1), h = rr(.24, .36); bx(['#c9473a', '#4a8a68', '#e8b23a', '#5f6bb0', '#fff0d8'][Math.floor(rnd() * 5)], x + w / 2, .11 + i * .53 + h / 2, .03, w - .01, h, .26, { r: .008 }); x += w; } } } },
  counter: () => { for (let i = 0; i < 2; i++) { bx('#5aa3a6', -.42 + i * .84, .44, 0, .8, .86, .62); bx('#e8b23a', -.15 + i * .3, .6, .33, .04, .16, .04); } bx('#fff0d8', 0, .92, .02, 1.8, .09, .74); cy('#c9473a', -.4, 1.07, .05, .15, .13, .22); cy('#2f1f38', -.4, 1.2, .05, .16, .16, .03); sp('#e8b23a', .45, 1.03, .1, .09); sp('#c9473a', .6, 1.03, .02, .085); },
  bear: () => { const c = '#b87a50'; sp(c, 0, .45, 0, .4, 1, 1.05, .9); sp(c, 0, 1.05, .02, .31); for (const s of [-1, 1]) { sp(c, s * .23, 1.3, 0, .11); sp(c, s * .37, .55, .15, .14, .8, 1.5, .8, { rz: s * .6 }); sp(c, s * .23, .14, .3, .17, .9, .8, 1.3); sp('#2a1530', s * .11, 1.1, .28, .035); } sp('#ecd0a8', 0, .97, .27, .12, 1, .8, .7); sp('#2a1530', 0, 1.02, .36, .035); },
  desk: () => { bx('#74412f', 0, .78, 0, 1.6, .09, .75); for (const s of [-1, 1]) bx('#8a5236', s * .58, .37, 0, .38, .74, .66); bx('#fff6e6', -.2, .84, .05, .4, .02, .3, { ry: .2 }); sp('#5aa3c0', .45, 1.12, -.05, .24, 1, 1, 1, { s: 22 }); cy('#e8b23a', .45, .87, -.05, .05, .16, .1); },
  plant: () => { cy('#cf6237', 0, .24, 0, .27, .18, .48); for (let i = 0; i < 9; i++) { const a = i * .7; sp(i % 2 ? '#5a9a4c' : '#6cae55', Math.cos(a) * .26, .85 + (i % 3) * .2, Math.sin(a) * .2, .32, .28, 1.2, .1, { rz: -Math.cos(a) * .6, rx: Math.sin(a) * .6, s: 8, t: 8 }); } },
  clock: () => { bx('#74412f', 0, 1.15, 0, .66, 2.3, .42, { t: 1.1, rz: .04 }); bx('#74412f', .05, 2.45, 0, .9, .25, .52, { rz: .04 }); cy('#fff0d8', .03, 1.85, .24, .25, .25, .04, { rx: 1.57, s: 24 }); bx('#2f1f38', .03, 1.91, .27, .025, .17, .01); bx('#2f1f38', .09, 1.85, .27, .13, .025, .01); cy('#e8b23a', 0, .8, .24, .12, .12, .03, { rx: 1.57 }); },
  toolbox: () => { bx('#c9473a', 0, .18, 0, .72, .32, .36, { r: .04 }); bx('#a83a30', 0, .35, 0, .76, .06, .4, { r: .02 }); tube('#3a2048', [[-.24, .38, 0], [-.2, .54, 0], [.2, .54, 0], [.24, .38, 0]], .03); bx('#e8b23a', 0, .3, .19, .1, .1, .03); },
  reel: () => { for (const s of [-1, 1]) cy('#d9a566', s * .15, .34, 0, .34, .34, .05, { rz: 1.57, s: 26 }); for (let i = 0; i < 5; i++) put(new T.TorusGeometry(.24, .032, 8, 26), '#f2c02e', -.11 + i * .055, .34, 0, 0, 1.57); },
};
const ROOMS = [
  { id: 'lounge', name: 'Lounge', note: 'One lamp', paper: 'green', floor: 'wood', L: ['plant'], R: ['sofa'], boxes: [['lamp', .25, 2.85]], links: [[-1, 0]] },
  { id: 'bedroom', name: 'Bedroom', note: 'Switch and lamp', paper: 'plum', floor: 'dark', L: ['plant'], R: ['bed'], boxes: [['switch', -.05, 1.45], ['lamp', .55, 2.95]], links: [[-1, 0], [0, 1]] },
  { id: 'kitchen', name: 'Kitchen', note: 'Two outlets', paper: 'yellow', floor: 'tile', L: ['clock'], R: ['counter'], boxes: [['outlet', 0, 1.0], ['outlet', .68, 1.75]], links: [[-1, 0], [0, 1]] },
  { id: 'playroom', name: 'Playroom', note: 'Three boxes', paper: 'blue', floor: 'wood', L: ['shelf'], R: ['bear'], boxes: [['switch', -.1, 1.5], ['lamp', .1, 3.0], ['outlet', .7, .95]], links: [[-1, 0], [0, 1], [0, 2]] },
  { id: 'study', name: 'Study', note: 'Two lamps, a switch and an outlet', paper: 'violet', floor: 'dark', L: ['shelf'], R: ['desk'], boxes: [['switch', -.1, 1.45], ['lamp', -.35, 3.05], ['lamp', .62, 3.05], ['outlet', .62, .95]], links: [[-1, 0], [0, 1], [1, 2], [0, 3]] },
  { id: 'hall', name: 'Great hall', note: 'The full set, five boxes', paper: 'red', floor: 'wood', L: ['clock'], R: ['plant'], boxes: [['switch', -.12, 1.55], ['lamp', -.35, 3.1], ['lamp', .62, 3.1], ['outlet', .1, .7], ['outlet', .75, 1.35]], links: [[-1, 0], [0, 1], [1, 2], [0, 3], [3, 4]] },
  { id: 'free', name: 'Free build', note: 'Put anything anywhere', paper: 'blue', floor: 'wood', L: ['shelf'], R: ['plant'], free: true, boxes: [], links: [] },
];
const SHADES = ['#c9473a', '#e8b23a', '#4a8a68', '#5fa8cc', '#fff0d8'];

function catMesh() { const c = '#e8954a', d = '#c9702f'; return make(() => { sp(c, 0, .17, 0, .3, 1.25, .62, .85); sp(c, .3, .2, .12, .16, 1.05, .9, 1); for (const s of [-1, 1]) put(new T.ConeGeometry(.055, .1, 5), c, .3 + s * .085, .345, .1, 0, 0, -s * .2); tube(c, [[-.3, .12, .02], [-.36, .08, .22], [-.12, .07, .31], [.12, .07, .3]], .05); for (let i = 0; i < 4; i++) bx(d, -.2 + i * .11, .345 - Math.abs(i - 1.3) * .014, 0, .04, .02, .22, { r: .01 }); for (const s of [-1, 1]) tube('#4a2420', [[.3 + s * .035, .215, .275], [.3 + s * .06, .2, .275], [.3 + s * .085, .215, .265]], .007, { n: 5 }); sp('#d9605a', .3, .175, .285, .016); }); }

function buildRoom(R, hw) {
  const g = new T.Group(), add = (m, x, y, z, rx = 0, ry = 0) => { m.position.set(x, y, z); m.rotation.x = rx; m.rotation.y = ry; g.add(m); return m; };
  // finished wall round the opening
  const side = 9; g.papers = []; const pw = (w, h, x, y) => { const m = add(panel(R.paper, w, h), x, y, FACE); m.geometry.attributes.uv.array.forEach((v, i, a) => { a[i] = i % 2 ? (y - h / 2 + v * h) / h : (x - w / 2 + v * w) / w; }); g.papers.push([m, w, h]); return m; };
  pw(side, 9, -hw - side / 2, 4.5); pw(side, 9, hw + side / 2, 4.5); pw(hw * 2, 9 - TOPY, 0, TOPY + (9 - TOPY) / 2);
  g.cover = pw(hw * 2, TOPY, 0, TOPY / 2); g.cover.visible = false; g.cover.castShadow = false;
  add(panel(R.floor, 26, 14, 2.2), 0, 0, 7, -Math.PI / 2); add(panel('board', hw * 2, TOPY, 2.4), 0, TOPY / 2, BAYZ);
  // framing, trim and skirting
  g.studs = []; const n = Math.round(hw * 2 / .85); for (let i = 0; i <= n; i++) g.studs.push(-hw + .09 + i * (hw * 2 - .18) / n);
  const lum = '#e2b272', lumD = '#cc9552'; g.add(make(() => {
    g.studs.forEach((x, i) => { bx(i % 2 ? lum : '#dba963', x, TOPY / 2, BAYZ + .08, .15, TOPY, .16, { r: .015, rz: (rnd() - .5) * .008 }); for (let k = 0; k < 3; k++) sp(lumD, x + (rnd() - .5) * .06, .6 + k * 1.2 + rnd() * .5, BAYZ + .161, .022, 1, 1.5, .1); });
    bx(lumD, 0, .07, BAYZ + .09, hw * 2, .14, .18, { r: .015 }); bx(lumD, 0, TOPY - .07, BAYZ + .09, hw * 2, .14, .18, { r: .015 });
    for (let i = 0; i < n; i++) if (i % 2) bx(lumD, (g.studs[i] + g.studs[i + 1]) / 2, 2.25, BAYZ + .07, g.studs[1] - g.studs[0] - .14, .13, .14, { r: .015 });
  }));
  g.frame = make(() => { const c = '#f7e4c2'; for (const s of [-1, 1]) bx(c, s * (hw + .09), TOPY / 2, .03, .2, TOPY + .1, .12, { r: .02, rz: s * .006 }); bx(c, 0, TOPY + .09, .04, hw * 2 + .6, .2, .16, { r: .02, rz: .008 }); }); g.add(g.frame);
  g.add(make(() => { const c = '#f7e4c2'; for (const s of [-1, 1]) bx(c, s * (hw + .2 + 4.5), .16, .05, 9, .3, .1, { r: .02 }); bx(c, 0, 7.6, .06, 26, .2, .14); }));
  g.skirt = make(() => bx('#f7e4c2', 0, .16, .05, hw * 2 + .4, .3, .1, { r: .02 })); g.skirt.visible = false; g.add(g.skirt);
  // furniture to the sides, a cat and the kit in front
  const wide = hw > 2; if (wide) { R.L.forEach(k => add(make(PROPS[k]), -hw - 1.35, 0, .55, 0, .12)); R.R.forEach(k => add(make(PROPS[k]), hw + 3.1, 0, .9, 0, -.2)); }
  g.win = make(() => { const c = '#f7e4c2'; bx('#ffd9a0', 0, 0, -.02, 1.5, 1.7, .03); bx('#ffb27a', 0, -.45, .0, 1.5, .75, .02); sp('#fff3c4', .3, .1, .0, .22, 1, 1, .1); for (let i = 0; i < 4; i++) sp('#8a5a86', -.6 + i * .4, -.78, .02, .3, 1, .8, .1); for (const s of [-1, 1]) bx(c, s * .8, 0, .06, .16, 1.95, .14, { rz: s * .025 }); bx(c, 0, .95, .06, 1.95, .18, .18, { rz: .02 }); bx(c, 0, -.95, .1, 1.95, .14, .28, { rz: -.01 }); bx(c, 0, 0, .05, .07, 1.7, .06); bx(c, 0, .1, .05, 1.5, .07, .06); }); if (wide) add(g.win, -hw - 2.9, 2.4, .02);
  g.cat = add(catMesh(), wide ? -hw + .5 : -hw * .45, 0, wide ? 1.7 : 1.5, 0, -.2); g.tools = add(make(PROPS.toolbox), wide ? hw * .35 : hw * .55, 0, wide ? 1.4 : 1.1, 0, -.25); g.tools = [g.tools, add(make(PROPS.reel), wide ? hw * .35 + .95 : hw * .55 + .1, 0, wide ? 1.2 : 2.1, 0, .5)];
  g.add(make(() => { cy('#cf6552', wide ? -hw + .5 : -hw * .45, .012, wide ? 1.7 : 1.5, .85, .85, .02, { s: 40 }); cy('#f3dcb4', wide ? -hw + .5 : -hw * .45, .02, wide ? 1.7 : 1.5, .7, .7, .02, { s: 40 }); cy('#cf6552', wide ? -hw + .5 : -hw * .45, .028, wide ? 1.7 : 1.5, .5, .5, .02, { s: 40 }); }));
  g.setPaper = name => { for (const [m, w, h] of g.papers) { m.material.map.dispose(); m.material.map = planeMat(name, w, h, 1.7).map; m.material.needsUpdate = true; } };
  return g;
}

// ---------- parts ----------
const BW = .5, BH = .7, FZ = -BAYZ; // box size; face depth measured from the back of the bay
const boxMesh = () => make(() => { const c = '#3f86bf', d = '#2f6a9c'; bx(d, 0, 0, .04, BW, BH, .05, { r: .02 }); for (const s of [-1, 1]) { bx(c, s * BW / 2, 0, .19, .035, BH, .3, { r: .012 }); bx(c, 0, s * BH / 2, .19, BW + .03, .035, .3, { r: .012 }); cy(c, 0, s * (BH / 2 - .06), .28, .035, .035, .1, { rx: 1.57, s: 10 }); } });
const PINS = { outlet: [['black', '#c98d2c'], ['white', '#cdd6de'], ['green', '#4f9a48']], switch: [['black', '#c98d2c'], ['red', '#a8662a'], ['green', '#4f9a48']], lamp: [['black', '#e8762e'], ['white', '#f0c42e'], ['green', '#4f9a48']] };
const WIRE = { black: '#2f2438', white: '#fdf6ea', green: '#55a04c', red: '#d2463a' }, METALN = { '#c98d2c': 'brass', '#cdd6de': 'silver', '#4f9a48': 'green', '#a8662a': 'copper', '#e8762e': 'orange', '#f0c42e': 'yellow' };
// device body, facing out, origin at its centre; screws sit down its left edge
function deviceMesh(type) {
  if (type === 'outlet') return make(() => { bx('#fff6e6', 0, 0, .05, .3, .56, .09, { r: .03 }); bx('#b9c4cd', 0, 0, .0, .22, .66, .05, { m: 'metal' }); for (const s of [-1, 1]) { cy('#f3e2c4', 0, s * .14, .1, .105, .105, .015, { rx: 1.57, s: 24 }); bx('#3a2048', -.04, s * .14 + .02, .108, .018, .065, .01, { r: .004 }); bx('#3a2048', .04, s * .14 + .02, .108, .018, .052, .01, { r: .004 }); sp('#3a2048', 0, s * .14 - .055, .106, .019, 1, 1, .3); } });
  if (type === 'switch') { const g = make(() => { bx('#fff6e6', 0, 0, .05, .3, .5, .09, { r: .03 }); bx('#b9c4cd', 0, 0, 0, .22, .66, .05, { m: 'metal' }); bx('#e2cda8', 0, 0, .1, .13, .26, .02, { r: .01 }); }); g.lever = make(() => bx('#c9473a', 0, .045, .05, .095, .15, .09, { r: .03 })); g.lever.position.z = .08; g.lever.rotation.x = .45; g.add(g.lever); return g; }
  const g = make(() => { cy('#e8b23a', 0, 0, .05, .27, .3, .08, { rx: 1.57, s: 28 }); sp('#e8b23a', 0, 0, .1, .08); }); return g;
}
function plateMesh(type) { return make(() => { const c = '#fff0d8', w = .62, h = .86; if (type === 'lamp') { put(new T.TorusGeometry(.33, .045, 10, 36), '#e8b23a', 0, 0, .03); return; } const ow = type === 'outlet' ? .25 : .15, oh = type === 'outlet' ? .5 : .28; for (const s of [-1, 1]) { bx(c, s * (w + ow) / 4, 0, .025, (w - ow) / 2, h, .05, { r: .02 }); bx(c, 0, s * (h + oh) / 4, .025, ow + .04, (h - oh) / 2, .05, { r: .02 }); cy('#b9a07a', 0, s * .34, .05, .025, .025, .015, { rx: 1.57, s: 12 }); } }); }
function sconce(color) { // the finished lamp
  const g = new T.Group(); g.add(make(() => { tube('#e8b23a', [[0, 0, .08], [0, -.06, .3], [0, .06, .4], [0, .16, .4]], .028); cy('#e8b23a', 0, .18, .4, .07, .05, .06); }));
  g.shade = new T.Mesh(new T.CylinderGeometry(.17, .36, .42, 30, 1, true), new T.MeshStandardMaterial({ color, roughness: .8, side: T.DoubleSide, emissive: color, emissiveIntensity: 0 })); g.shade.position.set(.0, .44, .4); g.shade.rotation.z = .05; g.shade.castShadow = false; g.add(g.shade);
  g.bulb = new T.Mesh(new T.SphereGeometry(.1, 18, 14), new T.MeshBasicMaterial({ color: '#8a7a6a' })); g.bulb.position.set(0, .33, .4); g.add(g.bulb);
  g.halo = new T.Sprite(new T.SpriteMaterial({ map: glowTex(), color: '#ffc36b', transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false })); g.halo.position.set(0, .4, .5); g.halo.scale.setScalar(2.6); g.add(g.halo); return g;
}
function nightlight() { const g = new T.Group(), s = new T.Shape(); for (let i = 0; i < 10; i++) { const r = i % 2 ? .07 : .15, a = i * .6283 + 1.571; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } g.star = new T.Mesh(new T.ExtrudeGeometry(s, { depth: .04, bevelSize: .015, bevelThickness: .015, bevelSegments: 2 }), new T.MeshBasicMaterial({ color: '#ffe08a' })); g.star.position.z = .06; g.add(g.star); g.halo = new T.Sprite(new T.SpriteMaterial({ map: glowTex(), color: '#ffcf70', transparent: true, opacity: .6, blending: T.AdditiveBlending, depthWrite: false })); g.halo.scale.setScalar(.9); g.halo.position.z = .15; g.add(g.halo); return g; }
function breakerMesh() { const g = make(() => { bx('#7f98a5', 0, 0, .17, .78, 1.15, .36, { r: .04, m: 'metal' }); bx('#95afbc', 0, 0, .36, .66, 1.02, .03, { r: .02, m: 'metal' }); bx('#3a2048', 0, -.02, .38, .34, .62, .02, { r: .02 }); put(boltGeo(.2), '#ffd66b', 0, .41, .375); }); g.lever = make(() => bx('#c9473a', 0, 0, 0, .24, .2, .12, { r: .04 }), { own: true }); g.lever.position.set(0, -.2, .44); g.add(g.lever); return g; }
const screwMesh = c => make(() => { cy(c, 0, 0, 0, .062, .062, .05, { rx: 1.57, s: 22, m: 'metal' }); bx('#3a2048', 0, 0, .027, .085, .017, .01, { r: .004 }); });
const capMesh = c => make(() => { cy(c, 0, 0, .05, .035, .065, .16, { rx: 1.57, s: 8 }); });
const cutterMesh = () => { const g = new T.Group(); g.jaws = [-1, 1].map(s => { const j = make(() => { bx('#c3ced6', s * .035, .13, 0, .065, .2, .05, { r: .02, rz: s * .22, m: 'metal' }); tube('#c9473a', [[0, 0, 0], [s * .08, -.12, 0], [s * .1, -.3, 0], [s * .06, -.46, 0]], .036); }); j.rotation.z = -s * .28; g.add(j); return j; }); g.add(make(() => cy('#8a97a1', 0, .02, .03, .04, .04, .05, { rx: 1.57, m: 'metal' }))); g.close = k => g.jaws.forEach((j, i) => { j.rotation.z = (i ? -1 : 1) * .28 * (1 - k); }); return g; };
const stripperMesh = () => make(() => { bx('#c3ced6', 0, 0, 0, .1, .07, .13, { r: .02, m: 'metal' }); for (const s of [-1, 1]) tube('#4a8a68', [[.05, s * .015, 0], [.18, s * .06, 0], [.38, s * .08, 0], [.52, s * .055, 0]], .03); });
const stapleMesh = () => make(() => tube('#eef2f5', [[-.055, 0, -.03], [-.05, 0, .045], [0, 0, .055], [.05, 0, .045], [.055, 0, -.03]], .012, { n: 10, m: 'metal' }));

// a bendy tube that can be re-laid every frame
class Rope { constructor(parent, color, r, o = {}) { this.r = r; this.m = new T.Mesh(new T.BufferGeometry(), o.metal ? new T.MeshStandardMaterial({ color, roughness: .3, metalness: .4 }) : new T.MeshStandardMaterial({ color, roughness: .5 })); this.m.castShadow = true; this.m.frustumCulled = false; parent.add(this.m); this.p = parent; }
  set(pts) { this.pts = pts; const q = pts.filter((p, i) => !i || p.distanceToSquared(pts[i - 1]) > 1e-7); this.m.visible = q.length > 1; if (q.length < 2) return; this.m.geometry.dispose(); const c = new T.CatmullRomCurve3(q, false, 'centripetal'); this.m.geometry = new T.TubeGeometry(c, Math.min(160, Math.max(12, q.length * 5)), this.r, 10); }
  free() { this.p.remove(this.m); this.m.geometry.dispose(); } }
