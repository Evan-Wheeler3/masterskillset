// The siege: endless waves in the open island. Free play itself has no health at all.
import { V, G, clamp } from './core.js';
import { ground } from './world.js';
import { sound } from './fx.js';
import { foes, army, summonBoss, boss } from './foes.js';
import { me } from './player.js';

const $ = id => document.getElementById(id); let wave = 0, wait = 0, over = 0; const save = { wave: 0 };
try { Object.assign(save, JSON.parse(localStorage.allfourSave || '{}')); } catch { }
G.hurtMe = d => { if (G.mode !== 'siege' || over || !d) return; me.hp -= d; G.pain = Math.min(1, (G.pain || 0) + .35 + d / 40); me.safe = G.t + 5; if (me.hp <= 0) { me.hp = 0; over = 1; G.slowmo = 1.2; setTimeout(() => G.mode === 'siege' && G.panel(`Wave ${wave}`, wave >= save.wave ? 'Your furthest yet.' : `Your best is wave ${save.wave}.`, [['Try again', siege], ['Home', G.home]]), 1500); } };
export function siege() { G.rebuild(); G.mode = 'siege'; me.hp = 100; over = wave = 0; wait = 2.2; me.p.set(0, ground(0, 40) + .1, 40); me.v.set(0, 0, 0); me.stun = G.pain = 0; G.look(Math.PI, -.05); sound('gong'); G.say('Siege', save.wave ? `Best: wave ${save.wave}` : 'Hold the village green'); }
export function stepModes(dt) {
  if (G.mode === 'duel') return; const n = foes.reduce((a, f) => a + (!f.dead && f.p.distanceTo(me.p) < 34 ? 1 : 0), 0), h = clamp((n + (boss.on ? 9 : 0)) / 9); G.heat = Math.abs(G.heat - h) < .02 ? h : (G.heat || 0) + (h - (G.heat || 0)) * Math.min(1, dt * .8); if (G.heat < .15) G.heat = h ? G.heat : 0;
  if (G.mode !== 'siege' || over) return; if (G.t > (me.safe || 0) && me.hp < 100) me.hp = Math.min(100, me.hp + dt * 5); for (const f of foes) if (f.p.distanceTo(me.p) > 75) f.dead = true;
  if (!foes.length && !boss.on && (wait -= dt) < 0) { wave++; wait = 3; me.hp = Math.min(100, me.hp + 30); if (wave > save.wave) { save.wave = wave; try { localStorage.allfourSave = JSON.stringify(save); } catch { } } if (wave >= 10) G.feat('siege'); G.say(`Wave ${wave}`); sound('gong'); army(Math.min(34, 5 + wave * 3), me.p, wave > 2 ? Math.min(6, wave / 2 | 0) : 0, wave > 1 ? Math.min(8, wave) : 0); if (wave % 5 === 0) summonBoss(me.p); }
}
