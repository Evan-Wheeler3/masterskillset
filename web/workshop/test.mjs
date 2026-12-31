import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { RULES, Street } from './rules.js';
import { proof, story } from '../kit/v1/story.js';
const words = readFileSync(new URL('./words.story.txt', import.meta.url), 'utf8'); assert.deepEqual(proof(words, { called: true }), [], 'the words read well');
const s = new Street(), did = []; for (let t = 0; t < 60 && !s.done; t += 1 / 60) did.push(...s.step(1 / 60, { x: 1 })); assert.ok(s.done, 'walking down the street lights every lamp'); assert.equal(did.filter(d => 'lit' in d).length, RULES.lamps); assert.equal(did.filter(d => d.done).length, 1);
const idle = new Street(); for (let i = 0; i < 600; i++) idle.step(1 / 60, {}); assert.equal(idle.count, 0, 'nothing happens by itself'); const out = new Street(); for (let i = 0; i < 6000; i++) out.step(1 / 60, { x: -1, y: -1 }); assert.ok(Math.abs(out.me.x) <= out.end && out.me.z <= RULES.wide, 'nobody leaves the street');
const w = story(words); w.go('finish'); w.next(); assert.equal(w.next().choices.length, 2); w.pick(0); w.next(); assert.equal(w.memory.danced, true); console.log('The Lamplighter: all good');
