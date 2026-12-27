// The page: turn and zoom around any place, travel between them, take the tour,
// or fly. Everything runs off one eye position in one set of coordinates.
import * as THREE from 'three';
import { createWorld } from './world.js';
import { PLACES, place, FRAMES, GC, RS, EARTH, SUN, MOON, PLANETS, SATURN, GALAXIES, MILKY, KPC, KM, AU, NIGHT, NOON, ground } from './places.js';
import { poseOf, eyeOf, facing, skyward, above, rising, groundLow } from './camera.js';
import { add, sub, mul, dot, cross, len, norm, clamp, smooth, smoother, slerp, qmul, turn, axes, quatFrom, voyage, RAD } from './maths.js';
import * as S from './story.js';
import { paint, widthText, widthOf } from './overlay.js';
import { LAYERS, filmLevels, roamLevels, blip } from './audio.js';

const $ = (id) => document.getElementById(id), stage = $('stage'), glc = $('gl'), ink = $('ink'), ctx = ink.getContext('2d'), note = $('note');
const fail = (t) => { $('noteText').textContent = t; throw new Error(t); };
let renderer; try { renderer = new THREE.WebGLRenderer({ canvas: glc, antialias: false, alpha: false, powerPreference: 'high-performance' }); } catch { fail('This browser can’t draw 3D here. Try Chrome, Edge, Firefox or Safari with hardware graphics turned on.'); }
const gx = renderer.getContext(); if (!gx.getExtension('EXT_color_buffer_float') && !gx.getExtension('EXT_color_buffer_half_float')) fail('This device can’t draw the light in this sky. A newer phone or computer should manage it.');
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
const small = Math.min(innerWidth, innerHeight) < 620 || matchMedia('(pointer: coarse)').matches, calm = matchMedia('(prefers-reduced-motion: reduce)').matches, make = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
let world = null;

