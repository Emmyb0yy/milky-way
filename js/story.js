// The film: one unbroken trip. Each stop says what to look at, from how far and
// which way round; the eye travels between them and never quite stands still.
import { FRAMES, GC, RS, EARTH, SUN, AU, KM, G, MILKY, NOON, NIGHT, HOME, ground, place, PLACES } from './places.js';
import { voyage, slerp, smoother, smooth, clamp, mix, mul, add, sub, len, dot, RAD } from './maths.js';
import { facing, skyward, eyeOf, above, rising, groundLow } from './camera.js';
const gr = ground(NIGHT);
// at: arrives, stay: leaves again; drift: degrees a second while it is there
const S = [
  { at: 0, stay: 5.2, F: GC, D: 82000, tall: 1.24, see: ['gal', 196, 58], drift: 3.2, tip: -1.0 },
  { at: 9.6, stay: 11.0, F: GC, D: 74000, tall: 1.4, see: ['gal', 262, 0.6], drift: 2.2, tip: 0 },
  { at: 16.4, stay: 21.4, F: GC, D: RS * 19, tall: 1.2, see: ['hole', 8, 10], drift: 5.5, tip: 0.5 },
  { at: 27.2, stay: 30.6, F: [2600, 0, 0], D: 30000, tall: 1.2, see: ['gal', 176, 46], drift: 1.6, tip: 0.6 },
  { at: 37.2, stay: 39.6, F: SUN.P, D: 60 * AU, tall: 1.25, see: ['ecl', 120, 28], drift: 2.6, tip: 0 },
  { at: 43.2, stay: 48.2, home: 1, D: EARTH.R * 2.9, tall: 1.12, off: [-13, 6], drift: 0, tip: 0 },
  { at: 51.4, stay: 51.45, F: gr.P, D: 2.2 * KM, sky: [16, 4], drift: 0 },
  { at: 52.8, stay: 60.2, F: gr.P, D: groundLow, sky: [13, 31], drift: -0.8, tip: 2.2 },
  { at: 67.6, stay: 68.8, F: GC, D: 1.25e5, see: ['gal', 300, 27], drift: 2, tip: 0 },
  { at: 74.6, stay: 77.8, F: G.m31.P, D: 118000, tall: 1.2, see: ['m31', -14, 27], drift: 3, tip: 0.5 },
  { at: 84.2, stay: 92, F: SUN.P, D: 2.3e8, see: ['gal', 30, 20], drift: 3, tip: 0, grow: 0.07 },
];
export const E = { end: 90.5, find: 26.4 };
export const CHAPTERS = [{ at: 0, name: 'The Milky Way' }, { at: 8.4, name: 'From the side' }, { at: 15, name: 'The black hole' }, { at: 25, name: 'Where we are' }, { at: 41.6, name: 'Earth' }, { at: 52, name: 'The night sky' }, { at: 73, name: 'Andromeda' }, { at: 82.4, name: 'Every galaxy' }];
export const CAPTIONS = [
  { at: 0.4, to: 5.0, line: 'This is the Milky Way. You live in it.' },
  { at: 7.8, to: 11.6, line: '100,000 light-years across, and thin.' },
  { at: 15.6, to: 21.2, line: 'In the middle: a black hole that weighs as much as 4 million Suns.' },
  { at: 24.0, to: 26.4, line: 'So where is Earth?' },
  { at: 27.2, to: 31.6, line: 'Out here. 26,600 light-years from the middle.' },
  { at: 33.0, to: 36.8, line: 'One star out of at least 100 billion.' },
  { at: 37.4, to: 41.0, line: 'Eight planets go around it. We’re on the third.' },
  { at: 53.2, to: 57.2, line: 'From the ground, our galaxy looks like this.' },
  { at: 57.8, to: 61.4, line: 'We see it from inside, edge-on.' },
  { at: 73.6, to: 78.8, line: 'Andromeda, the nearest big galaxy. Its light took 2.5 million years to reach us.' },
  { at: 82.2, to: 85.8, line: 'Every dot here is a real galaxy.' },
  { at: 86.4, to: 90.0, line: '9,645 of them. Ours is in the middle.' },
];
export const captionAt = (T) => CAPTIONS.find((c) => T >= c.at && T < c.to + 0.4) || null;
// the Earth turns from noon to night while we hang over it
export const spinAt = (T) => { const a = NOON + 0.75; return a + (NIGHT - a) * smoother((T - 44.0) / 5.4); };
const pose = (k, t) => { const s = S[k], d = clamp(t, s.at - 3, s.stay + 3) - s.at; if (s.home) return facing('eq', (spinAt(t) - NOON) / RAD + s.off[0], s.off[1]); return s.sky ? skyward(spinAt(t), s.sky[0] + (s.drift || 0) * d, s.sky[1] + (s.tip || 0) * d) : facing(s.see[0], s.see[1] + (s.drift || 0) * d, s.see[2] + (s.tip || 0) * d); };
const focus = (s, T) => (s.home || s.sky ? ground(spinAt(T)).P : s.F);
export function viewAt(T, aspect) {
  T = clamp(T, 0, E.end); let i = 0; while (i < S.length - 1 && T >= S[i + 1].at) i++; const a = S[i], b = S[i + 1], A = focus(a, T); const far = (s) => s.D * (aspect < 1 ? s.tall ?? 1 : 1); let F = A, D = far(a), q = pose(i, T);
  if (a.grow) D *= Math.exp(a.grow * (T - a.at)); else if (!a.sky) D *= Math.exp(-0.012 * (Math.min(T, a.stay) - a.at));
  if (b && T > a.stay) { const x = (T - a.stay) / (b.at - a.stay), v = voyage(A, D, focus(b, T), far(b)).at(ease(x)); F = v.F; D = v.D; q = slerp(q, pose(i + 1, T), turnK(i, x)); }
  const sky = smooth(51.2, 52.8, T) * (1 - smooth(60.6, 62, T)), z = 1 + 0.42 * sky, view = eyeOf({ F, D, q, spin: spinAt(T) }, aspect, z); above(view); view.sky = sky; view.T = T; view.show = T > 60.6 && T < 70 ? rising(view) : 1; return view;
}
const ease = (x) => { x = clamp(x); return 0.75 * smoother(x) + 0.25 * x * x * (3 - 2 * x); };
// near the ground the eye goes down first and looks up after
function turnK(i, x) { if (S[i].home) return smoother(clamp((x - 0.10) / 0.88)); if (S[i].sky && !S[i + 1].sky) return smoother(clamp((x - 0.1) / 0.75)); return smoother(x); }
