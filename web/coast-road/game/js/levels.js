// The whole ride: five settings, four roads each. A road is a recipe, not a file, so each one costs nothing to download.
// goals: three per road, one star each. The first is always to reach the bottom.
const G = { finish: { t: 'finish' }, score: n => ({ t: 'score', n }), passes: n => ({ t: 'passes', n }), tight: n => ({ t: 'tight', n }), combo: n => ({ t: 'combo', n }), clean: { t: 'clean' }, time: n => ({ t: 'time', n }), slide: n => ({ t: 'slide', n }), speed: n => ({ t: 'speed', n }) };
export const SETTINGS = [
  { id: 'coast', name: 'The Coast', stars: 0, line: 'Cliffs, long grass and the evening sea' },
  { id: 'forest', name: 'The Redwoods', stars: 5, line: 'Giant trees, wet leaves and shafts of light' },
  { id: 'canyon', name: 'Red Canyon', stars: 12, line: 'Hot stone, fallen rock and blind corners' },
  { id: 'alpine', name: 'The High Pass', stars: 21, line: 'Snow, ice and a very long way down' },
  { id: 'city', name: 'Night City', stars: 31, line: 'Neon, rain, kerbs and heavy traffic' }
];
const L = (id, set, name, road, look, goals, pay) => ({ id, set, name, road: { theme: set, ...road }, look, goals: [G.finish, ...goals], pay });
export const LEVELS = [
  L('c1', 'coast', 'Golden Hour', { classic: true, seed: 1, length: 1200, grade: .05, traffic: .85 }, 'golden', [G.score(2500), G.passes(4)], 150),
  L('c2', 'coast', 'Morning Haze', { seed: 21, length: 1600, grade: .052, radius: 78, bends: .9, traffic: 1 }, 'haze', [G.slide(1.5), G.combo(4)], 200),
  L('c3', 'coast', 'Storm Swell', { seed: 34, length: 1900, grade: .056, radius: 66, bends: 1, traffic: 1.05, ground: 'wet' }, 'storm', [G.score(12000), G.clean], 260),
  L('c4', 'coast', 'Last Light', { seed: 47, length: 2200, grade: .06, radius: 58, bends: 1.15, traffic: 1.15 }, 'dusk', [G.tight(3), G.time(125)], 320),
  L('f1', 'forest', 'Old Growth', { seed: 5, length: 1700, grade: .054, radius: 66, bends: 1.05, traffic: .9 }, 'grove', [G.passes(9), G.speed(46)], 300),
  L('f2', 'forest', 'Cathedral', { seed: 62, length: 2000, grade: .058, radius: 56, bends: 1.2, traffic: 1 }, 'rays', [G.score(18000), G.slide(2.2)], 350),
  L('f3', 'forest', 'Timber Rain', { seed: 73, length: 2200, grade: .06, radius: 54, bends: 1.25, traffic: 1.1, ground: 'wet', hazards: { rock: .008 } }, 'forestrain', [G.combo(6), G.clean], 410),
  L('f4', 'forest', 'Headlamp', { seed: 88, length: 2400, grade: .062, radius: 50, bends: 1.3, traffic: 1.1, hazards: { rock: .010 } }, 'forestnight', [G.tight(4), G.time(140)], 470),
  L('d1', 'canyon', 'Red Mile', { seed: 9, length: 2000, grade: .06, radius: 60, bends: 1.05, traffic: 1.05, hazards: { rock: .012 } }, 'noon', [G.speed(50), G.passes(14)], 450),
  L('d2', 'canyon', 'Dust Devil', { seed: 15, length: 2300, grade: .064, radius: 54, bends: 1.2, traffic: 1.15, hazards: { rock: .016 } }, 'dust', [G.score(28000), G.slide(2.6)], 510),
  L('d3', 'canyon', 'Ember Walls', { seed: 26, length: 2500, grade: .066, radius: 48, bends: 1.35, traffic: 1.2, hazards: { rock: .018 } }, 'ember', [G.combo(7), G.clean], 580),
  L('d4', 'canyon', 'Coyote Moon', { seed: 37, length: 2700, grade: .068, radius: 46, bends: 1.4, traffic: 1.2, pace: 1.05, hazards: { rock: .020 } }, 'moon', [G.tight(5), G.time(155)], 650),
  L('a1', 'alpine', 'First Snow', { seed: 12, length: 2200, grade: .062, radius: 58, bends: 1.1, traffic: 1, ground: 'snow', hazards: { ice: .008 } }, 'firstsnow', [G.passes(15), G.score(24000)], 620),
  L('a2', 'alpine', 'Blue Pass', { seed: 29, length: 2500, grade: .068, radius: 52, bends: 1.25, traffic: 1.15, ground: 'snow', hazards: { ice: .012 } }, 'bluepass', [G.speed(50), G.slide(3)], 700),
  L('a3', 'alpine', 'Whiteout', { seed: 41, length: 2600, grade: .066, radius: 50, bends: 1.3, traffic: 1.15, ground: 'snow', hazards: { ice: .016 } }, 'whiteout', [G.combo(8), G.clean], 780),
  L('a4', 'alpine', 'Avalanche Hour', { seed: 58, length: 2900, grade: .072, radius: 45, bends: 1.45, traffic: 1.25, pace: 1.05, ground: 'snow', hazards: { ice: .018, rock: .010 } }, 'alpenglow', [G.tight(6), G.time(180)], 860),
  L('n1', 'city', 'Neon Drop', { seed: 6, length: 2200, grade: .064, radius: 62, bends: 1, traffic: 1.45, hazards: { cone: .016 } }, 'neon', [G.passes(20), G.score(32000)], 850),
  L('n2', 'city', 'Wet Paint', { seed: 18, length: 2500, grade: .066, radius: 56, bends: 1.15, traffic: 1.5, ground: 'wet', hazards: { cone: .022 } }, 'neonrain', [G.slide(3), G.combo(9)], 950),
  L('n3', 'city', 'Rush Hour', { seed: 31, length: 2800, grade: .068, radius: 52, bends: 1.2, traffic: 1.85, pace: .95, hazards: { cone: .026 } }, 'bluehour', [G.tight(9), G.clean], 1050),
  L('n4', 'city', 'Last Call', { seed: 44, length: 3400, grade: .074, radius: 46, bends: 1.4, traffic: 1.8, pace: 1.1, ground: 'wet', hazards: { cone: .032 } }, 'lastcall', [G.score(65000), G.time(205)], 1500)
];
export const byId = id => LEVELS.find(l => l.id === id);
export const goalText = (g, units = 'mph') => ({ finish: 'Reach the bottom', score: `Score ${g.n?.toLocaleString()}`, passes: `${g.n} close passes`, tight: `${g.n} passes within inches`, combo: `Build a ×${g.n} streak`, clean: 'Never touch the edge', time: `Finish within ${Math.floor(g.n / 60)}:${String(Math.round(g.n % 60)).padStart(2, '0')}`, slide: `Hold a slide for ${g.n} seconds`, speed: `Hit ${units === 'mph' ? g.n + ' mph' : Math.round(g.n * 1.609) + ' km/h'}` })[g.t];
// what a ride has done towards a goal, as [now, needed]
export const goalNow = (g, r) => { const done = r.state === 'done'; switch (g.t) { case 'finish': return [done ? 1 : 0, 1]; case 'score': return [r.score, g.n]; case 'passes': return [r.passes, g.n]; case 'tight': return [r.tight, g.n]; case 'combo': return [r.comboBest, g.n]; case 'slide': return [Math.max(r.slideBest, r.slideT), g.n]; case 'speed': return [r.top * 2.23694, g.n]; case 'clean': return [done && r.offT < .15 && !r.scrapes ? 1 : 0, 1]; case 'time': return [done && r.time <= g.n ? 1 : 0, 1]; } };
export const goalMet = (g, r) => { const [a, b] = goalNow(g, r); return a >= b; };
export const roadOf = (l, endless) => endless ? { ...l.road, classic: false, endless: true, seed: l.road.seed + 500, radius: l.road.radius || 74, bends: l.road.bends || .9 } : l.road;
