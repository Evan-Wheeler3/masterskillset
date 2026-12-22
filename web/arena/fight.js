// The rules of the fight, with no graphics or sound: step(dt, input) moves it forward and returns what happened.
// Both fighters always face each other. Distances are metres, times are seconds.

export const SWINGS = {
  left:   { hit: .17, end: .44, reach: 2.2, damage: 13, guard: 24, cost: 14 },
  right:  { hit: .17, end: .44, reach: 2.2, damage: 13, guard: 24, cost: 14 },
  down:   { hit: .32, end: .72, reach: 2.2, damage: 22, guard: 42, cost: 25 },
  thrust: { hit: .22, end: .54, reach: 2.6, damage: 11, guard: 14, cost: 12 },
};
// tell: time from the first sign of the attack to the blow
const ATTACKS = {
  swing:  { clip: 'Sword_Attack', tell: .78, reach: 2.3, damage: 15, cost: 24 },
  slash:  { clip: 'Sword_Regular_A', rec: 'Sword_Regular_A_Rec', tell: .66, reach: 2.25, damage: 12, cost: 20 },
  back:   { clip: 'Sword_Regular_B', rec: 'Sword_Regular_B_Rec', tell: .55, reach: 2.25, damage: 14, cost: 24 },
  heavy:  { clip: 'Sword_Regular_C', tell: 1.1, reach: 2.4, damage: 30, cost: 52, heavy: true },
  bash:   { clip: 'Shield_OneShot', tell: .42, reach: 1.7, damage: 6, cost: 30, shove: true },
};
const PARRY = .22, DODGE = .4, ARENA = 8.6, NEAR = 1.45;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export class Fight {
  constructor(moves, round = 1, random = Math.random) {
    this.clips = moves.clips; this.fps = moves.fps; this.round = round; this.random = random; this.time = 0; this.over = null;
    this.me = { x: 0, z: 3.2, hp: 100, stamina: 100, rest: 0, act: null, t: 0, block: false, blockAt: -9, dropAt: -9, vx: 0, vz: 0 };
    const hp = 90 + round * 12;
    this.foe = { x: 0, z: -3.2, hp, full: hp, guard: 100, rest: 0, state: 'wait', t: 0, wait: 1.4, clip: 'Idle_Shield_Loop', ct: 0, vx: 0, vz: 0, side: 1, hits: 0, blocked: 0, downAt: -99 };
    this.pace = Math.max(.66, 1.06 - round * .06); // shorter warnings each round
    this.power = 1 + (round - 1) * .1;
    this.events = [];
  }
  get distance() { return Math.hypot(this.foe.x - this.me.x, this.foe.z - this.me.z); }
  say(type, more) { this.events.push({ type, ...more }); }

  step(dt, input) {
    this.events = [];
    this.time += dt;
    if (!this.over) this.player(dt, input);
    this.enemy(dt);
    // Keep them apart and inside the wall
    const { me, foe } = this, d = this.distance || .01;
    if (d < NEAR && foe.state !== 'down' && foe.state !== 'dead') { const k = (NEAR - d) / d / 2, dx = (me.x - foe.x) * k, dz = (me.z - foe.z) * k; me.x += dx; me.z += dz; foe.x -= dx; foe.z -= dz; }
    for (const p of [me, foe]) { const r = Math.hypot(p.x, p.z); if (r > ARENA) { p.x *= ARENA / r; p.z *= ARENA / r; } }
    return this.events;
  }

  // ---- You
  // input: { x, y } walking (-1..1, y is toward the opponent), block, swing (a name or null), dodge ({ x, y } or null)
  player(dt, input) {
    const me = this.me, foe = this.foe, d = this.distance || 1;
    const fx = (foe.x - me.x) / d, fz = (foe.z - me.z) / d;       // toward the opponent
    me.t += dt;
    if (me.act === 'dodge' && me.t > DODGE || me.act === 'stun' && me.t > .85 || SWINGS[me.act] && me.t > SWINGS[me.act].end) { me.act = null; me.t = 0; }
    if (!me.act && input.dodge && me.stamina > 8) {
      me.act = 'dodge'; me.t = 0; me.dx = input.dodge.x; me.dy = input.dodge.y; this.spend(18); this.say('dodge');
    } else if (!me.act && input.swing && me.stamina >= SWINGS[input.swing].cost) {
      me.act = input.swing; me.t = 0; me.struck = false; this.spend(SWINGS[input.swing].cost); this.say('swing', { dir: input.swing });
    }
    const block = !!input.block && !me.act;
    if (block && !me.block) { me.quick = this.time - me.dropAt > .3; me.blockAt = this.time; this.say('raise'); }
    if (!block && me.block) me.dropAt = this.time;
    me.block = block;

    const s = SWINGS[me.act];
    if (s && !me.struck && me.t >= s.hit) { me.struck = true; this.strike(s, me.act); }

    let x = input.x, y = input.y, v = me.block ? 1.3 : me.act === 'stun' ? .3 : me.act ? 1.1 : 2.5;
    if (me.act === 'dodge') { x = me.dx; y = me.dy; v = 5.4 * (1 - me.t / DODGE * .6); }
    else { const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } }
    const a = 1 - Math.exp(-dt * (me.act === 'dodge' ? 40 : 12));
    me.vx += ((fx * y - fz * x) * v - me.vx) * a; me.vz += ((fz * y + fx * x) * v - me.vz) * a;
    me.x += me.vx * dt; me.z += me.vz * dt;
    me.rest += dt;
    if (me.rest > .5) me.stamina = Math.min(100, me.stamina + dt * (me.block ? 12 : 30));
  }
  spend(n) { this.me.stamina = Math.max(0, this.me.stamina - n); this.me.rest = 0; }

  strike(s, dir) {
    const foe = this.foe;
    if (this.distance > s.reach || foe.state === 'dead' || foe.state === 'down') return this.say('miss');
    const guarding = foe.state === 'wait' || foe.state === 'walk' || foe.state === 'blocked';
    if (guarding) {
      foe.guard -= s.guard * (foe.blocked ? .6 : 1); foe.rest = 0; foe.blocked++; // a flurry on his shield does less and less
      if (foe.guard <= 0) { foe.guard = 0; this.foeTo('broken'); return this.say('break', { dir }); }
      this.foeTo('blocked'); return this.say('clank', { dir });
    }
    const open = foe.state === 'broken' || foe.state === 'parried', n = s.damage * (open ? 1.5 : 1);
    foe.hp -= n; foe.hits++;
    this.say('hit', { dir, damage: Math.round(n), heavy: dir === 'down' });
    if (foe.hp <= 0) { foe.hp = 0; this.foeTo('dead'); this.over = 'win'; return this.say('win'); }
    if (open && dir === 'down' && this.time - foe.downAt > 14) { foe.downAt = this.time; return this.foeTo('down'); }
    if (open && foe.hits >= 3) { foe.guard = 60; return this.foeTo('wait', .15); }  // he has had enough: guard back up
    if (foe.state === 'windup' && dir === 'down' && !foe.attack.heavy) this.foeTo('hurt');
    else if (foe.state === 'recover' || foe.state === 'swing' && foe.t > .2) this.foeTo('hurt');
    else foe.flinch = this.time;
  }

  // ---- The opponent
  foeTo(state, wait) {
    const f = this.foe; f.state = state; f.t = 0;
    if (state === 'wait') { f.wait = wait ?? (.35 + this.random() * 1.1) * this.pace; f.side = this.random() < .5 ? -1 : 1; f.hits = 0; }
    f.clip = { wait: 'Idle_Shield_Loop', blocked: 'Sword_Block', broken: 'Idle_Shield_Break', parried: 'Idle_Shield_Break', hurt: 'Hit_Chest', down: 'Hit_Knockback', dead: 'Death01' }[state] ?? f.clip;
    if (state !== 'wait') f.ct = 0;
  }
  attack(name) {
    const f = this.foe, a = ATTACKS[name];
    f.attack = { ...a, name, tell: a.tell * this.pace, hit: this.clips[a.clip].hit };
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
        f.clip = 'Idle_Shield_Loop'; f.ct = (f.ct + dt) % this.clips.Idle_Shield_Loop.duration;
        if (this.over) break;
        if (d > 5) vy = 3; else if (d > 2.75) vy = 1.5; else if (d < 1.65) vy = -1;
        vx = f.side * (d < 4 ? .75 : 0);
        if (f.t > f.wait && d < 3) {
          const p = this.random();
          this.attack(d < 1.75 && p < .3 ? 'bash' : p < .5 ? 'swing' : p < .77 ? 'slash' : 'heavy');
        }
        break;
      }
      case 'windup': {
        const a = f.attack;
        if (this.over) { this.foeTo('wait'); break; }
        f.ct = a.hit * Math.min(1, f.t / a.tell) ** 1.25; // slow start, fast blow
        if (d > 2.05 && f.t > a.tell * .3) vy = 1.7;
        if (f.t >= a.tell) { f.ct = a.hit; this.blow(a, d); }
        break;
      }
      case 'swing': // the rest of the clip after the blow
        f.ct += dt;
        if (f.ct < (f.clip === 'Sword_Attack' ? 1.05 : f.clip === 'Sword_Regular_C' ? 1.55 : this.clips[f.clip].duration)) break;
        if (f.attack.name === 'slash' && !this.over && this.random() < .3 + this.round * .08) this.attack('back');
        else if (f.attack.rec) { f.state = 'recover'; f.t = 0; f.clip = f.attack.rec; f.ct = 0; }
        else this.foeTo('wait');
        break;
      case 'recover': f.ct += dt; if (done()) this.foeTo('wait'); break;
      case 'blocked':
        f.ct += dt;
        if (f.t > .4) { if (f.blocked >= 2 && this.random() < .6 + this.round * .06 && !this.over) this.attack(d < 1.75 ? 'bash' : 'slash'); else this.foeTo('wait', .25 + this.random() * .5); }
        break;
      case 'broken': case 'parried': f.ct = Math.min(this.clips[f.clip].duration, f.ct + dt * .5); if (f.t > 1.9) { f.guard = Math.max(f.guard, 60); this.foeTo('wait', .3); } break;
      case 'hurt': f.ct = Math.min(this.clips.Hit_Chest.duration, f.ct + dt); if (f.t > .38) this.foeTo('wait', f.hits >= 3 ? .1 : .5); break;
      case 'down':
        f.ct += dt;
        if (f.clip === 'Hit_Knockback' && f.ct > this.clips.Hit_Knockback.duration + .5) { f.clip = 'LayToIdle'; f.ct = 0; }
        else if (f.clip === 'LayToIdle' && done()) { f.guard = 70; this.foeTo('wait', .4); }
        break;
      case 'dead': f.ct = Math.min(this.clips.Death01.duration, f.ct + dt); break;
    }
    if (f.state !== 'wait' && f.ct > was) { const go = this.travel(was, f.ct); if (go < 0 || d - go > NEAR + .15) { f.x += tx * go; f.z += tz * go; } }
    const a = 1 - Math.exp(-dt * 8);
    f.vx += (vx - f.vx) * a; f.vy = (f.vy || 0) + (vy - (f.vy || 0)) * a;
    f.x += (tx * f.vy - tz * f.vx) * dt; f.z += (tz * f.vy + tx * f.vx) * dt;
  }
  blow(a, d) {
    const me = this.me, f = this.foe, n = Math.round(a.damage * this.power);
    f.state = 'swing'; f.t = 0;
    if (this.over) return;
    if (d > a.reach) return this.say('whiff');
    if (me.act === 'dodge' && me.t < .34) return this.say('dodged');
    if (me.block) {
      if (me.quick && this.time - me.blockAt < PARRY) { me.stamina = Math.min(100, me.stamina + 25); f.hits = 0; this.foeTo('parried'); return this.say('parry'); }
      const short = me.stamina < a.cost;
      this.spend(a.cost);
      if (short) { me.act = 'stun'; me.t = 0; me.block = false; this.hurt(Math.round(n / 2)); return this.say('crush'); }
      if (a.heavy) this.hurt(Math.round(n / 3));
      return this.say('blocked', { heavy: !!a.heavy });
    }
    if (a.shove) { me.act = 'stun'; me.t = .35; }
    this.hurt(n);
  }
  hurt(n) {
    this.me.hp = Math.max(0, this.me.hp - n); this.say('hurt', { damage: n });
    if (!this.me.hp) { this.over = 'lose'; this.say('lose'); }
  }
}
