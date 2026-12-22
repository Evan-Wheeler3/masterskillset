// The rules of the fight, with no graphics or sound: step(dt, input) moves it forward and returns what happened.
// Both fighters always face each other. Distances are metres, times are seconds.

import { kit, rival } from './gear.js';

// wear: damage to his shield. axis: h for sideways, v for up and down
export const SWINGS = {
  left:   { hit: .12, end: .34, reach: 2.35, damage: 12, guard: 22, wear: 7, cost: 11, push: 3.6, axis: 'h' },
  right:  { hit: .12, end: .34, reach: 2.35, damage: 12, guard: 22, wear: 7, cost: 11, push: 3.6, axis: 'h' },
  down:   { hit: .22, end: .52, reach: 2.35, damage: 21, guard: 42, wear: 16, cost: 21, push: 5.2, axis: 'v' },
  thrust: { hit: .15, end: .38, reach: 2.75, damage: 10, guard: 12, wear: 4, cost: 10, push: 3 }, // a jab: quick and long, but it cannot parry
  up:     { hit: .15, end: .42, reach: 2.35, damage: 15, guard: 27, wear: 9, cost: 14, push: 3.4, axis: 'v' },
  punch:  { hit: .13, end: .42, reach: 2, damage: 5, guard: 18, wear: 2, cost: 13, push: 5 }, // all you have while your sword is on the ground
};
const THROW = { hit: .1, end: .4, speed: 15, damage: 26, wear: 26, push: 5, cost: 18 };
// tell: time from the first sign of the attack to the blow. from: the side of your view it comes from (-1 left, 1 right)
const ATTACKS = {
  swing:  { clip: 'Sword_Attack', tell: .74, reach: 2.35, damage: 15, cost: 20, wear: 9, push: 2.6, axis: 'h', from: -1 },
  slash:  { clip: 'Sword_Regular_A', rec: 'Sword_Regular_A_Rec', tell: .62, reach: 2.3, damage: 12, cost: 17, wear: 7, push: 2.2, axis: 'h', from: -1 },
  back:   { clip: 'Sword_Regular_B', rec: 'Sword_Regular_B_Rec', tell: .52, reach: 2.3, damage: 14, cost: 20, wear: 8, push: 2.4, axis: 'h', from: 1 },
  heavy:  { clip: 'Sword_Regular_C', tell: 1.02, reach: 2.45, damage: 30, cost: 45, wear: 22, push: 4, axis: 'v', from: 0, heavy: true },
  bash:   { clip: 'Shield_OneShot', tell: .42, reach: 1.8, damage: 6, cost: 26, wear: 5, push: 5, from: 0, shove: true },
};
export const MEET = .36; // swing within this time of his blow, along the same line, and the swords meet
const DODGE = .3, ARENA = 13.2, NEAR = 1.45;
const ACTIVE = { Sword_Attack: .85, Sword_Regular_C: 1.3 }; // where he is ready again after a blow
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export class Fight {
  constructor(moves, round = 1, random = Math.random, gear = {}) {
    const mine = this.kit = kit(gear), his = this.his = kit(rival(round)), w = mine.weapon, half = v => 1 + (v - 1) * .5; // his gear counts for half as much as yours
    this.swings = {}; for (const [n, s] of Object.entries(SWINGS)) this.swings[n] = n === 'punch' ? s : { ...s, hit: s.hit / w.speed, end: s.end / w.speed, reach: s.reach + w.reach, damage: s.damage * w.damage, guard: s.guard * w.guard, wear: s.wear * w.wear, cost: s.cost * w.stamina };
    this.toss = { ...THROW, damage: THROW.damage * w.damage, wear: THROW.wear * Math.min(2, w.wear), cost: THROW.cost * w.stamina };
    this.clips = moves.clips; this.fps = moves.fps; this.round = round; this.random = random; this.time = 0; this.over = null;
    this.me = { x: 0, z: 3.2, hp: 100, stamina: 100, shield: mine.shield.strength, shieldFull: mine.shield.strength, armed: true, sword: null, kx: 0, kz: 0, rest: 0, act: null, t: 0, block: false, blockAt: -9, dropAt: -9, vx: 0, vz: 0 };
    const hp = 115 + round * 15 + Math.max(0, round - 2) * 9, wood = Math.round((60 + round * 10) * half(his.shield.strength / 100));
    this.foe = { x: 0, z: -3.2, hp, full: hp, guard: 100, shield: wood, shieldFull: wood, kx: 0, kz: 0, rest: 0, state: 'wait', t: 0, wait: .9, clip: 'Idle_Shield_Loop', ct: 0, vx: 0, vz: 0, side: 1, hits: 0, plan: null, answer: 0, known: { left: 0, right: 0, down: 0, up: 0, thrust: 0, punch: 0, throw: 0 }, floored: 0, blocked: 0, downAt: -99 };
    this.pace = Math.max(.62, 1.06 - round * .06) / (1 + (his.weapon.speed - 1) * .2); // shorter warnings each round
    this.power = (1.15 + (round - 1) * .1 + Math.max(0, round - 2) * .04) * half(his.weapon.damage);
    this.events = [];
  }
  get distance() { return Math.hypot(this.foe.x - this.me.x, this.foe.z - this.me.z); }
  say(type, more) { this.events.push({ type, ...more }); }

  step(dt, input) {
    this.events = [];
    this.time += dt;
    if (!this.over) this.player(dt, input);
    else if (this.over === 'win') this.player(dt, { x: 0, y: 0 }); // finish the swing and lower the sword
    if (this.missile) this.fly(dt);
    this.enemy(dt);
    for (const p of [this.me, this.foe]) { p.x += p.kx * dt; p.z += p.kz * dt; const k = Math.exp(-dt * 6.5); p.kx *= k; p.kz *= k; }
    // Keep them apart and inside the wall
    const { me, foe } = this, d = this.distance || .01;
    const near = foe.state === 'down' ? .95 : NEAR;
    if (d < near && foe.state !== 'dead') { const k = Math.min(near - d, dt * 9) / d / 2, dx = (me.x - foe.x) * k, dz = (me.z - foe.z) * k; me.x += dx; me.z += dz; foe.x -= dx; foe.z -= dz; }
    for (const p of [me, foe]) { const r = Math.hypot(p.x, p.z); if (r > ARENA) { p.x *= ARENA / r; p.z *= ARENA / r; } }
    return this.events;
  }

  // ---- You
  // input: { x, y } walking (-1..1, y is toward the opponent), block, swing (a name or null), dodge ({ x, y } or null)
  player(dt, input) {
    const me = this.me, foe = this.foe, d = this.distance || 1;
    const fx = (foe.x - me.x) / d, fz = (foe.z - me.z) / d;       // toward the opponent
    me.t += dt;
    if (me.act === 'dodge' && me.t > DODGE || me.act === 'stun' && me.t > .6 || me.act === 'recoil' && me.t > .34 || me.act === 'throw' && me.t > this.toss.end || this.swings[me.act] && me.t > this.swings[me.act].end) { me.act = null; me.t = 0; }
    const free = !me.act || this.swings[me.act] && me.struck; // a finished blow can flow into a dodge
    if (input.swing && !me.armed) input = { ...input, swing: 'punch' };
    if (free && input.dodge && me.stamina > 6) {
      me.act = 'dodge'; me.t = 0; me.dx = input.dodge.x; me.dy = input.dodge.y; this.spend(13); this.say('dodge');
    } else if (!me.act && input.throw && me.armed && me.stamina >= this.toss.cost) {
      me.act = 'throw'; me.t = 0; this.spend(this.toss.cost); this.read('throw');
    } else if (!me.act && input.swing && me.stamina >= this.swings[input.swing].cost) {
      me.act = input.swing; me.t = 0; me.struck = false; this.spend(this.swings[input.swing].cost);
      const a = foe.attack, calm = this.time - (me.swungAt ?? -9) > .7; me.swungAt = this.time; // wild swinging never parries
      me.meets = calm && foe.known[me.act] < 2.2 && !!this.swings[me.act].axis && foe.state === 'windup' && a.axis === this.swings[me.act].axis && a.tell - foe.t < MEET && d < a.reach + .5; this.say('swing', { dir: input.swing }); this.read(input.swing);
    }
    const block = !!input.block && !me.act;
    if (block && !me.block) { me.quick = this.time - me.dropAt > .3; me.blockAt = this.time; this.say('raise'); }
    if (!block && me.block) me.dropAt = this.time;
    me.block = block;

    if (me.act === 'throw' && me.armed && me.t >= this.toss.hit) { me.armed = false; me.sword = null; this.missile = { x: me.x, z: me.z, dx: fx, dz: fz, gone: 0 }; this.say('throw'); }
    if (!me.armed && me.sword && this.time > me.sword.at && Math.hypot(me.x - me.sword.x, me.z - me.sword.z) < 1.15) { me.armed = true; me.sword = null; this.say('grab'); }
    const s = this.swings[me.act];
    if (s && !me.struck && me.t >= s.hit) { me.struck = true; if (me.meets && foe.state !== 'dead') this.clash(me.act); else if (me.caught && foe.state !== 'dead') this.riposte(me.act); else this.strike(s, me.act); }

    let x = input.x, y = input.y, v = this.kit.pace * (me.block ? 2.6 : me.act === 'stun' || me.act === 'recoil' ? .8 : me.act ? 3 : 4.3);
    if (me.act === 'dodge') { x = me.dx; y = me.dy; v = 8 * (1 - me.t / DODGE * .5); }
    else { const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } }
    const a = 1 - Math.exp(-dt * (me.act === 'dodge' ? 60 : 22));
    me.vx += ((fx * y - fz * x) * v - me.vx) * a; me.vz += ((fz * y + fx * x) * v - me.vz) * a;
    me.x += me.vx * dt; me.z += me.vz * dt;
    me.rest += dt;
    if (me.rest > .4) me.stamina = Math.min(100, me.stamina + dt * (me.block ? 16 : 42));
  }
  fly(dt) { // your thrown sword
    const m = this.missile, f = this.foe, go = this.toss.speed * dt, side = this.random() < .5 ? -1 : 1; m.x += m.dx * go; m.z += m.dz * go; m.gone += go;
    const drop = (x, z) => { const r = Math.hypot(x, z), k = r > ARENA - .5 ? (ARENA - .5) / r : 1; this.missile = null; this.me.sword = { x: x * k, z: z * k, at: this.time + .4 }; this.say('land'); };
    const near = (f.x - m.x) * m.dx + (f.z - m.z) * m.dz < .3 && Math.hypot(f.x - m.x, f.z - m.z) < 1;
    if (!m.past && near && f.state !== 'dead') {
      if (f.state === 'evade' || f.state === 'down') m.past = true;
      else {
        const aside = () => drop(f.x - m.dx * .5 - m.dz * side * 1.1, f.z - m.dz * .5 + m.dx * side * 1.1), s = { ...this.toss };
        if ((f.state === 'wait' || f.state === 'blocked') && f.shield > 0 && this.random() < .7 + this.round * .04) {
          f.shield = Math.max(0, f.shield - s.wear); this.shove(f, 3); this.say(f.shield ? 'clank' : 'shatter', { dir: 'throw', heavy: true }); this.foeTo(f.shield ? 'blocked' : 'broken'); return aside();
        }
        f.hp -= s.damage * (f.state === 'broken' || f.state === 'parried' ? 1.4 : 1); this.shove(f, s.push); this.say('hit', { dir: 'throw', heavy: true });
        if (f.hp <= 0) { f.hp = 0; this.foeTo('dead'); this.over = 'win'; this.missile = null; return this.say('win', { dir: 'throw' }); }
        if (['windup', 'broken', 'parried'].includes(f.state) && this.time - f.downAt > 9) { f.downAt = this.time; this.foeTo('down'); } else this.foeTo('hurt'); // caught off guard, it floors him
        return aside();
      }
    }
    if (m.gone > this.distance + 3 && m.gone > 4 || Math.hypot(m.x, m.z) > ARENA) drop(m.x, m.z);
  }
  spend(n) { this.me.stamina = Math.max(0, this.me.stamina - n); this.me.rest = 0; }

  shove(p, speed) { // push someone directly away from the other
    const o = p === this.me ? this.foe : this.me, d = this.distance || 1;
    p.kx += (p.x - o.x) / d * speed; p.kz += (p.z - o.z) / d * speed;
  }
  // He watches how you fight: the more you repeat a swing, the more often he slips or parries it
  read(dir) {
    const f = this.foe, k = f.known; f.plan = null; this.me.caught = false;
    for (const d in k) k[d] *= .74; k[dir]++;
    const ready = f.state === 'wait' || f.state === 'blocked' && f.t > .1 || f.state === 'recover' && f.t > .35 || f.state === 'hurt' && f.t > .3;
    if (!ready || this.me.meets || this.distance > (dir === 'throw' ? 9 : 3)) return;
    const habit = Math.max(0, k[dir] - 1.2), slow = dir === 'down' || dir === 'throw', skill = this.round * .025, p = this.random();
    const parry = Math.min(.6, .03 + skill + habit * .21), slip = Math.min(dir === 'throw' ? .8 : .45, (dir === 'throw' ? habit * .2 : 0) + (slow ? .22 : .06) + skill + habit * (slow ? .12 : .06));
    if (p < parry && this.me.armed && dir !== 'throw') this.me.caught = true; else if (p < parry + slip) f.plan = { at: this.time + (slow ? .1 : .05) };
  }
  riposte(dir) { // he parries you
    const me = this.me, f = this.foe; me.act = 'stun'; me.t = 0; me.caught = false; me.block = false; this.shove(me, 2.2);
    this.foeTo('wait', 9); f.answer = this.time + .16; this.say('riposte', { dir });
  }
  clash(dir) {
    const f = this.foe; f.hits = 0; f.known[dir] = 0; this.me.stamina = Math.min(100, this.me.stamina + 22);
    const from = f.attack.from; this.foeTo('parried'); this.shove(f, 4.2); this.say('clash', { dir, from, heavy: !!f.attack.heavy });
  }
  strike(s, dir) {
    const foe = this.foe;
    const floor = foe.state === 'down';
    if (this.distance > s.reach + (floor ? .35 : 0) || foe.state === 'dead' || foe.state === 'evade' || floor && foe.floored >= 3) return this.say('miss');
    if (floor) { // on the ground he cannot defend himself, but after three hits he scrambles clear
      foe.hp -= s.damage * 1.25; foe.floored++; this.shove(foe, .8); this.say('hit', { dir, heavy: dir === 'down', floor });
      if (foe.hp <= 0) { foe.hp = 0; const lying = foe.clip === 'Hit_Knockback'; this.foeTo('dead'); if (lying) { foe.clip = 'Hit_Knockback'; foe.ct = this.clips.Hit_Knockback.duration; } this.over = 'win'; return this.say('win', { dir, floor }); }
      if (foe.floored >= 3 && foe.clip === 'Hit_Knockback') { foe.clip = 'LayToIdle'; foe.ct = 0; this.shove(foe, 5); }
      return;
    }
    if (foe.state === 'wait' || foe.state === 'blocked') {
      if (foe.shield > 0) {
        foe.shield = Math.max(0, foe.shield - s.wear);
        foe.guard -= s.guard * (foe.blocked ? .6 : 1); foe.rest = 0; foe.blocked++; // a flurry on his shield does less and less
        this.shove(foe, s.push * .5);
        if (!foe.shield) { foe.guard = 100; this.foeTo('broken'); return this.say('shatter', { dir }); }
        if (foe.guard <= 0) { foe.guard = 100; this.foeTo('broken'); return this.say('break', { dir }); }
        if (dir === 'down') { this.me.act = 'recoil'; this.me.t = 0; } // a big swing into a shield leaves you open
        this.foeTo('blocked'); return this.say('clank', { dir, heavy: dir === 'down' });
      }
      if (this.random() < .4 + this.round * .03) { foe.blocked++; this.shove(foe, s.push * .4); this.foeTo('blocked'); return this.say('deflect', { dir }); }
    }
    const open = foe.state === 'broken' || foe.state === 'parried', n = s.damage * (open ? 1.5 : 1);
    foe.hp -= n; foe.hits++;
    const last = foe.hits >= 4; // he has had enough: he is thrown clear and his guard comes back up
    this.shove(foe, s.push * (last ? 1.7 : 1));
    this.say('hit', { dir, damage: Math.round(n), heavy: dir === 'down' || last });
    if (foe.hp <= 0) { foe.hp = 0; this.foeTo('dead'); this.over = 'win'; return this.say('win', { dir }); }
    if ((last || open && dir === 'down') && this.time - foe.downAt > 9) { foe.downAt = this.time; return this.foeTo('down'); }
    if (open && dir === 'down' || last) { foe.guard = Math.max(foe.guard, 80); foe.blocked = 2; return this.foeTo('wait', .12); } // one big blow for each opening
    if (last) { foe.guard = Math.max(foe.guard, 60); foe.blocked = 2; return this.foeTo('wait', .1); }
    // Once a blow is well under way he grits his teeth and follows through
    if (foe.state === 'windup' && (foe.attack.heavy || foe.attack.sure || foe.t > foe.attack.tell * (dir === 'down' ? .45 : .3))) return;
    this.foeTo('hurt');
  }

  // ---- The opponent
  foeTo(state, wait) {
    const f = this.foe; f.state = state; f.t = 0;
    if (state === 'wait') { f.wait = wait ?? (.25 + this.random() * .75) * this.pace; f.side = this.random() < .5 ? -1 : 1; f.hits = 0; }
    f.clip = { wait: 'Idle_Shield_Loop', blocked: 'Sword_Block', broken: 'Idle_Shield_Break', parried: 'Idle_Shield_Break', hurt: 'Hit_Chest', down: 'Hit_Knockback', dead: 'Death01' }[state] ?? f.clip;
    if (state !== 'wait') f.ct = 0;
    if (state === 'down') f.floored = 0;
  }
  attack(name, sure) { // sure: a counter that light hits cannot stop
    const f = this.foe, a = ATTACKS[name];
    f.attack = { ...a, name, sure, tell: a.tell * this.pace, hit: this.clips[a.clip].hit };
    f.state = 'windup'; f.t = 0; f.clip = a.clip; f.ct = 0;
    this.say('tell', { heavy: !!a.heavy, name });
  }
  travel(from, to) { // the forward step that belongs to the clip
    const c = this.clips[this.foe.clip], at = t => { const i = Math.min(c.travel.length / 2 - 1, Math.round(t * this.fps)); return c.travel[i * 2 + 1]; };
    return c.travel ? at(to) - at(from) : 0;
  }
  enemy(dt) {
    const f = this.foe, me = this.me, d = this.distance || 1, was = f.ct;
    const tx = (me.x - f.x) / d, tz = (me.z - f.z) / d;
    let vx = 0, vy = 0; // sideways, forward
    f.t += dt; f.rest += dt;
    if (f.rest > 1.3) f.guard = Math.min(100, f.guard + dt * 13);
    if (f.rest > 1.6) f.blocked = 0;
    const done = () => f.ct >= this.clips[f.clip].duration;
    switch (f.state) {
      case 'wait': {
        if (f.plan && this.time > f.plan.at && !this.over) { f.plan = null; this.foeTo('evade'); const s = this.random() < .5 ? -1 : 1; f.kx = (-tz * s * .75 - tx) * 7; f.kz = (tx * s * .75 - tz) * 7; this.say('slip'); break; }
        if (f.answer && this.time > f.answer && !this.over) { f.answer = 0; const p = this.random(); this.attack(p < .3 ? 'swing' : p < .65 ? 'slash' : 'heavy', true); break; }
        f.clip = 'Idle_Shield_Loop'; f.ct = (f.ct + dt) % this.clips.Idle_Shield_Loop.duration;
        if (this.over) break;
        if (d > 4.2) vy = 4.4; else if (d > 2.6) vy = 2.8; else if (d < 1.7) vy = -1.8;
        vx = f.side * (d < 4 ? 1.35 : 0);
        if (f.t > f.wait * (me.armed ? 1 : .3) && d < 3) {
          const p = this.random();
          this.attack(d < 1.75 && p < .3 && f.shield > 0 ? 'bash' : p < .5 ? 'swing' : p < .77 ? 'slash' : 'heavy');
        }
        break;
      }
      case 'windup': {
        const a = f.attack; f.plan = null; f.answer = 0;
        if (this.over) { this.foeTo('wait'); break; }
        f.ct = a.hit * Math.min(1, f.t / a.tell) ** 1.25; // slow start, fast blow
        if (d > 2.05 && f.t > a.tell * .3) vy = 2.8;
        if (f.t >= a.tell) { f.ct = a.hit; this.blow(a, d); }
        break;
      }
      case 'swing': // the rest of the clip after the blow
        f.ct += dt;
        if (f.ct < (ACTIVE[f.clip] ?? this.clips[f.clip].duration)) break;
        if (f.attack.name === 'slash' && !this.over && this.random() < .3 + this.round * .08) this.attack('back');
        else if (f.attack.rec) { f.state = 'recover'; f.t = 0; f.clip = f.attack.rec; f.ct = 0; }
        else this.foeTo('wait');
        break;
      case 'evade': f.clip = 'Idle_Shield_Loop'; f.ct = (f.ct + dt) % 2.5; if (f.t > .3) { this.foeTo('wait', .5); if (this.random() < .65) f.answer = this.time + .02; } break;
      case 'recover': f.ct += dt * 1.35; if (done()) this.foeTo('wait'); break;
      case 'blocked':
        f.ct += dt;
        if (f.t > .32) { if (f.blocked >= 2 && this.random() < .6 + this.round * .06 && !this.over) this.attack(d < 1.75 && f.shield > 0 && this.random() < .5 ? 'bash' : 'slash', true); else this.foeTo('wait', .25 + this.random() * .5); }
        break;
      case 'broken': case 'parried': f.ct = Math.min(this.clips[f.clip].duration, f.ct + dt * .5); if (f.t > (f.state === 'parried' ? 1.45 : 1.1)) { f.guard = Math.max(f.guard, 60); this.foeTo('wait', .3); } break;
      case 'hurt': f.ct = Math.min(this.clips.Hit_Chest.duration, f.ct + dt); if (f.t > .42) { this.foeTo('wait', .3); if (this.random() < .3 + this.round * .08) f.answer = this.time + .05; } break;
      case 'down':
        f.ct += dt;
        if (f.clip === 'Hit_Knockback' && f.ct > this.clips.Hit_Knockback.duration + .75) { f.clip = 'LayToIdle'; f.ct = 0; }
        else if (f.clip === 'LayToIdle' && done()) { f.guard = 70; this.foeTo('wait', .4); }
        break;
      case 'dead': f.ct = Math.min(this.clips[f.clip].duration, f.ct + dt); break;
    }
    if (me.meets && f.state === 'windup' && !me.struck && d > 1.75) vy = 9; // close in for the clash
    if (f.state !== 'wait' && f.state !== 'evade' && f.ct > was) { const go = this.travel(was, f.ct); if (go < 0 || d - go > NEAR + .15) { f.x += tx * go; f.z += tz * go; } }
    const a = 1 - Math.exp(-dt * 13);
    f.vx += (vx - f.vx) * a; f.vy = (f.vy || 0) + (vy - (f.vy || 0)) * a;
    f.x += (tx * f.vy - tz * f.vx) * dt; f.z += (tz * f.vy + tx * f.vx) * dt;
  }
  blow(a, d) {
    const me = this.me, f = this.foe, n = Math.round(a.damage * this.power);
    f.state = 'swing'; f.t = 0;
    if (this.over) return;
    if (d > a.reach) return this.say('whiff');
    if (me.meets && this.swings[me.act] && !me.struck && me.t > this.swings[me.act].hit * .35) { me.struck = true; return this.clash(me.act); } // the swords are already on their way to meet
    if (me.act === 'dodge' && me.t < .34) return this.say('dodged');
    if (me.block && (me.shield > 0 || me.armed)) {
      if (me.quick && this.time - me.blockAt < this.kit.shield.parry) { me.stamina = Math.min(100, me.stamina + 25); f.hits = 0; this.foeTo('parried'); this.shove(f, 2); return this.say('parry', { from: a.from }); }
      const wood = me.shield > 0, cost = a.cost * (wood ? this.kit.shield.effort : 1), short = me.stamina < cost;
      this.spend(cost); this.shove(me, a.push * .45);
      if (short) { me.act = 'stun'; me.t = 0; me.block = false; this.hurt(Math.round(n / 2), a); return this.say('crush'); }
      if (wood) { me.shield = Math.max(0, me.shield - a.wear); if (a.heavy) this.hurt(Math.round(n / 4), a); return this.say(me.shield ? 'blocked' : 'splinter', { heavy: !!a.heavy, from: a.from }); }
      this.hurt(Math.round(n / (a.heavy ? 2 : 4)), a); return this.say('caught', { from: a.from }); // no shield left: the sword stops most of it
    }
    if (a.shove) { me.act = 'stun'; me.t = .2; }
    else if (this.swings[me.act] && !me.struck) { me.act = 'recoil'; me.t = 0; } // his blow stops your swing
    this.shove(me, a.push); this.hurt(n, a);
  }
  hurt(n, a) {
    n = Math.max(1, Math.round(n * (1 - this.kit.soak)));
    this.me.hp = Math.max(0, this.me.hp - n); this.say('hurt', { damage: n, from: a.from, heavy: !!a.heavy });
    if (!this.me.hp) { this.over = 'lose'; this.say('lose'); }
  }
}
