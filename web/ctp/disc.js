// Discs for the photo-like holes: a true cross-section for each type, premium plastic, and a metallic foil stamp
import * as THREE from 'three';
import { rng } from './hole.js';

// rim: how wide the grip is. h: how tall. nose: how high the edge sits. dome: how much the top bulges. All in metres
const MOLDS = [
  { rim: .011, h: .0205, nose: .0095, blunt: .0052, dome: .0012, base: '#b98307', swirl: '#d9b04a', mix: .35, foil: '#10141d', metal: .3, coat: .06, rough: 128 },
  { rim: .0135, h: .019, nose: .0075, blunt: .0036, dome: .0016, base: '#0a3f74', swirl: '#2f86b8', mix: .75, foil: '#f1f3f6', metal: 1, coat: .8, rough: 84 },
  { rim: .0185, h: .0178, nose: .0066, blunt: .002, dome: .0018, base: '#9c1c06', swirl: '#d8590f', mix: .8, foil: '#f6cf7c', metal: 1, coat: 1, rough: 66 },
  { rim: .0225, h: .0168, nose: .006, blunt: .0013, dome: .0022, base: '#35125f', swirl: '#a8347f', mix: .9, foil: '#b9f3e6', metal: 1, coat: 1, rough: 70 }];
const R = .1055, SIZE = 1024, C = SIZE / 2, TAU = Math.PI * 2;

function lathe(points) {   // seen from above, so one round picture covers the whole disc
  const g = new THREE.LatheGeometry(points.map(p => new THREE.Vector2(...p)), 96), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, .5 + p.getX(i) / R * .5, .5 - p.getZ(i) / R * .5); return g;
}
function shape(m) {
  const lip = R - m.rim, plate = m.h, top = [[0, plate + m.dome]], flat = lip - .004; for (let i = 1; i <= 8; i++) { const t = i / 8; top.push([flat * t, plate + m.dome * (1 - t * t)]); }
  for (let i = 1; i <= 12; i++) { const t = i / 12, x = flat + (R - .0006 - flat) * t; top.push([x, plate - (plate - m.nose - m.blunt * .5) * (t ** 1.75)]); }   // shoulder running down to the edge
  for (let i = 1; i <= 6; i++) { const a = i / 6 * Math.PI; top.push([R - .0006 + Math.sin(a) * .0006, m.nose + Math.cos(a) * m.blunt * .5]); }   // the edge itself
  for (let i = 1; i <= 6; i++) { const t = i / 6; top.push([R - .0006 - (.0035 + m.rim * .12) * t * t, (m.nose - m.blunt * .5) * (1 - t)]); }   // under the edge, curving to the bottom of the rim
  const foot = top[top.length - 1][0], wall = plate - .0022, under = [[foot, 0], [foot - .0006, -.0003], [lip + .0012, -.0003], [lip + .0003, .0002], [lip, .001], [lip - .0004, wall - .0022], [lip - .0012, wall - .0006], [lip - .003, wall], [lip * .5, wall + m.dome * .75], [0, wall + m.dome]];
  const drop = q => q.map(([x, y]) => [Math.max(x, 0), y - m.h * .5]); return [lathe(drop(top).reverse()), lathe(drop(under).reverse())];
}

