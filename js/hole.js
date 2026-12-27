// Two passes that need the finished sky behind them: the black hole, which bends
// it, and the air and land you see when you stand on the Earth.
import * as THREE from 'three';
import { HEAD, HASH, EYE, RAY } from './glsl.js';
import { GC, RS, EARTH, FRAMES, ground, KM } from './places.js';
import { sub, mul, len, dot, norm, smooth, clamp } from './maths.js';

// Light near a black hole, in units of its radius: Schwarzschild's bending, stepped along each ray
const HOLE = `in vec2 v; out vec4 o; uniform sampler2D tS; uniform sampler3D tN; uniform vec3 uC,uN,uX,uY; uniform float uSeed,uTime,uOn; ${EYE} ${RAY} ${HASH}
vec3 gas(vec3 p,vec3 d,out float den){ float z=dot(p,uN); vec3 q=p-uN*z; float r=length(q); den=0.; if(r<2.2||r>17.) return vec3(0.); float H=.085*r+.10; if(abs(z)>2.6*H) return vec3(0.); float a=atan(dot(q,uY),dot(q,uX)); float w=uTime*2.2*pow(r,-1.5); 
  float a0=a+w; vec3 np=vec3(cos(a0)*r*.55,sin(a0)*r*.55,z*1.1); float s=a+w*1.+3.4*log(r); float n=textureLod(tN,vec3(cos(s)*2.4,sin(s)*2.4,log(r)*7.)*vec3(.26,.26,.21)+.31,0.).r, n2=textureLod(tN,np*.47+.67,0.).r; float str=smoothstep(.36,.76,n*.5+n2*.5);
  den=exp(-z*z/(H*H))*smoothstep(2.2,3.4,r)*(1.-smoothstep(6.,15.,r))*(.008+1.55*str*str*str)*pow(3.4/r,1.25); vec3 vel=normalize(cross(uN,q))*sqrt(.5/max(r-1.,.6)); float g=1./(1.+dot(vel,d)*1.0); float T=pow(3.2/r,.8)*g; vec3 c=mix(vec3(1.,.30,.07),vec3(1.,.74,.42),smoothstep(.35,.95,T)); c=mix(c,vec3(1.,.95,.88),smoothstep(.95,1.7,T)); return c*pow(g,3.2)*pow(3.2/r,1.1); }
void main(){ vec3 D=ray(v*2.-1.); vec4 S=texture(tS,v); vec3 p=-uC, d=D; float b=length(cross(p,D)), z0=dot(uC,D); if(uOn<.003||(b>46.&&length(p)>46.)||(z0<0.&&length(p)>46.)){ o=S; return; } float R0=length(p); if(R0>44.){ float h=z0-sqrt(max(0.,44.*44.-b*b)); p+=D*h; }
  vec3 h=cross(p,d); float h2=dot(h,h); vec3 col=vec3(0.); float T=1.; bool in_=false; float j=fract(ign(gl_FragCoord.xy)+uSeed*.618); float ed=1.-smoothstep(26.,44.,b);
  for(int i=0;i<150;i++){ float r=length(p); if(r<1.02){ in_=true; break; } if(r>47.&&dot(p,d)>0.) break; float st=clamp(.12*r,.035,3.); if(r>18.) st=.17*r; float z=abs(dot(p,uN)); if(r<18.) st=min(st,max(.055*r,.45*z)); if(i==0) st*=j; vec3 a=-1.5*h2*p/pow(r,5.)*ed; vec3 pm=p+d*st*.5; d+=a*st; p+=normalize(d)*st; float den; vec3 g=gas(pm,normalize(d),den); if(den>.001){ float k=1.-exp(-den*st*1.15); col+=T*g*k*1.25; T*=1.-k*.88; } if(T<.02) break; }
  vec3 bg=vec3(0.); if(!in_){ vec3 e=normalize(d); float w=dot(e,uF); vec2 q=vec2(dot(e,uR)/uT.x,dot(e,uUp)/uT.y)/max(w,1e-3); if(w>.05){ q=1.-abs(1.-abs(q)); q=vec2(dot(e,uR)<0.?-q.x:q.x,dot(e,uUp)<0.?-q.y:q.y); bg=texture(tS,q*.5+.5).rgb; } else bg=texture(tS,fract(e.xy*.7+.5)).rgb*.7; }
  o=vec4(mix(S.rgb,bg*T+col,uOn),1.); }`;
