// The galaxies. Each one is a map of stars, young stars, dust and glowing gas
// seen from above, worked out in a shader, then a ray-marched volume of light
// and dust built on it. The same volume makes the spiral, the thin edge and the
// band across the night sky.
import * as THREE from 'three';
import { HEAD, HASH, EYE, RAY } from './glsl.js';

import { dot, sub, mul, len, clamp, rng, RAD } from './maths.js';
import { KPC } from './places.js';

// ---------- the arms, as lines of log radius against angle ----------
const B0 = -500, B1 = 330, NB = 1024, ROWS = 6;
const lg = Math.log;
/** Milky Way arms. Kinks and pitches near the Sun are measured (Reid and others 2019, table 2);
 *  the far side is carried on with the same average pitch of about ten degrees. [angle, radius in kpc, strength, width] */
const MW_ARMS = [
  [[-470, 15.8, 0, .7], [-430, 14.4, .45, .62], [-376, 12.6, .75, .6], [-342, 12.24, .8, .55], [-289, 10.5, .85, .48], [-200, 8.2, .9, .4], [-110, 6.4, .9, .34], [-40, 5.0, .9, .3], [5, 4.42, .9, .27], [18, 4.46, .85, .25], [54, 3.57, .6, .24], [80, 3.1, 0, .2]],
  [[-300, 16.6, 0, .8], [-262, 15.4, .4, .7], [-220, 13.6, .7, .6], [-160, 11.1, .95, .5], [-90, 8.2, 1.1, .4], [-40, 6.35, 1.15, .36], [0, 5.43, 1.15, .33], [23, 4.91, 1.15, .3], [104, 3.63, .8, .28], [135, 3.2, 0, .25]],
  [[-290, 16, 0, .75], [-240, 14, .4, .65], [-180, 11.9, .7, .52], [-110, 9.7, .85, .42], [-50, 8.0, .9, .36], [2, 6.8, .9, .32], [24, 6.04, .95, .3], [97, 5.87, .9, .32], [150, 5.0, .85, .3], [195, 4.2, .6, .28], [225, 3.7, 0, .25]],
  [[-190, 16.8, 0, .8], [-140, 14.9, .5, .7], [-80, 12.7, .85, .55], [-23, 10.83, 1.05, .45], [40, 8.87, 1.15, .4], [115, 7.26, 1.1, .38], [180, 5.9, 1.05, .34], [235, 4.7, .9, .3], [285, 3.8, .5, .28], [310, 3.4, 0, .25]],
  [[-34, 9.6, 0, .34], [-14, 8.95, .55, .33], [9, 8.26, .8, .31], [34, 7.56, .65, .3], [56, 7.0, 0, .28]],
];
function build(g) {
  let lines = MW_ARMS;
  if (g.arms) { const [n, pitch, r0, r1, amp] = g.arms, k = Math.tan(pitch * RAD), turn = lg(r1 / r0) / k / RAD; lines = []; for (let i = 0; i < n; i++) { const s = 200 - i * 360 / n, L = []; for (let j = 0; j <= 12; j++) { const q = j / 12, b = s - Math.min(turn, 640) * q; L.push([b, r0 * Math.exp(k * Math.min(turn, 640) * q * RAD), amp * Math.min(1, q * 8, (1 - q) * 4 + 0), (.10 + .05 * i) * g.disc * (.5 + .8 * q)]); } lines.push(L.reverse()); } }
  const row = lines.map((L) => { const o = new Float32Array(NB * 4); for (let i = 0; i < NB; i++) { const b = B0 + (B1 - B0) * i / (NB - 1); let j = 0; while (j < L.length - 2 && b > L[j + 1][0]) j++; const p = L[j], q = L[j + 1], a = L[Math.max(0, j - 1)], z = L[Math.min(L.length - 1, j + 2)], t = clamp((b - p[0]) / (q[0] - p[0])), out = b < L[0][0] || b > L[L.length - 1][0]; const h = q[0] - p[0], m0 = j ? (lg(q[1]) - lg(a[1])) / (q[0] - a[0]) * h : lg(q[1]) - lg(p[1]), m1 = j < L.length - 2 ? (lg(z[1]) - lg(p[1])) / (z[0] - p[0]) * h : lg(q[1]) - lg(p[1]), t2 = t * t, t3 = t2 * t; o[i * 4] = (2 * t3 - 3 * t2 + 1) * lg(p[1]) + (t3 - 2 * t2 + t) * m0 + (3 * t2 - 2 * t3) * lg(q[1]) + (t3 - t2) * m1; o[i * 4 + 1] = out ? 0 : p[2] + (q[2] - p[2]) * t; o[i * 4 + 2] = p[3] + (q[3] - p[3]) * t; } return o; });
  return row;
}
export function armStrength(row, x, y) { const R = Math.hypot(x, y), b = Math.atan2(y, -x) / RAD; let s = 0; for (const o of row) for (let n = -2; n < 2; n++) { const i = Math.round((b + n * 360 - B0) / (B1 - B0) * (NB - 1)); if (i < 0 || i >= NB) continue; const d = (R - Math.exp(o[i * 4])) / o[i * 4 + 2]; s += o[i * 4 + 1] * Math.exp(-d * d / 2); } return s; }

