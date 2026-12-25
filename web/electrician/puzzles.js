// The repair jobs. Each returns its picture, how to handle taps, and whether the circuit is sound.
// api: { live, shock(), noise(), redraw(), say(text) }
const pick = a => a[Math.floor(Math.random() * a.length)], shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1));[a[i], a[j]] = [a[j], a[i]]; } return a; };
const screw = (x, y, c, r = 11) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" stroke="#2c1c30" stroke-width="2.5"/><path d="M${x - r * .6} ${y - r * .3}L${x + r * .6} ${y + r * .3}" stroke="#2c1c30" stroke-width="3" stroke-linecap="round"/>`;
const plate = '<rect x="6" y="6" width="348" height="268" rx="14" fill="#574a70"/><rect x="12" y="12" width="336" height="256" rx="10" fill="#6b5d86"/>';

function wiringJob(api) {
  const kinds = { hot: ['#241a2c', '#c78a2c', 'Black to brass'], neutral: ['#fbf4e4', '#c9d3dc', 'White to silver'], ground: ['#4f9a48', '#4f9a48', 'Green to green'] };
  const wires = shuffle(['hot', 'hot', 'neutral', 'neutral', 'ground']).map((k, i) => ({ k, y: 46 + i * 47, to: -1 })), term = shuffle(['hot', 'hot', 'neutral', 'neutral', 'ground']).map((k, i) => ({ k, y: 46 + i * 47 }));
  let drag = null, sel = -1; const pt = (e, s) => { const m = s.getScreenCTM().inverse(); return new DOMPoint(e.clientX, e.clientY).matrixTransform(m); };
  const path = (w, x, y) => `M14 ${w.y}C${90 + (x - 90) * .5} ${w.y} ${x - 90} ${y} ${x} ${y}`;
  return {
    title: 'Rewire the outlet', hint: 'Drag each wire to its screw. Black goes to brass, white to silver, green to green.',
    svg: () => plate + `<rect x="236" y="20" width="98" height="240" rx="12" fill="#fff0d8" stroke="#2c1c30" stroke-width="3"/>` + [92, 188].map(y => `<rect x="288" y="${y - 24}" width="6" height="22" rx="2" fill="#2c1c30"/><rect x="310" y="${y - 21}" width="6" height="17" rx="2" fill="#2c1c30"/><circle cx="302" cy="${y + 12}" r="6" fill="#2c1c30"/>`).join('') +
      term.map(t => screw(248, t.y, kinds[t.k][1])).join('') + wires.map((w, i) => { const x = drag && drag.i === i ? drag.x : w.to >= 0 ? 244 : 96 + (i % 2) * 14, y = drag && drag.i === i ? drag.y : w.to >= 0 ? term[w.to].y : w.y, d = path(w, x, y); return `<g data-w="${i}" style="cursor:grab"><path d="${d}" fill="none" stroke="transparent" stroke-width="38"/><path d="${d}" fill="none" stroke="#1a0f20" stroke-width="15" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${kinds[w.k][0]}" stroke-width="10" stroke-linecap="round"/><path d="M${x} ${y}h11" stroke="#e08a4a" stroke-width="6" stroke-linecap="round"/></g>`; }).join(''),
    down(e, s) { const g = e.target.closest('[data-w]'); if (!g) return; if (api.live) return api.shock(); const p = pt(e, s); drag = { i: +g.dataset.w, x: p.x, y: p.y }; wires[drag.i].to = -1; api.redraw(); },
    move(e, s) { if (!drag) return; const p = pt(e, s); drag.x = clamp(p.x, 20, 340); drag.y = clamp(p.y, 16, 264); api.redraw(); },
    up() { if (!drag) return; const j = term.findIndex(t => Math.hypot(t.y - drag.y, 248 - drag.x) < 34); if (j >= 0) { wires.forEach(w => { if (w.to === j) w.to = -1; }); wires[drag.i].to = j; Snd.click(); } drag = null; api.redraw(); if (wires.every(w => w.to >= 0)) api.say('All five are on. Switch the circuit back on to test it.'); },
    sound: () => wires.every(w => w.to >= 0 && term[w.to].k === w.k), why: () => wires.some(w => w.to < 0) ? 'A wire is still loose.' : 'Two wires are swapped. Check the colours.',
    solve() { const used = new Set(); wires.forEach(w => { w.to = term.findIndex((t, j) => t.k === w.k && !used.has(j)); used.add(w.to); }); }
  };
}

