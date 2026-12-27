// Where everything is. One frame for all of it: light-years, the Sun at 0,0,0,
// x toward the middle of the galaxy, y the way the Sun travels, z north.
import { add, sub, mul, norm, cross, dot, len, rows, cols, RAD } from './maths.js';
export const AU = 1.58125e-5, KM = 1.05700e-13, KPC = 3261.56, MLY = 1e6;
export const R0 = 8.15 * KPC;                       // Reid and others 2019
export const GC = [R0, 0, -18];                     // the Sun sits a touch north of the disc
export const RS = 1.27e7 * KM;                      // Sgr A*: 4.3 million Suns
// ---------- sky directions ----------
const EQ = [[-0.0548755604, -0.8734370902, -0.4838350155], [0.4941094279, -0.4448296300, 0.7469822445], [-0.8676661490, -0.1980763734, 0.4559837762]];
export const eqDir = (ra, dec) => rows(EQ, [Math.cos(dec * RAD) * Math.cos(ra * RAD), Math.cos(dec * RAD) * Math.sin(ra * RAD), Math.sin(dec * RAD)]);
export const eqToGal = (v) => rows(EQ, v);
const OB = 23.4393 * RAD, eclToGal = (v) => rows(EQ, [v[0], v[1] * Math.cos(OB) - v[2] * Math.sin(OB), v[1] * Math.sin(OB) + v[2] * Math.cos(OB)]);
export const NORTH = eqDir(0, 90), ECL = eclToGal([0, 0, 1]);
// ---------- the Solar System on 1 July 2026 ----------
export const T_CY = (Date.UTC(2026, 6, 1) / 86400000 + 2440587.5 - 2451545) / 36525;
const ELEMENTS = { // JPL's approximate elements: a, e, i, L, long. of perihelion, node, and L per century
  Mercury: [0.38710, 0.20563, 7.005, 252.250, 77.458, 48.331, 149472.674], Venus: [0.72334, 0.00678, 3.395, 181.980, 131.602, 76.680, 58517.815], Earth: [1.00000, 0.01671, 0, 100.465, 102.938, 0, 35999.372], Mars: [1.52371, 0.09339, 1.850, -4.553, -23.944, 49.560, 19140.303],
  Jupiter: [5.20289, 0.04839, 1.304, 34.396, 14.728, 100.474, 3034.746], Saturn: [9.53668, 0.05386, 2.486, 49.954, 92.599, 113.662, 1222.494], Uranus: [19.18916, 0.04726, 0.773, 313.238, 170.954, 74.017, 428.482], Neptune: [30.06992, 0.00859, 1.770, -55.120, 44.965, 131.784, 218.459] };