const BAKE = `in vec2 v; out vec4 o; uniform sampler2D tArm; uniform float uExt,uDisc,uYoung,uDust,uIrr,uSeed,uRing,uInner,uPitch; uniform int uRows;
void arm(float R,float b,inout float y,inout float s,inout float d){ for(int i=0;i<uRows;i++) for(int n=-2;n<2;n++){ float u=(b+float(n)*360.-(${B0.toFixed(1)}))/${(B1 - B0).toFixed(1)}*${(NB - 1).toFixed(1)}; if(u<0.||u>=${(NB - 1).toFixed(1)}) continue; int k=int(u); vec4 a=mix(texelFetch(tArm,ivec2(k,i),0),texelFetch(tArm,ivec2(k+1,i),0),fract(u)); if(a.y<=0.) continue; float q=(R-exp(a.x))/a.z; if(abs(q)>7.) continue; y+=a.y*exp(-.5*q*q); s+=a.y*exp(-.5*q*q/5.); float e=(q+.95)/.42; d+=a.y*exp(-.5*e*e); e=(q-.9)/.5; d+=.22*a.y*exp(-.5*e*e); } }
void main(){ vec2 p=(v*2.-1.)*uExt; float R=length(p); vec3 sd=vec3(uSeed*13.7,uSeed*5.1,0.);
  vec2 w=vec2(fbm(vec3(p*.42,1.)+sd,4),fbm(vec3(p*.42,7.)+sd,4))-.5; vec2 w2=vec2(fbm(vec3(p*1.9,3.)+sd,4),fbm(vec3(p*1.9,9.)+sd,4))-.5;
  float k=uExt/18.; vec2 q=p+(w*1.5+w2*.42)*(.75+uIrr*1.6)*k; float Rq=length(q), b=degrees(atan(q.y,-q.x)), y=0.,s=0.,d=0.; arm(Rq,b,y,s,d);
  // threads wound along the arms, and shorter spurs that cross them
  float lr=log(max(Rq,.05)), a1=radians(b)+lr/tan(uPitch), a2=radians(b)+lr/tan(uPitch*3.6);
  float th=fbm(vec3(cos(a1)*3.2,sin(a1)*3.2,lr*4.5)+sd,6), sp=fbm(vec3(cos(a2)*7.,sin(a2)*7.,lr*6.)+sd+4.,6), cl=fbm(vec3(p*1.25/k,2.)+sd,5), fine=fbm(vec3(p*5./k,5.)+sd,5);
  float ridge=1.-abs(2.*fbm(vec3(q*1.15/k,11.)+sd,5)-1.), rid2=1.-abs(2.*sp-1.);
  float disc=exp(-R/uDisc), edge=1.-smoothstep(.74,.97,(R+w.x*3.2*k)/uExt), hole=smoothstep(uInner*.55,uInner*1.25,R);
  float ring=uRing>0.?exp(-pow((Rq-uRing)/(uExt*.05),2.)):0.;
  float irr=uIrr*pow(smoothstep(.36,.86,cl*.7+fine*.36),1.6)*exp(-R/(uDisc*1.15))*2.2;
  float lum=(y*(.35+1.5*th*th*1.6)+irr+ring*1.1+.13*hole*(.4+1.3*th))*uYoung*(.35+.65*hole);
  float gx=exp(-max(0.,R-uExt*.3)/(uExt*.30));               // arms fade outward
  float young=lum*gx*edge*mix(smoothstep(.18,.72,cl*.55+fine*.6)*1.55,.35+.9*fine,max(uIrr*.8,uRing>0.?.62:0.));
  float old=disc*(.60+.60*th)*(.75+.80*s)*edge*(1.-.62*exp(-pow(R/(uInner*.8),2.)))*(1.-.45*uIrr);
  float lane=pow(1.-abs(2.*fbm(vec3(cos(a1)*5.5,sin(a1)*5.5,lr*3.2)+sd+9.,6)-1.),5.); float dust=(d*1.25*smoothstep(.22,.62,th*.55+ridge*.45)+.85*lane*(.35+.9*s)*smoothstep(.25,.6,cl)+.55*ring*uDust+.34*pow(rid2,7.)*(.35+y)+.20*pow(ridge,8.)+.09*hole+irr*.3)*hole*edge*exp(-max(0.,R-uExt*.36)/(uExt*.26))*uDust*(.45+1.1*fine);
  // clusters and pink clouds of gas, dropped along the arms
  float pink=0.,cls=0.; for(int L=0;L<3;L++){ float cs=(L==0?.95:L==1?.46:.2)*k; vec2 c=floor(p/cs); for(int i=-1;i<=1;i++) for(int j=-1;j<=1;j++){ vec2 g=c+vec2(i,j); vec3 h=h23(g+float(L)*37.+uSeed*11.); vec2 m=(g+.15+.7*h.xy)*cs; float yy=0.,ss=0.,dd=0.; vec2 mq=m+(w*1.5)*(.75+uIrr*1.6)*k; if(L<2) arm(length(mq),degrees(atan(mq.y,-mq.x)),yy,ss,dd); else yy=y; yy=yy*uYoung*gx*edge+irr*.55; float on=step(1.-.80*clamp(yy*yy,0.,1.),h.z); vec2 e=p-m+w2*cs*.8; float r=cs*(L==2?.16:.10+.13*h.x); float f=dot(e,e)/(r*r); pink+=on*exp(-f)*(L==2?.35:.9)*step(.35,h.y); cls+=on*exp(-f*(L==2?2.:.45))*(L==2?.9:.5); } }
  o=vec4(old,young+cls*.9,dust,pink*(.45+.8*fine)*1.2); }`;

