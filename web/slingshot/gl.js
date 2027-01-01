// The small amount of WebGL 2 that every piece shares: programs, float targets, one noise texture, full-screen passes.
export const COMMON = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform vec2 uRes; uniform float uTime, uFrame; uniform sampler2D uNoise;
#define PI 3.14159265
mat2 rot(float a){ float c=cos(a),s=sin(a); return mat2(c,-s,s,c); }
float hash(vec3 p){ p=fract(p*.3183099+vec3(.1,.17,.13)); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float noise(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); vec2 g=textureLod(uNoise,(i.xy+vec2(37.,239.)*i.z+f.xy+.5)/256.,0.).yx; return mix(g.x,g.y,f.z); }
float fbm(vec3 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*noise(p); p=p*2.03+vec3(7.1,3.3,1.7); a*=.5; } return s; }
float dither(vec2 p){ return fract(52.9829189*fract(dot(p+5.588238*mod(uFrame,64.),vec2(.06711056,.00583715)))); }
vec2 screen(vec2 f){ return (2.*f-uRes)/min(uRes.x,uRes.y); }
`;
const QUAD = `#version 300 es
void main(){ vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.); gl_Position=vec4(p,0.,1.); }`;

export function kit(gl) {
  const empty = gl.createVertexArray(), base = { time: 0, frame: 0 };
  const shader = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  // frag and vert are bodies; COMMON goes in front. feedback lists the values a vertex shader writes back to a buffer
  const program = (frag, vert, feedback) => {
    const p = gl.createProgram(), vs = shader(gl.VERTEX_SHADER, vert ? COMMON + vert : QUAD), fs = shader(gl.FRAGMENT_SHADER, COMMON + 'out vec4 o;\n' + frag);
    gl.attachShader(p, vs); gl.attachShader(p, fs); if (feedback) gl.transformFeedbackVaryings(p, feedback, gl.INTERLEAVED_ATTRIBS); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error([gl.getShaderInfoLog(vs), gl.getShaderInfoLog(fs), gl.getProgramInfoLog(p)].join('\n'));
    const at = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const u = gl.getActiveUniform(p, i), name = u.name.replace('[0]', ''); at[name] = { loc: gl.getUniformLocation(p, u.name), type: u.type }; }
    return { p, at };
  };
  const texture = (w, h, { inner = gl.RGBA16F, format = gl.RGBA, type = gl.HALF_FLOAT, data = null, wrap = gl.CLAMP_TO_EDGE, filter = gl.LINEAR } = {}) => {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, inner, w, h, 0, format, type, data);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, wrap], [gl.TEXTURE_WRAP_T, wrap]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t;
  };
  const target = (w, h) => { w = Math.max(2, Math.round(w)); h = Math.max(2, Math.round(h)); const tex = texture(w, h), fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); return { tex, fb, w, h }; };
  const drop = t => { if (t) { gl.deleteTexture(t.tex); gl.deleteFramebuffer(t.fb); } };
  const pair = (w, h) => { let a = target(w, h), b = target(w, h); return { get now() { return a; }, get next() { return b; }, swap() { [a, b] = [b, a]; }, drop() { drop(a); drop(b); } }; };

  // Noise whose two channels are the same grid shifted, so one read gives two layers of a 3D noise
  const N = 256, grid = new Uint8Array(N * N), rg = new Uint8Array(N * N * 4); let seed = 7; const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < N * N; i++) grid[i] = random() * 256; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = (y * N + x) * 4; rg[i + 1] = grid[y * N + x]; rg[i] = grid[((y + 239) % N) * N + (x + 37) % N]; rg[i + 3] = 255; }
  const noise = texture(N, N, { inner: gl.RGBA8, type: gl.UNSIGNED_BYTE, data: rg, wrap: gl.REPEAT });

  const use = (prog, to, values) => {
    gl.useProgram(prog.p); gl.bindFramebuffer(gl.FRAMEBUFFER, to ? to.fb : null); const w = to ? to.w : gl.canvas.width, h = to ? to.h : gl.canvas.height; gl.viewport(0, 0, w, h); let unit = 0;
    const set = (k, v) => { const u = prog.at[k]; if (!u) return; switch (u.type) {
      case gl.SAMPLER_2D: gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, v); gl.uniform1i(u.loc, unit++); break;
      case gl.FLOAT: v.length ? gl.uniform1fv(u.loc, v) : gl.uniform1f(u.loc, v); break; case gl.INT: gl.uniform1i(u.loc, v); break;
      case gl.FLOAT_VEC2: gl.uniform2fv(u.loc, v); break; case gl.FLOAT_VEC3: gl.uniform3fv(u.loc, v); break; case gl.FLOAT_VEC4: gl.uniform4fv(u.loc, v); } };
    set('uRes', [w, h]); set('uTime', base.time); set('uFrame', base.frame); set('uNoise', noise); for (const k in values) set(k, values[k]);
  };
  const pass = (prog, to, values) => { use(prog, to, values); gl.bindVertexArray(empty); gl.drawArrays(gl.TRIANGLES, 0, 3); };
  return { gl, program, target, pair, drop, use, pass, base };
}
