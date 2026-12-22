// Play many fights with simple robot players:  node web/arena/balance.mjs
import { readFileSync } from 'node:fs';
import { Fight } from './fight.js';
const moves = JSON.parse(readFileSync(new URL('build/moves.json', import.meta.url)));
let seed = 1; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
const idle = { x: 0, y: 0 }, dirs = ['left', 'right', 'left', 'down'];
// Each robot sees what a person sees, after a reaction delay
const makers = {
  'stands still': () => () => idle,
  'only slashes': () => { let k = 0; return f => ({ x: 0, y: f.distance > 2 ? 1 : 0, swing: f.me.act ? null : dirs[k++ % 4] }); },
  'spams down': () => f => ({ x: 0, y: f.distance > 2 ? 1 : 0, swing: f.me.act ? null : 'down' }),
  'throws, fetches': () => f => { const m = f.me, s = m.sword; if (m.armed) return { x: 0, y: f.distance > 5 ? 1 : 0, throw: !m.act };
    if (!s) return idle; const d = f.distance, fx = (f.foe.x - m.x) / d, fz = (f.foe.z - m.z) / d, x = s.x - m.x, z = s.z - m.z, l = Math.hypot(x, z) || 1; return { x: (-fz * x + fx * z) / l, y: (fx * x + fz * z) / l }; },
  'spams up': () => f => ({ x: 0, y: f.distance > 2 ? 1 : 0, swing: f.me.act ? null : 'up' }),
  'spams jab': () => f => ({ x: 0, y: f.distance > 2.4 ? 1 : 0, swing: f.me.act ? null : 'thrust' }),
  'spams one side': () => f => ({ x: 0, y: f.distance > 2 ? 1 : 0, swing: f.me.act ? null : 'left' }),
  'down when safe': () => f => ({ x: 0, y: f.distance > 2 ? 1 : 0, swing: !f.me.act && f.me.stamina > 60 ? 'down' : null }),
  'sword parries': () => { let key = null, go = 0; return f => { // meets every blow with the sword, then strikes back
    const e = f.foe; if (e.state === 'windup' && key !== e.attack) { key = e.attack; go = .1 + rnd() * .32; }
    if (e.state === 'windup' && e.attack.axis && e.attack.tell - e.t < go) return { ...idle, swing: f.me.act ? null : e.attack.axis === 'h' ? 'left' : 'down' };
    return { x: 0, y: f.distance > 2 ? 1 : 0, swing: !f.me.act && ['parried', 'broken', 'hurt'].includes(e.state) ? 'down' : null }; }; },
  'only blocks': () => () => ({ ...idle, block: true }),
  ...Object.fromEntries([['beginner', .5, .5], ['decent player', .32, .8], ['expert', .22, .96]].map(([n, react, skill]) => [n, () => {
    let plan = null, key = null, k = 0;
    return f => {
      const e = f.foe, w = e.state === 'windup';
      if (w && key !== e.attack) { key = e.attack; plan = rnd() < skill ? (e.attack.heavy || rnd() < .3 ? 'dodge' : 'block') : 'none'; }
      if (w && e.t > react) {
        if (plan === 'dodge') return e.attack.tell - e.t < .2 ? { x: 0, y: 0, dodge: { x: 1, y: -.3 } } : idle;
        if (plan === 'block') return { ...idle, block: true };
      }
      const open = ['recover', 'broken', 'parried', 'hurt', 'swing'].includes(e.state) && e.t > react * .6;
      const poke = e.state === 'wait' && f.me.stamina > 70 && rnd() < .02;
      if ((open || poke) && !f.me.act && f.me.stamina > 25 && f.distance < 2.3) return { ...idle, swing: open && e.state !== 'recover' ? 'down' : dirs[k++ % 3] };
      return { x: 0, y: f.distance > 2.1 ? .8 : 0 };
    };
  }])),
};
// Kits: none, about what you can afford by round 4, and the best
const KITS = { bare: {}, some: { weapon: 'saber', shield: 'oval', helmet: 'galea' }, best: { weapon: 'hammer', shield: 'scutum', helmet: 'crest', armor: 'plate' } };
const only = process.argv[2]?.split(','), plan = process.argv[3] ? process.argv[3].split(',').map(p => p.split(':')) : [['bare', 1], ['bare', 3], ['bare', 6]];
for (const [name, make] of Object.entries(makers)) for (const [kit, r] of plan) { const round = +r; if (only && !only.includes(name)) continue;
  let win = 0, time = 0, hp = 0, none = 0; const N = 300;
  for (let i = 0; i < N; i++) {
    const f = new Fight(moves, round, rnd, KITS[kit] ?? { weapon: kit }), bot = make();
    while (!f.over && f.time < 180) f.step(1 / 60, bot(f));
    win += f.over === 'win'; none += !f.over; time += f.time; hp += f.me.hp;
  }
  console.log(name.padEnd(14), kit.padEnd(7), 'round', round, ' wins', String(Math.round(win / N * 100)).padStart(3) + '%', ' average', (time / N).toFixed(0) + ' s', ' health left', (hp / N).toFixed(0), none ? ` unfinished ${none}` : '');
}
