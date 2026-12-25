// Materials: three.js standard materials with baked light, one real-time sun through stained glass, a boxed reflection probe, leaves that let light through and water at the foot of everything.
import * as THREE from './lib/three.module.min.js';

export const SUN = new THREE.Vector3(.78335, .57358, -.2395).normalize();      // towards the sun; replaced by the built scene's value
export const U = {
  time: { value: 0 }, night: { value: 0 }, lmD: { value: null }, lmDR: { value: null }, lmN: { value: null }, lmNR: { value: null }, glass: { value: null }, sunD: { value: SUN }, sunC: { value: new THREE.Color() },
  probe: { value: new THREE.Vector3() }, specK: { value: 1 }, shadow: { value: null }, shadowM: { value: new THREE.Matrix4() }, ripple: { value: null }, clipY: { value: -9 },
};
const M = 16;

export const GLSL = {
  glass: /* glsl */`
uniform sampler2D glass; uniform vec3 sunD;
vec3 glassTint(vec3 p){                        // colour of the sunlight that reaches p: white, or the pane of the great window it came through
  float t=(17.42-p.x)/sunD.x; vec3 h=p+sunD*t; vec2 q=vec2(-h.z,h.y);
  if(t<0.||abs(q.x)>3.6||q.y<1.6||q.y>12.||(q.y>8.4&&length(q-vec2(0.,8.4))>3.6)) return vec3(1.);
  vec3 c=textureLod(glass,vec2(q.x/7.2+.5,1.-(q.y-1.6)/10.4),clamp(log2(t*1.1+.6),0.,6.)).rgb; return c*c*1.25;
}`,
  caustic: /* glsl */`
float caustic(vec2 p,float t){
  mat2 m=mat2(-.7,.71,-.71,-.7)*1.23; float c=1.; vec2 q=p*1.15+vec2(t*.07,-t*.05);
  for(int i=0;i<3;i++){ q=m*q+vec2(1.7,9.2)*float(i); vec2 s=q+vec2(sin(q.y*1.9+t*.9),cos(q.x*1.7-t*.8))*.33; vec2 f=fract(s)-.5; c=min(c,length(f+vec2(sin(t*.6+s.y),cos(t*.5+s.x))*.13)); }
  return pow(clamp(1.-c*1.25,0.,1.),5.)*3.2;
}`,
  noise: /* glsl */`
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }`,
};

const VERT_PARS = /* glsl */`
varying vec3 vWP; varying vec3 vDay; varying vec3 vNgt; uniform float time;
#ifdef BAKED_MAP
attribute vec2 lmuv; varying vec2 vLm;
#else
attribute vec4 aDay; attribute vec4 aNight;
#endif
#ifdef BOOK
attribute float page; varying float vPage;
#endif`;
const FRAG_PARS = /* glsl */`
varying vec3 vWP; varying vec3 vDay; varying vec3 vNgt; uniform float time,night,specK,clipY; uniform vec3 probe;
#ifdef BAKED_MAP
varying vec2 vLm; uniform sampler2D lmD,lmDR,lmN,lmNR;
#endif
#ifdef BOOK
varying float vPage;
#endif
${GLSL.glass}${GLSL.caustic}${GLSL.noise}
vec3 boxR(vec3 p,vec3 r){ vec3 a=(vec3(17.,15.,8.5)-p)/r,b=(vec3(-17.,0.,-8.5)-p)/r,m=max(a,b); float d=min(min(m.x,m.y),m.z); return normalize(p+r*d-probe); }`;
// light that was path-traced beforehand
const LIGHT = /* glsl */`
#if defined(RE_IndirectDiffuse)
  vec3 Ld,Ln;
  #ifdef BAKED_MAP
    Ld=texture2D(lmD,vLm).rgb; Ln=texture2D(lmN,vLm).rgb; Ld=Ld*Ld*Ld*5.; Ln=Ln*Ln*Ln*5.;
    #ifdef USE_NORMALMAP_TANGENTSPACE
      vec3 bn=normalize(vec3(mapN.x,-mapN.y,mapN.z));       // how much of the light came from each of three sides
      vec3 bw=max(vec3(dot(bn,vec3(.8165,0.,.57735)),dot(bn,vec3(-.40825,.70711,.57735)),dot(bn,vec3(-.40825,-.70711,.57735))),0.); bw*=bw; bw/=bw.x+bw.y+bw.z;
      Ld*=dot(bw,texture2D(lmDR,vLm).rgb)*2.5; Ln*=dot(bw,texture2D(lmNR,vLm).rgb)*2.5;
    #endif
  #else
    Ld=clamp(vDay,0.,16.); Ln=clamp(vNgt,0.,16.);      // multisampling reads past the edge of a triangle, where these can go negative
  #endif
  vec3 Lb=Ld*1.45*(1.-night)+Ln*mix(.24,1.,night);
  #ifdef LEAF
    Lb*=1.7;
  #endif
  float wet=smoothstep(.62,.26,vWP.y);
  vec3 wn=inverseTransformDirection(geometryNormal,viewMatrix);
  Lb*=1.+2.2*exp(-dot(Lb,vec3(.3,.6,.1))*14.);              // eyes adjust to the dark corners
  { vec3 q=cameraPosition-vWP; float d=dot(q,q); Lb+=vec3(1.,.62,.32)*mix(.075,.11,night)*max(dot(wn,q)/sqrt(d+.01)*.8+.2,0.)/(1.+d*.35); }      // a small lantern in your hand
  if(vWP.y<7.5){ float k=caustic(vWP.xz*.8+vWP.y*vec2(.6,.45),time); if(vWP.y<.28) Lb*=.62+.75*k; else Lb*=1.+(k-.30)*.55*smoothstep(7.5,.3,vWP.y)*(.55-.45*wn.y); }
  irradiance=Lb*PI;
#endif
#if defined(USE_ENVMAP)&&defined(RE_IndirectSpecular)
  vec3 rv=reflect(-geometryViewDir,geometryNormal); rv=normalize(mix(rv,geometryNormal,material.roughness*material.roughness)); rv=inverseTransformDirection(rv,viewMatrix);
  float so=clamp(dot(Lb,vec3(.3,.6,.1))*mix(1.1,2.6,night),0.,1.); so=mix(so,1.,.12);
  radiance+=textureCubeUV(envMap,boxR(vWP,rv),material.roughness).rgb*so*specK;
#endif`;

