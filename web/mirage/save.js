// What you own and have done, kept in this browser.
import { stock } from './rifle.js';
import { starter } from './ghillie.js';
const KEY = 'mirage.1';
const fresh = () => ({ money: 350, own: ['scope.pu', 'hood.none', 'barrel.std', 'muzzle.none', 'under.none', 'stock.std', 'mag.five', 'ammo.ball', 'wrap.none', 'wrap.cloth'], fibres: ['none', 'jute'], rifle: stock(), suit: starter(), best: {}, opt: { level: 'normal', aid: 'full', sens: 1, vol: .9, invert: false, cine: true, release: true, assist: true } });
export function load() { const f = fresh(); try { const s = JSON.parse(localStorage.getItem(KEY)); if (s) return { ...f, ...s, rifle: { ...f.rifle, ...s.rifle }, suit: { ...f.suit, ...s.suit }, opt: { ...f.opt, ...s.opt } }; } catch {} return f; }
export function save(d) { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch {} }
