// Everything drawn as a point of light: real stars, the galaxy's brightest
// stars, the crowd around the middle, and the thousands of other galaxies.
import * as THREE from 'three';
import { HEAD, EYE, PROJ } from './glsl.js';
import { STAR_POS, STAR_MC, GAL_POS, GAL_KIND } from './data.js';
import { rng, clamp, sub, mul, len, smooth, RAD } from './maths.js';
import { KPC, GC, MILKY, MLY, G, GALAXIES } from './places.js';
import { armStrength } from './galaxy.js';

/** Color of a star from its B-V index, softened. */
export function starColor(bv) { const t = clamp((bv + 0.35) / 2.1), a = [[0.62, 0.74, 1], [0.80, 0.88, 1], [1, 0.96, 0.90], [1, 0.84, 0.62], [1, 0.66, 0.40]], i = Math.min(3, Math.floor(t * 4)), f = t * 4 - i; return [0, 1, 2].map((k) => a[i][k] + (a[i + 1][k] - a[i][k]) * f); }

// flux falls with distance squared; anything under a pixel is dimmed, never dropped
const V = `in vec3 position; in vec4 aC; in float aM; out vec3 c; out float g; uniform vec3 uCam; uniform float uUnit,uM0,uS,uMax,uFade,uSoft,uNear; uniform vec3 uBox; uniform float uGate; ${EYE} ${PROJ}
void main(){ vec3 d=position-uCam; float ld=length(d); float dly=max(ld*uUnit,1e-9); float m=aM+5.*log(dly/32.616)/log(10.); float f=pow(10.,-.4*(m-uM0)); f*=uFade; if(uSoft>0.) f*=mix(1.,.04+smoothstep(.012,.075,abs(d.z)/ld),uSoft);
  float s=uS; float r=1.5*s, b=f; if(f>1.){ float e=pow(f,.36); r=min(1.5*s*e,uMax*s); b=min(f/(e*e),1.7); } g=smoothstep(3.*s,9.*s,r); vec4 p=proj(d); if(f<.004||(uNear>0.&&ld<uNear)) p=vec4(9.,9.,9.,1.); gl_Position=p; float px=max(r*2.,2.2*max(s,.5)); b*=min(1.,(r*r*4.)/(px*px)); gl_PointSize=px*(1.+g*2.2); c=aC.rgb*b; }`;
const F = `in vec3 c; in float g; out vec4 o; void main(){ vec2 q=gl_PointCoord*2.-1.; float r=length(q); if(r>1.) discard; float k=r*(1.+g*2.2); float core=exp(-k*k*2.3), halo=.10*g*max(0.,1./(1.+k*k*2.2)-.075)*(1.-r); o=vec4(mix(c,vec3(max(c.r,max(c.g,c.b))),.55*core*g)*(core*1.25+halo),1.); }`;
const mat = (vs, fs, u) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: HEAD + vs, fragmentShader: HEAD + fs, uniforms: u, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor });
const eyeU = () => ({ uCam: { value: new THREE.Vector3() }, uR: { value: new THREE.Vector3() }, uUp: { value: new THREE.Vector3() }, uF: { value: new THREE.Vector3() }, uT: { value: new THREE.Vector2() }, uH: { value: 1080 }, uS: { value: 1 }, uFade: { value: 1 } });
const cloud = (pos, col, mag, m) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aC', new THREE.BufferAttribute(col, 4, true)); g.setAttribute('aM', new THREE.BufferAttribute(mag, 1)); const p = new THREE.Points(g, m); p.frustumCulled = false; const s = new THREE.Scene(); s.add(p); return { s, u: m.uniforms, g }; };
const starMat = (unit, max = 26) => mat(V, F, { ...eyeU(), uUnit: { value: unit }, uM0: { value: 3 }, uMax: { value: max }, uNear: { value: 0 }, uSoft: { value: 0 }, uBox: { value: new THREE.Vector3() }, uGate: { value: 0 } });
const put = (col, i, c, a = 255) => { col[i * 4] = Math.round(c[0] * 255); col[i * 4 + 1] = Math.round(c[1] * 255); col[i * 4 + 2] = Math.round(c[2] * 255); col[i * 4 + 3] = a; };