const ART = [
  c => { for (let i = 0; i < 24; i++) { const a = Math.PI + i / 23 * Math.PI, o = i % 2 ? 215 : 180; c.beginPath(); c.moveTo(Math.cos(a - .022) * 118, Math.sin(a - .022) * 118 + 30); c.lineTo(Math.cos(a) * o, Math.sin(a) * o + 30); c.lineTo(Math.cos(a + .022) * 118, Math.sin(a + .022) * 118 + 30); c.fill(); } c.beginPath(); c.arc(0, 30, 98, Math.PI, 0); c.fill(); for (let k = 0; k < 5; k++) { c.lineWidth = 11 - k * 1.6; c.beginPath(); for (let x = -200 + k * 26; x <= 200 - k * 26; x += 6) c.lineTo(x, 58 + k * 24 + Math.sin(x / 30 + k) * 6); c.stroke(); } },   // sun over water
  c => { const peak = (x, y, w, h) => { c.beginPath(); c.moveTo(x - w, y); c.lineTo(x, y - h); c.lineTo(x + w, y); c.closePath(); c.fill(); c.save(); c.globalCompositeOperation = 'destination-out'; c.beginPath(); c.moveTo(x, y - h + 26); for (const [u, v] of [[.16, .42], [.05, .5], [.2, .66], [.06, .74], [.26, .97], [.78, .97]]) c.lineTo(x + w * u, y - h + h * v); c.fill(); c.restore(); }; peak(-105, 95, 110, 165); peak(110, 95, 105, 150); peak(0, 95, 150, 260); c.fillRect(-215, 108, 430, 7); c.fillRect(-165, 124, 330, 5); c.fillRect(-105, 138, 210, 4); },   // mountains
  c => { for (let i = 0; i < 9; i++) { const y = (i - 4) * 23, l = 330 - Math.abs(i - 4) * 42; c.beginPath(); c.moveTo(150 - Math.abs(i - 4) * 12, y * .62); c.quadraticCurveTo(-20, y * .8 - 8, 150 - l, y * 1.5 + 34); c.quadraticCurveTo(-10, y * .8 + 8, 150 - Math.abs(i - 4) * 12, y * .62 + 9); c.fill(); } c.beginPath(); for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, r = i % 2 ? 40 : i % 4 ? 72 : 108; c.lineTo(150 + Math.cos(a) * r, Math.sin(a) * r); } c.fill(); },   // comet
  c => { for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; c.beginPath(); for (let k = 0; k <= 24; k++) { const t = k / 24, r = 42 + 175 * t; c.lineTo(Math.cos(a + t * 1.5) * r, Math.sin(a + t * 1.5) * r); } for (let k = 24; k >= 0; k--) { const t = k / 24, r = 42 + 175 * t; c.lineTo(Math.cos(a + t * 1.5 + .2 * (1 - t) + .02) * r, Math.sin(a + t * 1.5 + .2 * (1 - t) + .02) * r); } c.fill(); } c.beginPath(); c.arc(0, 0, 26, 0, TAU); c.fill(); }];   // whirl