// ---------- where the eye is ----------
const st = { mode: 'look', id: 'milky', F: place.milky.F, D: place.milky.D * (innerHeight > innerWidth * 1.15 ? 1.22 : 1), frame: 'gal', yaw: place.milky.yaw, pitch: place.milky.pitch, sky: 0, az: 0, el: 30, zoom: 1, spin: NOON + 0.7, vy: 0, vp: 0, vz: 0, min: 60, trip: null, T: 0, play: false, names: true, idle: 0, clock: 0 };
const pose = () => (st.sky ? { F: ground(NIGHT).P, D: groundLow, q: skyward(NIGHT, st.az, st.el), spin: NIGHT } : { F: st.F, D: st.D, q: facing(st.frame, st.yaw, st.pitch), spin: st.spin });
let shownD = 0, shownLine = null;
const CHAIN = ['earth', 'solar', 'stars', 'where', 'milky', 'group', 'all'];
function tell() { let p = place[st.id]; if (st.mode === 'fly') p = { name: 'Free flight', line: 'Everything keeps its real place and size. Your speed grows with the space around you.' }; else if (!st.sky && st.mode === 'look' && Math.abs(Math.log(st.D / p.D)) > 1.9) { const near = CHAIN.map((id) => [Math.abs(Math.log(st.D / place[id].D)), id]).sort((a, b) => a[0] - b[0])[0][1]; if (st.D > p.D || len(sub(p.F, place[near].F)) < st.D * 0.8) p = place[near]; } if (shownLine !== p.line) { shownLine = p.line; $('name').textContent = p.name; $('line').textContent = p.line; } }
function mark() { for (const b of $('places').children) { const on = st.mode !== 'fly' && b.dataset.id === st.id; if (on) { b.setAttribute('aria-current', 'true'); b.scrollIntoView?.({ block: 'nearest', inline: 'center', behavior: calm ? 'auto' : 'smooth' }); } else b.removeAttribute('aria-current'); } }
function go(id) {
  const p = place[id]; if (!p) return; hideHint(); if (st.mode === 'tour') leaveTour(); if (st.mode === 'fly') setFly(false); const from = st.trip ? st.trip.now : { ...pose(), zoom: st.sky ? st.zoom : 1 }, to = poseOf(p, fit(p)), v = voyage(from.F, Math.max(from.D, groundLow), to.F, to.D), secs = calm ? 0.01 : clamp(1.5 + v.S * 0.17, 2, 8.5);
  const spin = p.sky ? NIGHT : p.spin ?? (len(sub(from.F, EARTH.P)) < 0.01 && st.sky ? NIGHT : NOON + 0.7); st.trip = { v, from, to, t: 0, secs, spin0: from.spin ?? st.spin, spin1: spin, zoom0: from.zoom ?? 1, zoom1: p.zoom ?? 1, down: !!p.sky, up: !!st.sky, now: from }; st.id = id; st.mode = 'trip'; st.vy = st.vp = st.vz = 0; tell(); mark();
}
const fit = (p) => (p.sky || innerHeight <= innerWidth * 1.15 ? {} : { D: p.D * 1.22 });
function land() { const p = { ...place[st.id], ...fit(place[st.id]) }; Object.assign(st, { mode: 'look', trip: null, F: p.F ?? st.F, D: p.D ?? st.D, frame: p.frame ?? 'gal', yaw: p.yaw ?? 0, pitch: p.pitch ?? 0, sky: p.sky ? 1 : 0, zoom: p.zoom ?? 1, min: p.min ?? 0, idle: 0 }); if (p.sky) { [st.az, st.el] = p.view; if (innerHeight > innerWidth * 1.15) st.el += 8; st.spin = NIGHT; } else st.spin = p.spin ?? NOON + 0.7; tell(); }
function tripView(dt, aspect) {
  const t = st.trip; t.t = Math.min(1, t.t + dt / t.secs); const x = t.t, k = 0.7 * smoother(x) + 0.3 * x * x * (3 - 2 * x), w = t.v.at(k), tq = t.down ? smoother(clamp((x - 0.1) / 0.85)) : t.up ? smoother(clamp(x / 0.75)) : smoother(x); let q1 = t.to.q; if (t.down && innerHeight > innerWidth * 1.15) q1 = skyward(NIGHT, place.sky.view[0], place.sky.view[1] + 8);
  const now = { F: w.F, D: w.D, q: slerp(t.from.q, q1, tq), spin: t.spin0 + (t.spin1 - t.spin0) * smoother(clamp(x * 1.3)), zoom: t.zoom0 + (t.zoom1 - t.zoom0) * smoother(x) }; t.now = now; const v = above(eyeOf(now, aspect, now.zoom)); v.sky = t.down ? smooth(0.93, 1, x) : t.up ? 1 - smooth(0, 0.08, x) : 0; if (t.up && t.to.D > EARTH.R * 20) v.show = rising(v); if (x >= 1) { land(); play('arrive'); } return v;
}