const MARCH = `in vec2 n; out vec4 o; uniform sampler2D tMap; uniform sampler3D tN; const mat3 NR=mat3(.6124,.6124,.5,-.7071,.7071,0.,-.3536,-.3536,.8660); uniform vec3 uC,uX,uY,uZ; uniform float uExt,uBar,uBulge,uLong,uCore,uGain,uJit,uQ,uPix,uDim,uBig,uDK,uIrr,uIn; ${EYE} ${RAY} ${HASH}
void main(){ vec3 D=ray(n), O=uC, d=vec3(dot(D,uX),dot(D,uY),dot(D,uZ)); float zm=uBig>.5?9.:2.4*max(.35,uExt/18.); if(uBig>.5) zm=min(9.,uExt*.55);
  // where the ray runs through a flat drum around the disc
  float a=dot(d.xy,d.xy),b=dot(O.xy,d.xy),c=dot(O.xy,O.xy)-uExt*uExt*.98; float q=b*b-a*c; if(q<0.) discard; q=sqrt(q); float t0=(-b-q)/max(a,1e-9),t1=(-b+q)/max(a,1e-9); float za=(-zm-O.z)/(abs(d.z)<1e-6?1e-6:d.z),zb=(zm-O.z)/(abs(d.z)<1e-6?1e-6:d.z); t0=max(max(t0,min(za,zb)),0.); t1=min(t1,max(za,zb)); if(t1<=t0) discard;
  float j=fract(ign(gl_FragCoord.xy)+uJit*.61803); vec3 L=vec3(0.),T=vec3(1.); float t=t0,k=uExt/18.; bool ins=t0<=0.; float cb=cos(uBar),sb=sin(uBar), lt=log2(2048.*uPix/(2.*uExt)); bool first=true; float shy=mix(mix(.28,1.,smoothstep(.01,.34,abs(d.z))),1.,uIn);
  for(int i=0;i<170;i++){ vec3 p=O+d*t; float az=abs(p.z), ds=.33*(az+.07*k)/max(abs(d.z),.004); ds=min(ds,.34*k); if(ins) ds=min(ds,.018+.085*t); ds=clamp(ds*uQ,.004,1.2*k); if(first){ ds*=j+.02; first=false; }
    float h=t+ds*.5; if(h>t1) { ds=t1-t; if(ds<=0.) break; h=t+ds*.5; } p=O+d*h; az=abs(p.z); float R=length(p.xy); vec4 m=vec4(0.); 
    if(az<1.9*k){ m=textureLod(tMap,p.xy/uExt*.5+.5,max(0.,lt+log2(max(h,.001)))); float fl=1.+.7*smoothstep(uExt*.5,uExt,R); 
      m.r*=exp(-az/(.30*k*fl)); if(az>.62*k*fl) m.gba=vec3(0.); else {
      float nz=textureLod(tN,NR*(p*vec3(.42,.42,.9))/k+vec3(0.1795,0.1795,0.7948),max(0.,log2(27.*uPix*max(h,.001)/k))).r, nf=textureLod(tN,NR*(p*vec3(1.9,1.9,3.1))/k+vec3(0.5663,0.5663,0.8258),max(0.,log2(122.*uPix*max(h,.001)/k))).r;
      if(uIn>.01&&h<4.) { float w=uIn*(1.-smoothstep(.8,4.,h)); nf=mix(nf,textureLod(tN,NR*(p*vec3(5.6,5.6,8.))+vec3(0.0332,0.0332,0.9033),0.).r,.62*w); nz=mix(nz,textureLod(tN,NR*(p*vec3(1.1,1.1,2.2))+vec3(0.5735,0.5735,0.5658),0.).r,.6*w); }
      float wz=(p.z+(nz-.5)*mix(.12,.11,uIn)*k)/k; float az2=abs(wz); float ln=nz*.5+nf*.5, l1=smoothstep(.26,.86,ln), l0=smoothstep(.34,.70,ln); vec3 ch=1./cosh(min(vec3(wz)/(vec3(.13,mix(.105,.085,uIn),.05)*fl),20.));
      m*=vec4(1.,ch.x*ch.x,ch.y*ch.y*mix(.10+3.0*l0*l0,.02+4.6*l1*l1*l1*l1,uIn),ch.z*ch.z); 
      if(uIn>.01){ float nr=smoothstep(.15,2.2,h); m.r*=mix(1.,nr,uIn); m.g*=mix(1.,smoothstep(.4,5.,h),uIn); m.a*=mix(1.,nr*nr*.35*smoothstep(.45,.7,nf),uIn); m.b*=mix(1.,smoothstep(.05,.28,h),uIn); } } }
    vec3 pb=vec3(cb*p.x-sb*(-p.y),0.,p.z); pb.y=sb*p.x+cb*(-p.y); // the bar's own axes
    vec2 e=pb.xy/(vec2(1.62,.66)*k); float r4=dot(e,e); float ez=p.z/(.46*k*(1.+.35*smoothstep(.2,1.,abs(pb.x)/(1.5*k)))); float bx=sqrt(sqrt(r4*r4+ez*ez*ez*ez)); 
    float bul=uBig>.5? uBulge*6.3*exp(-3.2*pow(length(p/vec3(1.,1.,.72))/(uExt*.17),.62))*(1.-smoothstep(.28,.54,length(p)/uExt)) : uBulge*(2.5*exp(-1.62*bx)+6.*exp(-length(p)/(.16*k))*uCore);
    bul+=uLong*.95*exp(-pow(abs(pb.y)/(.42*k),2.)-az/(.17*k))*(1.-smoothstep(3.6*k,5.1*k,abs(pb.x)));
    vec3 em=vec3(1.,.735,.46)*m.r*2.3+vec3(1.,.72,.43)*bul+vec3(.42,.62,1.)*m.g*3.8*shy+vec3(1.,.20,.36)*m.a*7.5;
    em*=(1.-smoothstep(.75,1.,az/zm)); vec3 K=mix(vec3(.62,1.,1.62),vec3(.80,1.,1.22),uIn)*m.b*uDK*mix(1.,.40,uIn); vec3 step_=exp(-K*ds); L+=T*(em*ds*mix(vec3(1.),(1.-step_)/max(K*ds,1e-4),step(1e-4,K.g*ds))+vec3(.020,.012,.010)*(1.-step_)); T*=step_; t+=ds; if(T.r<.01||t>=t1) break; }
  L*=mix(vec3(1.),vec3(.82,.95,1.28),uIn); o=vec4(L*uGain*uDim,clamp(1.-dot(T,vec3(.3,.5,.2))+dot(L,vec3(.3,.5,.2))*uGain*1.6,0.,1.)); }`;