function fuseJob(api) {
  const pool = [['Television', 180], ['Fan heater', 1440], ['Floor lamp', 60], ['Record player', 90], ['Kettle', 1200], ['Vacuum', 960], ['Radio', 30], ['Iron', 1080]]; let load, sum;
  do { load = shuffle(pool).slice(0, 3); sum = load.reduce((a, b) => a + b[1], 0); } while (sum < 700 || sum > 3300 || [5, 10, 15, 20, 30].some(f => Math.abs(sum / 120 - f) < .7));
  const amps = [5, 10, 15, 20, 30], right = amps.find(a => a >= sum / 120); let inn = 'blown'; const col = { 5: '#8a6fb0', 10: '#c2483c', 15: '#4f86b8', 20: '#e8b23a', 30: '#4f9a48' };
  const fuse = (x, y, a, bad) => `<rect x="${x - 25}" y="${y - 12}" width="12" height="24" rx="3" fill="#c9d3dc" stroke="#2c1c30" stroke-width="2"/><rect x="${x + 13}" y="${y - 12}" width="12" height="24" rx="3" fill="#c9d3dc" stroke="#2c1c30" stroke-width="2"/><rect x="${x - 14}" y="${y - 10}" width="28" height="20" fill="${bad ? '#3a2c34' : col[a]}" stroke="#2c1c30" stroke-width="2"/><text x="${x}" y="${y + 5}" text-anchor="middle" font-size="14" font-weight="800" fill="#fff">${bad ? '×' : a}</text>`;
  return {
    title: 'Replace the fuse', hint: 'Amps are watts divided by 120 volts. Fit the smallest fuse that can carry the total.',
    svg: () => plate + load.map(([n, w], i) => `<text x="28" y="${44 + i * 25}" font-size="17" fill="#fff0d8">${n}</text><text x="190" y="${44 + i * 25}" text-anchor="end" font-size="17" font-weight="800" fill="#fff0d8">${w} W</text>`).join('') + `<path d="M28 106H190" stroke="#fff0d8" stroke-width="2"/><text x="28" y="130" font-size="17" fill="#fff0d8">Total</text><text x="190" y="130" text-anchor="end" font-size="17" font-weight="800" fill="#ffd66b">${sum} W</text>
      <rect x="216" y="28" width="116" height="112" rx="10" fill="#2c1c30"/><rect x="232" y="68" width="16" height="32" rx="3" fill="#c78a2c"/><rect x="300" y="68" width="16" height="32" rx="3" fill="#c78a2c"/><g data-in="1" style="cursor:pointer"><rect x="222" y="54" width="104" height="60" fill="transparent"/>${inn ? fuse(274, 84, inn, inn === 'blown') : '<text x="274" y="89" text-anchor="middle" font-size="14" fill="#b9a6cc">empty</text>'}</g>` +
      amps.map((a, i) => `<g data-f="${a}" style="cursor:pointer"><rect x="${18 + i * 66}" y="168" width="60" height="84" rx="9" fill="#fff0d8" stroke="#2c1c30" stroke-width="2.5"/>${inn === a ? '' : fuse(48 + i * 66, 198, a)}<text x="${48 + i * 66}" y="238" text-anchor="middle" font-size="15" font-weight="800" fill="#2c1c30">${a} A</text></g>`).join(''),
    down(e) { const f = e.target.closest('[data-f]'), i = e.target.closest('[data-in]'); if (!f && !i) return; if (api.live) return api.shock(); if (i) { inn = null; Snd.click(); } else if (inn) { api.say('Pull the old fuse out first: tap it.'); } else { inn = +f.dataset.f; Snd.click(); api.say('Fitted. Switch the circuit back on to test it.'); } api.redraw(); },
    sound: () => inn === right, why: () => { if (!inn) return 'There is no fuse in the holder.'; if (inn === 'blown') return 'That is still the blown fuse.'; const small = inn < sum / 120, b = inn; if (small) inn = 'blown'; return small ? `Pop. ${b} A is too small for ${(sum / 120).toFixed(1)} A.` : `${b} A is too big. The wires would burn before it blew.`; },
    solve() { inn = right; }
  };
}

