// The lens: glow round bright things, a film curve, a little grain.
import * as THREE from 'three';
import { HEAD } from './glsl.js';
const V = `in vec3 position; out vec2 v; void main(){ v=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }`;
export function createPost(renderer) {
  const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); const cam = new THREE.Camera(), sc = new THREE.Scene(), quad = new THREE.Mesh(tri); quad.frustumCulled = false; sc.add(quad);
  const T = (t) => ({ value: t }), px = () => ({ value: new THREE.Vector2() }), mk = (f, u, o = {}) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: V, fragmentShader: HEAD + 'in vec2 v; out vec4 o; ' + f, uniforms: u, depthTest: false, depthWrite: false, ...o });
  const rt = () => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }), q1 = rt(), q2 = rt(), e1 = rt(), e2 = rt(), s1 = rt(), s2 = rt();
  const down = mk(`uniform sampler2D t; uniform vec2 p; uniform float k; void main(){ vec3 s=vec3(0.); for(int i=0;i<4;i++){ vec3 a=min(texture(t,v+(vec2(i&1,i>>1)-.5)*p).rgb,12.); s+=k>.5?a*smoothstep(.25,1.4,max(a.r,max(a.g,a.b))):a; } o=vec4(s*.25,1.); }`, { t: T(null), p: px(), k: T(0) });
  const blur = mk(`uniform sampler2D t; uniform vec2 d; void main(){ vec3 s=texture(t,v).rgb*.196; s+=(texture(t,v+d*1.41).rgb+texture(t,v-d*1.41).rgb)*.297; s+=(texture(t,v+d*3.29).rgb+texture(t,v-d*3.29).rgb)*.094; s+=(texture(t,v+d*5.2).rgb+texture(t,v-d*5.2).rgb)*.011; o=vec4(s,1.); }`, { t: T(null), d: px() });
  const comp = mk(`uniform sampler2D t,a,b,c; uniform float uSeed,uExp,uGrain; void main(){ vec3 x=texture(t,v).rgb; x+=texture(a,v).rgb*.16+texture(b,v).rgb*.10+texture(c,v).rgb*.07; x*=uExp; vec2 q=v-.5; x*=1.-.42*dot(q,q); x=clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); x=pow(x,vec3(1./2.2)); float l=dot(x,vec3(.299,.587,.114)); x=mix(vec3(l),x,1.12); x=max(x-.012,0.)*1.012; float g=fract(sin(dot(gl_FragCoord.xy+uSeed*17.3,vec2(12.9898,78.233)))*43758.5453)+fract(sin(dot(gl_FragCoord.xy+uSeed*7.1,vec2(39.346,11.135)))*24634.6345)-1.; x+=g*uGrain; o=vec4(x,1.); }`, { t: T(null), a: T(q1.texture), b: T(e1.texture), c: T(s1.texture), uSeed: T(0), uExp: T(1), uGrain: T(0.008) });
  // Inside the disc the march has to take long steps, so its grain shows; there
  // the layer is spread over nine texels (uK), which that grain averages out over.
  const lay = mk(`uniform sampler2D t; uniform vec2 p; uniform float uK; void main(){ vec4 s=texture(t,v)*.4; s+=(texture(t,v+p*vec2(.75,.25))+texture(t,v+p*vec2(-.25,.75))+texture(t,v+p*vec2(-.75,-.25))+texture(t,v+p*vec2(.25,-.75)))*.15; if(uK>.01){ vec4 b=vec4(0.); for(int i=-1;i<2;i++) for(int j=-1;j<2;j++) b+=texture(t,v+p*vec2(i,j)); s=mix(s,b/9.,uK); } o=s; }`, { t: T(null), p: px(), uK: T(0) }, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
  const pass = (m, t) => { quad.material = m; renderer.setRenderTarget(t); renderer.render(sc, cam); }; let W = 0, H = 0;
  function size(w, h) { if (w === W && h === H) return; W = w; H = h; for (const [k, L] of [[4, [q1, q2]], [12, [e1, e2]], [32, [s1, s2]]]) for (const t of L) t.setSize(Math.ceil(w / k), Math.ceil(h / k)); }
  const two = (a, b, x, y) => { blur.uniforms.t.value = a.texture; blur.uniforms.d.value.set(x, 0); pass(blur, b); blur.uniforms.t.value = b.texture; blur.uniforms.d.value.set(0, y); pass(blur, a); };
  return {
    /** Lays a smaller picture over the current one. */
    lay(src, dst, soft = 0) { lay.uniforms.uK.value = soft; lay.uniforms.t.value = src.texture; lay.uniforms.p.value.set(1 / src.width, 1 / src.height); const ac = renderer.autoClear; pass(lay, dst); renderer.autoClear = ac; },
    finish(src, w, h, o, target = null) { size(w, h); const d = down.uniforms; d.t.value = src.texture; d.p.value.set(2 / w, 2 / h); d.k.value = 1; pass(down, q1); two(q1, q2, 4 / w, 4 / h); d.k.value = 0; d.t.value = q1.texture; d.p.value.set(6 / w, 6 / h); pass(down, e1); two(e1, e2, 12 / w, 12 / h); d.t.value = e1.texture; d.p.value.set(16 / w, 16 / h); pass(down, s1); two(s1, s2, 34 / w, 34 / h); comp.uniforms.t.value = src.texture; comp.uniforms.uSeed.value = o.seed || 0; comp.uniforms.uExp.value = o.exp ?? 1; comp.uniforms.uGrain.value = o.grain ?? 0.007; pass(comp, target); renderer.setRenderTarget(null); },
  };
}
