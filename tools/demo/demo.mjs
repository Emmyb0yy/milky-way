// Records someone using the page. The page's own code answers every click, drag,
// scroll and tap; only the browser around it is a stand-in (page.mjs, hand.mjs).
//   xvfb-run -a node --expose-gc tools/demo/demo.mjs landscape [from to]   one silent part
//   PLAN=1 ...  only prints when things happen     STILLS=3,12.5 ...  saves pictures
//   SOUND=out.wav ...  writes the sound the page would have made
import fs from 'fs'; import path from 'path'; import { spawn } from 'child_process'; import { fileURLToPath, pathToFileURL } from 'url'; import { createCanvas, ImageData } from '@napi-rs/canvas';
import { registerFonts } from '../fonts-node.mjs'; import { makePage } from './page.mjs'; import { makeHand } from './hand.mjs'; import { loop, blip, LAYERS } from '../../js/audio.js';
const [FORMAT = 'landscape', A = '0', B = '999'] = process.argv.slice(2), touch = FORMAT === 'portrait', [W, H, dpr] = touch ? [432, 768, 2.5] : [1120, 630, 1920 / 1120], PW = Math.round(W * dpr), PH = Math.round(H * dpr), FPS = 30, here = path.dirname(fileURLToPath(import.meta.url)), js = path.join(here, '..', '..', 'js'), OUT = process.env.OUT || path.join(here, '..', '..', 'media'), dry = !!(process.env.PLAN || process.env.SOUND);
registerFonts(); const page = makePage({ W, H, dpr, touch }), { els, ui } = page, hand = makeHand(page, { W, H, touch }), { h } = hand;
// the page's script, unchanged except that this recorder draws the frames it asks for
let cur = null, prev = null; globalThis.__draw = (world, v, w, k, o) => { prev = cur; cur = { world, v, o }; };
const src = fs.readFileSync(path.join(js, 'app.js'), 'utf8').replace('world.render(v, w, h, {', '__draw(world, v, w, h, {').replace(/const qual = \{[^}]*\}/, 'const qual = { scale: 1, vol: 0.55, q: 1, ms: 17 }') + '\nglobalThis.__app = { st, fl, get hits() { return hits; } };', copy = path.join(js, `.demo-${process.pid}.mjs`); fs.writeFileSync(copy, src);
const rest = (ms) => new Promise((r) => setTimeout(r, ms)); try { await import(pathToFileURL(copy)); } finally { fs.unlinkSync(copy); } await rest(5); page.tick(1000 / 60); await rest(80); page.tick(1000 / 60); await rest(20); const { st, fl } = globalThis.__app;