export function createStars(renderer, galaxies, { many = 1 } = {}) {
  const cam = new THREE.Camera(), r = rng(4242), gauss = () => Math.sqrt(-2 * Math.log(r() + 1e-12)) * Math.cos(6.2831853 * r());
  // ---------- real stars ----------
  const nR = STAR_MC.length / 2, cR = new Uint8Array(nR * 4), mR = new Float32Array(nR); for (let i = 0; i < nR; i++) { put(cR, i, starColor(STAR_MC[i * 2 + 1] / 100)); mR[i] = STAR_MC[i * 2] / 100; } const real = cloud(STAR_POS, cR, mR, starMat(1));
  // ---------- the Milky Way's bright stars: strewn where the map has light (modelled) ----------
  const row = galaxies.map(MILKY).row, nD = Math.round(90000 * many), pD = new Float32Array(nD * 3), cD = new Uint8Array(nD * 4), mD = new Float32Array(nD);
  for (let i = 0; i < nD;) { const young = r() < 0.72, R = young ? 3 + 14 * Math.pow(r(), 0.8) : -2.9 * Math.log(1 - r() * 0.997), a = r() * 6.2831853, x = R * Math.cos(a), y = R * Math.sin(a); if (R > 17) continue; if (young && r() > (0.05 + armStrength(row, x, y)) * Math.exp(-Math.max(0, R - 6) / 6)) continue; const z = gauss() * (young ? 0.045 : 0.26 * (R < 2 ? 1.5 : 1)); pD.set([x, y, z], i * 3); put(cD, i, starColor(young ? -0.25 + 0.35 * r() * r() + (r() < 0.08 ? 1.6 : 0) : 0.75 + 0.8 * r())); mD[i] = young ? -3.6 - 3.4 * Math.pow(r(), 3.5) : -1.2 - 2.4 * Math.pow(r(), 3); i++; }
  const disc = cloud(pD, cD, mD, starMat(KPC, 20));
  // ---------- globular clusters: about 150 are known; these are strewn, not placed ----------
  const nG = 150, pG = new Float32Array(nG * 3), cG = new Uint8Array(nG * 4), mG = new Float32Array(nG); for (let i = 0; i < nG; i++) { const R = 1.2 + 26 * Math.pow(r(), 2.4), z = r() * 2 - 1, a = r() * 6.283, k = Math.sqrt(1 - z * z); pG.set([R * k * Math.cos(a), R * k * Math.sin(a), R * z * 0.8], i * 3); put(cG, i, starColor(0.75)); mG[i] = -7.3 + gauss() * 0.9; } const globs = cloud(pG, cG, mG, starMat(KPC, 9));
  // ---------- the crowd round the black hole, at every scale ----------
  const nN = Math.round(9000 * many), pN = new Float32Array(nN * 3), cN = new Uint8Array(nN * 4), mN = new Float32Array(nN); for (let i = 0; i < nN; i++) { const R = 0.012 * Math.pow(20000, Math.pow(r(), 0.62)), z = r() * 2 - 1, a = r() * 6.283, k = Math.sqrt(1 - z * z); pN.set([R * k * Math.cos(a), R * k * Math.sin(a), R * z * 0.75], i * 3); put(cN, i, starColor(r() < 0.25 ? -0.2 : 0.7 + r())); mN[i] = 7.5 - 10.5 * Math.pow(r(), 2.6); } const nucleus = cloud(pN, cN, mN, starMat(1, 7));
  // ---------- stars to fly past, anywhere in the disc: a box that wraps round the eye (modelled) ----------
  const wrap = (box, m0, m1, n) => { const p = new Float32Array(n * 3), c = new Uint8Array(n * 4), m = new Float32Array(n); for (let i = 0; i < n; i++) { p.set([r() * box, r() * box, r() * box], i * 3); put(c, i, starColor(r() < 0.2 ? -0.1 + r() * 0.3 : 0.4 + r() * 1.3), Math.floor(r() * 256)); m[i] = m0 + (m1 - m0) * r(); }
    const mt = mat(V.replace('vec3 d=position-uCam;', 'vec3 d=mod(position-uCam,uBox)-uBox*.5; float ed=length(d)/(uBox.x*.5);').replace('f*=uFade;', 'f*=uFade*(1.-smoothstep(.6,1.,ed))*step(aC.a,uGate);'), F, { ...eyeU(), uUnit: { value: 1 }, uM0: { value: 3 }, uMax: { value: 16 }, uNear: { value: 0 }, uSoft: { value: 0 }, uBox: { value: new THREE.Vector3(box, box, box) }, uGate: { value: 1 } }); return { ...cloud(p, c, m, mt), box }; };
  const wraps = [wrap(120, 1, 9, Math.round(3500 * many)), wrap(900, -1.5, 4, Math.round(6000 * many)), wrap(6000, -4, 0.5, Math.round(8000 * many))];
  // ---------- other galaxies: real places, drawn as small smudges ----------
  const nX = GAL_KIND.length / 2, pX = new Float32Array(nX * 3), cX = new Uint8Array(nX * 4), mX = new Float32Array(nX); for (let i = 0; i < nX; i++) { for (let k = 0; k < 3; k++) pX[i * 3 + k] = GAL_POS[i * 3 + k] / 40 + (r() - 0.5) * 0.025; const sp = GAL_KIND[i * 2 + 1]; put(cX, i, sp ? [0.56 + 0.16 * r(), 0.76, 1] : [1, 0.76, 0.46], Math.floor(r() * 256)); mX[i] = GAL_KIND[i * 2]; }
  const VX = `in vec3 position; in vec4 aC; in float aM; out vec4 c; out vec3 k; uniform vec3 uCam; uniform float uH,uS,uFade; ${EYE} ${PROJ} void main(){ vec3 d=position-uCam; float l=length(d); float px=aM*1e-3/l/uT.y*uH*.62; float s=uS; float mn=(2.7+1.5*clamp((aM-30.)/170.,0.,1.))*s; vec4 p=proj(d); float near=smoothstep(150.*s,60.*s,px); float b=px*1.5<mn?pow(max(px*1.5/mn,.0),.75):1.; float far=smoothstep(12.,120.,length(uCam)); b=min(1.,b*(1.+.25*far))*mix(1.,.72+.08*far,smoothstep(300.,900.,l)); gl_PointSize=max(px*1.5,mn*(1.+.4*far)); if(b*uFade<.004||near<.01) p=vec4(9.,9.,9.,1.); gl_Position=p; c=vec4(aC.rgb*b*uFade*near,aC.a); k=vec3(smoothstep(6.*s,16.*s,gl_PointSize),aC.a*6.283*7.,fract(aC.a*13.7)); }`;
  const FX = `in vec4 c; in vec3 k; out vec4 o; void main(){ vec2 q=gl_PointCoord*2.-1.; float r0=length(q); if(r0>1.) discard; float a=k.y, sm=step(.95,c.b)*1.; vec2 e=vec2(q.x*cos(a)-q.y*sin(a),q.x*sin(a)+q.y*cos(a)); float ax=mix(.62,mix(.24,.95,k.z),sm); e.y/=mix(1.,ax,k.x); float r=length(e); float th=atan(e.y,e.x); float arms=mix(1.,.55+.75*pow(.5+.5*cos(2.*th+5.*log(r+.06)+a),2.),k.x*sm*smoothstep(.12,.3,r)); float v=mix(exp(-r0*r0*3.),(exp(-r*4.2)*1.1*arms+.9*exp(-r*r*40.))*smoothstep(1.,.7,r),k.x); v*=1.-r0*r0; vec3 col=mix(c.rgb,vec3(1.,.86,.66)*max(c.r,c.b),k.x*sm*exp(-r*r*18.)); o=vec4(col*v*3.6,1.); }`;
  const X = cloud(pX, cX, mX, mat(VX, FX.replaceAll('smoothstep(1.,.7,r)', '(1.-smoothstep(.7,1.,r))'), eyeU())); X.u.uCam.value = new THREE.Vector3(); X.s.children[0].material.vertexShader = X.s.children[0].material.vertexShader.replace('smoothstep(150.*s,60.*s,px)', '1.-smoothstep(60.*s,150.*s,px)');
  function go(L, view, camPos, h, o = {}) { const u = L.u; u.uCam.value.set(...camPos); u.uR.value.set(...view.r); u.uUp.value.set(...view.u); u.uF.value.set(...view.f); u.uT.value.set(...view.tan); u.uH.value = h; u.uS.value = h * Math.min(1, view.tan[0] / view.tan[1]) / 1080; u.uFade.value = o.fade ?? 1; if (u.uM0) u.uM0.value = o.m0 ?? 3; if (u.uNear) u.uNear.value = o.near ?? 0; if (u.uSoft) u.uSoft.value = o.soft ?? 0; renderer.render(L.s, cam); }
  function far(view, h, e) { const xf = smooth(0.08, 1.6, len(view.P) / MLY) * e.sky; if (xf > 0.004) go(X, view, mul(view.P, 1 / MLY), h, { fade: xf }); }
  /** e: how bright this place lets stars look (0..1), from the world. */
  function draw(view, h, e) {
    const P = view.P, dS = len(P), dG = len(sub(P, GC)), out = dS / MLY, gk = mul(sub(P, GC), 1 / KPC);
    if (dG < 2.5e6) { const f = e.sky * (1 - smooth(4e5, 2.4e6, dG)); const tilt = dG > 5e4 ? 0.03 + 0.97 * smooth(0.02, 0.45, Math.abs(gk[2]) * KPC / dG) : 1; go(disc, view, gk, h, { m0: e.m0 + 4.6 * smooth(12000, 70000, dG) * smooth(300, 9000, dS) + 1.6, fade: f * tilt * (0.25 + 0.75 * smooth(500, 6000, dS)), near: 0.02, soft: 1 - smooth(1.2, 5, Math.abs(gk[2]) + (dG > 5e4 ? 9 * smooth(5e4, 6e4, dG) : 0)) }); go(globs, view, gk, h, { m0: e.m0 + 5.6 * smooth(3000, 60000, dG) * smooth(500, 9000, dS), fade: f * 0.8 * smooth(1000, 12000, dS) }); }
    if (dG < 9000) go(nucleus, view, sub(P, GC), h, { m0: e.m0 - 14.5 * (1 - smooth(-2.2, 2.2, Math.log10(dG))) - 1.2 + 3 * smooth(0.5, 200, dG), fade: e.sky * (1 - smooth(1500, 9000, dG)), near: 1e-4 });
    if (dS < 40000) go(real, view, P, h, { m0: e.m0 + 2.3 * smooth(0.05, 8, dS), fade: e.sky });
    const inDisc = Math.exp(-Math.abs(gk[2]) / 0.25) * (1 - smooth(14, 17, Math.hypot(gk[0], gk[1]))); if (inDisc > 0.02) for (const L of wraps) { const f = e.sky * smooth(L.box * 0.3 + 250, L.box * 0.5 + 1700, dS) * smooth(L.box * 0.02, L.box * 0.3, dG); if (f < 0.01) continue; const m = [0, 1, 2].map((i) => { const x = P[i] % L.box; return x < 0 ? x + L.box : x; }); L.u.uGate.value = clamp(inDisc * 1.2); go(L, view, m, h, { m0: e.m0, fade: f * 0.8, near: L.box * 0.004 }); }
  }
  return { draw, far, count: nX, real: nR };
}