export function patch(m, o = {}) {
  m.defines = { ...(m.defines || {}), ...(o.map ? { BAKED_MAP: '' } : {}), ...(o.book ? { BOOK: '' } : {}), ...(o.leaf ? { LEAF: '' } : {}) };
  m.onBeforeCompile = s => {
    for (const k of ['time', 'night', 'lmD', 'lmDR', 'lmN', 'lmNR', 'glass', 'sunD', 'probe', 'specK', 'clipY']) s.uniforms[k] = U[k];
    let v = s.vertexShader.replace('#include <common>', '#include <common>\n' + VERT_PARS);
    v = v.replace('#include <project_vertex>', /* glsl */`
      vec4 wp0=vec4(transformed,1.);
      #ifdef USE_INSTANCING
        wp0=instanceMatrix*wp0;
      #endif
      vWP=(modelMatrix*wp0).xyz;
      ${o.sway ? `{ vec3 q=vWP; float a=${o.sway.toFixed(3)}*smoothstep(${o.swayY || '1.,9.'},q.y); transformed+=a*vec3(sin(time*.9+q.x*.7+q.y*.4)+.5*sin(time*2.3+q.z*2.),.35*sin(time*1.7+q.x*2.+q.z),cos(time*.8+q.z*.6)+.4*sin(time*2.9+q.y*2.5)); }` : ''}
      ${o.map ? 'vLm=lmuv;vDay=vNgt=vec3(0.);' : `vDay=aDay.rgb; vDay=vDay*vDay*vDay*${M}.; vNgt=aNight.rgb; vNgt=vNgt*vNgt*vNgt*${M}.;`}
      #include <project_vertex>`);
    if (o.book) v = v.replace('#include <uv_vertex>', /* glsl */`#include <uv_vertex>
      { float t=floor(aDay.a*255.+.5); vec2 q=(vec2(mod(t,16.),floor(t/16.))+vec2(.02+uv.x*.96,.004+uv.y*.992))/vec2(16.,2.); vMapUv=q; vPage=page>.5?page+uv.x*.9:0.;
        #ifdef USE_NORMALMAP
          vNormalMapUv=q;
        #endif
        #ifdef USE_ROUGHNESSMAP
          vRoughnessMapUv=q; vMetalnessMapUv=q;
        #endif
      }`);
    s.vertexShader = v;
    let f = s.fragmentShader.replace('#include <common>', '#include <common>\n' + FRAG_PARS).replace('#include <clipping_planes_fragment>', 'if(vWP.y<clipY) discard;\n#include <clipping_planes_fragment>');
    f = f.replace('#include <lights_fragment_maps>', LIGHT);
    f = f.replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replaceAll('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight ); directLight.color*=glassTint(vWP);\n#ifdef BAKED_MAP\n if(abs(vWP.x)<16.9&&(vWP.y>10.05||(vWP.y<.22&&abs(vWP.z)>8.3))||(vWP.x<-16.9&&(abs(vWP.z)>8.44||(vWP.y>10.&&vWP.z*vWP.z/72.25+(vWP.y-10.)*(vWP.y-10.)/25.>.975)))) directLight.color*=0.;\n#endif\n if(vWP.y<.28) directLight.color*=.45+1.5*caustic(vWP.xz*.8,time);'));
    if (o.leaf) f = f.replace('#include <lights_fragment_end>', `#if NUM_DIR_LIGHTS > 0
      reflectedLight.directDiffuse+=directLight.color*(saturate(dot(-geometryNormal,directLight.direction))*.75+.22)*material.diffuseColor*${o.leaf}*RECIPROCAL_PI;
      #endif
      #include <lights_fragment_end>`);
    // the tide line: darker and shinier near the water, a little algae under it
    f = f.replace('#include <metalnessmap_fragment>', /* glsl */`#include <metalnessmap_fragment>
      { float e=vn(vWP.xz*3.+vWP.y*2.)*.16; float w=smoothstep(.50+e,.30+e*.5,vWP.y); ${o.leaf ? 'w*=.0;' : o.book ? 'w*=.35;' : ''} diffuseColor.rgb*=1.-.45*w; roughnessFactor=mix(roughnessFactor,.12,w*.8);
        ${o.moss ? 'float mo=smoothstep(.42,.75,vn(vWP.xz*1.7+vWP.y*vec2(1.3,2.1))*.6+vn(vWP.xz*7.+vWP.y*5.)*.4+.32*smoothstep(1.6,.2,vWP.y)-.12); mo*=smoothstep(2.6,.3,vWP.y); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.07,.10,.025)*(.6+.8*vn(vWP.xz*40.+vWP.y*31.)),mo*.8); roughnessFactor=mix(roughnessFactor,.85,mo*(1.-w));' : ''}
        #ifdef BOOK
          if(vPage>.5){ diffuseColor.rgb=vec3(.58,.49,.35)*(.86+.10*sin(vPage*260.)*clamp(1.5-fwidth(vPage)*90.,0.,1.)); roughnessFactor=.9; metalnessFactor=0.; }
        #endif
      }`);
    f = f.replace('#include <opaque_fragment>', '#include <opaque_fragment>\n if(!(dot(abs(gl_FragColor.rgb),vec3(1.))<600.)) gl_FragColor.rgb=diffuseColor.rgb*.1;\n gl_FragColor.rgb=max(gl_FragColor.rgb,0.);');      // one invalid pixel would grow into a black square in the reflection
    s.fragmentShader = f;
  };
  m.customProgramCacheKey = () => JSON.stringify(o);
  return m;
}

