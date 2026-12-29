// The first steps: a short list that shows a new pilot around, one thing at a time. No drawing here.
import { load } from './gather.js';
const found = s => Object.values(s.log).flatMap(o => Object.values(o)).reduce((n, l) => n + Object.keys(l).length, 0), pieces = s => Math.max(0, ...s.bases.map(b => b.p.length));
export const GUIDE = [
  { text: () => 'Land on a world', help: 'Fly down slowly, then press the land button close to the ground.', done: s => Object.values(s.landed).some(l => l.length), pay: 100 },
  { text: () => 'Get out of your ship', help: 'You can leave the ship on any world you can land on.', done: s => !!s.walked, pay: 50 },
  { text: s => `Scan three things (${Math.min(3, found(s))} of 3)`, help: 'Look at a plant, a rock or an animal and scan it. New finds pay.', done: s => found(s) >= 3, pay: 150 },
  { text: s => `Gather 20 materials (${Math.min(20, load(s.mats))} of 20)`, help: 'Hold the gather button on trees and rocks.', done: s => load(s.mats) >= 20 || pieces(s) > 0, pay: 100 },
  { text: () => 'Buy or sell something', help: 'The yellow marker leads to a trading post. Land there, or walk up to the counter.', done: s => !!s.traded || Object.keys(s.market).length > 0 || s.own.length > 0 || Object.keys(s.suit).length > 0, pay: 200 },
  { text: s => `Build a small base (${Math.min(6, pieces(s))} of 6 pieces)`, help: 'Put down a base marker, then a few floors and walls.', done: s => pieces(s) >= 6, pay: 400 },
  { text: () => 'Follow the signal', help: 'Something is humming. The orange marker shows where.', done: s => (s.tale?.read || 0) > 0, pay: 300, tale: true },
];
// how far along a save is. Someone who already played is not shown around
export const begin = s => { if (s.guide === undefined) s.guide = Object.keys(s.landed).length || s.bases.length || s.tale ? GUIDE.length : 0; };
export const now = s => GUIDE[s.guide];