// ---------- free flight ----------
const fl = { P: [0, 0, 0], q: [0, 0, 0, 1], v: 0, mx: 0, my: 0, keys: new Set(), boost: false, room: 1 };
/** How much space there is around a point: the distance to the nearest thing worth slowing down for. */
function room(P) { let m = 1e12; for (const b of [SUN, MOON, ...PLANETS]) m = Math.min(m, len(sub(P, b.P)) - b.R * 1.02); m = Math.min(m, len(sub(P, GC)) - RS * 4); for (const g of GALAXIES) { const d = len(sub(P, g.P)) / KPC; m = Math.min(m, d < g.ext * 1.5 ? Math.max(700, Math.abs(dot(sub(P, g.P), g.Z)) * 0.8) : (d - g.ext * 0.9) * KPC); } return Math.max(m, 2 * KM); }
function setFly(on) { if (on === (st.mode === 'fly')) return; if (on) { hideHint(); if (st.mode === 'tour') leaveTour(); const v = st.trip ? eyeOf(st.trip.now, 1) : view; fl.P = [...v.P]; fl.q = quatFrom(v.f, v.u); if (st.sky) fl.P = add(fl.P, ground(NIGHT).up, EARTH.R * 0.4); fl.v = 0; fl.mx = fl.my = 0; st.trip = null; st.sky = 0; st.zoom = 1; st.mode = 'fly'; $('hint').textContent = small ? 'Drag to steer. Add a second finger to speed up.' : 'Point to steer. Hold to speed up. Press S to stop.'; $('hint').classList.remove('gone'); hintT = 6; } else { const a = axes(fl.q), f = FRAMES.gal, D = clamp(fl.room, 1e-9, 3e8), o = mul(a.f, -1); Object.assign(st, { mode: 'look', F: add(fl.P, a.f, D), D, frame: 'gal', pitch: Math.asin(clamp(dot(o, f.Z), -1, 1)) / RAD, yaw: Math.atan2(dot(o, f.Y), dot(o, f.X)) / RAD, min: D * 0.02, vy: 0, vp: 0, vz: 0 }); hideHint(); } stage.classList.toggle('flying', on); $('fly').setAttribute('aria-pressed', on); $('fly').textContent = on ? 'Stop flying' : 'Fly'; tell(); mark(); }
function flyView(dt, aspect) {
  const k = fl.keys, tx = clamp(fl.mx + (k.has('right') ? 0.7 : 0) - (k.has('left') ? 0.7 : 0), -1, 1), ty = clamp(fl.my + (k.has('up') ? 0.7 : 0) - (k.has('down') ? 0.7 : 0), -1, 1); let a = axes(fl.q); const w = 0.95 * dt; fl.q = qmul(turn(a.u, -tx * Math.abs(tx) * w), fl.q); a = axes(fl.q); fl.q = qmul(turn(a.r, ty * Math.abs(ty) * w), fl.q); a = axes(fl.q);
  const near = len(fl.P) < 3 ? FRAMES.ecl.Z : [0, 0, 1], roll = dot(a.r, near) * (1 - Math.abs(dot(a.f, near))); fl.q = qmul(turn(a.f, roll * 1.1 * dt), fl.q); a = axes(fl.q); // drifts back to level
  fl.room = room(fl.P); const want = k.has('stop') ? 0 : fl.boost || k.has('fast') ? 1.5 : 0.38; fl.v += (want - fl.v) * (1 - Math.exp(-dt * 2.2)); fl.P = add(fl.P, a.f, fl.room * (1 - Math.exp(-fl.v * dt))); const L = len(fl.P); if (L > 1.4e9) fl.P = mul(fl.P, 1.4e9 / L);
  const e = lensOf(aspect); return above({ P: fl.P, r: a.r, u: a.u, f: a.f, tan: e, spin: st.spin, D: fl.room, F: add(fl.P, a.f, fl.room), sky: 0 });
}
const lensOf = (aspect) => eyeOf({ F: [0, 0, 0], D: 1, q: [0, 0, 0, 1] }, aspect).tan;

// ---------- the tour ----------
const seek = $('seek'), icons = { pause: 'M7 5h4v14H7zM13 5h4v14h-4z', play: 'M8 5l11 7-11 7z', again: 'M12 5a7 7 0 1 0 7 7h-2a5 5 0 1 1-5-5v3l5-4-5-4z' }; seek.max = S.E.end;
function playIcon() { const end = st.T >= S.E.end - 0.02; $('playIcon').setAttribute('d', st.play ? icons.pause : end ? icons.again : icons.play); $('play').setAttribute('aria-label', st.play ? 'Pause' : end ? 'Watch again' : 'Play'); }
function startTour() { hideHint(); if (st.mode === 'fly') setFly(false); st.trip = null; st.sky = 0; st.mode = 'tour'; st.T = 0; st.play = true; stage.classList.add('touring'); $('track').hidden = false; $('tour').textContent = 'Leave the tour'; $('tour').setAttribute('aria-pressed', 'true'); playIcon(); size(); }
function leaveTour() { const v = S.viewAt(st.T, innerWidth / innerHeight); stage.classList.remove('touring'); $('track').hidden = true; $('tour').textContent = 'Take the tour'; $('tour').setAttribute('aria-pressed', 'false'); const f = FRAMES.gal, o = mul(v.f, -1); Object.assign(st, { mode: 'look', play: false, id: 'milky', F: v.F, D: Math.max(v.D, EARTH.R * 1.3), frame: 'gal', pitch: Math.asin(clamp(dot(o, f.Z), -1, 1)) / RAD, yaw: Math.atan2(dot(o, f.Y), dot(o, f.X)) / RAD, spin: v.spin, min: Math.max(v.D * 0.05, EARTH.R * 1.3), sky: 0, zoom: 1 }); shownLine = null; tell(); mark(); size(); }
$('tour').onclick = () => { if (st.mode === 'tour') { leaveTour(); go('milky'); } else startTour(); };
$('play').onclick = () => { if (!st.play && st.T >= S.E.end - 0.02) st.T = 0; st.play = !st.play; playIcon(); };
seek.oninput = () => { st.T = +seek.value; st.drag = true; playIcon(); }; seek.onchange = () => { st.drag = false; };

