// A short made-up film, drawn in code, so the board is not empty the first time.
const R = '#d6322b', B = '#2563b8', K = '#1a1817', G = '#2f8f4e', O = '#e07b1a', P = '#7a3fa0', N = '#8a5a33', Y = '#d9a400', S = '#6f7a80';
let seed = 3; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647 - .5;
export function pad() {
  const strokes = [], line = (c, w, pts) => {
    const p = []; for (let i = 0; i < pts.length - 1; i++) { const [a, b] = pts[i], [x, y] = pts[i + 1], n = Math.max(2, Math.round(Math.hypot(x - a, y - b) / 26)); for (let j = i ? 1 : 0; j <= n; j++) p.push(Math.round(a + (x - a) * j / n + rnd() * 3), Math.round(b + (y - b) * j / n + rnd() * 3)); }
    strokes.push({ id: 's' + strokes.length, c, w, p });
  };
  const oval = (c, w, x, y, rx, ry = rx) => { const p = []; for (let i = 0; i <= 22; i++) { const a = i / 22 * 6.4; p.push([x + Math.cos(a) * rx, y + Math.sin(a) * ry]); } line(c, w, p); };
  const rect = (c, w, x, y, a, b) => line(c, w, [[x, y], [x + a, y], [x + a, y + b], [x, y + b], [x, y]]);
  const man = (c, x, y, h, o = {}) => { // stick figure, feet at y
    const r = h * .075, hip = y - h * .47, sh = y - h * .8, w = Math.max(5, h * .02); oval(c, w, x, y - h + r, r, r * 1.15); line(c, w, [[x, y - h + r * 2.2], [x, hip]]);
    line(c, w, [[x + h * (o.l1 ?? -.1), y], [x, hip], [x + h * (o.l2 ?? .1), y]]); line(c, w, [[x + h * (o.a1 ?? -.13), sh + h * (o.b1 ?? .3)], [x, sh], [x + h * (o.a2 ?? .13), sh + h * (o.b2 ?? .3)]]);
  };
  const car = (c, x, y, w, h) => { line(c, 7, [[x, y - h * .2], [x, y - h * .55], [x + w * .2, y - h * .6], [x + w * .33, y - h], [x + w * .7, y - h], [x + w * .82, y - h * .6], [x + w, y - h * .5], [x + w, y - h * .2], [x, y - h * .2]]); oval(c, 7, x + w * .22, y - h * .17, h * .17); oval(c, 7, x + w * .78, y - h * .17, h * .17); };
  return { strokes, line, oval, rect, man, car };
}
const SCRIPT = `THE LAST DINER

EXT. DESERT HIGHWAY - SUNSET

A two-lane road runs to the mountains. One diner, neon buzzing. A car sits alone out front.

EXT. DINER PARKING LOT - NIGHT

RAY, a detective in a long coat. He crosses the lot. A streetlight flickers over him.

INT. DINER - NIGHT

MAE, a waitress, works the counter. She has poured the coffee before he sits down.

MAE
You're late, Ray.

RAY
I'm early for tomorrow.

EXT. DINER PARKING LOT - LATER

Headlights. A police car swings in. The STRANGER bolts for the road.

RAY
Stop!
`;
export function sample() {
  const f = []; let p;
  const add = (scene, strokes, labels, note, sec, three = {}) => f.push({ id: 'demo' + (f.length + 1), pid: 'demo', strokes, labels, note, sec, scene, three: { over: {}, ...three }, updated: 1 });
  p = pad(); // 1 wide
  p.line(K, 5, [[20, 470], [1580, 466]]); p.line(P, 7, [[60, 462], [260, 330], [380, 400], [560, 250], [760, 420], [900, 350], [1080, 462]]);
  p.rect(R, 8, 980, 420, 420, 150); p.rect(R, 6, 1020, 455, 90, 60); p.rect(R, 6, 1140, 455, 90, 60); p.rect(R, 6, 1310, 470, 45, 100); p.rect(R, 7, 1100, 370, 180, 48);
  p.line(S, 7, [[250, 890], [640, 490]]); p.line(S, 7, [[960, 890], [690, 490]]); p.car(B, 1130, 690, 250, 92); p.oval(O, 8, 330, 215, 62); p.line(G, 8, [[150, 700], [150, 520]]); p.line(G, 8, [[108, 560], [108, 610], [150, 620]]); p.line(G, 8, [[195, 540], [195, 590], [150, 600]]);
  add('EXT. DESERT HIGHWAY - SUNSET', p.strokes, { [K]: 'horizon', [P]: 'mountains', [R]: 'diner', [S]: 'road', [B]: 'car', [O]: 'sunset', [G]: 'cactus' }, 'Wide. Nothing for miles but the diner. Slow push in.', 5, { move: 'push', amt: .7 });
  p = pad(); // 2
  p.line(K, 5, [[10, 430], [1590, 436]]); p.man(B, 640, 800, 470, { l1: -.16, l2: .15, a1: -.16, a2: .17 }); p.rect(R, 8, 930, 250, 600, 260); p.rect(R, 6, 990, 320, 130, 90); p.rect(R, 6, 1160, 320, 130, 90); p.rect(R, 6, 1390, 330, 70, 180);
  p.line(Y, 9, [[260, 640], [260, 130], [350, 130], [350, 160]]); p.oval(S, 7, 1260, 110, 48);
  add('EXT. DINER PARKING LOT - NIGHT', p.strokes, { [K]: 'horizon', [B]: 'Ray walking right', [R]: 'diner', [Y]: 'street lamp', [S]: 'moon' }, 'Ray crosses the lot. Track with him, left to right.', 4, { move: 'trackR', amt: .5 });
  p = pad(); // 3 interior
  p.oval(R, 8, 1010, 382, 25, 30); p.line(R, 8, [[1010, 414], [1010, 500]]); p.line(R, 8, [[930, 480], [1010, 432], [1090, 480]]); p.rect(N, 8, 700, 510, 640, 260); p.man(B, 520, 830, 520, { a2: .2, b2: .14 }); p.line(G, 7, [[828, 504], [832, 472], [872, 472], [868, 504], [828, 504]]);
  add('INT. DINER - NIGHT', p.strokes, { [R]: 'Mae, waitress', [N]: 'counter', [B]: 'Ray', [G]: 'coffee' }, 'MAE: You\'re late, Ray.', 3, { place: 'floor', light: 'golden' });
  p = pad(); // 4 close
  p.oval(B, 9, 800, 330, 150, 185); p.line(B, 9, [[720, 505], [700, 580], [470, 660], [420, 898]]); p.line(B, 9, [[880, 505], [900, 580], [1130, 660], [1180, 898]]); p.line(B, 7, [[740, 310], [770, 305]]); p.line(B, 7, [[835, 305], [865, 310]]); p.line(B, 7, [[760, 425], [835, 420]]);
  add('INT. DINER - NIGHT', p.strokes, { [B]: 'Ray close up' }, 'RAY: I\'m early for tomorrow.', 3, { move: 'push', amt: .5, dof: 1.2, place: 'floor', light: 'golden' });
  p = pad(); // 5 chase
  p.line(K, 5, [[10, 400], [1590, 396]]); p.car(B, 170, 640, 470, 175); p.man(O, 1160, 800, 480, { l1: -.24, l2: .2, a1: -.2, b1: .12, a2: .22, b2: .1 }); p.man(R, 800, 660, 300, { a2: .26, b2: .01 }); p.rect(P, 8, 1310, 270, 260, 180);
  add('EXT. DINER PARKING LOT - LATER', p.strokes, { [K]: 'horizon', [B]: 'police car', [O]: 'stranger running right', [R]: 'Ray pointing right', [P]: 'diner' }, 'Headlights swing in. The stranger bolts.', 3, { light: 'night', move: 'hand' });
  return { project: { id: 'demo', name: 'The Last Diner', script: SCRIPT, order: f.map(x => x.id), updated: 1 }, frames: f };
}