function routeJob(api) {
  const W = 5, H = 4, S = 60, X = 30, Y = 20; let path; // random walk from left edge to right edge
  do { path = [[0, Math.floor(Math.random() * H)]]; const s = new Set([path[0] + '']); while (path[path.length - 1][0] < W) { const [x, y] = path[path.length - 1], o = [[x + 1, y], [x, y + 1], [x, y - 1]].filter(p => p[1] >= 0 && p[1] < H && !s.has(p + '')); if (!o.length) break; const n = pick(o); path.push(n); s.add(n + ''); } } while (path[path.length - 1][0] < W || path.length < 9);
  const inY = path[0][1], outY = path[path.length - 1][1], g = {}; path.pop();
  const dir = (a, b) => b[0] > a[0] ? 1 : b[0] < a[0] ? 3 : b[1] > a[1] ? 2 : 0;
  for (let x = 0; x < W; x++) for (let y = 0; y < H; y++) g[x + ',' + y] = { t: Math.random() < .55 ? 'L' : 'I', r: Math.floor(Math.random() * 4) };
  path.forEach((p, i) => { const a = i ? dir(p, path[i - 1]) : 3, b = i < path.length - 1 ? dir(p, path[i + 1]) : 1, c = g[p + '']; c.t = (a + b) % 2 ? 'L' : 'I'; c.fix = 0; for (let r = 0; r < 4; r++) if (ends({ t: c.t, r }).sort() + '' === [a, b].sort() + '') { c.fix = r; break; } c.r = (c.fix + 1 + Math.floor(Math.random() * (c.t === 'I' ? 1 : 3))) % 4; });
  function ends(c) { return c.t === 'I' ? [c.r % 4, (c.r + 2) % 4] : [c.r % 4, (c.r + 1) % 4]; } // 0 up 1 right 2 down 3 left
  const D4 = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  const flow = () => { const lit = new Set(); let x = 0, y = inY, from = 3; for (let i = 0; i < 40; i++) { const c = g[x + ',' + y]; if (!c) return { lit, ok: x === W && y === outY }; const e = ends(c); if (!e.includes(from) || lit.has(x + ',' + y)) return { lit, ok: false }; lit.add(x + ',' + y); const out = e[0] === from ? e[1] : e[0]; x += D4[out][0]; y += D4[out][1]; from = (out + 2) % 4; } return { lit, ok: false }; };
  return {
    title: 'Trace the junction box', hint: 'Tap a tile to turn it. Join the supply on the left to the lamp on the right.',
    svg: () => { const f = flow(); return plate + `<path d="M8 ${Y + inY * S + 30}H${X}" stroke="#ffd66b" stroke-width="10"/><path d="M${X + W * S} ${Y + outY * S + 30}H352" stroke="${f.ok ? '#ffd66b' : '#3a2c44'}" stroke-width="10"/><circle cx="344" cy="${Y + outY * S + 30}" r="12" fill="${f.ok ? '#ffe9a0' : '#3a2c44'}" stroke="#2c1c30" stroke-width="3"/>` + Object.entries(g).map(([k, c]) => { const [x, y] = k.split(',').map(Number), px = X + x * S, py = Y + y * S, on = f.lit.has(k), d = c.t === 'I' ? 'M30 0V60' : 'M30 0V14Q30 30 46 30H60'; return `<g data-k="${k}" style="cursor:pointer"><rect x="${px + 2}" y="${py + 2}" width="56" height="56" rx="7" fill="${on ? '#3f6f5a' : '#33553f'}" stroke="#2c1c30" stroke-width="2"/><g transform="translate(${px} ${py}) rotate(${c.r * 90} 30 30)"><path d="${d}" fill="none" stroke="${on ? '#ffd66b' : '#b0683a'}" stroke-width="10"/></g></g>`; }).join(''); },
    down(e) { const t = e.target.closest('[data-k]'); if (!t) return; if (api.live) return api.shock(); g[t.dataset.k].r = (g[t.dataset.k].r + 1) % 4; Snd.click(); api.redraw(); if (flow().ok) api.say('Joined up. Switch the circuit back on to test it.'); },
    sound: () => flow().ok, why: () => 'The run still has a gap in it.', solve() { path.forEach(p => { g[p + ''].r = g[p + ''].fix; }); }
  };
}

