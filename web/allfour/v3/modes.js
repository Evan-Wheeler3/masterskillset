// Masters (five duels) and Siege (endless waves), plus the health rules both use. Free play has no health at all.
import { V, G, clamp, rnd } from './core.js';
import { ground, floorH } from './world.js';
import { sound, puff, flash, shock } from './fx.js';
import { foes, army, summonBoss, boss } from './foes.js';
import { bodies, remove } from './bodies.js';
import { me } from './player.js';
import { MASTERS, rival, summon, clearRival } from './rival.js';

const $ = id => document.getElementById(id); let wave = 0, wait = 0, over = 0, master = 0; export const save = { master: 0, wave: 0 };
try { Object.assign(save, JSON.parse(localStorage.allfourSave || '{}')); } catch { } const keep = () => { try { localStorage.allfourSave = JSON.stringify(save); } catch { } };
G.hurtMe = d => { if (G.mode === 'duel') { me.v.x *= .6; me.v.z *= .6; } if (!G.mode || over || !d) return; me.hp -= d; G.pain = Math.min(1, (G.pain || 0) + .35 + d / 40); me.safe = G.t + 5; if (me.hp <= 0) { me.hp = 0; over = 1.4; G.slowmo = 1.2; lose(); } };
export function start(mode, i = Math.min(save.master, MASTERS.length - 1)) { G.rebuild(); clearRival(); G.mode = mode; me.hp = 100; over = 0; wave = 0; wait = 2.2; master = i; $('panel').hidden = true; me.p.set(0, 0, 40); me.p.y = ground(0, 40) + .1; me.v.set(0, 0, 0); me.stun = G.pain = 0; G.look(Math.PI, -.05); $('hp').hidden = !mode; $('quit').hidden = !mode; sound('gong'); if (mode === 'duel') { for (const b of [...bodies]) if (Math.hypot(b.p.x, b.p.z - 31) < 27 && (b.type === 'pine' || b.type === 'blossom')) remove(b); summon(i, V(0, floorH(0, 21), 21)); G.say(MASTERS[i].n, `Duel ${i + 1} of ${MASTERS.length}`); } if (mode === 'siege') G.say('Siege', save.wave ? `Best: wave ${save.wave}` : 'Hold the village green'); }
export function quit() { G.mode = null; clearRival(); foes.length = 0; boss.on = false; boss.g.visible = false; $('hp').hidden = $('quit').hidden = $('panel').hidden = true; over = 0; }
function panel(title, text, go, f) { setTimeout(() => { if (!over) return; $('ptitle').textContent = title; $('ptext').textContent = text; $('pgo').textContent = go; $('pgo').onclick = f; $('panel').hidden = false; document.exitPointerLock?.(); }, 1900); }
function lose() { if (G.mode === 'duel') panel('Beaten', 'Strike just as an attack reaches you to send it back.', 'Try again', () => start('duel', master)); else panel(`Wave ${wave}`, wave >= save.wave ? 'Your furthest yet.' : `Your best is wave ${save.wave}.`, 'Try again', () => start('siege')); }
G.onMaster = i => { if (over || G.mode !== 'duel') return; over = 1; save.master = Math.max(save.master, Math.min(i + 1, MASTERS.length)); keep(); G.feat('master' + (i === MASTERS.length - 1 ? 'all' : '')); const last = i === MASTERS.length - 1; G.say(last ? 'Master of all four' : 'Victory'); panel(last ? 'You mastered all four' : `${MASTERS[i].n} beaten`, last ? 'No one is left to teach you.' : `Next: ${MASTERS[i + 1].n}.`, last ? 'Duel again' : 'Next duel', () => start('duel', last ? 0 : i + 1)); };
export function stepModes(dt) {
  const n = foes.reduce((a, f) => a + (!f.dead && f.p.distanceTo(me.p) < 34 ? (f.rival ? 9 : 1) : 0), 0), h = clamp((n + (boss.on ? 9 : 0)) / 9); G.heat = Math.abs(G.heat - h) < .02 ? h : (G.heat || 0) + (h - (G.heat || 0)) * Math.min(1, dt * .8); if (G.heat < .15) G.heat = h ? G.heat : 0;
  if (!G.mode) return; if (!over && G.t > (me.safe || 0) && me.hp < 100) me.hp = Math.min(100, me.hp + dt * 5);
  if (G.mode === 'siege' && !over) { for (const f of foes) if (f.p.distanceTo(me.p) > 75) f.dead = true; if (!foes.length && !boss.on) { wait -= dt; if (wait < 0) { wave++; wait = 3; me.hp = Math.min(100, me.hp + 30); if (wave > save.wave) { save.wave = wave; keep(); } if (wave >= 10) G.feat('siege'); G.say(`Wave ${wave}`); sound('gong'); const n = Math.min(34, 5 + wave * 3); army(n, me.p, wave > 2 ? Math.min(6, wave / 2 | 0) : 0, wave > 1 ? Math.min(8, wave) : 0); if (wave % 5 === 0) summonBoss(me.p); } } }
}