// ---------- what the person does ----------
const place = (id) => els.places.children.find((b) => b.dataset.id === id), name = (t) => () => { const q = globalThis.__app.hits.find((x) => x.name === t); if (!q) throw new Error('no name on screen: ' + t); return [q.x + Math.min(34, (q.w || 40) * 0.45), q.y + 2]; };
const log = []; let T = 0; const say = (t) => log.push([T, t]);
function* arrive() { while (st.mode === 'trip') yield; } function* near(left) { while (st.mode === 'trip' && st.trip.secs * (1 - st.trip.t) > left) yield; }
// steers right past Andromeda, then toward the green ring as soon as it shows
const homing = (a, aim, quick = 0.07) => { let w = 0, d = [0, 0]; return (k) => { const q = globalThis.__app.hits.find((x) => x.id === 'earth'), s = Math.min(1, k * 4.5), base = [a[0] * s, a[1] * s]; w = Math.max(0, Math.min(1, w + (q && k > 0.3 ? 0.02 : -0.02))); const t = q ? aim([q.x, q.y]) : d, g = base.map((x, i) => x + (t[i] - x) * w); d = d.map((x, i) => x + (g[i] - x) * quick); return d; }; };
const { wait, move, click, drag, wheel, pinch, reach, hold, flyTouch } = hand;
function* mouse() {
  yield* wait(0.7); say('sound'); yield* click(els.sound, 1.15); yield* wait(0.45);
  say('turn'); yield* drag([W * 0.60, H * 0.36], (k) => [-330 * k, 128 * Math.sin(k * Math.PI * 0.62)], 2.1, 0.5); yield* drag([W * 0.40, H * 0.52], (k) => [250 * k, -74 * k], 1.5, 0.25);
  say('scroll in'); yield* move([W * 0.55, H * 0.42], 0.5); yield* wheel(-6, 0.11); yield* wait(0.7);
  say('black hole'); yield* move(name('Black hole')); yield* wait(0.35); yield* click(name('Black hole'), 0.1); yield* wait(0.4); yield* move([W * 0.62, H * 0.40], 1.2); yield* arrive(); yield* wait(0.35); say('at hole'); yield* drag([W * 0.63, H * 0.40], (k) => [-250 * k, 62 * k], 1.9, 0.5);
  say('find earth'); yield* click(els.home); yield* wait(0.8); yield* move([W * 0.66, H * 0.44], 1.6); yield* arrive(); yield* wait(0.3); say('at earth'); yield* drag([W * 0.62, H * 0.45], (k) => [-190 * k, -20 * k], 1.8, 0.5);
  say('night sky'); yield* click(place('sky')); yield* wait(0.5); yield* move([W * 0.42, H * 0.36], 1.2); yield* arrive(); yield* wait(0.8); say('look up'); yield* drag([W * 0.42, H * 0.30], (k) => [150 * k, 190 * k], 2.3, 0.5); yield* wait(0.5);
  say('solar system'); yield* click(place('solar')); yield* wait(0.5); yield* move([W * 0.36, H * 0.44], 1.2); yield* arrive(); yield* wait(0.5);
  say('saturn'); yield* move(name('Saturn')); yield* wait(0.3); yield* click(name('Saturn'), 0.1); yield* wait(0.3); yield* move([W * 0.66, H * 0.40], 1.0); yield* arrive(); yield* wait(0.3); say('at saturn'); yield* drag([W * 0.66, H * 0.40], (k) => [-240 * k, 92 * k], 2.0, 0.4);
  say('andromeda'); yield* reach(place('m31')); yield* wait(0.1); yield* click(place('m31')); yield* wait(0.8); yield* move([W * 0.60, H * 0.36], 1.6); yield* arrive(); yield* wait(0.5);
  say('fly'); yield* click(els.fly); yield* wait(0.3); yield* move([W * 0.52, H * 0.55], 0.7); yield* wait(0.5); yield* hold(5.4, homing([W * 0.17, -H * 0.10], (q) => [q[0] - W * 0.52, q[1] - H * 0.55])); yield* wait(0.5);
  say('every galaxy'); yield* reach(place('all')); yield* click(place('all')); yield* wait(0.5); yield* move([W * 0.62, H * 0.40], 1.0); yield* arrive(); yield* wait(0.3); say('at all'); yield* drag([W * 0.62, H * 0.40], (k) => [-300 * k, 40 * k], 2.4, 1.6);
}
function* fingers() {
  yield* wait(0.7); say('sound'); yield* click(els.sound); yield* wait(0.5);
  say('turn'); yield* drag([W * 0.74, H * 0.42], (k) => [-210 * k, 110 * Math.sin(k * Math.PI * 0.62)], 1.7, 0.5); yield* drag([W * 0.34, H * 0.56], (k) => [170 * k, -60 * k], 1.3, 0.3);
  say('pinch in'); yield* pinch(W * 0.5, H * 0.44, 90, 210, 1.0); yield* wait(0.8);
  say('black hole'); yield* click(name('Black hole')); yield* arrive(); yield* wait(0.5); say('at hole'); yield* drag([W * 0.76, H * 0.40], (k) => [-190 * k, 50 * k], 1.7, 0.5);
  say('find earth'); yield* click(els.home); yield* arrive(); yield* wait(0.5); say('at earth'); yield* drag([W * 0.76, H * 0.45], (k) => [-150 * k, -14 * k], 1.7, 0.6);
  say('night sky'); yield* click(place('sky')); yield* arrive(); yield* wait(0.9); say('look up'); yield* drag([W * 0.36, H * 0.32], (k) => [90 * k, 150 * k], 2.0, 0.8);
  say('solar system'); yield* click(place('solar')); yield* arrive(); yield* wait(0.8);
  say('closer'); yield* pinch(W * 0.5, H * 0.44, 90, 126, 0.8); yield* wait(0.7); say('saturn'); yield* click(name('Saturn')); yield* arrive(); yield* wait(0.4); say('at saturn'); yield* drag([W * 0.78, H * 0.40], (k) => [-190 * k, 80 * k], 1.8, 0.5);
  say('andromeda'); yield* reach(place('m31')); yield* click(place('m31')); yield* arrive(); yield* wait(0.6);
  say('fly'); yield* click(els.fly); yield* wait(0.7); yield* flyTouch(3.9, homing([72, -50], (q) => [(q[0] - W * 0.44) * 0.45, (q[1] - H * 0.5) * 0.34], 0.12)); yield* wait(0.5);
  say('every galaxy'); yield* reach(place('all')); yield* click(place('all')); yield* arrive(); yield* wait(0.4); say('at all'); yield* drag([W * 0.78, H * 0.42], (k) => [-230 * k, 36 * k], 2.2, 1.6);
}

