// The eye. A pose is what it looks at (F), from how far (D) and which way round
// (q). Trips between poses go through voyage(), so any two places connect.
import { add, sub, mul, len, norm, dot, cross, clamp, mix, smooth, smoother, slerp, quatFrom, axes, voyage, qmul, turn, RAD } from './maths.js';
import { FRAMES, outward, ground, place, EARTH, NIGHT, NOON, HOME, KM } from './places.js';
export const LENS = 0.414; // tangent of half the angle seen across the picture's shorter side
export const lens = (aspect, k = 1) => (aspect >= 1 ? [LENS * k * aspect, LENS * k] : [LENS * k, LENS * k / aspect]);
/** Turns a way of looking (frame, yaw, pitch) into an orientation. */
export const facing = (frame, yaw, pitch) => { const f = FRAMES[frame]; return quatFrom(mul(outward(f, yaw, pitch), -1), f.Z); };
/** On the ground: azimuth from south and height above the horizon, in degrees. */
export function skyward(spin, az, el) { const g = ground(spin), a = az * RAD, e = el * RAD, h = add(mul(g.north, -Math.cos(a)), g.east, -Math.sin(a)); return quatFrom(add(mul(h, Math.cos(e)), g.up, Math.sin(e)), g.up); }
export const groundLow = 0.004 * KM;
export function poseOf(p, over = {}) { const o = { ...p, ...over }; if (o.sky) { const spin = o.spin ?? NIGHT, [az, el] = o.view; return { F: ground(spin).P, D: groundLow, q: skyward(spin, az, el), spin, sky: 1 }; } return { F: o.F, D: o.D, q: facing(o.frame, o.yaw, o.pitch), spin: o.spin, sky: 0 }; }
export function eyeOf(pose, aspect, zoom = 1) { const a = axes(pose.q); return { P: add(pose.F, a.f, -pose.D), r: a.r, u: a.u, f: a.f, tan: lens(aspect, zoom), spin: pose.spin ?? NOON, D: pose.D, F: pose.F }; }
/** Keeps the eye out of the ground. */
export function above(view) { const e = sub(view.P, EARTH.P), d = len(e), m = EARTH.R * (1 + 0.045 / 6371); if (d < m) view.P = add(EARTH.P, e, m / d); return view; }
/** Leaving the ground backwards, the eye slips round the planet, so Earth fades in once there is room for it. */
export const rising = (view) => smooth(1.15, 7, len(sub(view.P, EARTH.P)) / EARTH.R);
