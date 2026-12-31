// Every page outside the ride: roads, garage, feats, settings, credits. Draws from the save, reports choices back.
import { LEVELS, SETTINGS, goalText, goalNow } from './levels.js';
import { PARTS, LOOKS, item, setupOf, BARS } from './gear.js';
import { save, store, starsOf, starCount, settingOpen, levelOpen, finished, owns, buy, wear, wipe, FEATS, nextLevel } from './progress.js';
import { drawArt } from './art.js';
export const $ = id => document.getElementById(id);
export const el = (tag, o = {}, ...kids) => { const e = document.createElement(tag); for (const k in o) k === 'class' ? e.className = o[k] : k.startsWith('on') ? e[k] = o[k] : k in e && !k.includes('-') ? e[k] = o[k] : e.setAttribute(k, o[k]); e.append(...kids.filter(x => x !== null && x !== undefined && x !== false)); return e; };
export const star = on => el('i', { class: on ? 's on' : 's' });
export const money = n => '$' + Math.round(n).toLocaleString();
export const far = m => save.set.units === 'mph' ? (m / 1609.34).toFixed(m < 16093 ? 2 : 1) + ' mi' : (m / 1000).toFixed(m < 1e4 ? 2 : 1) + ' km';
export const quick = v => Math.round(v * (save.set.units === 'mph' ? 2.23694 : 3.6)) + ' ' + (save.set.units === 'mph' ? 'mph' : 'km/h');
export const goalList = (box, level, state, fresh) => box.replaceChildren(...level.goals.map((g, i) => { const li = el('li', { class: (state[i] ? '' : 'no') + (fresh?.[i] ? ' new' : '') }, star(state[i]), goalText(g, save.set.units)); li.style.setProperty('--i', i); return li; }));
const PAGES = { roads: 'Roads', garage: 'Garage', feats: 'Feats', settings: 'Settings', credits: 'Credits' };