// ---------- the clock: the page runs at 60 a second, the video at 30 ----------
const run = touch ? fingers() : mouse(), gainLog = [], step = () => { const d = run.next().done; page.tick(1000 / 60); hand.step(1 / 60); T += 1 / 60; if (process.env.SOUND) gainLog.push(LAYERS.map((k) => page.gains[k]?.value ?? 0)); return d; }, t0 = Date.now();
if (dry) { while (!step()); const n = log.map(([t, s]) => `${t.toFixed(1)} ${s}`).join('\n'); console.log(n, `\n${T.toFixed(2)} s in all, ${(T * FPS) | 0} frames`);
  if (process.env.SOUND) { const sr = 48000, N = Math.round(T * sr), L = new Float32Array(N), R = new Float32Array(N), per = sr / 60, out = (i) => Math.min(1, i / sr / 1.0) * Math.min(1, (N - i) / sr / 1.4); LAYERS.forEach((k, q) => { const [a, b] = loop(k, sr), m = a.length; for (let i = 0; i < N; i++) { const x = i / per, j = Math.min(gainLog.length - 2, x | 0), g = gainLog[j][q] + (gainLog[j + 1][q] - gainLog[j][q]) * (x - j); L[i] += a[i % m] * g * out(i); R[i] += b[i % m] * g * out(i); } }); const base = 2000 / 60; for (const [at, n] of page.sounds) { const k = n < 10000 ? 'tap' : 'arrive', s = blip(k, sr), i0 = Math.round((at - base) / 1000 * sr); for (let i = 0; i < s.length && i0 + i < N; i++) { L[i0 + i] += s[i] * 1.0; R[i0 + i] += s[i] * 1.0; } }
    const b = Buffer.alloc(44 + N * 4); b.write('RIFF', 0); b.writeUInt32LE(36 + N * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22); b.writeUInt32LE(sr, 24); b.writeUInt32LE(sr * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(N * 4, 40); for (let i = 0; i < N; i++) { b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, L[i])) * 32767), 44 + i * 4); b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, R[i])) * 32767), 46 + i * 4); } fs.writeFileSync(process.env.SOUND, b); console.log(page.sounds.length, 'small sounds'); }
  process.exit(0); }

