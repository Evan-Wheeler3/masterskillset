// Soft puffs of dust and wheel smoke, and sparks off the guardrail.
import * as T from '../lib/three.module.js';
export function createFx(noiseTex) {
  const N = 90, g = new T.InstancedBufferGeometry(), q = new T.PlaneGeometry(1, 1), A = new Float32Array(N * 4), B = new Float32Array(N * 4), D = new Float32Array(N * 3), list = []; g.index = q.index; g.setAttribute('position', q.attributes.position);
  const at = (n, a, k) => { const b = new T.InstancedBufferAttribute(a, k).setUsage(T.DynamicDrawUsage); g.setAttribute(n, b); return b; }, a = at('aP', A, 4), b = at('aC', B, 4), d = at('aV', D, 3); g.instanceCount = 0;
  const m = new T.Mesh(g, new T.ShaderMaterial({ uniforms: { tN: { value: noiseTex } }, side: T.DoubleSide, transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor,
    vertexShader: `attribute vec4 aP,aC;attribute vec3 aV;varying vec2 u;varying vec4 c;varying float sp,sd;void main(){u=position.xy*2.;c=aC;sd=aP.w*7.+aP.x;sp=step(.001,dot(aV,aV));vec4 v=viewMatrix*vec4(aP.xyz,1.);
      if(sp>.5){vec3 e=(viewMatrix*vec4(aV,0.)).xyz;vec2 l=e.xy/(length(e.xy)+1e-4);v.xyz+=e*position.y+vec3(-l.y,l.x,0.)*position.x*aP.w;}else v.xy+=position.xy*aP.w;gl_Position=projectionMatrix*v;}`,
    fragmentShader: `varying vec2 u;varying vec4 c;varying float sp,sd;uniform sampler2D tN;void main(){float r=dot(u,u);if(sp>.5){float k=max(0.,1.-r*.9);gl_FragColor=vec4(c.rgb*k*c.a,0.);return;}float n=texture2D(tN,u*.16+vec2(sd*.13,sd*.07)).g;float k=smoothstep(1.,.1,r+(n-.5)*1.1)*smoothstep(-1.,-.2,u.y)*c.a;gl_FragColor=vec4(c.rgb*k*(.75+.5*n),k);}` }));
  m.frustumCulled = false; m.renderOrder = 20; m.visible = false;
  return {
    mesh: m,
    puff(x, y, z, vx, vy, vz, size, life, col, alpha) { if (list.length >= N) list.shift(); list.push({ x, y, z, vx, vy, vz, size, life, t: 0, col, alpha }); },
    spark(x, y, z, vx, vy, vz) { if (list.length >= N) list.shift(); list.push({ x, y, z, vx, vy, vz, size: .012, life: .25 + Math.random() * .35, t: 0, spark: 1 }); },
    clear() { list.length = 0; },
    update(dt) {
      let n = 0; for (let i = list.length - 1; i >= 0; i--) { const p = list[i]; p.t += dt; if (p.t > p.life) { list.splice(i, 1); continue; } p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.spark) p.vy -= 9.8 * dt; else { const e = Math.exp(-dt * 2.2); p.vx *= e; p.vy = p.vy * e + .12 * dt; p.vz *= e; } }
      for (const p of list) { const k = p.t / p.life; A.set([p.x, p.y, p.z, p.spark ? p.size : p.size * (.35 + 1.9 * Math.sqrt(k))], n * 4); if (p.spark) { B.set([9, 4.2, 1.2, 1 - k], n * 4); D.set([p.vx * .035, p.vy * .035, p.vz * .035], n * 3); } else { B.set([...p.col, p.alpha * Math.min(1, k * 9) * (1 - k) ** 1.4], n * 4); D.set([0, 0, 0], n * 3); } n++; }
      m.visible = n > 0; g.instanceCount = n; a.needsUpdate = b.needsUpdate = d.needsUpdate = true;
    }
  };
}
