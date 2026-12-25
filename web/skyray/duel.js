// The rules of a duel. No graphics and no waiting here, so whole duels can be played by a test script.
import { ROSTER, edge } from './roster.js';
const grow = l => 1 + .08 * (l - 1);
export const maxHp = (id, l) => Math.round(ROSTER[id].hp * grow(l)), xpFor = l => 18 + 9 * l, CAP = 50;
export function fighter(id, lvl, hp = null, bulk = 1) { const max = Math.round(maxHp(id, lvl) * bulk); return { id, ...ROSTER[id], lvl, max, hp: hp ?? max, spirit: 0, rally: 0, weak: 0, guard: 0, rest: 0 }; }
export const TAP = { perfect: 1.3, good: 1.12, miss: .92 }, BLOCK = { perfect: .35, good: .65, miss: 1 };
export const bulkOf = guard => guard ? 1.6 : 1.2;       // wild creatures last a little longer than yours
export class Duel {
  constructor(team, foe, rnd = Math.random) { this.team = team; this.foe = foe; this.rnd = rnd; this.at = team.findIndex(f => f.hp > 0); this.turn = 0; }
  get me() { return this.team[this.at]; }
  get lost() { return this.team.every(f => f.hp <= 0); }
  can(f, i) { const m = f.moves[i]; return m.kind === 'last' ? f.spirit >= 100 : m.kind === 'trick' ? f.rest <= 0 : true; }
  // Who goes first. A quick strike beats a slower move; otherwise the faster creature leads.
  first(mine, theirs) { const p = m => m?.kind === 'strike' ? 1 : 0, a = p(mine), b = p(theirs); return a !== b ? a > b : this.me.spd * grow(this.me.lvl) >= this.foe.spd * grow(this.foe.lvl); }
  damage(a, d, m, tap = 'good', block = 'miss') { const v = m.elem ? edge(m.elem, d.elem) : 1, sure = .94 + .12 * this.rnd(); return Math.max(1, Math.round(.42 * m.pow * (a.atk / d.def) * grow(a.lvl) * v * sure * TAP[tap] * BLOCK[block] * (a.rally > 0 ? 1.4 : 1) * (a.weak > 0 ? .7 : 1) * (d.guard > 0 ? .5 : 1))); }
  // Uses a move. Returns what happened.
  use(a, d, i, tap, block) {
    const m = a.moves[i], out = { move: m, dmg: 0, heal: 0, edge: m.elem && m.pow ? edge(m.elem, d.elem) : 1 };
    if (m.kind === 'last') a.spirit = 0; if (m.kind === 'trick') a.rest = 3;
    if (m.pow) { out.dmg = Math.min(d.hp, this.damage(a, d, m, tap, block)); d.hp -= out.dmg; if (d.guard > 0) d.guard--; if (m.kind !== 'last') a.spirit = Math.min(100, a.spirit + (m.kind === 'strike' ? 30 : 16) + (tap === 'perfect' ? 10 : 0)); if (block === 'perfect') d.spirit = Math.min(100, d.spirit + 12); }
    else a.spirit = Math.min(100, a.spirit + 14);
    if (m.fx === 'heal') out.heal = Math.min(a.max - a.hp, Math.round(a.max * .34)); if (m.fx === 'leech') out.heal = Math.min(a.max - a.hp, Math.round(out.dmg * .9));
    a.hp += out.heal; if (m.fx === 'guard') a.guard = 2; if (m.fx === 'rally') a.rally = 4; if (m.fx === 'weaken') d.weak = 4; return out;
  }
  end() { this.turn++; for (const f of [this.me, this.foe]) { f.rally = Math.max(0, f.rally - 1); f.weak = Math.max(0, f.weak - 1); f.rest = Math.max(0, f.rest - 1); } }
  // What the wild creature does
  think() {
    const f = this.foe, d = this.me, r = this.rnd; if (this.can(f, 3) && r() < .8) return 3;
    const t = f.moves[2]; if (this.can(f, 2)) { if (t.fx === 'heal' || t.fx === 'leech' ? f.hp < f.max * .55 && r() < .6 : r() < .26) return 2; }
    const v = edge(f.elem, d.elem); return r() < (v > 1 ? .85 : v < 1 ? .25 : .6) ? 1 : 0;
  }
}
export const reward = foe => 16 + foe.lvl * 9;   // about a level for the one who fought, less for the rest
export function gain(c, xp) { let up = 0; c.xp = (c.xp || 0) + xp; while (c.lvl < CAP && c.xp >= xpFor(c.lvl)) { c.xp -= xpFor(c.lvl); c.lvl++; up++; } return up; }
export const foeLevel = (owned, guard) => Math.min(CAP, 3 + Math.round((owned - 1) * 1.05) + (guard ? 2 : 0));
