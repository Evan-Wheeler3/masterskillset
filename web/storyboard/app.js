import { $, S, h, icon, saveP, projects, fresh, frames, shut, toast } from './core.js';
import { board, add, halt, renderAll } from './board.js';
import { editing, close, keys } from './editor.js';
import { setLibrary } from './catalog.js';
import { play, exportBox, scriptBox, castBox, filmBox, creditBox } from './out.js';
import * as store from './store.js';
import { sample } from './sample.js';

for (const b of document.querySelectorAll('[data-i]')) b.prepend(icon(b.dataset.i));
$('pname').onchange = e => { S.P.name = e.target.value.trim() || 'Untitled film'; e.target.value = S.P.name; saveP(); };
$('bnew').onclick = () => add(frames().at(-1)?.scene || ''); $('bscript').onclick = scriptBox; $('bcast').onclick = castBox; $('bfilms').onclick = filmBox; $('bplay').onclick = () => play(); $('bexport').onclick = exportBox; $('credits').onclick = creditBox;
$('vsketch').onclick = () => { S.view = 'sketch'; halt(); board(); }; $('v3d').onclick = () => { S.view = '3d'; board(); renderAll(); };
$('sheet').addEventListener('pointerdown', e => e.target === $('sheet') && shut());
addEventListener('pointerdown', e => { if (!$('pop').hidden && !$('pop').contains(e.target)) $('pop').hidden = true; }, true);
addEventListener('keydown', e => { if (e.key === 'Escape') { if (!$('pop').hidden) return void ($('pop').hidden = true); if (!$('sheet').hidden) return shut(); } keys(e); });
addEventListener('scroll', () => { $('pop').hidden = true; }, { passive: true });

store.status(t => { $('state').textContent = t; });
const [db, rows] = await Promise.all([store.all(), fetch('build/lib.json').then(r => { if (!r.ok) throw Error(r.status); return r.json(); }).catch(e => { console.error('library', e); return []; })]);
S.db = db; setLibrary(rows); if (!rows.length) toast('The 3D library did not load. You can still draw; reload to try again.');
$('names').append(...'horizon,man,woman,boy,girl,crowd,car,police car,truck,tree,forest,house,road,river,grass,water,mountains,table,chair,sofa,bed,door,window,lamp,dog,horse,gun,sun,sunset,moon,rain,fog'.split(',').map(n => h('option', { value: n })));
const old = db.get('p_demo'); if (!old || old.updated === 1 && !old.v) { const s = sample(); store.put('p_demo', s.project, { sync: false }); s.frames.forEach(f => { const o = db.get('f_' + f.id); if (!o || o.updated < 3) store.put('f_' + f.id, f, { sync: false }); }); } // refresh the sample unless it was changed
S.P = projects()[0] || fresh(); board(); document.body.classList.add('ready');
store.connect(() => { const again = () => { S.P = projects().find(p => p.id === S.P.id) || projects()[0]; board(); if (S.view === '3d') renderAll(); }; if (editing() || !$('sheet').hidden) return toast('Newer work from another device is ready.', 'Load', () => { shut(); if (editing()) close(); again(); }); S.P = projects()[0] || S.P; board(); });