function breakJob(api) {
  const P = [[26, 50], [96, 50], [166, 50], [236, 50], [306, 50], [306, 128], [236, 128], [166, 128], [96, 128], [40, 128]], n = P.length - 1, a = 1 + Math.floor(Math.random() * 3), b = 5 + Math.floor(Math.random() * 4), bad = new Set([a, b]), fixed = new Set(); let probe = -1, read = null;
  const volts = i => { for (let k = 0; k < i; k++) if (bad.has(k)) return 0; return 120; };
  return {
    title: 'Find the broken cable', keepsLive: true, hint: 'With the circuit on, tap test points to read the voltage. The break is where 120 V drops to 0 V. Switch off, then tap that length of cable to replace it. There are two breaks.',
    svg: () => plate + P.slice(0, n).map((p, i) => { const q = P[i + 1]; return `<g data-s="${i}" style="cursor:pointer"><path d="M${p}L${q}" stroke="transparent" stroke-width="40"/><path d="M${p}L${q}" stroke="#1a0f20" stroke-width="14"/><path d="M${p}L${q}" stroke="${fixed.has(i) ? '#ffd66b' : '#d98a4a'}" stroke-width="9"/></g>`; }).join('') + P.map((p, i) => `<g data-p="${i}" style="cursor:pointer"><circle cx="${p[0]}" cy="${p[1]}" r="21" fill="transparent"/><circle cx="${p[0]}" cy="${p[1]}" r="12" fill="${probe === i ? '#c2483c' : '#fff0d8'}" stroke="#2c1c30" stroke-width="3"/></g>`).join('') +
      `<text x="26" y="28" font-size="14" font-weight="800" fill="#fff0d8" text-anchor="start">Supply</text><text x="40" y="164" font-size="14" font-weight="800" fill="#fff0d8" text-anchor="middle">Lamp</text><rect x="110" y="172" width="150" height="86" rx="12" fill="#e8b23a" stroke="#2c1c30" stroke-width="3"/><rect x="122" y="184" width="126" height="48" rx="6" fill="#cfe0b4" stroke="#2c1c30" stroke-width="2"/><text x="185" y="219" text-anchor="middle" font-size="30" font-weight="800" fill="#24301c">${read === null ? '- - -' : read + ' V'}</text><text x="185" y="250" text-anchor="middle" font-size="13" font-weight="800" fill="#2c1c30">Voltage tester</text>`,
    down(e) { const p = e.target.closest('[data-p]'), s = e.target.closest('[data-s]'); if (p) { probe = +p.dataset.p; read = api.live ? volts(probe) : 0; Snd.click(); if (!api.live) api.say('Everything reads 0 V with the circuit off.'); api.redraw(); } else if (s) { if (api.live) return api.shock(); const i = +s.dataset.s; if (fixed.has(i)) return; fixed.add(i); if (bad.delete(i)) { Snd.click(); api.say(bad.size ? 'That was a break. Switch on and find the other one.' : 'That was the last break. Switch on to test it.'); } else { api.noise(); api.say('That length was fine. You drop the pliers, loudly.'); } api.redraw(); } },
    sound: () => !bad.size, why: () => 'The lamp is still dead. Use the tester.', solve() { bad.clear(); }
  };
}

