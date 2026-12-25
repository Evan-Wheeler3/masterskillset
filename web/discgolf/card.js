// Scorecards, results and the stats kept on this phone.
import { PARS, called, over, total } from './round.js';
import { SHIRTS } from './people.js';

const el = (tag, o = {}, ...kids) => { const e = Object.assign(document.createElement(tag), o); e.append(...kids); return e; };
export { el };
export const color = p => SHIRTS[p.look.shirt][0], dot = p => { const i = el('i', { className: 'dot' }); i.style.setProperty('--c', color(p)); return i; };
const mark = (n, par) => el('i', { className: n <= par - 2 ? 'u2' : n === par - 1 ? 'u1' : n === par + 1 ? 'o1' : n >= par + 2 ? 'o2' : '', textContent: n });
// One table for each nine, so it fits a phone
export function tables(S) {
  const parts = S.list.length > 9 ? [[0, 9], [9, 18]] : [[0, S.list.length]]; return parts.map(([a, b]) => {
    const at = S.list.slice(a, b), now = i => i + a === S.k && S.phase === 'play' ? 'now' : '', sum = id => at.reduce((s, _, i) => s + (S.cards[id]?.[i + a]?.n || 0), 0), t = el('table');
    t.append(el('thead', {}, el('tr', {}, el('th', { textContent: 'Hole' }), ...at.map((h, i) => el('th', { textContent: h, className: now(i) })), el('th', { textContent: 'Total' })), el('tr', {}, el('th', { textContent: 'Par' }), ...at.map((h, i) => el('th', { textContent: PARS[h - 1], className: now(i) })), el('th', { textContent: at.reduce((s, h) => s + PARS[h - 1], 0) }))),
      el('tbody', {}, ...S.players.map(p => { return el('tr', {}, el('th', { textContent: p.name }), ...at.map((h, i) => { const c = S.cards[p.id]?.[i + a]; return el('td', { className: now(i) }, c ? mark(c.n, PARS[h - 1]) : ''); }), el('td', { textContent: sum(p.id) || '' })); })));
    return el('div', { className: 'card' }, t);
  });
}
export const ranked = S => [...S.players].map(p => ({ p, ...total(S, p.id) })).filter(r => r.holes).sort((a, b) => !!a.p.gone - !!b.p.gone || a.over - b.over).map((r, i, all) => ({ ...r, rank: all.findIndex(q => q.over === r.over) + 1 }));
// After a hole: what each player made on it. After the round: the final order
export function results(S) {
  const end = S.phase === 'done', par = PARS[S.list[S.k] - 1], rows = ranked(S); return rows.map(r => { const c = S.cards[r.p.id]?.[S.k]; return el('li', { className: end && r.rank === 1 && rows.length > 1 ? 'won' : '' }, dot(r.p), el('span', { textContent: end && rows.length > 1 ? `${r.rank}. ${r.p.name}` : r.p.name }), el('small', { textContent: end ? `${r.n} throws` : c ? `${called(c, par)} (${c.n})` : '' }), el('b', { textContent: over(r.over) })); });
}
const count = (S, id) => { const o = { eagle: 0, birdie: 0, par: 0, bogey: 0, ace: 0, long: 0, pen: 0, c1: 0, made: 0 }; (S.cards[id] || []).forEach((c, i) => { if (!c || c.missed) return; const d = c.n - PARS[S.list[i] - 1]; if (c.one) o.ace++; if (d < -1) o.eagle++; else if (d === -1) o.birdie++; else if (!d) o.par++; else o.bogey++; if (!c.up) o.long = Math.max(o.long, c.long); o.pen += c.pen; o.c1 += c.putts; o.made += c.putts > 0 && !c.up; }); return o; };
const fact = (k, v) => el('div', {}, el('b', { textContent: v }), k), feet = m => m ? `${Math.round(m * 3.28084)} ft` : '\u2013', part = (a, b) => b ? `${Math.round(a / b * 100)}%` : '\u2013';
export function facts(S, id) { const o = count(S, id); return el('div', { className: 'facts' }, fact('Birdies or better', o.birdie + o.eagle), fact('Pars', o.par), fact('Bogeys or worse', o.bogey), fact('Putts made inside 33 ft', part(o.made, o.c1)), fact('Longest throw in', feet(o.long)), fact('Penalties', o.pen)); }
export const share = (S, id) => { const rows = ranked(S), t = total(S, id), what = { all: '18 holes', front: 'Front 9', back: 'Back 9', one: `Hole ${S.list[0]}` }[S.opts.list], squares = S.list.map((h, i) => { const c = S.cards[id]?.[i], d = c ? c.n - PARS[h - 1] : 9; return c?.one ? '⭐' : d < 0 ? '🟦' : !d ? '🟩' : d === 1 ? '🟧' : '🟥'; }); return `Crockett Disc Golf, ${what}\n${rows.length > 1 ? rows.map(r => `${r.rank}. ${r.p.name} ${over(r.over)}`).join('\n') : `${t.n} throws, ${over(t.over)}`}\n${squares.slice(0, 9).join('')}${squares.length > 9 ? `\n${squares.slice(9).join('')}` : ''}`; };