const FULL = `varying vec3 vWP; varying vec2 vUv; void main(){ vUv=uv; vWP=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vWP,1.); }`;
export function glassMaterial(map, big) {     // panes glow with the sky and the sun behind them
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: { map: { value: map }, night: U.night, sunD: U.sunD, time: U.time, clipY: U.clipY }, vertexShader: FULL,
    fragmentShader: /* glsl */`uniform sampler2D map; uniform float night,time,clipY; uniform vec3 sunD; varying vec3 vWP; varying vec2 vUv; ${GLSL.noise}
    void main(){ if(vWP.y<clipY) discard; vec3 d=normalize(vWP-cameraPosition),c=texture2D(map,vUv).rgb; c*=c; float n=vn(vUv*vec2(90.,130.)),s=max(dot(d,sunD),0.);
      vec3 day=vec3(1.9,1.85,1.75)*(.75+.5*n)+vec3(1.,.72,.4)*(2.2*pow(s,3.)+4.*pow(s,24.)+60.*pow(s,700.))${big ? '' : '*.6'}; vec3 ngt=vec3(.10,.16,.34)*(.7+.6*n)+vec3(.5,.7,1.)*(.12*pow(s,6.)+.9*pow(s,160.));
      gl_FragColor=vec4(c*mix(day,ngt,night)*${big ? '1.15' : '.9'}${big ? '+vec3(.05,.03,.012)*(1.-smoothstep(0.,.02,dot(c,vec3(1.))))*mix(.6,.35,night)' : ''},1.); }`,
  });
}
export function makeSky(map) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(70, 32, 20), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: { map: { value: map }, night: U.night, sunD: U.sunD, time: U.time },
    vertexShader: `varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: /* glsl */`uniform sampler2D map; uniform float night,time; uniform vec3 sunD; varying vec3 vD; ${GLSL.noise}
    void main(){ vec3 d=normalize(vD); vec2 q=vec2(atan(-d.z,d.x)/6.28318+.5,1.-clamp(asin(clamp(d.y,0.,1.))/1.5708,0.,1.)); vec3 c=textureLod(map,q,0.).rgb; c=c*c*c*${M}.; float s=max(dot(d,sunD),0.);
      vec3 day=c*vec3(.07,.115,.20)+vec3(1.,.7,.4)*(.8*pow(s,8.)+200.*smoothstep(.9994,.9998,s));
      vec2 g=vec2(atan(d.z,d.x)*60.,d.y*90.),i=floor(g); float h=h21(i); vec2 o=fract(g)-.5-.35*vec2(h21(i+7.)-.5,h21(i+3.)-.5); float st=step(.86,h)*smoothstep(.10,.0,length(o))*(.6+.4*sin(time*(1.+h*4.)+h*40.))*3.*fract(h*91.);
      float mo=smoothstep(.99925,.99945,s)*(.65+.35*vn(d.yz*150.)); float cl=dot(c,vec3(.33))*.02;
      vec3 ngt=vec3(.016,.030,.075)+vec3(.02,.03,.06)*(1.-d.y)+cl*vec3(.5,.7,1.)+st*vec3(.8,.9,1.)+mo*vec3(7.,8.,10.)+vec3(.12,.18,.32)*pow(s,40.);
      gl_FragColor=vec4(mix(day,ngt,smoothstep(.3,.9,night)),1.); }`,
  })); m.renderOrder = -5; m.frustumCulled = false; return m;
}