function canvas() { const k = document.createElement('canvas'); k.width = k.height = SIZE; return [k, k.getContext('2d')]; }
// Soft shapes without canvas blur, which iPhones may ignore: draw small, then enlarge
function soft(c, by, draw) { const k = document.createElement('canvas'); k.width = k.height = Math.round(SIZE / by); const x = k.getContext('2d'); x.scale(k.width / SIZE, k.width / SIZE); draw(x); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; c.drawImage(k, 0, 0, SIZE, SIZE); }
function arcText(c, text, r, mid, size, flip) {
  c.font = `700 ${size}px "Barlow Condensed", "Arial Narrow", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; const w = [...text].map(ch => c.measureText(ch).width + size * .14), total = w.reduce((a, b) => a + b); let at = -total / 2;
  [...text].forEach((ch, i) => { const a = mid + (flip ? -1 : 1) * (at + w[i] / 2) / r; at += w[i]; c.save(); c.translate(Math.cos(a) * r, Math.sin(a) * r); c.rotate(a + (flip ? -Math.PI / 2 : Math.PI / 2)); c.fillText(ch, 0, 0); c.restore(); });
}
function pictures(i, name) {
  const m = MOLDS[i], r = rng(40 + i), [stamp, s] = canvas(); s.fillStyle = s.strokeStyle = '#fff'; s.translate(C, C); s.scale(1.13, 1.13); s.save(); s.translate(0, 6); s.scale(.86, .86); ART[i](s); s.restore();
  s.lineWidth = 5; s.beginPath(); s.arc(0, 0, 318, 0, TAU); s.stroke(); s.lineWidth = 2; s.beginPath(); s.arc(0, 0, 306, 0, TAU); s.stroke(); arcText(s, name.toUpperCase(), 258, -Math.PI / 2, 62); arcText(s, 'CLOSEST TO THE PIN', 262, Math.PI / 2, 30, true);
  // Plastic: cloudy pigment, a paler see-through edge, and the marks of a disc that gets thrown
  const [plain, c] = canvas(), base = new THREE.Color(m.base), css = (k, a, from = base) => `rgba(${[from.r, from.g, from.b].map(v => Math.round(255 * Math.min(1, Math.max(0, (v * k)) ** (1 / 2.2)))).join()},${a})`; c.fillStyle = css(1, 1); c.fillRect(0, 0, SIZE, SIZE);
  const other = new THREE.Color(m.swirl); soft(c, 9, c => { for (let k = 0; k < 46; k++) { const a0 = r() * TAU, d0 = r() * C * 1.05, turn = .8 + r() * 1.9, drift = (r() - .5) * 260, w = 8 + r() * 46, f = 2 + r() * 4, wob = 8 + r() * 26; c.fillStyle = r() < .72 ? css(.8 + r() * .5, m.mix * (.35 + r() * .5), other) : css(.45, m.mix * .5); c.beginPath(); const at = (t, s) => { const a = a0 + turn * t, d = d0 + drift * t + Math.sin(t * f + k) * wob + s * w * Math.sin(t * Math.PI) * .5; c.lineTo(C + Math.cos(a) * d, C + Math.sin(a) * d); }; for (let t = 0; t <= 1; t += .04) at(t, 1); for (let t = 1; t >= 0; t -= .04) at(t, -1); c.fill(); } });
  soft(c, 26, c => { for (let k = 0; k < 40; k++) { const a = r() * TAU, d = Math.sqrt(r()) * C, l = .3 + r() * .7; c.strokeStyle = css(r() < .5 ? 1.45 : .68, .3); c.lineWidth = 14 + r() * 34; c.beginPath(); c.arc(C, C, d, a, a + l); c.stroke(); } });
  const g = c.createRadialGradient(C, C, C * (1 - m.rim / R) - 26, C, C, C); g.addColorStop(0, css(1, 0)); g.addColorStop(.2, css(.62, .5)); g.addColorStop(.45, css(1.3, .4, other)); g.addColorStop(1, css(2.1, .65, other)); c.fillStyle = g; c.fillRect(0, 0, SIZE, SIZE);
  const [gloss, q] = canvas(); q.fillStyle = `rgb(0,${m.rough},0)`; q.fillRect(0, 0, SIZE, SIZE); q.lineCap = 'round';
  for (let k = 0; k < 420; k++) { const edge = r() < .65, a = r() * TAU, d = edge ? C * (.84 + r() * .15) : Math.sqrt(r()) * C * .85, l = (edge ? .02 : .015) + r() * .09, w = .6 + r() * 1.3; q.strokeStyle = `rgba(0,${150 + r() * 90},0,${.25 + r() * .5})`; q.lineWidth = w; q.beginPath(); if (edge) q.arc(C, C, d, a, a + l * 2); else { const x = C + Math.cos(a) * d, y = C + Math.sin(a) * d, b = r() * TAU; q.moveTo(x, y); q.lineTo(x + Math.cos(b) * l * 600, y + Math.sin(b) * l * 600); } q.stroke(); }
  // Foil goes over both: its own colour, mirror-like, with a few worn specks
  const worn = (k, fill) => { const [t, x] = canvas(); x.drawImage(stamp, 0, 0); x.globalCompositeOperation = 'destination-out'; const z = rng(9 + i); for (let n = 0; n < 260; n++) { x.beginPath(); x.arc(z() * SIZE, z() * SIZE, z() * 1.7, 0, TAU); x.fill(); } x.globalCompositeOperation = 'source-in'; x.fillStyle = fill; x.fillRect(0, 0, SIZE, SIZE); k.drawImage(t, 0, 0); };
  const [top, t] = canvas(); t.drawImage(plain, 0, 0); worn(t, m.foil); const [topGloss, u] = canvas(); u.drawImage(gloss, 0, 0); worn(u, `rgb(0,58,${Math.round(m.metal * 255)})`);
  const tex = (k, colour) => { const o = new THREE.CanvasTexture(k); o.colorSpace = colour ? THREE.SRGBColorSpace : THREE.NoColorSpace; o.anisotropy = 8; return o; }; return { top: tex(top, 1), plain: tex(plain, 1), topGloss: tex(topGloss), gloss: tex(gloss) };
}
const made = [];
export function proDisc(i, name) {
  if (!made[i]) { const p = pictures(i, name), [top, under] = shape(MOLDS[i]), mat = (map, g) => new THREE.MeshPhysicalMaterial({ map, roughnessMap: g, metalnessMap: g, roughness: 1, metalness: 1, clearcoat: MOLDS[i].coat, clearcoatRoughness: .1, envMapIntensity: .85, ior: 1.5, side: THREE.DoubleSide, emissiveMap: map, emissive: '#ffffff', emissiveIntensity: .03 }); made[i] = [[top, mat(p.top, p.topGloss)], [under, mat(p.plain, p.gloss)]]; }
  const g = new THREE.Group(); for (const [a, b] of made[i]) { const o = new THREE.Mesh(a, b); o.castShadow = o.receiveShadow = true; g.add(o); } return g;
}
