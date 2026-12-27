// Small vector tools. Positions are plain arrays of doubles: they have to hold
// a galaxy and a doorstep at once.
export const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = (a) => Math.hypot(a[0], a[1], a[2]);
export const norm = (a) => mul(a, 1 / (len(a) || 1));
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const mix = (a, b, k) => a + (b - a) * k;
export const smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
export const smoother = (x) => { x = clamp(x); return x * x * x * (x * (6 * x - 15) + 10); };
export const RAD = Math.PI / 180;
/** Rows of a 3x3 matrix times a vector, and its transpose. */
export const rows = (m, v) => [dot(m[0], v), dot(m[1], v), dot(m[2], v)];
export const cols = (m, v) => [0, 1, 2].map((i) => m[0][i] * v[0] + m[1][i] * v[1] + m[2][i] * v[2]);
export function rng(s) { let a = s >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
// ---------- orientation: a quaternion [x, y, z, w] whose axes are right, up, back ----------
export function quatFrom(f, up) {
  let r = cross(f, up); if (len(r) < 1e-6) r = cross(f, Math.abs(f[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0]); r = norm(r); const u = cross(r, f), b = mul(f, -1), [m00, m10, m20] = r, [m01, m11, m21] = u, [m02, m12, m22] = b, t = m00 + m11 + m22; let s;
  if (t > 0) { s = Math.sqrt(t + 1) * 2; return [(m21 - m12) / s, (m02 - m20) / s, (m10 - m01) / s, s / 4]; }
  if (m00 > m11 && m00 > m22) { s = Math.sqrt(1 + m00 - m11 - m22) * 2; return [s / 4, (m01 + m10) / s, (m02 + m20) / s, (m21 - m12) / s]; }
  if (m11 > m22) { s = Math.sqrt(1 + m11 - m00 - m22) * 2; return [(m01 + m10) / s, s / 4, (m12 + m21) / s, (m02 - m20) / s]; }
  s = Math.sqrt(1 + m22 - m00 - m11) * 2; return [(m02 + m20) / s, (m12 + m21) / s, s / 4, (m10 - m01) / s];
}
export function axes([x, y, z, w]) { return { r: [1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w)], u: [2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w)], f: [-2 * (x * z + y * w), -2 * (y * z - x * w), -(1 - 2 * (x * x + y * y))] }; }
export function slerp(a, b, k) { let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3], s = 1; if (d < 0) { d = -d; s = -1; } let p = 1 - k, q = k; if (d < 0.9995) { const t = Math.acos(d), n = Math.sin(t); p = Math.sin((1 - k) * t) / n; q = Math.sin(k * t) / n; } const o = a.map((x, i) => x * p + b[i] * s * q), l = Math.hypot(...o); return o.map((x) => x / l); }
export function qmul(a, b) { return [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]]; }
export const turn = (ax, t) => [...mul(ax, Math.sin(t / 2)), Math.cos(t / 2)];
/** The smooth way between two views of very different size: it backs off, crosses over and comes in again
 *  (van Wijk and Nuij 2003). D is how far the eye stands from what it looks at. Exact at both ends. */
export function voyage(A, DA, B, DB, rho = 1.15) {
  const d = sub(B, A), L = len(d), r2 = rho * rho; if (L < 1e-4 * Math.min(DA, DB)) { const S = Math.abs(Math.log(DB / DA)) / rho; return { S, at: (k) => ({ F: add(A, d, k), D: DA * Math.exp(Math.log(DB / DA) * k) }) }; }
  const e = mul(d, 1 / L), b0 = (DB * DB - DA * DA + r2 * r2 * L * L) / (2 * DA * r2 * L), b1 = (DB * DB - DA * DA - r2 * r2 * L * L) / (2 * DB * r2 * L), a0 = -Math.asinh(b0), a1 = -Math.asinh(b1), S = (a1 - a0) / rho;
  return { S, at: (k) => { const s = S * k, c = Math.cosh(rho * s + a0), gone = DA / r2 * Math.sinh(rho * s) / c, left = DB / r2 * Math.sinh(rho * (S - s)) / c; return { F: gone < left ? add(A, e, gone) : add(B, e, -left), D: DA * Math.cosh(a0) / c }; } };
}