// ---------- buttons ----------
PLACES.forEach((p) => { const b = document.createElement('button'); b.type = 'button'; b.dataset.id = p.id; b.textContent = p.short ?? p.name; b.onclick = () => go(p.id); $('places').append(b); });
$('home').onclick = () => go('earth'); $('fly').onclick = () => setFly(st.mode !== 'fly'); $('names').onclick = () => { st.names = !st.names; $('names').setAttribute('aria-pressed', st.names); };
const facts = (open) => { $('facts').hidden = !open; $('about').setAttribute('aria-expanded', open); (open ? $('closeFacts') : $('about')).focus(); }; $('about').onclick = () => facts($('facts').hidden); $('closeFacts').onclick = () => facts(false);
let hintT = 9; const hideHint = () => { $('hint').classList.add('gone'); hintT = 0; }; if (!small) $('hint').textContent = 'Drag to turn. Scroll to zoom. Click a name to go there.';

// ---------- fingers, mouse, keys ----------
const fingers = new Map(); let hits = [], hot = null, hotT = 0, moved = 0, pinch = 0, pinchV = 0, pinchAt = 0, view = null;
const hitAt = (x, y) => { let best = null, bd = 1e9; for (const h of hits) { const inX = x > h.x - Math.max(h.r, h.l || 0) && x < h.x + Math.max(h.r, h.w || 0), inY = Math.abs(y - h.y) < 24; if (inX && inY) { const d = Math.hypot(x - h.x, y - h.y); if (d < bd) { bd = d; best = h; } } } return best; };
const aim = (x, y) => { const m = Math.min(innerWidth, innerHeight) * 0.5, dz = (v) => Math.sign(v) * Math.max(0, Math.abs(v) - 0.07); fl.mx = clamp(dz((x - innerWidth / 2) / m), -1, 1); fl.my = clamp(dz(-(y - innerHeight * 0.47) / m), -1, 1); };
function zoomBy(k) { if (st.mode === 'trip' || st.mode === 'tour' || st.mode === 'fly') return; st.idle = 0; if (st.sky) { if (k > 1 && st.zoom > 1.75) { go('earth'); return; } st.zoom = clamp(st.zoom * k, 0.35, 1.8); return; } st.D = clamp(st.D * k, st.min, 9e8); }
function turnBy(dx, dy) { st.idle = 0; if (st.sky) { const k = st.zoom * 0.085 * 700 / Math.min(innerWidth, innerHeight); st.az -= dx * k; st.el = clamp(st.el + dy * k, -4, 89); } else { const k = 0.28 * 700 / Math.max(420, Math.min(innerWidth, innerHeight)); st.yaw -= dx * k; st.pitch = clamp(st.pitch + dy * k, -88, 88); } }
glc.addEventListener('pointerdown', (e) => { glc.setPointerCapture?.(e.pointerId); fingers.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY }); if (fingers.size === 1) moved = 0; else { moved = 99; pinch = 0; } if (st.mode === 'fly' && (e.pointerType === 'mouse' || fingers.size > 1)) fl.boost = true; st.vy = st.vp = st.vz = 0; });
glc.addEventListener('pointermove', (e) => { const f = fingers.get(e.pointerId); if (st.mode === 'fly') { if (e.pointerType === 'mouse') aim(e.clientX, e.clientY); else if (f) { if (fingers.size === 1) { fl.mx = clamp((e.clientX - f.x0) / 110, -1, 1); fl.my = clamp(-(e.clientY - f.y0) / 120, -1, 1); } } return; } if (!f) { const h = e.pointerType === 'mouse' && st.mode === 'look' ? hitAt(e.clientX, e.clientY) : null; glc.classList.toggle('over', !!h); hot = h?.name ?? null; hotT = 0; return; }
  const dx = e.clientX - f.x, dy = e.clientY - f.y; f.x = e.clientX; f.y = e.clientY; moved += Math.abs(dx) + Math.abs(dy); if (st.mode !== 'look') return; if (fingers.size === 2) { const [a, b] = [...fingers.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch > 0 && d > 0) { const z = Math.log(pinch / d) * (st.sky ? 1 : 2.1), t = performance.now(); zoomBy(Math.exp(z)); pinchV = pinchV * 0.6 + 400 * z / clamp(t - pinchAt, 8, 80); pinchAt = t; } pinch = d; hideHint(); return; } if (moved > 5) { hot = null; turnBy(dx, dy); st.vy = dx; st.vp = dy; hideHint(); } });