function switchJob(api) {
  const n = 5, on = Array(n).fill(true), flip = i => { for (const k of [i - 1, i, i + 1]) if (k >= 0 && k < n) on[k] = !on[k]; }; do { on.fill(true); for (let i = 0; i < n; i++) if (Math.random() < .55) flip(i); } while (on.filter(x => x).length > 3); const st = Array(n).fill(0);
  return {
    title: 'Untangle the switches', noIsolator: true, hint: 'Somebody crossed the wiring. Each switch flips its own lamp and the ones beside it. Light all five.',
    svg: () => plate + on.map((o, i) => { const x = 46 + i * 67; return `${o ? `<circle cx="${x}" cy="74" r="40" fill="#ffd66b" opacity=".28"/>` : ''}<path d="M${x} 14V40" stroke="#2c1c30" stroke-width="4"/><circle cx="${x}" cy="74" r="23" fill="${o ? '#ffe48a' : '#3f3350'}" stroke="#2c1c30" stroke-width="3"/><rect x="${x - 11}" y="38" width="22" height="16" rx="3" fill="#c9d3dc" stroke="#2c1c30" stroke-width="2.5"/><path d="M${x - 8} 80l5-14 4 10 4-10 4 14" fill="none" stroke="${o ? '#c2683c' : '#8a7a9c'}" stroke-width="2.5"/><path d="M${x} 98V146" stroke="#d98a4a" stroke-width="5"/><g data-i="${i}" style="cursor:pointer"><rect x="${x - 27}" y="146" width="54" height="104" rx="9" fill="#fff0d8" stroke="#2c1c30" stroke-width="3"/><rect x="${x - 13}" y="164" width="26" height="68" rx="6" fill="#d8c2a4" stroke="#2c1c30" stroke-width="2.5"/><rect x="${x - 13}" y="${st[i] ? 164 : 198}" width="26" height="34" rx="6" fill="#c2483c" stroke="#2c1c30" stroke-width="2.5"/></g>`; }).join(''),
    down(e) { const t = e.target.closest('[data-i]'); if (!t) return; const i = +t.dataset.i; st[i] ^= 1; flip(i); Snd.click(); api.redraw(); if (on.every(x => x)) api.win(); },
    sound: () => on.every(x => x), why: () => '', solve() { on.fill(true); }
  };
}

function breakerJob(api) {
  let done = 0, t = 0, zone = pick([-40, 0, 35]), msg = 0; const ang = () => Math.sin(t * (1.7 + done * .55)) * 72, half = () => 17 - done * 3;
  const arc = (a, b, r) => { const p = d => [180 + Math.sin(d * Math.PI / 180) * r, 138 - Math.cos(d * Math.PI / 180) * r]; return `M${p(a)}A${r} ${r} 0 0 1 ${p(b)}`; };
  return {
    title: 'Throw the main breakers', noIsolator: true, live: true, hint: 'Tap Throw while the needle is in the green. Three breakers, and each one swings faster.',
    svg: () => plate + `<path d="M70 146A110 110 0 0 1 290 146Z" fill="#fff0d8" stroke="#2c1c30" stroke-width="3"/><path d="${arc(-76, 76, 92)}" fill="none" stroke="#d8a58a" stroke-width="16"/><path id="zone" d="${arc(zone - half(), zone + half(), 92)}" fill="none" stroke="#4f9a48" stroke-width="16"/><g id="needle" transform="rotate(${ang()} 180 138)"><path d="M180 138V50" stroke="#c2483c" stroke-width="6" stroke-linecap="round"/></g><circle cx="180" cy="138" r="11" fill="#2c1c30"/>` + [0, 1, 2].map(i => { const x = 74 + i * 48, u = i < done; return `<rect x="${x - 19}" y="164" width="38" height="92" rx="7" fill="#2c1c30"/><rect x="${x - 12}" y="${u ? 172 : 210}" width="24" height="38" rx="5" fill="${u ? '#4f9a48' : '#c2483c'}"/>`; }).join('') + `<g data-t="1" style="cursor:pointer"><rect x="214" y="170" width="122" height="80" rx="16" fill="#c2483c" stroke="#2c1c30" stroke-width="4"/><text x="275" y="219" text-anchor="middle" font-size="26" font-weight="800" fill="#fff">Throw</text></g>`,
    tick(dt, root) { t += dt; const n = root.querySelector('#needle'); if (n) n.setAttribute('transform', `rotate(${ang()} 180 138)`); },
    down(e) { if (e.target.closest('[data-t]')) this.key(); }, key() { if (Math.abs(ang() - zone) < half() + 2) { done++; Snd.clunk(); api.spark(); if (done > 2) return api.win(); zone = pick([-48, -22, 12, 40]); api.say(['', 'One in. Two to go.', 'Two in. One to go.'][done]); } else { api.noise(); api.say('Missed. It kicks back with a clang.'); } api.redraw(); },
    sound: () => done > 2, why: () => '', solve() { done = 3; }
  };
}
