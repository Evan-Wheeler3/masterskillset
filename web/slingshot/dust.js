// A pool of glowing specks: the trail, launches, breaking planets and whatever falls into the hole.
import { LENS, RH } from './look.js';
const MAX = 5200, F = 7; // x, y, size, r, g, b, strength
export function dust(k) {
  const { gl } = k, draw = k.program(`in vec4 vC; void main(){ vec2 p=gl_PointCoord*2.-1.; float r=dot(p,p); if(r>1.) discard; o=vec4(vC.rgb*vC.a*(1.-r)*(1.-r),1.); }`, `layout(location=0) in vec3 aP; layout(location=1) in vec4 aC; out vec4 vC; ${LENS}
void main(){ vec2 p=(seen(aP.xy)-uCam.xy)/uCam.z*2.; p.x*=uRes.y/uRes.x; gl_Position=vec4(p,0.,1.); float s=aP.z/uCam.z*uRes.y*2.; gl_PointSize=clamp(s,1.5,90.); vC=vec4(aC.rgb,aC.a*min(1.,s*s/2.25)); }`);
  const out = new Float32Array(MAX * F), x = new Float32Array(MAX), y = new Float32Array(MAX), vx = new Float32Array(MAX), vy = new Float32Array(MAX), age = new Float32Array(MAX).fill(9), life = new Float32Array(MAX).fill(1), size = new Float32Array(MAX), pull = new Float32Array(MAX), drag = new Float32Array(MAX), C = new Float32Array(MAX * 3); let at = 0, n = 0;
  const vao = gl.createVertexArray(), buf = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, out.byteLength, gl.DYNAMIC_DRAW); for (const [i, c, o] of [[0, 3, 0], [1, 4, 12]]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, c, gl.FLOAT, false, F * 4, o); } gl.bindVertexArray(null);
  return {
    add(px, py, ux, uy, c, { life: l = 1, size: s = .09, pull: g = 0, drag: d = 1.5, bright = 1 } = {}) { const i = at; at = (at + 1) % MAX; x[i] = px; y[i] = py; vx[i] = ux; vy[i] = uy; age[i] = 0; life[i] = l; size[i] = s; pull[i] = g; drag[i] = d; C[i * 3] = c[0] * bright; C[i * 3 + 1] = c[1] * bright; C[i * 3 + 2] = c[2] * bright; },
    clear() { age.fill(9); },
    step(dt, hole) {
      n = 0; const cy = hole - RH;
      for (let i = 0; i < MAX; i++) {
        if (age[i] >= life[i]) continue; age[i] += dt; const k = Math.exp(-drag[i] * dt); vx[i] *= k; vy[i] *= k;
        const dx = -x[i], dy = cy - y[i], d = Math.hypot(dx, dy) || 1; if (d < RH) { age[i] = 9; continue; }
        if (pull[i]) { const near = Math.max(0, 1 - (d - RH) / 14), g = pull[i] * (.25 + near * near * 1.6) * dt; vx[i] += (dx - dy * 1.5) / d * g; vy[i] += (dy + dx * 1.5) / d * g; }
        x[i] += vx[i] * dt; y[i] += vy[i] * dt; const t = age[i] / life[i], f = (1 - t) * Math.min(1, age[i] * 30), o = n++ * F; out[o] = x[i]; out[o + 1] = y[i]; out[o + 2] = size[i] * (.45 + .55 * (1 - t)); out[o + 3] = C[i * 3]; out[o + 4] = C[i * 3 + 1]; out[o + 5] = C[i * 3 + 2]; out[o + 6] = f;
      }
    },
    draw(to, values) { if (!n) return; gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, out.subarray(0, n * F)); k.use(draw, to, values); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.bindVertexArray(vao); gl.drawArrays(gl.POINTS, 0, n); gl.bindVertexArray(null); gl.disable(gl.BLEND); },
    get count() { return n; },
  };
}