function noise3(N = 64) { const r = rng(77), lat = (n) => { const a = new Float32Array(n * n * n); for (let i = 0; i < a.length; i++) a[i] = r(); return (x, y, z) => { const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), f = (q) => q * q * (3 - 2 * q), fx = f(x - X), fy = f(y - Y), fz = f(z - Z), g = (i, j, k) => a[((Z + k) % n) * n * n + ((Y + j) % n) * n + ((X + i) % n)]; const l = (p, q, t) => p + (q - p) * t; return l(l(l(g(0, 0, 0), g(1, 0, 0), fx), l(g(0, 1, 0), g(1, 1, 0), fx), fy), l(l(g(0, 0, 1), g(1, 0, 1), fx), l(g(0, 1, 1), g(1, 1, 1), fx), fy), fz); }; }; const o = [4, 8, 16, 32].map(lat), d = new Uint8Array(N * N * N); let i = 0; for (let z = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let s = 0, a = 0.5; [4, 8, 16, 32].forEach((n, q) => { const v = o[q](x / N * n, y / N * n, z / N * n); s += a * (q > 0 ? 1 - Math.abs(2 * v - 1) : v); a *= 0.55; }); d[i++] = Math.max(0, Math.min(255, (s / 0.99 - 0.12) * 1.25 * 255)); }
  const t = new THREE.Data3DTexture(d, N, N, N); t.format = THREE.RedFormat; t.type = THREE.UnsignedByteType; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.generateMipmaps = true; t.unpackAlignment = 1; t.needsUpdate = true; return t; }