// Stats. log: finished rounds, newest first
export function record(save, S, id) {
  const t = total(S, id), o = count(S, id), rows = ranked(S), me = rows.find(r => r.p.id === id); if (!me || t.holes < S.list.length) return; (save.log ||= []).unshift({ at: Date.now(), list: S.opts.list, hole: S.list[0], n: t.n, over: t.over, rank: me.rank, of: rows.length }); save.log.length = Math.min(save.log.length, 60);
  const a = save.all ||= { rounds: 0, wins: 0, holes: 0 }; if (S.opts.list !== 'one') { a.rounds++; if (rows.length > 1 && me.rank === 1) a.wins++; } a.holes += t.holes; for (const k in o) a[k] = k === 'long' ? Math.max(a.long || 0, o.long) : (a[k] || 0) + o[k];
  save.best ||= {}; S.list.forEach((h, i) => { const c = S.cards[id][i]; if (c && !c.up && (!save.best[h] || c.n < save.best[h])) save.best[h] = c.n; });
}
export function stats(save) {
  const a = save.all; if (!a) return [el('div', { className: 'box' }, el('p', { textContent: 'Finish a round and your stats show up here.' }))]; const best = l => { const r = (save.log || []).filter(r => r.list === l).sort((x, y) => x.over - y.over)[0]; return r ? over(r.over) : '\u2013'; }, box = (t, ...k) => el('div', { className: 'box' }, el('h3', { textContent: t }), ...k), hs = Object.entries(save.best || {}), name = r => ({ all: '18 holes', front: 'Front 9', back: 'Back 9' })[r.list] || `Hole ${r.hole}`;
  return [box('Best rounds', el('div', { className: 'facts' }, fact('18 holes', best('all')), fact('Front 9', best('front')), fact('Back 9', best('back')))), box('All time', el('div', { className: 'facts' }, fact('Rounds', a.rounds), fact('Wins', a.wins), fact('Holes', a.holes), fact('Aces', a.ace), fact('Birdies or better', a.birdie + a.eagle), fact('Putts made inside 33 ft', part(a.made, a.c1)), fact('Longest throw in', feet(a.long)), fact('Pars', a.par), fact('Penalties', a.pen))),
    box(`Best on each hole${hs.length === 18 ? ` (${over(hs.reduce((s, [h, n]) => s + n - PARS[h - 1], 0))})` : ''}`, el('div', { className: 'card' }, ...[[0, 9], [9, 18]].map(([x, y]) => el('table', {}, el('tr', {}, el('th', { textContent: 'Hole' }), ...PARS.slice(x, y).map((_, i) => el('th', { textContent: x + i + 1 }))), el('tr', {}, el('th', { textContent: 'Best' }), ...PARS.slice(x, y).map((p, i) => el('td', {}, save.best?.[x + i + 1] ? mark(save.best[x + i + 1], p) : '')))))),),
    box('Recent rounds', el('ul', { className: 'people' }, ...(save.log || []).slice(0, 12).map(r => el('li', {}, el('span', { textContent: `${name(r)}, ${over(r.over)}` }), el('small', { textContent: `${r.of > 1 ? `${r.rank} of ${r.of}. ` : ''}${new Date(r.at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}` })))))];
}
