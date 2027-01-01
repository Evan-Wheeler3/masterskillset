// A pool of glowing specks: the trail, launches, breaking planets and whatever falls into the hole.
import { CAMERA } from './look.js';
const MAX = 5200, F = 8; // x, height, z, size, r, g, b, strength
export function dust(k) {
  const { gl } = k, draw = k.program(`in vec4 vC; void main(){ vec2 p=gl_PointCoord*2.-1.; float r=dot(p,p); if(r>1.) discard; o=vec4(vC.rgb*vC.a*(1.-r)*(1.-r),1.); }`, `layout(location=0) in vec4 aP; layout(location=1) in vec4 aC; out vec4 vC; ${CAMERA}
void main(){ vec3 p=aP.xyz-uRo; float z=dot(p,uF); gl_Position=vec4(vec2(dot(p,uS),dot(p,uU))*uZoom/max(z,.1)*min(uRes.x,uRes.y)/uRes,0.,z>.5?1.:-1.); float s=aP.w*uZoom/max(z,.5)*min(uRes.x,uRes.y); gl_PointSize=clamp(s,1.5,70.); vC=vec4(aC.rgb,aC.a*min(1.,s*s/2.25)*smoothstep(.5,6.,z)); }`);
  const out = new Float32Array(MAX * F), x = new Float32Array(MAX), y = new Float32Array(MAX), vx = new Float32Array(MAX), vy = new Float32Array(MAX), age = new Float32Array(MAX).fill(9), life = new Float32Array(MAX).fill(1), size = new Float32Array(MAX), pull = new Float32Array(MAX), drag = new Float32Array(MAX), up = new Float32Array(MAX), vu = new Float32Array(MAX), C = new Float32Array(MAX * 3); let at = 0, n = 0;
  const vao = gl.createVertexArray(), buf = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, out.byteLength, gl.DYNAMIC_DRAW); for (const [i, c, o] of [[0, 4, 0], [1, 4, 16]]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, c, gl.FLOAT, false, F * 4, o); } gl.bindVertexArray(null);
  return {
    add(px, py, ux, uy, c, { life: l = 1, size: s = .25, rise = 0, pull: g = 0, drag: d = 1.5, bright = 1 } = {}) { const i = at; at = (at + 1) % MAX; x[i] = px; y[i] = py; vx[i] = ux; vy[i] = uy; up[i] = 0; vu[i] = rise; age[i] = 0; life[i] = l; size[i] = s; pull[i] = g; drag[i] = d; C[i * 3] = c[0] * bright; C[i * 3 + 1] = c[1] * bright; C[i * 3 + 2] = c[2] * bright; },
    clear() { age.fill(9); },
    step(dt) {
      n = 0;
      for (let i = 0; i < MAX; i++) {
        if (age[i] >= life[i]) continue; age[i] += dt; const k = Math.exp(-drag[i] * dt); vx[i] *= k; vy[i] *= k; vu[i] *= k;
        if (pull[i]) { const d = Math.hypot(x[i], y[i]) || 1, g = pull[i] * dt / d; vx[i] -= x[i] * g; vy[i] -= y[i] * g; if (d < 4) { age[i] = 9; continue; } }
        x[i] += vx[i] * dt; y[i] += vy[i] * dt; up[i] += vu[i] * dt; const t = age[i] / life[i], o = n++ * F; out[o] = x[i]; out[o + 1] = up[i]; out[o + 2] = y[i]; out[o + 3] = size[i] * (.45 + .55 * (1 - t)); out[o + 4] = C[i * 3]; out[o + 5] = C[i * 3 + 1]; out[o + 6] = C[i * 3 + 2]; out[o + 7] = (1 - t) * Math.min(1, age[i] * 30);
      }
    },
    draw(to, values) { if (!n) return; gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, out.subarray(0, n * F)); k.use(draw, to, values); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.bindVertexArray(vao); gl.drawArrays(gl.POINTS, 0, n); gl.bindVertexArray(null); gl.disable(gl.BLEND); },
    get count() { return n; },
  };
}