export function createUI(game) {
  let set = 'coast', slot = 'deck', pick = null, trail = [], asked = 0;
  const purse = () => { $('nstars').replaceChildren(star(1), ' ' + starCount()); $('ncash').textContent = money(save.cash); };
  const tabs = (box, list, cur, on) => box.replaceChildren(...list.map(([id, ...kids]) => el('button', { role: 'tab', 'aria-selected': id === cur, onclick: () => on(id) }, ...kids)));
  const menu = () => { const n = nextLevel(), left = finished(n.id); $('nextline').textContent = LEVELS.every(l => starsOf(l.id) === 3) ? 'Every star is yours. Pick any road and see how far it goes.' : `${left ? 'Stars still to win' : 'Next road'}: ${n.name}, ${SETTINGS.find(s => s.id === n.set).name.replace('The ', 'the ')}. ${starCount()} of ${LEVELS.length * 3} stars, ${money(save.cash)}.`; };
  const roads = () => {
    tabs($('sets'), SETTINGS.map(s => [s.id, s.name, el('small', {}, settingOpen(s.id) ? LEVELS.filter(l => l.set === s.id).reduce((n, l) => n + starsOf(l.id), 0) + '/12' : s.stars + ' stars')]), set, id => { set = id; roads(); $('roads').scrollTop = 0; });
    const S = SETTINGS.find(s => s.id === set), open = settingOpen(set); $('setline').textContent = open ? S.line : `Opens at ${S.stars} stars. You have ${starCount()}.`;
    $('cards').replaceChildren(...LEVELS.filter(l => l.set === set).map((l, i, all) => {
      const ok = levelOpen(l), have = save.stars[l.id] || [0, 0, 0], e = save.endless[l.id], b = save.best[l.id], goals = el('ol', { class: 'goals' }); goalList(goals, l, have);
      return el('article', { class: ok ? 'card' : 'card shut' }, el('img', { src: `l/${l.id}.jpg`, alt: '', loading: 'lazy', decoding: 'async' }), el('header', {}, el('h3', {}, l.name), el('span', {}, ...have.map(star))), el('div', {}, goals,
        el('small', {}, ok ? [far(l.road.length) + ' down', b && 'best ' + b.toLocaleString(), e && 'endless ' + far(e.dist)].filter(Boolean).join(', ') : open ? `Reach the bottom of ${all[i - 1].name} first` : `Opens at ${S.stars} stars`),
        ok && el('div', { class: 'row' }, el('button', { class: 'main', onclick: () => game.play(l, false) }, 'Ride'), el('button', { disabled: !finished(l.id), title: finished(l.id) ? '' : 'Reach the bottom first', onclick: () => game.play(l, true) }, 'Endless'))));
    }));
  };
  // ---------- garage
  const css = c => `rgb(${c.map(v => Math.round(255 * Math.min(1, v) ** (1 / 2.2))).join()})`, arts = {};
  const swatch = (k, it) => { if (k === 'grip' || k === 'art') { if (it.id === 'none' || it.id === 'clear') return `linear-gradient(${css([.50, .27, .11])},${css([.42, .21, .08])})`; return `url(${arts[it.id] ||= drawArt(it.id, 64, 192, '#17181a').toDataURL('image/jpeg', .8)})`; } if (it.neo) return 'linear-gradient(135deg,#e05bb0,#4fb8d8,#d8d060)'; if (!it.c) return 'linear-gradient(135deg,#ded8cc 50%,#3a3f42 50%)'; return css(it.c); };
  const state = (k, it) => owns(k, it.id) ? (save.gear[k] === it.id ? 'Riding' : 'Yours') : starCount() < (it.stars || 0) ? it.stars + ' stars' : money(it.price);
  const garage = () => {
    const SLOTS = [['deck', 'Deck'], ['trucks', 'Trucks'], ['wheels', 'Wheels'], ['shoes', 'Shoes']], k = pick?.k || slot, it = item(k, pick?.id || save.gear[slot]), gear = { ...save.gear, ...(pick ? { [pick.k]: pick.id } : {}) }, wearing = item('shoes', gear.shoes);
    tabs($('slots'), SLOTS, slot, id => { slot = id; pick = null; game.view(id); garage(); $('parts').scrollLeft = 0; });
    const shelf = $('parts').scrollLeft; $('parts').replaceChildren(...PARTS[slot].map(p => el('button', { class: (gear[slot] === p.id ? 'on ' : '') + (save.gear[slot] === p.id ? 'worn' : ''), 'aria-pressed': gear[slot] === p.id, onclick: () => choose(slot, p.id) }, p.name, el('small', {}, state(slot, p))))); $('parts').scrollLeft = shelf;
    $('pname').textContent = it.name; $('pline').textContent = it.line || (owns(k, it.id) ? LOOKS[k].name : `${LOOKS[k].name}. Only changes the look.`);
    const own = owns(k, it.id), shut = starCount() < (it.stars || 0), b = $('buy'); b.hidden = own; b.disabled = shut || save.cash < it.price; b.textContent = shut ? `${it.stars} stars` : `Buy ${money(it.price)}`; if (!own && !shut && b.disabled) $('pline').textContent += ` You need ${money(it.price - save.cash)} more.`;
    const A = setupOf(save.gear), B = setupOf(gear), c = v => Math.max(.04, Math.min(1, v)) * 100; $('bars').replaceChildren(...BARS.map(([n, f]) => { const a = c(f(A)), z = c(f(B)), lo = Math.min(a, z), i = el('i', {}, el('b')); i.firstChild.style.width = lo + '%'; if (Math.abs(a - z) > .5) { const u = el('u', { class: z < a ? 'less' : '' }); u.style.left = lo + '%'; u.style.width = Math.abs(a - z) + '%'; i.append(u); } return el('div', { role: 'img', 'aria-label': `${n} ${Math.round(z)} of 100` }, n, i); }));
    const list = Object.entries(LOOKS).filter(([q, L]) => L.for === slot && (q === 'dye' ? !wearing.bare && !wearing.metal && !['bunny'].includes(wearing.id) : q === 'skin' ? wearing.bare || wearing.id === 'flip' : true));
    $('looks').replaceChildren(...list.map(([q, L]) => el('div', {}, el('h4', {}, L.name + ': ' + item(q, gear[q]).name), el('div', { class: 'sw' + (q === 'art' || q === 'grip' ? ' art' : '') }, ...L.list.map(x => { const b = el('button', { class: (gear[q] === x.id ? 'on ' : '') + (owns(q, x.id) ? '' : 'shut'), 'aria-pressed': gear[q] === x.id, 'aria-label': x.name + (owns(q, x.id) ? '' : ', ' + money(x.price)), title: x.name, onclick: () => choose(q, x.id) }); b.style.background = swatch(q, x); b.style.backgroundSize = 'cover'; return b; })))));
    purse();
  };
  const choose = (k, id) => { if (owns(k, id)) { wear(k, id); pick = null; } else pick = { k, id }; game.view(k); game.dress({ ...save.gear, ...(pick ? { [k]: id } : {}) }); garage(); };
  $('buy').onclick = () => { if (pick && buy(pick.k, pick.id)) { pick = null; game.bought(); game.dress(save.gear); garage(); } };
  const feats = () => { const t = save.total; $('totals').replaceChildren(...[['Ridden', far(t.metres)], ['Rides', t.rides.toLocaleString()], ['Close passes', t.passes.toLocaleString()], ['Top speed', quick(t.top)], ['Longest slide', t.slide.toFixed(1) + ' s'], ['Falls', t.crashes.toLocaleString()], ['Earned', money(t.earned)]].map(([a, b]) => el('div', {}, el('dt', {}, a), el('dd', {}, b)))); $('featlist').replaceChildren(...FEATS.map(([id, n, line, cash]) => el('li', { class: save.feats[id] ? 'on' : '' }, el('b', {}, n), el('em', {}, save.feats[id] ? 'Done' : money(cash)), el('span', {}, line)))); };
  const settings = () => {
    const S = save.set, done = () => { store(); game.settings(); settings(); }, flip = (k, name, line) => el('label', {}, el('span', {}, name, line && el('small', {}, line)), el('button', { class: 'sw2', role: 'switch', 'aria-checked': S[k], 'aria-label': name, onclick: () => { S[k] = !S[k]; done(); } })), seg = (k, name, list, line) => el('div', {}, el('span', {}, name, line && el('small', {}, line)), el('div', { class: 'seg', role: 'radiogroup', 'aria-label': name }, ...list.map(([v, t]) => el('button', { role: 'radio', 'aria-checked': S[k] === v, onclick: () => { S[k] = v; done(); } }, t))));
    const range = el('label', {}, el('span', {}, 'Steering strength'), el('input', { type: 'range', id: 'sens', min: .5, max: 1.7, step: .05, value: S.sens, oninput: e => { S.sens = +e.target.value; store(); } }));
    $('opts').replaceChildren(flip('music', 'Music'), flip('sound', 'Sound'), seg('goofy', 'Stance', [[false, 'Regular'], [true, 'Goofy']], 'Which foot rides in front'), range, game.canTilt && flip('tilt', 'Tilt to steer', game.tiltNote || 'Lean the phone instead of dragging'), game.canBuzz && flip('buzz', 'Vibration'), seg('units', 'Speed in', [['mph', 'mph'], ['kmh', 'km/h']]), seg('picture', 'Picture', [['auto', 'Auto'], ['sharp', 'Sharp'], ['smooth', 'Smooth']], 'Auto keeps the ride smooth on this device'), flip('calm', 'Less camera shake')); $('perf').textContent = game.perf(); $('wipe').textContent = 'Reset progress'; asked = 0;
  };
  $('wipe').onclick = () => { if (!asked++) { $('wipe').textContent = 'Tap again to erase all stars, cash and parts'; return; } wipe(); game.dress(save.gear); $('wipe').textContent = 'Progress erased'; purse(); };
  $('replay').onclick = () => { save.taught = false; store(); $('replay').textContent = 'It starts on your next ride'; };
  const draw = { roads, garage: () => { pick = null; game.view(slot); garage(); }, feats, settings, credits: () => { if (!$('credits').childElementCount) $('credits').innerHTML = CREDITS; } };
  const all = ['load', 'menu', 'paused', 'over', ...Object.keys(PAGES)];
  const api = {
    page: 'load',
    show(p) { if (api.page === 'garage' && p !== 'garage') { game.view(null); if (pick) { pick = null; game.dress(save.gear); } } api.page = p; for (const a of all) $(a).hidden = a !== p; const sub = p in PAGES; $('bar').hidden = !sub; if (sub) { $('where').textContent = PAGES[p]; purse(); draw[p]?.(); $(p).scrollTop = 0; } if (p === 'menu') menu(); if (p === 'menu' || !p || p === 'load') trail = []; $('hud').hidden = !(p === null || p === 'paused'); document.body.classList.toggle('riding', p === null); },
    go(p) { trail.push(api.page); if (p === 'roads') set = game.level?.set && settingOpen(game.level.set) ? game.level.set : nextLevel().set; api.show(p); }, back() { api.show(trail.pop() || 'menu'); }
  };
  document.addEventListener('click', e => { const p = e.target.closest?.('[data-go]')?.dataset.go; if (p) api.go(p); }); $('back').onclick = () => api.back();
  return api;
}
const A = (u, t) => `<a href="${u}" target="_blank" rel="noopener">${t}</a>`;
const CREDITS = `<h3>Music</h3><p>“The Bright Lights of Summer” by ${A('https://opengameart.org/content/nihilore-collection-2', 'Nihilore')}, ${A('https://creativecommons.org/licenses/by/3.0/', 'CC BY 3.0')}, shortened and looped.</p>
<h3>Sound</h3><p>Recordings from ${A('https://freesound.org', 'Freesound')}, all given to the public domain (CC0).</p>
<h3>Scenery and skies</h3><p>Road, rock, bark and ground photographs, plants, props and skies from ${A('https://polyhaven.com', 'Poly Haven')} (CC0).</p>
<h3>Models</h3><p>Shoes, cars, feet and boulders adapted from scans and models shared on ${A('https://www.blenderkit.com', 'BlenderKit')}, with every maker’s mark removed. The slippers are by REAL SCANS, the flip-flop by Eli Rabinovich, the feet by Matteo Pascale and the saloon car by Pierre-Louis Baril. The boards, trucks, wheels and artwork were made for this game.</p>
<h3>Software</h3><p>Drawn with ${A('https://threejs.org', 'three.js')} (MIT licence). Lettering is ${A('https://overpassfont.org', 'Overpass')} (SIL Open Font Licence).</p>
<h3>Privacy</h3><p>Your progress is kept only on this device. The game has no accounts, no ads and no tracking, and sends nothing about you anywhere.</p><p>Ride real roads with a helmet, and never in traffic.</p>`;
