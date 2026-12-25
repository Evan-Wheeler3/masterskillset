// Plays hundreds of shifts with robot guards and prints how often each wins:  node web/museum/balance.mjs [shifts] [night]
// A robot only knows what is on its screens: it may miss movement on a small screen, and takes time to react.
import { Game, CAMERAS, RULES, NIGHTS, KINDS, sees, project, roomAt } from './game.js';
import { readFileSync, existsSync } from 'node:fs';

const file = new URL('build/museum.json', import.meta.url);
const sizes = existsSync(file) ? JSON.parse(readFileSync(file)).sizes : Object.fromEntries(Object.keys(KINDS).map(k => [k, [.8, 1, .6]]));
const seeded = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
// eye: chance per second of noticing something move on a small screen. hand: seconds to act. nerve: how badly it times turning round
// asleep never acts; starer only ever watches the doors, which must not be a way to win
const GUARDS = { asleep: { eye: 0, hand: 9e9, nerve: 0 }, starer: { eye: 0, hand: 9e9, nerve: 0, back: true }, beginner: { eye: .05, hand: 1.5, nerve: 1.5 }, average: { eye: .13, hand: 1, nerve: 1 }, sharp: { eye: .35, hand: .65, nerve: .6 } };

function shift(night, g, seed) {
  const rnd = seeded(seed), game = new Game(night, sizes, rnd), dt = .1, old = new Map(), t = { aim: null, due: 0, leave: 0, turn: 0 };
  let creaks = 0;
  if (g.back) game.setLook('back');
  while (!game.over) {
    game.objects.forEach(o => old.set(o.id, [o.x, o.z]));
    game.step(dt);
    for (const e of game.events.splice(0)) if (e.type === 'creak') { creaks++; if (g.eye) t.turn = game.time + Math.max(.8, RULES.creak + .2 + (rnd() * 2 - 1) * g.nerve * 1.6); }
    const moving = game.objects.filter(o => !o.out && Math.hypot(o.x - old.get(o.id)[0], o.z - old.get(o.id)[1]) > .02);
    if (t.turn && game.time > t.turn) { game.setLook('back'); t.turn = 0; t.due = game.time + g.hand; t.leave = game.time + 4; t.aim = 'door'; }
    if (g.back) continue;
    if (game.look === 'back') {
      if (game.time > t.due) { const o = game.objects.find(o => !o.out && (roomAt(o.x, o.z) === 'G' || game.atDoor(o))); if (o) game.capture(o.id); if (game.time > t.leave) { game.setLook('wall'); t.aim = null; } }
    } else if (game.look === 'wall') {
      for (const [i, c] of CAMERAS.entries()) for (const o of moving) if (game.look === 'wall' && sees(c, o) && rnd() < g.eye * dt * Math.min(1.5, 6 / project(c, o.x, .5, o.z).depth)) { t.next = i; t.due = game.time + g.hand * .7; }
      if (t.next !== undefined && game.time > t.due) { game.setLook(t.next); t.next = undefined; t.leave = game.time + 4; t.aim = null; }
    } else {
      if (t.aim === null) { const o = moving.find(o => sees(CAMERAS[game.look], o)); if (o && rnd() < (g.eye + .25) * 3 * dt) { t.aim = o.id; t.due = game.time + g.hand; } }
      else if (game.time > t.due) { game.capture(t.aim); t.aim = null; game.setLook('wall'); }
      if (game.time > t.leave) { t.aim = null; game.setLook('wall'); }
    }
  }
  return { ...game.over, time: game.time, caught: game.players.filter(p => p.o.out).length, creaks };
}

const n = +process.argv[2] || 200, mean = a => a.reduce((x, y) => x + y, 0) / a.length;
for (const night of process.argv[3] ? [process.argv[3] - 1] : NIGHTS.keys()) for (const [name, g] of Object.entries(GUARDS)) {
  const all = Array.from({ length: n }, (_, i) => shift(night, g, i * 7919 + night));
  const dead = all.filter(r => !r.won);
  console.log(`night ${night + 1}  ${name.padEnd(9)} wins ${String(Math.round(100 * (n - dead.length) / n)).padStart(3)}%   caught ${mean(all.map(r => r.caught)).toFixed(1)} of ${NIGHTS[night].props}   doors opened ${mean(all.map(r => r.creaks)).toFixed(1)}` +
    `   shift ${Math.round(mean(all.map(r => r.time)))}s   killed at ${dead.length ? Math.round(mean(dead.map(r => r.time))) + 's (earliest ' + Math.round(Math.min(...dead.map(r => r.time))) + 's)' : '-'}`);
}