export function createGalaxies(renderer, { size = 2048 } = {}) {
  const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
  const cam = new THREE.Camera(), sc = new THREE.Scene(), quad = new THREE.Mesh(tri); quad.frustumCulled = false; sc.add(quad);
  const bake = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, vertexShader: 'in vec3 position; out vec2 v; void main(){ v=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: HEAD + HASH + BAKE, uniforms: { tArm: { value: null }, uExt: { value: 1 }, uDisc: { value: 1 }, uYoung: { value: 1 }, uDust: { value: 1 }, uIrr: { value: 0 }, uSeed: { value: 0 }, uRing: { value: 0 }, uInner: { value: 3 }, uPitch: { value: 0.2 }, uRows: { value: 5 } } });
  const nz = noise3(), v3 = () => ({ value: new THREE.Vector3() });
  const march = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: 'in vec3 position; out vec2 n; uniform vec4 uBox; void main(){ n=mix(uBox.xy,uBox.zw,position.xy*.5+.5); gl_Position=vec4(n,0.,1.); }', fragmentShader: HEAD + MARCH, uniforms: { tMap: { value: null }, tN: { value: nz }, uC: v3(), uX: v3(), uY: v3(), uZ: v3(), uR: v3(), uUp: v3(), uF: v3(), uT: { value: new THREE.Vector2() }, uBox: { value: new THREE.Vector4() }, uExt: { value: 1 }, uBar: { value: 0 }, uBulge: { value: 1 }, uLong: { value: 0 }, uCore: { value: 1 }, uGain: { value: 1 }, uDim: { value: 1 }, uJit: { value: 0 }, uQ: { value: 1 }, uPix: { value: 0.001 }, uBig: { value: 0 }, uDK: { value: 5 }, uIrr: { value: 0 }, uIn: { value: 0 } } });
  const ready = new Map();
  function map(g) {
    let m = ready.get(g.key); if (m) return m;
    const row = build(g), arm = new Float32Array(NB * ROWS * 4); row.slice(0, ROWS).forEach((r, i) => arm.set(r, i * NB * 4)); const t = new THREE.DataTexture(arm, NB, ROWS, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true;
    const n = g.key === 'milky' ? size : g.key === 'm31' || g.key === 'm51' ? Math.min(1536, size) : Math.min(1024, size), rt = new THREE.WebGLRenderTarget(n, n, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
    const u = bake.uniforms; u.tArm.value = t; u.uExt.value = g.ext; u.uDisc.value = g.disc; u.uYoung.value = g.young; u.uDust.value = g.dust; u.uIrr.value = g.irr; u.uSeed.value = g.seed; u.uRing.value = g.ring || 0; u.uInner.value = g.key === 'milky' ? 3.1 : g.arms[2]; u.uPitch.value = (g.key === 'milky' ? 11 : g.arms[1]) * RAD; u.uRows.value = Math.min(ROWS, row.length); quad.material = bake; const was = renderer.getRenderTarget(); renderer.setRenderTarget(rt); renderer.render(sc, cam); renderer.setRenderTarget(was); t.dispose(); m = { tex: rt.texture, row }; ready.set(g.key, m); return m;
  }
  /** Draws a galaxy into the current target. Returns how big it was, as a share of the picture's height. */
  function draw(g, view, o) {
    const rel = mul(sub(view.P, g.P), 1 / KPC), c = [dot(rel, g.X), dot(rel, g.Y), dot(rel, g.Z)], d = len(c), rad = g.ext * 1.02, u = march.uniforms; let box = [-1, -1, 1, 1];
    if (d > rad * 1.05) { const z = -dot(rel, view.f), x = -dot(rel, view.r), y = -dot(rel, view.u); if (z < -rad) return 0; if (z > rad * 1.02) { const s = rad / Math.sqrt(d * d - rad * rad) * 1.12, cx = x / z / view.tan[0], cy = y / z / view.tan[1], k = d / z; const sx = s / view.tan[0] * k * k, sy = s / view.tan[1] * k * k; box = [Math.max(-1, cx - sx), Math.max(-1, cy - sy), Math.min(1, cx + sx), Math.min(1, cy + sy)]; if (box[0] >= box[2] || box[1] >= box[3]) return 0; } }
    const big = g.ext / d / view.tan[1]; if (big < (o.least ?? 0.012)) return big;
    u.tMap.value = map(g).tex; u.uC.value.set(...c); for (const [k, a] of [['uX', g.X], ['uY', g.Y], ['uZ', g.Z], ['uR', view.r], ['uUp', view.u], ['uF', view.f]]) u[k].value.set(...a); u.uT.value.set(...view.tan); u.uBox.value.set(...box);
    u.uExt.value = g.ext; u.uBar.value = g.bar; u.uBulge.value = g.bulge; u.uLong.value = g.longBar; u.uCore.value = g.core; u.uGain.value = o.gain ?? 1; u.uDim.value = 1; u.uJit.value = o.seed || 0; u.uQ.value = o.q ?? 1; u.uPix.value = 2 * view.tan[1] / o.h; u.uBig.value = g.big || 0; u.uDK.value = 7.5 / (g.ext / 18); u.uIrr.value = g.irr; u.uIn.value = o.inside ?? 0;
    quad.material = march; renderer.render(sc, cam); return big;
  }
  return { draw, map, noise: nz };
}