const lift = (e) => { if (fingers.size === 2 && st.mode === 'look' && !st.sky && performance.now() - pinchAt < 120) st.vz = clamp(pinchV * 0.8, -9, 9); const had = fingers.delete(e.pointerId); pinch = 0; pinchV = 0; fl.boost = false; if (e.pointerType !== 'mouse') fl.mx = fl.my = 0; if (had && e.type === 'pointerup' && moved < 8 && (st.mode === 'look' || st.mode === 'trip') && !fingers.size) { const h = hitAt(e.clientX, e.clientY); if (h) { hot = h.name; hotT = 0.5; play('tap'); go(h.id); } } }; glc.addEventListener('pointerup', lift); glc.addEventListener('pointercancel', lift); glc.addEventListener('pointerleave', () => { if (!fingers.size) fl.mx = fl.my = 0; });
glc.addEventListener('wheel', (e) => { e.preventDefault(); const d = clamp(e.deltaY * (e.deltaMode === 1 ? 18 : 1), -160, 160); if (st.mode === 'look') { if (st.sky) zoomBy(Math.exp(d * 0.0012)); else st.vz = clamp(st.vz + d * 0.017, -7, 7); } hideHint(); }, { passive: false });
addEventListener('gesturestart', (e) => e.preventDefault()); $('places').addEventListener('wheel', (e) => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) $('places').scrollLeft += e.deltaY; }, { passive: true });
const KEY = { ArrowLeft: 'left', a: 'left', ArrowRight: 'right', d: 'right', ArrowUp: 'up', w: 'up', ArrowDown: 'down', s: 'stop', Shift: 'fast', ' ': 'fast' }, held = new Set();
addEventListener('keydown', (e) => { const k = e.key.length === 1 ? e.key.toLowerCase() : e.key, tag = e.target.tagName; if (e.metaKey || e.altKey || e.ctrlKey) return; if (k === 'Escape') { if (!$('facts').hidden) return facts(false); if (st.mode === 'fly') return setFly(false); if (st.mode === 'tour') return $('tour').onclick(); return; } if (e.target === seek || ((tag === 'BUTTON') && (k === ' ' || k === 'Enter'))) return; if (st.mode === 'fly') { if (KEY[k]) { e.preventDefault(); fl.keys.add(KEY[k]); } return; } if (st.mode === 'tour') { if (k === ' ') { e.preventDefault(); $('play').onclick(); } return; } if (k === 'e') return go('earth'); if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', '+', '=', '-'].includes(k)) { if (!$('facts').hidden) return; e.preventDefault(); held.add(k); hideHint(); } });
addEventListener('keyup', (e) => { const k = e.key.length === 1 ? e.key.toLowerCase() : e.key; held.delete(k); fl.keys.delete(KEY[k]); }); addEventListener('blur', () => { held.clear(); fl.keys.clear(); fl.boost = false; });

// ---------- sound: four quiet loops, worked out the first time it is asked for ----------
let ac = null, soundOn = false, wait = 0; const lay = {};
const saySound = () => { $('sound').textContent = soundOn ? (wait ? 'Mixing…' : 'Sound on') : 'Sound off'; $('sound').setAttribute('aria-pressed', soundOn); };
$('sound').onclick = () => { soundOn = !soundOn; ac ||= new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); if (soundOn && !wait && !lay.bed) { wait = LAYERS.length; const w = new Worker(new URL('./sound-worker.js', import.meta.url), { type: 'module' }); w.onerror = () => { wait = 0; soundOn = false; $('sound').textContent = 'No sound'; }; w.onmessage = ({ data: { k, o, sr } }) => { const b = ac.createBuffer(2, o[0].length, sr), s = ac.createBufferSource(), g = ac.createGain(); b.copyToChannel(o[0], 0); b.copyToChannel(o[1], 1); s.buffer = b; s.loop = true; g.gain.value = 0; s.connect(g); g.connect(ac.destination); s.start(); lay[k] = g; if (!--wait) w.terminate(); saySound(); }; w.postMessage({ sr: 32000 }); } saySound(); };
const blips = {}; function play(kind) { if (!ac || !soundOn) return; if (!blips[kind]) { const o = blip(kind, 32000), b = blips[kind] = ac.createBuffer(1, o.length, 32000); b.copyToChannel(o, 0); } const s = ac.createBufferSource(); s.buffer = blips[kind]; s.connect(ac.destination); s.start(); }
stage.addEventListener('click', (e) => { if (e.target.closest?.('button')) play('tap'); });
function mixSound(dt, v) { if (!ac) return; let q; if (st.mode === 'tour') { q = filmLevels(st.T); if (!st.play) for (const k in q) q[k] *= 0.35; } else q = roamLevels(len(sub(v.P, GC)) / RS, len(v.P), v.sky || 0); for (const k of LAYERS) if (lay[k]) { const g = lay[k].gain, to = soundOn && !document.hidden ? q[k] : 0; g.value += (to - g.value) * Math.min(1, dt * 2.4); } }

// ---------- frame ----------
let W = 0, H = 0, dpr = 1, last = 0, hold = 0, low = 0; const qual = { scale: small ? 0.62 : 0.8, vol: small ? 0.42 : 0.5, q: small ? 1.35 : 1.1, ms: 17 };
function size() { W = innerWidth; H = innerHeight; dpr = Math.min(devicePixelRatio || 1, 2.5); ink.width = Math.round(W * dpr); ink.height = Math.round(H * dpr); low = $('bar').offsetHeight - 30; }
addEventListener('resize', size);
function tick(now) {
  requestAnimationFrame(tick); const raw = now - last; last = now; const dt = Math.min(0.1, raw / 1000), aspect = W / H; st.clock += dt; if (document.hidden) return;
  if (hintT > 0 && (hintT -= dt) <= 0) $('hint').classList.add('gone');
  if (hotT > 0 && (hotT -= dt) <= 0) hot = null;
  // trade sharpness for smoothness when the device needs it
  if (raw < 250) qual.ms += (raw - qual.ms) * 0.07; if (++hold > 40) { if (qual.ms > 26) { if (qual.vol > 0.36) qual.vol = Math.max(0.36, qual.vol * 0.85); else if (qual.q < 2) qual.q = Math.min(2, qual.q * 1.2); else qual.scale = Math.max(small ? 0.46 : 0.5, qual.scale * 0.85); hold = 0; qual.ms = 21; } else if (qual.ms < 17.8 && hold > 90) { if (qual.scale < 1) qual.scale = Math.min(1, qual.scale * 1.08); else if (qual.q > 1) qual.q = Math.max(1, qual.q * 0.92); else if (qual.vol < 0.62) qual.vol = Math.min(0.62, qual.vol * 1.06); hold = 0; } }
  const cap = Math.min(1, 2100 / Math.max(W * dpr, H * dpr)), w = Math.max(64, Math.round(W * dpr * qual.scale * cap / 4) * 4), h = Math.max(64, Math.round(H * dpr * qual.scale * cap / 4) * 4); if (glc.width !== w || glc.height !== h) renderer.setSize(w, h, false);
  let v; if (st.mode === 'trip') v = tripView(dt, aspect); else if (st.mode === 'fly') v = flyView(dt, aspect); else if (st.mode === 'tour') { if (st.play && !st.drag) { st.T += dt; if (st.T >= S.E.end - 0.02) { st.T = S.E.end; st.play = false; playIcon(); } } v = S.viewAt(Math.min(st.T, S.E.end - 0.75), aspect); }
  else { st.idle += dt; const kx = (held.has('ArrowRight') ? 1 : 0) - (held.has('ArrowLeft') ? 1 : 0), ky = (held.has('ArrowDown') ? 1 : 0) - (held.has('ArrowUp') ? 1 : 0), kz = (held.has('-') ? 1 : 0) - (held.has('+') || held.has('=') ? 1 : 0); if (kx || ky) turnBy(-kx * 420 * dt, -ky * 300 * dt); if (kz) zoomBy(Math.exp(kz * 1.8 * dt)); if (!fingers.size && Math.abs(st.vy) + Math.abs(st.vp) > 0.05) { turnBy(st.vy, st.vp); const f = Math.exp(-dt * 4.5); st.vy *= f; st.vp *= f; } if (Math.abs(st.vz) > 0.002) { zoomBy(Math.exp(st.vz * dt)); st.vz *= Math.exp(-dt * 5.5); } if (!calm && st.idle > 3 && !st.sky) st.yaw += 0.7 * dt * smooth(3, 6, st.idle); if (st.id === 'earth' && !st.sky && st.D < EARTH.R * 60) st.spin += dt * 0.012; const p = pose(); v = above(eyeOf(p, aspect, st.sky ? st.zoom : 1)); v.sky = st.sky; if (Math.abs(Math.log(st.D / (shownD || 1))) > 0.05) { shownD = st.D; tell(); } }
  view = v; world.render(v, w, h, { seed: (now / 16 | 0) % 61, time: calm ? 0 : st.clock * 0.9, vol: qual.vol, q: qual.q, grain: 0.006 }); mixSound(dt, v);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H); hits = paint(ctx, W, H, st.mode === 'tour' ? { T: st.T, view: v, film: true, page: true, bottom: low, labels: true, clock: st.clock } : { T: null, view: v, labels: st.names, hot, bottom: low, top: 64, clock: calm ? 0 : st.clock });
  $('wideLabel').textContent = v.sky > 0.5 ? 'You are' : st.mode === 'fly' ? 'Speed' : 'Across this view'; const wt = v.sky > 0.5 ? 'standing on Earth' : st.mode === 'fly' ? (fl.v < 0.02 ? 'stopped' : `${widthText(fl.room * fl.v)} a second`) : widthText(widthOf(v)); if ($('wideText').textContent !== wt) $('wideText').textContent = wt;
  if (st.mode === 'tour') { if (!st.drag) seek.value = st.T; seek.style.setProperty('--p', `${st.T / S.E.end * 100}%`); const c = S.captionAt(st.T); if (c) seek.setAttribute('aria-valuetext', c.line); }
}
document.addEventListener('visibilitychange', () => { last = performance.now(); if (ac) (document.hidden ? ac.suspend() : ac.resume()); });
glc.addEventListener('webglcontextlost', (e) => { e.preventDefault(); note.classList.remove('gone'); $('noteText').textContent = 'The 3D view stopped. Reload the page to start it again.'; });

mark(); tell(); saySound(); size();
Promise.all([400, 500, 600].map((w) => document.fonts.load(`${w} 16px "Schibsted Grotesk"`))).catch(() => {}).then(() => requestAnimationFrame(() => setTimeout(() => {
  world = createWorld(renderer, { make, size: small ? 1024 : 2048, many: small ? 0.6 : 1 }); $('nStars').textContent = world.stars.real.toLocaleString('en-US'); $('nGal').textContent = world.stars.count.toLocaleString('en-US'); last = performance.now(); requestAnimationFrame((n) => { last = n; tick(n); note.classList.add('gone'); size(); });
  const rest = GALAXIES.slice(1), bake = () => { const g = rest.shift(); if (g) { world.gal.map(g); setTimeout(bake, 350); } }; setTimeout(bake, 1500); // draw the other galaxies' maps before anyone gets there
}, 30)));
