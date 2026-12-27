// The page without a browser: the real js/app.js runs against these stand-in
// elements, and this file lays them out and draws them the way css/sky.css does.
import { createCanvas, Path2D } from '@napi-rs/canvas'; import createGL from 'gl';
const INK = '#f4f6fb', DIM = '#bcc4d3', HOME = '#8ff0c8', DEEP = '#07090f', GLASS = 'rgba(20,24,36,.72)', PRESS = 'rgba(44,51,70,.92)';
export function makePage({ W, H, dpr, touch }) {
  const narrow = W <= 760, side = 18, els = {}, win = {}, sounds = [], gains = {}; let now = 0, rafs = [], gl = null, order = 0;
  const el = (tag, id = '') => { let w = W, h = H, c2 = null; const cls = new Set(), l = {}, a = {}; const e = { tagName: tag.toUpperCase(), id, a, l, cls, style: { setProperty() {} }, dataset: {}, textContent: '', hidden: id === 'facts' || id === 'track', value: 0, children: [], onclick: null, classList: { add: (c) => cls.add(c), remove: (c) => cls.delete(c), toggle: (c, on = !cls.has(c)) => (on ? cls.add(c) : cls.delete(c)), contains: (c) => cls.has(c) },
    addEventListener(t, f) { (l[t] ||= []).push(f); }, removeEventListener() {}, setAttribute(k, v) { a[k] = String(v); }, removeAttribute(k) { delete a[k]; }, getAttribute: (k) => a[k], append(...k) { this.children.push(...k); }, focus() {}, setPointerCapture() {}, closest: (s) => (tag.toLowerCase() === s ? e : null), scrollIntoView() { ui.aim = e; },
    get offsetHeight() { return ui.barH; }, get width() { return w; }, set width(v) { w = v; if (c2) c2.canvas.width = v; }, get height() { return h; }, set height(v) { h = v; if (c2) c2.canvas.height = v; },
    getContext(t) { if (t === '2d') return (c2 ||= createCanvas(w, h).getContext('2d')); if (t === 'webgl2') return (gl ||= createGL(Math.round(W * dpr), Math.round(H * dpr), { antialias: false, alpha: false, preserveDrawingBuffer: true }, { contextType: 'webgl2' })); return null; } }; return e; };
  const TEXT = { names: 'Names', about: 'Facts', home: 'Find Earth', tour: 'Take the tour', fly: 'Fly', wideLabel: 'Across this view', hint: 'Drag to turn. Pinch or scroll to zoom. Tap a name to go there.' };
  const get = (id) => (els[id] ||= Object.assign(el(id === 'gl' || id === 'ink' ? 'canvas' : id === 'seek' ? 'input' : ['names', 'sound', 'about', 'home', 'tour', 'fly', 'play', 'closeFacts'].includes(id) ? 'button' : 'div', id), { textContent: TEXT[id] ?? '' }));
  for (const i of ['gl', 'ink', 'stage', 'places', 'name', 'line', 'names', 'sound', 'about', 'home', 'tour', 'fly', 'hint', 'wideLabel', 'wideText']) get(i); els.names.a['aria-pressed'] = 'true';
  const g = globalThis; Object.assign(g, { self: g, window: g, innerWidth: W, innerHeight: H, devicePixelRatio: dpr, matchMedia: (q) => ({ matches: touch && q.includes('coarse') }), document: { hidden: false, getElementById: get, createElement: (t) => el(t), createElementNS: (n, t) => el(t), addEventListener() {}, fonts: { load: async () => [] } }, addEventListener: (t, f) => { win[t] = f; }, requestAnimationFrame: (f) => rafs.push(f) });
  Object.defineProperty(g, 'performance', { value: { now: () => now }, configurable: true });
  g.AudioContext = class { destination = {}; resume() {} suspend() {} createBuffer(ch, n) { return { n, copyToChannel() {} }; } createBufferSource() { const s = { connect(d) { s.to = d; }, start() { if (!s.loop) sounds.push([now, s.buffer.n]); } }; return s; } createGain() { const n = { gain: { value: 0 }, connect() {} }; gains[LAY[order++]] = n.gain; return n; } }; const LAY = ['bed', 'hole', 'glass', 'night'];
  g.Worker = class { terminate() {} postMessage(d) { ui.later.push([now + 700, () => LAY.forEach((k) => this.onmessage({ data: { k, o: [new Float32Array(9), new Float32Array(9)], sr: d.sr } }))]); } };

  // ---------- layout ----------
  const probe = createCanvas(8, 8).getContext('2d'), F = (px, w) => `${px}px NodeSG${w}`, wide = (t, px, w, ls = 0) => { probe.font = F(px, w); probe.letterSpacing = `${ls}px`; return probe.measureText(t).width; };
  const wrap = (t, px, w, max) => { const go = (m) => { const o = []; let s = ''; for (const q of t.split(' ')) { const n = s ? `${s} ${q}` : q; if (s && wide(n, px, w) > m) { o.push(s); s = q; } else s = n; } if (s) o.push(s); return o; }; let L = go(max); if (L.length > 1 && !L.at(-1).includes(' ')) for (let m = max; m > max * 0.6; m -= 6) { const q = go(m); if (q.length > L.length) break; if (q.at(-1).includes(' ')) return q; } return L; };
  const ui = { barH: narrow ? 184 : 156, scroll: 0, aim: null, later: [], over: null, down: null, hintA: 1, rect: new Map() };
  function layout() {
    const R = ui.rect; R.clear(); const pad = narrow ? 13 : 15, bw = (e) => Math.max(wide(e.textContent, 15, 500) + pad * 2, e.id === 'sound' ? 103 : 0);
    let x = W - side; for (const id of ['about', 'sound', 'names']) { const w = bw(els[id]); x -= w; R.set(els[id], [x, 16, w, 44]); x -= 8; }
    const py = H - 14 - 46, ry = py - 2 - 10 - 44, B = ['home', 'tour', 'fly'].map((i) => els[i]); let ws = B.map((e) => wide(e.textContent, 15, e.id === 'home' ? 600 : 500) + pad * 2); if (narrow) { const ex = (W - 2 * side - 16 - ws.reduce((a, b) => a + b, 0)) / 3; ws = ws.map((w) => w + ex); } x = side; B.forEach((e, i) => { R.set(e, [x, ry, ws[i], 44]); x += ws[i] + 8; });
    x = side - ui.scroll; ui.end = 0; for (const e of els.places.children) { const w = wide(e.textContent, 15, 500) + 24; R.set(e, [x, py, w, 44]); x += w + 6; } ui.max = Math.max(0, x + ui.scroll - 6 + side - W); ui.row = [0, py - 2, W, 48]; ui.ry = ry;
  }
  const inside = (r, x, y) => x >= r[0] && x < r[0] + r[2] && y >= r[1] && y < r[1] + r[3];
  const at = (x, y) => { for (const [e, r] of ui.rect) if (inside(r, x, y)) return e; return inside(ui.row, x, y) ? els.places : y > ui.ry && y < ui.ry + 44 ? null : els.gl; };

  // ---------- paint ----------
  const text = (c, t, x, top, lh, px, w, col, al = 'left', ls = 0) => { c.font = F(px, w); c.letterSpacing = `${ls}px`; c.textAlign = al; c.textBaseline = 'alphabetic'; c.fillStyle = col; const m = c.measureText(t), a = m.fontBoundingBoxAscent, d = m.fontBoundingBoxDescent; c.fillText(t, x, top + (lh - a - d) / 2 + a); };
  function button(c, e) { const r = ui.rect.get(e); if (!r || r[0] > W || r[0] + r[2] < 0) return; const place = els.places.children.includes(e), on = e.a['aria-pressed'] === 'true', hov = ui.over === e && !touch, dn = ui.down === e ? 1 : 0; let bg = GLASS, fg = INK, w = 500; if (place) { bg = null; fg = DIM; if (hov) { bg = GLASS; fg = INK; } if (e.a['aria-current'] === 'true') { bg = PRESS; fg = INK; } } else if (e.id === 'home') { bg = hov ? '#b4f7dc' : HOME; fg = '#06281b'; w = 600; } else if (['tour', 'fly'].includes(e.id) && on) { bg = INK; fg = DEEP; } else if (hov) bg = PRESS; if (e.id === 'names' && !on) fg = DIM; if (bg) { c.fillStyle = bg; c.beginPath(); c.roundRect(r[0], r[1] + dn, r[2], r[3], 10); c.fill(); } text(c, e.textContent, r[0] + r[2] / 2, r[1] + dn, 44, 15, w, fg, 'center'); }
  function paint(c) {
    layout(); c.save(); const bar = H - ui.barH, gr = c.createLinearGradient(0, bar, 0, H); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.45, 'rgba(0,0,0,.62)'); gr.addColorStop(1, 'rgba(0,0,0,.62)'); c.fillStyle = gr; c.fillRect(0, bar, W, ui.barH);
    { const lines = wrap(els.line.textContent, narrow ? 15 : 16, 400, narrow ? Math.min(336, W - 36) : 400).length, hh = (narrow ? 72 + 28 : 16 + 41) + 7 + lines * (narrow ? 22.5 : 24) + 56, tg = c.createLinearGradient(0, 0, 0, hh); tg.addColorStop(0, 'rgba(0,0,0,.56)'); tg.addColorStop(0.45, 'rgba(0,0,0,.34)'); tg.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = tg; c.fillRect(0, 0, W, hh); }
    const h1 = Math.max(26, Math.min(38, W * 0.034)), top = narrow ? 72 : 16, lp = narrow ? 15 : 16, shadow = (f) => { for (const [b, y] of [[14, 1], [3, 0]]) { c.shadowColor = '#000'; c.shadowBlur = b * dpr; c.shadowOffsetY = y * dpr; f(); } c.shadowColor = 'transparent'; c.shadowBlur = c.shadowOffsetY = 0; };
    shadow(() => { text(c, els.name.textContent, side, top, h1 * 1.08, h1, 600, INK, 'left', -0.012 * h1); wrap(els.line.textContent, lp, 400, narrow ? Math.min(336, W - 36) : 400).forEach((l, i) => text(c, l, side, top + h1 * 1.08 + 7 + i * lp * 1.5, lp * 1.5, lp, 400, INK)); });
    for (const id of ['names', 'sound', 'about', 'home', 'tour', 'fly']) button(c, els[id]);
    c.shadowColor = '#000'; c.shadowBlur = 8 * dpr; const l = els.wideLabel.textContent, t = els.wideText.textContent; if (narrow) { const y = ui.ry - 8 - 20; text(c, l, side, y, 20, 14, 400, DIM); text(c, t, side + wide(`${l} `, 14, 400) + 1, y, 20, 15, 600, INK); } else { text(c, l, W - side, ui.ry + 2.6, 17.5, 14, 400, DIM, 'right'); text(c, t, W - side, ui.ry + 20.1, 21.25, 17, 600, INK, 'right'); } c.shadowColor = 'transparent'; c.shadowBlur = 0;
    for (const e of els.places.children) button(c, e);
    if (ui.hintA > 0.01) { c.globalAlpha = ui.hintA; const L = wrap(els.hint.textContent, 15, 400, W - 66), w = Math.max(...L.map((q) => wide(q, 15, 400))) + 30, hh = L.length * 22.5 + 18, y = H - (narrow ? 178 : W >= 1100 ? 74 : 152) - hh; c.fillStyle = GLASS; c.beginPath(); c.roundRect(W / 2 - w / 2, y, w, hh, 10); c.fill(); L.forEach((q, i) => text(c, q, W / 2, y + 9 + i * 22.5, 22.5, 15, 400, INK, 'center')); c.globalAlpha = 1; }
    c.restore();
  }
  function tick(ms) {
    now += ms; for (const q of [...ui.later]) if (q[0] <= now) { ui.later.splice(ui.later.indexOf(q), 1); q[1](); }
    const r = rafs; rafs = []; r.forEach((f) => f(now)); layout();
    if (ui.aim) { const q = ui.rect.get(ui.aim); if (q) { const to = Math.max(0, Math.min(ui.max, ui.scroll + q[0] + q[2] / 2 - W / 2)); ui.scroll += (to - ui.scroll) * (1 - Math.exp(-ms / 95)); if (Math.abs(to - ui.scroll) < 0.4) { ui.scroll = to; ui.aim = null; } } }
    ui.hintA = Math.max(0, Math.min(1, ui.hintA + (els.hint.cls.has('gone') ? -1 : 1) * ms / 500));
  }
  const fire = (e, t, o = {}) => { for (const f of e.l[t] || []) f({ type: t, preventDefault() {}, target: e, ...o }); };
  return { els, ui, win, get gl() { return gl; }, get now() { return now; }, sounds, gains, tick, layout, paint, at, fire, text, click(e) { e.onclick?.(); fire(els.stage, 'click', { target: e }); } };
}
