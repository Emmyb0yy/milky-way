// The sound, worked out in code. Space itself is silent, so there is only a very
// quiet bed, a low rumble by the black hole, a few soft notes for far galaxies,
// and one real place with sound: a night on Earth, with crickets.
import { rng, smooth } from './maths.js';
import { E } from './story.js';
export const LAYERS = ['bed', 'hole', 'glass', 'night'], LEN = { bed: 24, hole: 16, glass: 28, night: 20 };
const TAU = Math.PI * 2;
/** Loops that meet end to end: every tone completes whole turns in the loop's length. */
export function loop(name, sr) {
  const n = Math.round(LEN[name] * sr), T = LEN[name], L = new Float32Array(n), R = new Float32Array(n), r = rng({ bed: 5, hole: 6, glass: 7, night: 8 }[name]), fit = (f) => Math.round(f * T) / T;
  const tone = (f, a, pan, lf, dep, ph = r() * TAU) => { const w = TAU * fit(f) / sr, m = TAU * Math.max(1, Math.round(lf * T)) / T / sr, p2 = r() * TAU, gl = Math.cos((pan + 1) * Math.PI / 4), gr = Math.sin((pan + 1) * Math.PI / 4); for (let i = 0; i < n; i++) { const s = Math.sin(w * i + ph) * a * (1 - dep + dep * Math.sin(m * i + p2)); L[i] += s * gl; R[i] += s * gr; } };
  // noise that wraps: filter a looped buffer twice round and keep the second pass
  const hush = (lo, hi, a, lf, dep) => { for (const O of [L, R]) { const w = new Float32Array(n); for (let i = 0; i < n; i++) w[i] = r() * 2 - 1; const kl = 1 - Math.exp(-TAU * hi / sr), kh = 1 - Math.exp(-TAU * lo / sr), m = TAU * Math.max(1, Math.round(lf * T)) / T / sr, p = r() * TAU; let x = 0, y = 0, z = 0; for (let q = 0; q < 2; q++) for (let i = 0; i < n; i++) { x += (w[i] - x) * kl; y += (x - y) * kl; z += (y - z) * kh; if (q) O[i] += (y - z) * a * (1 - dep + dep * Math.sin(m * i + p)); } } };
  const ring = (t0, f, a, dec, pan) => { const i0 = Math.floor(t0 * sr), len = Math.floor(dec * 5 * sr), gl = Math.cos((pan + 1) * Math.PI / 4), gr = Math.sin((pan + 1) * Math.PI / 4); for (let i = 0; i < len; i++) { const t = i / sr, e = Math.exp(-t / dec) * smooth(0, 0.09, t), s = a * e * (Math.sin(TAU * f * t) + 0.22 * Math.sin(TAU * f * 2.003 * t) * Math.exp(-t * 1.5)); const k = (i0 + i) % n; L[k] += s * gl; R[k] += s * gr; } };
  if (name === 'bed') { tone(55, 0.030, 0, 0.06, 0.35); tone(82.4, 0.020, -0.4, 0.05, 0.5); tone(110, 0.013, 0.4, 0.08, 0.6); tone(110.25, 0.010, -0.3, 0.07, 0.6); tone(164.8, 0.012, 0.6, 0.10, 0.8); tone(220.1, 0.007, -0.6, 0.12, 0.9); tone(329.6, 0.0026, 0.3, 0.09, 0.9); hush(90, 420, 0.05, 0.08, 0.5); }
  if (name === 'hole') { tone(36, 0.09, 0, 0.19, 0.5); tone(41.2, 0.06, 0.2, 0.13, 0.7); tone(54, 0.045, -0.2, 0.25, 0.6); tone(72.1, 0.024, 0.1, 0.31, 0.8); hush(35, 130, 0.42, 0.19, 0.5); hush(300, 900, 0.035, 0.13, 0.7); }
  if (name === 'glass') { const notes = [440, 554.4, 659.3, 880, 987.8, 1318.5]; let t = 0.6; while (t < T - 0.5) { ring(t, notes[Math.floor(r() * notes.length)], 0.012 + 0.010 * r(), 1.1 + 0.9 * r(), r() * 1.6 - 0.8); t += 1.1 + 2.1 * r(); } }
  if (name === 'night') {
    hush(120, 700, 0.07, 0.10, 0.6); hush(2500, 6000, 0.006, 0.15, 0.5);
    const bug = (f, a, pan, per, pulses, pr, jit) => { let t = r() * per; const gl = Math.cos((pan + 1) * Math.PI / 4), gr = Math.sin((pan + 1) * Math.PI / 4); while (t < T - 0.02) { const rest = r() < 0.10 ? 1.4 + r() : 0; for (let k = 0; k < pulses; k++) { const t0 = t + k / pr, i0 = Math.floor(t0 * sr), m = Math.floor(0.62 / pr * sr), ff = f * (1 + 0.004 * (r() - 0.5)), lv = a * (0.6 + 0.4 * Math.min(1, (k + 1) / 2)) * (0.85 + 0.3 * r()); for (let i = 0; i < m; i++) { const e = Math.sin(Math.PI * i / m) ** 1.3, s = lv * e * Math.sin(TAU * ff * i / sr); const j = (i0 + i) % n; L[j] += s * gl; R[j] += s * gr; } } t += per * (1 + jit * (r() - 0.5)) + rest; } };
    bug(4300, 0.030, -0.55, 0.62, 4, 38, 0.10); bug(4720, 0.020, 0.60, 0.74, 3, 34, 0.12); bug(3950, 0.013, 0.15, 0.55, 5, 42, 0.14); bug(5200, 0.008, -0.85, 0.9, 7, 52, 0.2); bug(3300, 0.007, 0.9, 1.7, 2, 14, 0.3);
    for (let k = 0; k < 5; k++) { const t0 = 1.5 + k * 3.9 + r(), f = 620 + 60 * r(), pan = 0.75; for (let q = 0; q < 2; q++) { const i0 = Math.floor((t0 + q * 0.21) * sr), m = Math.floor(0.12 * sr); for (let i = 0; i < m; i++) { const t = i / sr, e = Math.sin(Math.PI * i / m) ** 2, s = 0.010 * e * Math.sin(TAU * (f + 260 * t) * t) * (1 + 0.5 * Math.sin(TAU * 70 * t)); const j = (i0 + i) % n; L[j] += s * 0.4; R[j] += s; } } }
  }
  const k = { bed: 2.3, hole: 2.1, glass: 3.4, night: 5.2 }[name]; for (const O of [L, R]) for (let i = 0; i < n; i++) O[i] *= k;
  return [L, R];
}
/** Two small sounds for the page itself: a soft tap for a press, two quiet notes for arriving. */
export function blip(kind, sr) {
  const T = kind === 'tap' ? 0.09 : 1.7, o = new Float32Array(Math.round(T * sr));
  for (let i = 0; i < o.length; i++) { const t = i / sr, end = 1 - smooth(T * 0.8, T, t); o[i] = end * (kind === 'tap' ? 0.055 * smooth(0, 0.003, t) * (Math.exp(-t / 0.014) * Math.sin(TAU * 640 * t) + 0.5 * Math.exp(-t / 0.006) * Math.sin(TAU * 1500 * t)) : 0.022 * (smooth(0, 0.03, t) * Math.exp(-t / 0.42) * Math.sin(TAU * 440 * t) + 0.8 * smooth(0.13, 0.17, t) * Math.exp(-Math.max(0, t - 0.13) / 0.5) * Math.sin(TAU * 659.3 * t))); }
  return o;
}
/** How loud each layer is while someone explores. h: distance to the black hole in its own radii, d: from home in light-years. */
export const roamLevels = (h, d, sky) => ({ bed: 0.85 * (1 - 0.94 * sky), hole: 0.62 * (1 - smooth(60, 4000, h)), glass: 0.75 * smooth(6e4, 3e5, d) + 0.3 * (1 - sky) * smooth(5, 500, d), night: 1.25 * sky });
/** How loud each layer is during the film. */
export function filmLevels(T) {
  const up = smooth(0, 1.8, T), out = 1 - smooth(E.end - 2.2, E.end - 0.1, T), ground = smooth(50.6, 52.6, T) * (1 - smooth(60.4, 62.4, T)), hush = smooth(47.5, 50.2, T) * (1 - smooth(61.5, 65, T));
  return { bed: up * out * (0.85 - 0.80 * hush), hole: smooth(13.6, 16.6, T) * (1 - smooth(21.6, 24, T)) * 0.62, glass: out * 0.95 * (smooth(0.6, 3, T) * (1 - smooth(11.5, 14.5, T)) * 0.6 + smooth(65.5, 69, T)), night: ground * 1.25 };
}
/** The film's whole soundtrack, for the videos. */
export function synth(sr = 48000, only = '') { const n = Math.round(E.end * sr), L = new Float32Array(n), R = new Float32Array(n); for (const k of LAYERS) { if (only && only !== k) continue; const [a, b] = loop(k, sr), m = a.length; let g = 0; for (let i = 0; i < n; i++) { if (i % 256 === 0) g = filmLevels(i / sr)[k]; if (g > 0) { L[i] += a[i % m] * g; R[i] += b[i % m] * g; } } } return { L, R, sr }; }
