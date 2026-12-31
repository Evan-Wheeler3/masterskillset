// Conversations written as plain text, so a story can be read, edited and checked like a script.
//   == start                          a scene
//   Mara: You came back. [glad]       who speaks, the line, and a mood for the face or voice
//   The door creaks.                  no name: the narrator
//   ~ coins + 3   ~ met = yes         remember something
//   * Stay a while -> stay            a choice, and where it leads
//   * Pay her {coins >= 5} -> paid    only offered when it is true
//   -> later                          go on there.   -> END finishes
// const s = story(text, { coins: 0 }); s.next() gives { who, text, mood }, { choices: ['...'] } or null; after choices: s.pick(0)
const LINE = /^([\p{Lu}][\p{L}\d .'-]{0,23}): (.+)$/u, TEST = /^(!?)(\w+)(?:\s*(>=|<=|!=|=|>|<)\s*(\w+))?$/, val = v => v === 'yes' ? true : v === 'no' ? false : /^-?\d+$/.test(v) ? +v : v;
export function parse(text) {
  const scenes = {}, wrong = []; let now = null, first = null; text.split('\n').forEach((raw, i) => { const l = raw.trim(), bad = m => wrong.push(`line ${i + 1}: ${m}: ${l}`); let m; if (!l || l.startsWith('//')) return;
    if (m = l.match(/^==\s*([\w-]+)$/)) { if (scenes[m[1]]) bad('this scene exists already'); now = scenes[m[1]] = []; first ||= m[1]; return; } if (!now) return bad('nothing comes before the first == scene');
    if (m = l.match(/^\*\s*(.+?)\s*(?:\{(.+?)\})?\s*->\s*([\w-]+)$/)) { if (m[2] && !TEST.test(m[2].trim())) bad('cannot read the condition'); let c = now.at(-1); if (!c?.choices) now.push(c = { choices: [], line: i + 1 }); c.choices.push({ text: m[1], when: m[2]?.trim(), to: m[3] }); }
    else if (l[0] === '*') bad('a choice needs -> and a scene'); else if (m = l.match(/^->\s*([\w-]+)$/)) now.push({ to: m[1], line: i + 1 }); else if (m = l.match(/^~\s*(\w+)\s*([=+-])\s*(\w+)$/)) now.push({ set: m[1], op: m[2], value: val(m[3]) }); else if (l[0] === '~') bad('cannot read this');
    else { const mood = l.match(/\s*\[([\w-]+)\]$/), t = mood ? l.slice(0, mood.index) : l; m = t.match(LINE); now.push({ who: m?.[1] || null, text: m?.[2] || t, mood: mood?.[1] || null, line: i + 1 }); } }); return { scenes, first, wrong };
}
const ok = (w, mem) => { if (!w) return true; const [, not, k, op, v] = w.match(TEST), a = mem[k] ?? 0, b = val(v ?? ''); const r = !op ? !!a : op === '=' ? a === b : op === '!=' ? a !== b : op === '>' ? a > b : op === '<' ? a < b : op === '>=' ? a >= b : a <= b; return not ? !r : r; };
export function story(text, memory = {}) {
  const { scenes, first, wrong } = parse(text); if (wrong.length) throw new Error(wrong[0]); let at = first, i = 0, open = null; const mem = { ...memory }, go = to => { at = to; i = 0; open = null; };
  return { memory: mem, get scene() { return at; }, go, pick(n) { if (!open?.[n]) throw new Error('no such choice'); go(open[n].to); }, next() { for (let guard = 0; guard < 1000; guard++) { if (open) return { choices: open.map(c => c.text) }; if (at === 'END' || !scenes[at] || i >= scenes[at].length) return null; const s = scenes[at][i++]; if (s.set) mem[s.set] = s.op === '=' ? s.value : (mem[s.set] || 0) + (s.op === '+' ? 1 : -1) * s.value; else if (s.to) go(s.to); else if (s.choices) { const l = s.choices.filter(c => ok(c.when, mem)); if (l.length) open = l; } else return { who: s.who, text: s.text, mood: s.mood }; } throw new Error(`the story goes round in circles at ${at}`); } };
}
// What a proofreader would find: broken links, scenes nobody can reach, choices that can all be hidden, lines too long to read
// called: scenes the game starts itself with go() are fine
export function proof(text, { max = 110, called = false } = {}) {
  const { scenes, first, wrong } = parse(text), out = [...wrong], seen = new Set(), todo = called ? Object.keys(scenes) : [first]; if (!first) return ['there is no scene']; while (todo.length) { const s = todo.pop(); if (seen.has(s) || !scenes[s]) continue; seen.add(s); for (const l of scenes[s]) for (const to of l.to ? [l.to] : (l.choices || []).map(c => c.to)) if (scenes[to]) todo.push(to); else if (to !== 'END') out.push(`line ${l.line}: there is no scene called ${to}`); }
  for (const [n, list] of Object.entries(scenes)) { if (!called && !seen.has(n)) out.push(`scene ${n} can never be reached`); if (!list.length) out.push(`scene ${n} is empty`); list.forEach((l, i) => { if (l.text?.length > max) out.push(`line ${l.line}: ${l.text.length} characters, over ${max}: split it`); if (l.choices?.every(c => c.when) && i === list.length - 1) out.push(`line ${l.line}: every choice has a condition, so the story can stop here`); if (l.choices?.length > 4) out.push(`line ${l.line}: over 4 choices do not fit a phone`); }); } return out;
}