const S = +(process.env.SCALE || 1), cv = createCanvas(PW, PH), c = cv.getContext('2d'), px = new Uint8Array(PW * PH * 4), sum = new Uint32Array(PW * PH * 4), img = new Uint8ClampedArray(PW * PH * 4), inkC = els.ink.getContext('2d').canvas, raw = createCanvas(PW, PH), rc = raw.getContext('2d');
const nl = (a, b, k) => { const v = a.map((x, i) => x + (b[i] - x) * k), l = Math.hypot(...v); return v.map((x) => x / l); }, blend = (a, b, k) => (k >= 1 ? b : { ...b, P: a.P.map((x, i) => x + (b.P[i] - x) * k), F: a.F.map((x, i) => x + (b.F[i] - x) * k), D: a.D * (b.D / a.D) ** k, f: nl(a.f, b.f, k), r: nl(a.r, b.r, k), u: nl(a.u, b.u, k), spin: a.spin + (b.spin - a.spin) * k, tan: b.tan });
function draw() {
  const a = prev.v, b = cur.v, fast = Math.abs(Math.log(a.D / b.D)) * 0.4 + Math.acos(Math.min(1, a.f[0] * b.f[0] + a.f[1] * b.f[1] + a.f[2] * b.f[2])), hole = cur.world.hole.holeOn(b) > 0.003, G = fast > 0.02 ? 2 : 1, M = fast < 0.004 ? 1 : hole ? 2 : fast > 0.03 ? 6 : 4, N = Math.max(G, M), gl = page.gl; sum.fill(0);
  for (let k = 0; k < N; k++) { const v = N === 1 ? b : blend(a, b, (k + 1) / N); cur.world.render(v, PW, PH, { ...cur.o, seed: (cur.o.seed + k) % 89, vol: fast > 0.02 ? 0.42 : 0.55, q: 1, keep: k % (N / G) > 0, grain: 0.008 }); gl.readPixels(0, 0, PW, PH, gl.RGBA, gl.UNSIGNED_BYTE, px); for (let i = 0; i < px.length; i++) sum[i] += px[i]; }
  const row = PW * 4; for (let y = 0; y < PH; y++) { const s = (PH - 1 - y) * row, d = y * row; for (let i = 0; i < row; i += 4) { img[d + i] = sum[s + i] / N; img[d + i + 1] = sum[s + i + 1] / N; img[d + i + 2] = sum[s + i + 2] / N; img[d + i + 3] = 255; } }
  c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.putImageData(new ImageData(img, PW, PH), 0, 0); c.drawImage(inkC, 0, 0); c.setTransform(dpr, 0, 0, dpr, 0, 0); page.paint(c); hand.draw(c); return N;
}
if (process.env.STILLS) { const want = process.env.STILLS.split(',').map(Number); fs.mkdirSync(OUT, { recursive: true }); while (want.length) { step(); step(); if (T >= want[0]) { const q = Date.now(), n = draw(); fs.writeFileSync(path.join(OUT, `${FORMAT[0]}-${String(want[0].toFixed(1)).padStart(5, '0')}.jpg`), cv.toBuffer('image/jpeg', 92)); console.log(want.shift(), n, 'moments', Date.now() - q, 'ms'); } } process.exit(0); }
const f0 = Math.round(+A * FPS), f1 = Math.round(+B * FPS), file = path.join(OUT, `demo-${FORMAT}-${String(f0).padStart(5, '0')}.mkv`), ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${PW}x${PH}`, '-r', String(FPS), '-i', '-', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '11', '-threads', '1', '-vf', 'scale=out_color_matrix=bt709:out_range=tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-pix_fmt', 'yuv420p', `${file}.part.mkv`], { stdio: ['pipe', 'inherit', 'inherit'] });
for (let f = 0; f < f1; f++) { const end = step() | step(); if (f >= f0) { draw(); const im = c.getImageData(0, 0, PW, PH).data; if (!ff.stdin.write(Buffer.from(im.buffer, im.byteOffset, im.byteLength))) await new Promise((r) => ff.stdin.once('drain', r)); if (f % 12 === 0) globalThis.gc?.(); if ((f - f0) % 15 === 0) console.log(`${FORMAT} ${(f / FPS).toFixed(1)} s, ${((Date.now() - t0) / 1000).toFixed(0)} s spent`); } if (end) break; }
ff.stdin.end(); await new Promise((r) => ff.on('close', r)); fs.renameSync(`${file}.part.mkv`, file); console.log('wrote', file, ((Date.now() - t0) / 1000).toFixed(0), 's'); process.exit(0);