// Standing on the ground at night: hills, a little glow at the horizon, and stars that fade low down
const AIR = `in vec2 v; out vec4 o; uniform sampler2D tS; uniform vec3 uZen,uE,uNo; uniform float uK,uAsp; ${EYE} ${RAY} ${HASH}
float ridge(float a,float s,float f,float am){ return am*(fbm(vec3(cos(a)*f,sin(a)*f,s),6)-.42); }
void main(){ vec3 D=ray(v*2.-1.); vec4 S=texture(tS,v); float el=asin(clamp(dot(D,uZen),-1.,1.)), az=atan(dot(D,uE),-dot(D,uNo)); vec3 c=S.rgb; float low=max(el,0.);
  c*=mix(vec3(1.),exp(-vec3(.05,.08,.16)*1.1/(sin(low)+.055)),uK); vec3 glow=vec3(.0042,.0062,.0088)+vec3(.030,.030,.024)*exp(-low*7.)+vec3(.050,.032,.016)*exp(-pow(az-.45,2.)*3.)*exp(-low*14.); c+=glow*uK;
  if(el>.26){ o=vec4(mix(S.rgb,c,uK),1.); return; }
  float far=ridge(az,1.,2.6,.13)+.010, mid=ridge(az,5.,4.2,.17)-.022; float aa=.0018; vec3 cf=vec3(.0085,.0105,.0135), cm=vec3(.0032,.0040,.0046);
  // a line of trees on the near rise
  float tr=0.; if(el<.09&&el>-.16) for(int k=0;k<3;k++){ float w=k==0?.034:k==1?.055:.021; float id=floor(az/w); for(int j=-1;j<=1;j++){ float h=h11(id+float(j)+float(k)*91.); float x=(az-(id+float(j)+.2+.6*h11(id+float(j)+7.+float(k)*31.))*w); float ht=(.012+.030*h*h)*(k==1?1.45:k==0?1.:.62)*step(.30,h); float base=ridge(az-x,9.,3.2,.15)-.052; float y=el-base; float crown=fbm(vec3(az*220.,el*220.,float(k)),3); float r=length(vec2(x*1.05/(ht*.52+1e-4),(y-ht*.72)/(ht*.34+1e-4))); tr=max(tr,step(.001,ht)*(1.-smoothstep(.80,1.05,r-.55*(crown-.5)))); tr=max(tr,step(.001,ht)*(1.-smoothstep(ht*.030,ht*.045,abs(x)))*step(y,ht*.7)); } }
  float nearr=ridge(az,9.,3.2,.15)-.050+.004*fbm(vec3(az*160.,1.,1.),3); vec3 g=c; g=mix(cf,g,smoothstep(far-aa,far+aa,el)); g=mix(cm,g,smoothstep(mid-aa,mid+aa,el)); g=mix(vec3(.0010,.0014,.0017),g,min(smoothstep(nearr-aa,nearr+aa,el),1.-tr)); o=vec4(mix(S.rgb,mix(c,g,1.),uK),1.); }`;

export function createHole(renderer, noise) {
  const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); const cam = new THREE.Camera(), sc = new THREE.Scene(), q = new THREE.Mesh(tri); q.frustumCulled = false; sc.add(q); const v3 = () => ({ value: new THREE.Vector3() });
  const eye = () => ({ tS: { value: null }, uR: v3(), uUp: v3(), uF: v3(), uT: { value: new THREE.Vector2() } }), mk = (f, u) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, vertexShader: 'in vec3 position; out vec2 v; void main(){ v=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: HEAD + f, uniforms: u });
  const hole = mk(HOLE, { ...eye(), tN: { value: noise }, uC: v3(), uN: v3(), uX: v3(), uY: v3(), uSeed: { value: 0 }, uTime: { value: 0 }, uOn: { value: 1 } }), air = mk(AIR, { ...eye(), uZen: v3(), uE: v3(), uNo: v3(), uK: { value: 0 }, uAsp: { value: 1 } });
  const setEye = (u, view, src) => { u.tS.value = src; u.uR.value.set(...view.r); u.uUp.value.set(...view.u); u.uF.value.set(...view.f); u.uT.value.set(...view.tan); }, go = (m, t) => { q.material = m; renderer.setRenderTarget(t); renderer.render(sc, cam); };
  const holeOn = (view) => { const d = len(sub(view.P, GC)) / RS; return 1 - smooth(6e3, 2.4e4, d); };
  const airOn = (view) => { const h = len(sub(view.P, EARTH.P)) - EARTH.R; return 1 - smooth(4 * KM, 60 * KM, h); };
  function drawHole(view, src, dst, o) { const u = hole.uniforms, f = FRAMES.hole; setEye(u, view, src); u.uC.value.set(...mul(sub(GC, view.P), 1 / RS)); u.uN.value.set(...f.Z); u.uX.value.set(...f.X); u.uY.value.set(...f.Y); u.uSeed.value = o.seed || 0; u.uTime.value = o.time || 0; u.uOn.value = holeOn(view); go(hole, dst); }
  function drawAir(view, src, dst) { const u = air.uniforms, g = ground(view.spin); setEye(u, view, src); u.uZen.value.set(...g.up); u.uE.value.set(...g.east); u.uNo.value.set(...g.north); u.uK.value = airOn(view); go(air, dst); }
  return { holeOn, airOn, drawHole, drawAir };
}
