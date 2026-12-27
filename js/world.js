// Puts the sky together for one eye position, from the farthest thing to the
// nearest, and sets how bright each kind of thing should look from there.
import * as THREE from 'three';
import { createGalaxies } from './galaxy.js';
import { createStars } from './stars.js';
import { createSolar } from './solar.js';
import { createHole } from './hole.js';
import { createPost } from './post.js';
import { GALAXIES, MILKY, GC, EARTH, SUN, SATURN, PLANETS, AU, KPC, KM, RS } from './places.js';
import { sub, len, dot, norm, smooth, mix, mul, clamp } from './maths.js';
export function createWorld(renderer, { make, size = 2048, many = 1 } = {}) {
  renderer.autoClear = false; renderer.setClearColor(0, 1);
  const gal = createGalaxies(renderer, { size }), stars = createStars(renderer, gal, { many }), solar = createSolar(renderer, make), hole = createHole(renderer, gal.noise), post = createPost(renderer);
  const hdr = () => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }), A = hdr(), B = hdr(), S = hdr(); let W = 0, H = 0, V = 0;
  /** How bright things look from here. */
  function look(view) {
    const dS = len(view.P), e = sub(view.P, EARTH.P), dE = len(e), dG = len(sub(view.P, GC)), day = dot(norm(e), norm(mul(EARTH.P, -1))), nearE = 1 - smooth(EARTH.R * 8, EARTH.R * 60, dE), nearS = 1 - smooth(0.05 * AU, 0.6 * AU, dS), nearSat = 1 - smooth(SATURN.R * 14, SATURN.R * 80, len(sub(view.P, SATURN.P)));
    const lit = Math.max(nearE * smooth(-0.55, 0.45, day) * (view.show ?? 1), nearS, nearSat * 0.75), z = Math.abs(view.P[2] - GC[2]) / KPC, R = Math.hypot(view.P[0] - GC[0], view.P[1] - GC[1]) / KPC, inside = (1 - smooth(0.25, 2.2, z)) * (1 - smooth(13, 19, R)), core = 1 - smooth(0.8, 7, Math.hypot(R, z * 1.6)), low = 1 - smooth(1.5, 9, z);
    const air = hole.airOn(view), hg = hole.holeOn(view);
    return { inside: Math.max(inside, core), deep: inside, sky: mix(1, 0.10, lit), m0: mix(3.6, 4.5, air), gal: mix(mix(mix(0.56, 0.26, low * (1 - smooth(15, 26, R))), 0.30, inside), 0.03, core) * mix(1, 0.16, lit) * mix(1, 1.25, air) * mix(1, 0.10, hg), planets: 1 - smooth(300 * AU, 1500 * AU, dS), sun: smooth(1500 * AU, 100 * AU, dS) * 0 + (1 - smooth(400 * AU, 3000 * AU, dS)) * (1 - 0.65 * nearE), exp: 1 };
  }
  /** opt: seed, time, vol (size of the light-and-dust layer), q (its step length), keep (reuse that layer), target */
  function render(view, w, h, opt = {}) {
    const vol = opt.vol ?? 0.5; if (w !== W || h !== H || vol !== V) { W = w; H = h; V = vol; A.setSize(w, h); B.setSize(w, h); S.setSize(Math.max(4, Math.round(w * vol)), Math.max(4, Math.round(h * vol))); }
    const e = look(view), far = mix(1, 0.22, e.inside); if (opt.dim) { e.sky *= opt.dim; e.gal *= opt.dim; }
    if (!opt.keep) { renderer.setClearColor(0, 0); renderer.setRenderTarget(S); renderer.clear(); const list = GALAXIES.map((g) => ({ g, d: len(sub(view.P, g.P)) })).sort((a, b) => b.d - a.d); for (const { g, d } of list) { const near = d < g.ext * KPC * 1.4; gal.draw(g, view, { h: S.height, seed: opt.seed, q: opt.q ?? 1, least: 0.006, inside: g === MILKY ? e.deep : 0, gain: g === MILKY ? e.gal : (near ? 0.42 : mix(0.42, 1.25, smooth(6, 60, d / g.ext / KPC))) * e.sky * far * (g.key === 'm104' ? 0.55 : 1) * (g.key === 'lmc' || g.key === 'smc' ? 1.3 : 1) }); } renderer.setClearColor(0, 1); }
    renderer.setRenderTarget(A); renderer.clear(); stars.far(view, h, e); post.lay(S, A, e.deep); renderer.setRenderTarget(A); stars.draw(view, h, e); solar.draw(view, h, e);
    let out = A, other = B; if (hole.holeOn(view) > 0.003 && len(sub(view.P, GC)) < 3e4 * RS) { hole.drawHole(view, out.texture, other, opt); [out, other] = [other, out]; } if (hole.airOn(view) > 0.003) { hole.drawAir(view, out.texture, other); [out, other] = [other, out]; }
    post.finish(out, w, h, { seed: opt.seed, exp: e.exp, grain: opt.grain }, opt.target ?? null);
  }
  return { render, look, stars, gal, hole };
}