function onOrbit([a, e, i, , w, O], M) { let E = M; for (let k = 0; k < 8; k++) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E)); const x = a * (Math.cos(E) - e), y = a * Math.sqrt(1 - e * e) * Math.sin(E), o = (w - O) * RAD, n = O * RAD, I = i * RAD, X = x * Math.cos(o) - y * Math.sin(o), Y = x * Math.sin(o) + y * Math.cos(o); return mul(eclToGal([X * Math.cos(n) - Y * Math.cos(I) * Math.sin(n), X * Math.sin(n) + Y * Math.cos(I) * Math.cos(n), Y * Math.sin(I)]), AU); }
const R_KM = { Mercury: 2440, Venus: 6052, Earth: 6371, Mars: 3390, Jupiter: 69911, Saturn: 58232, Uranus: 25362, Neptune: 24622 };
export const PLANETS = Object.entries(ELEMENTS).map(([name, el]) => { const L = el[3] + el[6] * T_CY; return { name, el, a: el[0], P: onOrbit(el, (L - el[4]) * RAD), R: R_KM[name] * KM, orbit: Array.from({ length: 241 }, (_, k) => onOrbit(el, k / 240 * 2 * Math.PI)) }; });
export const EARTH = PLANETS[2], SATURN = PLANETS[5], SUN = { name: 'The Sun', P: [0, 0, 0], R: 695700 * KM };
export const MOON = { name: 'The Moon', P: add(EARTH.P, eclToGal([Math.cos(5.02), Math.sin(5.02), 0.05]), 384400 * KM), R: 1737 * KM }; // full on 30 June 2026
SATURN.pole = eqDir(40.59, 83.54); PLANETS[4].pole = eqDir(268.06, 64.5);
/** The turning Earth: spin is the angle of Greenwich from the March point. */
export const earthAxes = (spin) => [eqToGal([Math.cos(spin), Math.sin(spin), 0]), eqToGal([-Math.sin(spin), Math.cos(spin), 0]), NORTH];
export const HOME = { lon: 9, lat: 3 };             // a spot by the Gulf of Guinea, for the view from the ground
export function ground(spin, { lon, lat } = HOME) { const m = earthAxes(spin), n = cols(m, [Math.cos(lat * RAD) * Math.cos(lon * RAD), Math.cos(lat * RAD) * Math.sin(lon * RAD), Math.sin(lat * RAD)]), e = norm(cross(NORTH, n)); return { up: n, east: e, north: cross(n, e), P: add(EARTH.P, n, EARTH.R * (1 + 0.05 / 6371)) }; }
const sunRA = (() => { const s = mul(EARTH.P, -1), q = cols(EQ, s); return Math.atan2(q[1], q[0]); })();
export const NOON = sunRA - HOME.lon * RAD, NIGHT = NOON + Math.PI * 1.0; // the galaxy's middle stands high in the south near midnight
// ---------- other galaxies ----------
/** Disc direction from how it lies on the sky: position angle, tilt, and which side is near. */
function lie(ra, dec, pa, inc, near) { const n = eqDir(ra, dec), E = norm(cross(NORTH, n)), N = cross(n, E), s = add(mul(E, Math.sin((pa + 90 * near) * RAD)), N, Math.cos((pa + 90 * near) * RAD)); const Z = norm(add(mul(n, -Math.cos(inc * RAD)), s, Math.sin(inc * RAD))), X = norm(add(mul(E, Math.sin(pa * RAD)), N, Math.cos(pa * RAD))); return { Z, X, Y: cross(Z, X) }; }
const gal = (name, ra, dec, d, ax, o) => ({ name, P: mul(eqDir(ra, dec), d), d, ...ax, ...o });
/** ext: half width of the map in kpc. arms: count, pitch, start radius, end radius. */
export const MILKY = { name: 'The Milky Way', key: 'milky', P: GC, X: [1, 0, 0], Y: [0, 1, 0], Z: [0, 0, 1], ext: 18, bar: 30 * RAD, bulge: 1, longBar: 1, disc: 2.7, young: 1, dust: 1, irr: 0, core: 1, seed: 1 };
export const GALAXIES = [MILKY,
  gal('Andromeda', 10.685, 41.269, 2.5e6, lie(10.685, 41.269, 37, 77, 1), { key: 'm31', ext: 25, bar: 0.6, bulge: 1.5, longBar: 0, disc: 5.2, young: 0.55, dust: 1.05, irr: 0, core: 1.5, seed: 2, arms: [2, 8, 4.5, 21, 1.1], ring: 10 }),
  gal('Triangulum', 23.462, 30.660, 2.88e6, lie(23.462, 30.660, 23, 54, -1), { key: 'm33', ext: 10, bar: 0, bulge: 0.06, longBar: 0, disc: 1.9, young: 1.25, dust: 0.6, irr: 0.45, core: 0.3, seed: 3, arms: [3, 26, 0.6, 8, 0.7] }),
  gal('Large Magellanic Cloud', 80.894, -69.756, 1.62e5, lie(80.894, -69.756, 140, 33, 1), { key: 'lmc', ext: 6, bar: 0.5, bulge: 0.35, longBar: 0.32, disc: 1.5, young: 1.5, dust: 0.25, irr: 1, core: 0.1, seed: 4, arms: [1, 24, 1.2, 4, 0.4] }),
  gal('Small Magellanic Cloud', 13.187, -72.829, 2.03e5, lie(13.187, -72.829, 45, 60, 1), { key: 'smc', ext: 4, bar: 0.2, bulge: 0.05, longBar: 0.4, disc: 0.95, young: 1.3, dust: 0.12, irr: 1, core: 0.05, seed: 5, arms: [1, 30, 0.8, 2.4, 0.3] }),
  gal('Whirlpool', 202.470, 47.195, 3.1e7, lie(202.470, 47.195, 172, 22, 1), { key: 'm51', ext: 15, bar: 0.4, bulge: 0.55, longBar: 0, disc: 3.0, young: 1.7, dust: 1.25, irr: 0, core: 1.4, seed: 6, arms: [2, 19, 1.1, 13, 1.25] }),
  gal('Sombrero', 189.998, -11.623, 2.8e7, lie(189.998, -11.623, 90, 84, 1), { key: 'm104', ext: 17, bar: 0, bulge: 4.5, longBar: 0, disc: 4.6, young: 0.12, dust: 2.4, irr: 0, core: 2, seed: 7, arms: [2, 6, 5, 14, 0.8], ring: 11, big: 1 }),
];
export const G = Object.fromEntries(GALAXIES.map((g) => [g.key, g])); MILKY.d = 0;
// ---------- places to go: what to look at, from how far, which way round ----------
// yaw and pitch are degrees in the place's own frame; up is that frame's north
const fr = (Z, X) => { const x = norm(X ? add(X, Z, -dot(X, Z)) : cross(Math.abs(Z[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0], Z)); return { X: x, Y: cross(Z, x), Z }; };
export const FRAMES = { gal: fr([0, 0, 1], [1, 0, 0]), ecl: fr(ECL, EARTH.P), eq: fr(NORTH, mul(EARTH.P, -1)), sat: fr(SATURN.pole, mul(SATURN.P, -1)), hole: fr(norm([0.35, -0.42, 0.84])) };
for (const g of GALAXIES.slice(1)) FRAMES[g.key] = fr(g.Z, mul(g.P, -1));
const N = (x) => x;
export const PLACES = N([
  { id: 'sky', name: 'Night sky', short: 'Night sky', line: 'The Milky Way from the ground. We live inside the disc, so we see it edge-on, as a band.', sky: true, view: [14, 29], zoom: 1.5 },
  { id: 'earth', name: 'Earth', line: 'Home. Light gets from the Sun to here in about 8 minutes.', F: EARTH.P, D: EARTH.R * 3.7, frame: 'eq', yaw: 48, pitch: 12, spin: NOON + 0.7, min: EARTH.R * 1.25 },
  { id: 'saturn', name: 'Saturn', line: 'Its rings are billions of chunks of ice and rock, from dust-sized grains to pieces as big as a house.', F: SATURN.P, D: SATURN.R * 8.2, frame: 'sat', yaw: 48, pitch: 17, min: SATURN.R * 1.3 },
  { id: 'solar', name: 'Solar System', line: 'Eight planets around one star. Light needs about 4 hours to reach Neptune.', F: SUN.P, D: 84 * AU, frame: 'ecl', yaw: 40, pitch: 34, min: SUN.R * 2.4 },
  { id: 'stars', name: 'Nearest stars', line: 'The closest star after the Sun is 4.2 light-years away. These are real stars in their real places.', F: SUN.P, D: 24, frame: 'gal', yaw: 200, pitch: 9, min: 0.02 },
  { id: 'where', name: 'Where we are', line: 'The Sun sits by a short arm, about 26,600 light-years from the middle.', F: [2600, 0, 0], D: 30000, frame: 'gal', yaw: 180, pitch: 48, min: 20 },
  { id: 'hole', name: 'Black hole', line: 'Sagittarius A*, in the middle of the galaxy. It weighs as much as 4 million Suns.', F: GC, D: RS * 21, frame: 'hole', yaw: 20, pitch: 9, min: RS * 5 },
  { id: 'milky', name: 'The Milky Way', short: 'Milky Way', line: 'About 100,000 light-years across, with at least 100 billion stars. One of them is the Sun.', F: GC, D: 100000, frame: 'gal', yaw: 205, pitch: 52, min: 60 },
  { id: 'edge', name: 'From the side', line: 'Seen from the side, the disc is thin. The dark lane is dust, and new stars form in it.', F: GC, D: 78000, frame: 'gal', yaw: 300, pitch: 0.35, min: 60 },
  { id: 'lmc', name: 'Magellanic Clouds', line: 'Two small galaxies near ours. In the southern half of the world you can see them without a telescope.', F: G.lmc.P, D: 34000, frame: 'gal', yaw: 230, pitch: -14, min: 60 },
  { id: 'm31', name: 'Andromeda', line: 'The nearest big galaxy to ours. Its light left 2.5 million years ago.', F: G.m31.P, D: 152000, frame: 'm31', yaw: 176, pitch: 24, min: 60 },
  { id: 'm33', name: 'Triangulum', line: 'The third-largest galaxy in our group, after Andromeda and the Milky Way.', F: G.m33.P, D: 62000, frame: 'm33', yaw: 150, pitch: 50, min: 60 },
  { id: 'group', name: 'Our group', line: 'The Milky Way, Andromeda and dozens of small galaxies, held together by gravity.', F: mul(G.m31.P, 0.5), D: 3.3e6, frame: 'gal', yaw: 60, pitch: 38, min: 1000 },
  { id: 'm51', name: 'Whirlpool', line: 'About 31 million light-years away. We see it face-on, so its arms are easy to make out.', F: G.m51.P, D: 88000, frame: 'm51', yaw: 20, pitch: 58, min: 60 },
  { id: 'm104', name: 'Sombrero', line: 'About 28 million light-years away. A ring of dust circles a huge ball of stars.', F: G.m104.P, D: 98000, frame: 'm104', yaw: 8, pitch: 8, min: 60 },
  { id: 'all', name: 'All these galaxies', short: 'Every galaxy', line: '9,645 real galaxies, each one a dot. The Milky Way is in the middle.', F: SUN.P, D: 3.3e8, frame: 'gal', yaw: 30, pitch: 24, min: 3e6 },
]);
export const place = Object.fromEntries(PLACES.map((p) => [p.id, p]));
export const FAR = 2.2e9;
/** Eye direction for a yaw and pitch in a frame. */
export const outward = (fr, yaw, pitch) => { const c = Math.cos(pitch * RAD), a = yaw * RAD; return add(add(mul(fr.X, c * Math.cos(a)), fr.Y, c * Math.sin(a)), fr.Z, Math.sin(pitch * RAD)); };
