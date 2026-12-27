// Pieces of shader shared by everything.
export const HEAD = `precision highp float; precision highp int; precision highp sampler2D; precision highp sampler3D;
#define PI 3.14159265
float sst(float a,float b,float x){ x=clamp((x-a)/(b-a),0.,1.); return x*x*(3.-2.*x); }
#define smoothstep sst
`;
export const HASH = `float h11(float p){ p=fract(p*.1031); p*=p+33.33; p*=p+p; return fract(p); }
float h21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec3 h23(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yxz+33.33); return fract((q.xxy+q.yzz)*q.zyx); }
float h31(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
float n3(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.); return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm(vec3 p,int n){ float s=0.,a=.5,t=0.; for(int i=0;i<n;i++){ s+=a*n3(p); t+=a; a*=.5; p=p*2.03+vec3(17.1,3.7,9.2); } return s/t; }
`;
/** The eye: right, up, forward and the half-angles of the lens. */
export const EYE = `uniform vec3 uR,uUp,uF; uniform vec2 uT;
`;
export const PROJ = `vec4 proj(vec3 d){ return vec4(dot(d,uR)/uT.x,dot(d,uUp)/uT.y,0.,dot(d,uF)); }
`;
export const RAY = `vec3 ray(vec2 ndc){ return normalize(uF+uR*ndc.x*uT.x+uUp*ndc.y*uT.y); }
`;
