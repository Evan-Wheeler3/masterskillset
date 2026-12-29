// Moves for Zebra Mode: emotes a player can do, and the acting used in the cutscenes. No graphics here.
// Each one takes the seconds since it began and gives the parts of a pose that differ from standing. people.js says what the numbers mean.
const S = Math.sin, C = Math.cos, P2 = Math.PI * 2, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), ease = k => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
const hop = (t, n) => Math.abs(S(t * n));

export const MOVES = {
  twerk(t, hard = 1) { const p = S(t * P2 * 2.7), q = S(t * P2 * .68); return { hy: .7 + p * .035 * hard, hz: .15, hx: q * .05, bend: 50, tuck: p * 24 * hard - 8, ht: q * 9, ct: -q * 6, rx: .27, ry: .66, rz: -.24, lx: -.27, ly: .66, lz: -.24, rfx: .29, lfx: -.29, rft: 34, lft: -34, nod: -44, head: q * 26 }; },
  floss(t) { const k = S(t * 7.4), f = C(t * 3.7) > 0 ? 1 : -1; return { hx: -k * .1, ht: k * 7, side: -k * 5, hy: .915, rx: .1 + k * .42, ry: .92 + Math.abs(k) * .06, rz: -.27 * f, lx: -.1 + k * .42, ly: .92 + Math.abs(k) * .06, lz: -.27 * f, rfx: .16, lfx: -.16, bend: 5 }; },
  dab(t) { const k = ease((t % 1.5) / .16) * (1 - ease(((t % 1.5) - 1.05) / .3)), m = Math.floor(t / 1.5) % 2 ? -1 : 1, a = [.27 + (.13 - .27 - .27) * k, .86 + .72 * k, -.05 - .22 * k], b = [-.27 - .26 * k, .86 + .95 * k, -.04 - .06 * k], o = m > 0 ? { rx: a[0], ry: a[1], rz: a[2], lx: b[0], ly: b[1], lz: b[2] } : { lx: -a[0], ly: a[1], lz: a[2], rx: -b[0], ry: b[1], rz: b[2] }; return { ...o, nod: 34 * k, head: -34 * k * m, side: -9 * k * m, bend: 3 + 9 * k, hy: .945 - .06 * k, rfx: .15, lfx: -.15 }; },
  flex(t) { const b = ease((t % 1.7) / .3) * (1 - ease(((t % 1.7) - 1.3) / .35)), v = Math.floor(t / 1.7) % 2; return v ? { rx: .12, ry: 1.0 + b * .06, rz: -.3, lx: -.12, ly: 1.0 + b * .06, lz: -.3, bend: 10 + b * 9, nod: -8, hy: .93 - b * .03, rfx: .17, lfx: -.17, rft: 24, lft: -24, puff: b } : { rx: .44 - b * .15, ry: 1.62 + b * .12, rz: .02, lx: -.44 + b * .15, ly: 1.62 + b * .12, lz: .02, wide: 1, bend: -5, head: S(t * 3.6) * 55, hy: .93, rfx: .17, lfx: -.17, rft: 24, lft: -24, puff: b }; },
  guitar(t) { const s = S(t * 19), b = S(t * 9.5); return { lx: -.46, ly: 1.24 + S(t * 3) * .06, lz: -.3, rx: .08, ry: 1.0 + s * .09, rz: -.27, bend: -8 + b * 8, nod: 12 + b * 26, hy: .86 + Math.abs(b) * .03, hz: .05, rfx: .24, lfx: -.24, rfz: .12, lfz: -.12, rft: 32, lft: -20, ct: -12 }; },
  laugh(t) { const h = hop(t, 9); return { rx: .1, ry: 1.36 + h * .03, rz: -.6, lx: -.04, ly: 1.06, lz: -.24, bend: 14 + h * 9, nod: -14 + h * 10, hy: .92 + h * .025, rfx: .16, lfx: -.16, mouth: 'grin' }; },
  cry(t) { const k = ease(t / .5), h = S(t * 11) * .012; return { hy: .948 - .42 * k + h, bend: 4 + 24 * k, rx: .27 - .2 * k, ry: .86 + .27 * k + h, rz: -.05 - .29 * k, lx: -.27 + .2 * k, ly: .86 + .27 * k + h, lz: -.04 - .3 * k, rfz: .02 + .4 * k, lfz: -.02 + .44 * k, rfy: .05 * k, lfy: .05 * k, nod: 30 * k, mouth: 'frown' }; },
  tpose(t) { const k = ease(t / .4); return { rx: .27 + .5 * k, ry: .86 + .58 * k, rz: 0, lx: -.27 - .5 * k, ly: .86 + .58 * k, lz: 0, rfx: .07, lfx: -.07, rfz: 0, lfz: 0, lift: .32 * k * (1 + .12 * S(t * 3)), yaw: Math.max(0, t - .5) * 190, bend: 0 }; },
  // Acting
  still() { return {}; },
  shrugged() { return { bend: 3 }; },
  freezeface(t) { return { head: Math.sin(t * 9) * 5, rx: .34, lx: -.34, ry: 1.0, ly: 1.0, nod: -3 }; },
  shades(t) { const k = ease(t / .45), d = ease((t - .75) / .4); return { rx: .27 - .17 * k + .17 * d, ry: .86 + .8 * k - .8 * d, rz: -.05 - .13 * k + .13 * d, bend: 0, nod: -8 * d }; },
  look(t) { return { head: S(t * 2.6) * 70, ct: S(t * 2.6) * 16, bend: 6, rx: .3, lx: -.3 }; },
  down(t) { const k = ease(t / .4); return { nod: 42 * k, bend: 3 + 22 * k, head: 18 * k }; },
  thumb(t) { const k = ease(t / .35); return { rx: .27 - .07 * k, ry: .86 + .5 * k, rz: -.05 - .42 * k, nod: 18, bend: 12 }; },
  cheer(t) { const h = hop(t, 6.4) * .16; return { lift: h, hy: .93, rx: .3, ry: 1.88, rz: -.12, lx: -.3, ly: 1.86, lz: -.12, bend: -5, nod: -12, rfx: .15, lfx: -.15, mouth: 'grin' }; },
  sit(t) { const h = S(t * 1.8) * .006; return { hy: .16 + h, hz: .05, bend: 6, tuck: 8, rfx: .17, rfz: -.62, rfy: .02, lfx: -.17, lfz: -.62, lfy: .02, rft: 18, lft: -18, rx: .2, ry: .5, rz: -.3, lx: -.2, ly: .5, lz: -.3 }; },
  reachback(t) { const k = ease(t / .4); return { rx: .27 - .13 * k, ry: .86 + .04 * k, rz: -.05 + .28 * k, bend: 8 * k, ct: -10 * k }; },
  shake(t) { const a = S(t * 17); return { rx: .3, ry: 1.22 + a * .16, rz: -.42, lx: -.3, ly: 1.22 + a * .16, lz: -.42, bend: 10 - a * 5, hy: .92, rfx: .17, lfx: -.17 }; },
  lay(t) { const k = ease(t / .5); return { hy: .948 - .36 * k, bend: 3 + 50 * k, rx: .3, ry: .86 - .56 * k, rz: -.05 - .4 * k, lx: -.3, ly: .86 - .56 * k, lz: -.05 - .4 * k, rfx: .2, lfx: -.2, nod: 14 * k }; },
  freeze(t) { const w = S(t * 40) * .012; return { rx: .42 + w, ry: 1.5, rz: -.34, lx: -.42 + w, ly: 1.5, lz: -.34, bend: -8, nod: -6, hy: .9, rfx: .18, lfx: -.18, mouth: 'scream', eyes: 1 }; },
  flail(t) { return { rx: .5 * S(t * 19), ry: 1.5 + .4 * C(t * 23), rz: .4 * S(t * 17 + 1), lx: -.5 * C(t * 18), ly: 1.4 + .4 * S(t * 21), lz: .4 * C(t * 16), rfx: .15 + .2 * S(t * 15), rfy: .3 + .3 * C(t * 18), rfz: .4 * S(t * 16), lfx: -.15 + .2 * C(t * 17), lfy: .3 + .3 * S(t * 19), lfz: .4 * C(t * 14), bend: 10 * S(t * 12), side: 12 * C(t * 13), nod: 20 * S(t * 14), mouth: 'scream', eyes: 1 }; },
  splat() { return { rx: .62, ry: 1.75, rz: .02, lx: -.6, ly: 1.2, lz: .03, rfx: .32, lfx: -.24, rfz: .03, lfz: .02, rft: 60, lft: -50, bend: 0, mouth: 'frown' }; },
  shrug(t) { const k = ease(t / .3) * (1 - ease((t - 1) / .4)); return { rx: .27 + .18 * k, ry: .86 + .32 * k, rz: -.05 - .2 * k, lx: -.27 - .18 * k, ly: .86 + .32 * k, lz: -.05 - .2 * k, side: 5 * k, head: 8 * k }; },
};
// What a player can do from the emote button: the name on the button, the move, and how long it lasts. The place in this list is what is sent to friends, so only add at the end
export const EMOTES = [['Twerk', 'twerk', 4.5], ['Floss', 'floss', 4], ['Dab', 'dab', 3], ['Flex', 'flex', 3.4], ['Air guitar', 'guitar', 4], ['Point and laugh', 'laugh', 3.2], ['Cry', 'cry', 3.6], ['T-pose', 'tpose', 4]];
