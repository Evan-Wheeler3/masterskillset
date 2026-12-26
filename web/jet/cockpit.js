// The view from the seat: a real panel with working screens and a glass sight, in place of numbers laid over the picture.
import * as THREE from 'three';
import { Builder } from './models.js';
import { solidMat, glassMat, screenMat } from './shaders.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z), W = 1056, H = 400;
export class Cockpit {
  constructor(scene) {
    const m = new Builder(), dark = [34, 36, 40], mid = [58, 61, 66], pale = [92, 96, 100], g = this.group = new THREE.Group();
    m.box(0, -.225, -.90, .60, .018, .12, 0, 6, dark); m.beam(V(-.60, -.225, -.785), V(.60, -.225, -.785), .016, 6, mid); // hood over the panel
    m.at.makeRotationX(-.22).setPosition(0, -.355, -.825); m.box(0, 0, 0, .60, .15, .014, 0, 6, mid); m.box(0, .099, .016, .262, .006, .004, 0, 6, pale); m.box(0, -.099, .016, .262, .006, .004, 0, 6, pale); for (const s of [-1, 1]) { m.box(s * .257, 0, .016, .006, .099, .004, 0, 6, pale); for (let i = 0; i < 4; i++) m.box(s * .335, .085 - i * .055, .018, .016, .012, .008, 0, 6, i === 1 ? [150, 60, 30] : dark); for (let i = 0; i < 2; i++) m.tube(s * .43, .02, -.02 - i * .1, .03 - i * .1, .03, .03, 6, dark, 14); } m.at.identity();
    m.box(0, -.68, -.72, .60, .16, .10, 0, 6, dark); for (const s of [-1, 1]) { m.box(s * .60, -.27, -.35, .05, .035, .60, 0, 6, dark); m.box(s * .56, -.40, -.35, .02, .12, .60, 0, 6, mid); m.beam(V(s * .115, -.21, -.90), V(s * .115, .11, -.93), .005, 6, dark); }
    const bow = [], n = 14; for (let i = 0; i <= n; i++) { const t = Math.PI * i / n; bow.push(V(-Math.cos(t) * .64, -.24 + Math.sin(t) * .98, -1.0 + Math.sin(t) * .16)); } for (let i = 0; i < n; i++) m.beam(bow[i], bow[i + 1], .017, 6, dark);
    const shell = new THREE.Mesh(m.geometry(), solidMat({ side: THREE.DoubleSide })); shell.frustumCulled = false; g.add(shell);
    const c = this.canvas = document.createElement('canvas'); c.width = W; c.height = H; this.g = c.getContext('2d'); this.tex = new THREE.CanvasTexture(c); this.tex.generateMipmaps = true; this.tex.minFilter = THREE.LinearMipmapLinearFilter; this.tex.anisotropy = 4;
    const s = new THREE.Mesh(new THREE.PlaneGeometry(.503, .1905), screenMat(this.tex)); s.rotation.x = -.22; s.position.set(0, -.355, -.825).add(V(0, 0, .0155).applyEuler(s.rotation)); s.frustumCulled = false; g.add(s);
    this.glass = new THREE.Mesh(new THREE.PlaneGeometry(.23, .31), glassMat()); this.glass.position.set(0, -.045, -.92); this.glass.renderOrder = 8; this.glass.frustumCulled = false; g.add(this.glass);
    g.scale.setScalar(5); g.visible = false; scene.add(g); this.n = 0; // five times life size and five times as far: looks the same, and clears the near edge of the view
  }
  show(on, cam) { this.group.visible = on; if (on) { this.group.position.copy(cam.position); this.group.quaternion.copy(cam.quaternion); } }
  // s: speed, height, heading, up (world up as the pilot sees it), boost, pull, line, sub, x, z, maps, marks, goal
  draw(s) {
    this.glass.material.uniforms.up.value.copy(s.up); if (this.n++ % 3) return; const g = this.g, font = (n, w = 800) => { g.font = `${w} ${n}px Overpass, sans-serif`; }, text = (t, x, y, n, col = '#eaf4f2', al = 'center', w) => { font(n, w); g.textAlign = al; g.fillStyle = col; g.fillText(t, x, y); }; g.textBaseline = 'alphabetic'; g.fillStyle = '#05080a'; g.fillRect(0, 0, W, H);
    const pane = (x, w, f) => { g.save(); g.beginPath(); g.roundRect(x, 8, w, H - 16, 12); g.clip(); g.translate(x + w / 2, H / 2); f(w, H - 16); g.restore(); };
    pane(8, 330, (w, h) => { // the ground below, turned so that ahead is up
      g.fillStyle = '#16211d'; g.fillRect(-w / 2, -h / 2, w, h); const k = .10, a = -s.heading * Math.PI / 180; g.save(); g.translate(0, 60); g.rotate(a); for (const [img, size] of s.maps) g.drawImage(img, (-size / 2 - s.x) * k, (-size / 2 - s.z) * k, size * k, size * k); if (s.goal) { g.strokeStyle = '#ffd23c'; g.lineWidth = 5; g.setLineDash([16, 10]); g.beginPath(); g.moveTo(0, 0); g.lineTo((s.goal.x - s.x) * k, (s.goal.z - s.z) * k); g.stroke(); g.setLineDash([]); }
      for (const m of s.marks) { const x = (m.p.x - s.x) * k, z = (m.p.z - s.z) * k; if (x * x + z * z > 90000) continue; g.fillStyle = '#fff'; g.strokeStyle = '#05080a'; g.lineWidth = 4; g.beginPath(); g.arc(x, z, 8, 0, 7); g.stroke(); g.fill(); } g.restore();
      g.fillStyle = '#fff'; g.strokeStyle = '#05080a'; g.lineWidth = 4; g.beginPath(); g.moveTo(0, 38); g.lineTo(17, 80); g.lineTo(0, 70); g.lineTo(-17, 80); g.closePath(); g.stroke(); g.fill(); });
    pane(352, 352, (w, h) => { // which way is up, with speed and height
      const u = s.up, roll = Math.atan2(u.x, u.y), pitch = -Math.asin(Math.max(-1, Math.min(1, u.z))); g.save(); g.rotate(roll); g.translate(0, -pitch * -330); g.fillStyle = '#2f7fc4'; g.fillRect(-500, -900, 1000, 900); g.fillStyle = '#7a5632'; g.fillRect(-500, 0, 1000, 900); g.fillStyle = '#fff'; g.fillRect(-500, -2, 1000, 4); for (let i = -6; i <= 6; i++) if (i) g.fillRect(-(i % 2 ? 22 : 44), -i * 57.6 - 1.5, i % 2 ? 44 : 88, 3); g.restore();
      g.strokeStyle = '#ffd23c'; g.lineWidth = 7; g.beginPath(); g.moveTo(-74, 0); g.lineTo(-28, 0); g.lineTo(-14, 14); g.moveTo(74, 0); g.lineTo(28, 0); g.lineTo(14, 14); g.stroke(); g.fillStyle = 'rgb(5 8 10 / .72)'; g.fillRect(-w / 2, h / 2 - 116, w, 116); text(Math.round(s.speed), -84, h / 2 - 40, 78); text(s.height.toLocaleString('en-US'), 84, h / 2 - 40, 78); text('mph', -84, h / 2 - 12, 26, '#a9c4c0', 'center', 600); text('feet up', 84, h / 2 - 12, 26, '#a9c4c0', 'center', 600); });
    pane(718, 330, (w, h) => { // engine, load and the job in hand
      g.fillStyle = '#0c1416'; g.fillRect(-w / 2, -h / 2, w, h); const bar = (y, name, v, col) => { text(name, -w / 2 + 22, y, 28, '#a9c4c0', 'left', 600); g.fillStyle = '#203034'; g.fillRect(-w / 2 + 22, y + 12, w - 44, 26); g.fillStyle = col; g.fillRect(-w / 2 + 22, y + 12, (w - 44) * Math.max(0, Math.min(1, v)), 26); }; bar(-138, 'Engine', .35 + .65 * s.boost, s.boost > .5 ? '#ff8a3c' : '#58d0a0'); bar(-46, 'Turn load', s.pull / 1.1, s.pull > .75 ? '#ff8a3c' : '#58d0a0'); font(66); const n = Math.min(66, 66 * (w - 40) / g.measureText(s.line).width); text(s.line, 0, 96, n); font(28, 600); text(s.sub, 0, 146, Math.min(30, 28 * (w - 30) / Math.max(1, g.measureText(s.sub).width)), '#a9c4c0', 'center', 600); });
    this.tex.needsUpdate = true;
  }
}
