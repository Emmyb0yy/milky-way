// Writes the soundtrack as a wav: node tools/sound.mjs out.wav [layer]
import fs from 'fs';
import { synth } from '../js/audio.js';
const [out = 'sound.wav', only = ''] = process.argv.slice(2); const t0 = Date.now(), { L, R, sr } = synth(48000, only), n = L.length, b = Buffer.alloc(44 + n * 4);
b.write('RIFF', 0); b.writeUInt32LE(36 + n * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22); b.writeUInt32LE(sr, 24); b.writeUInt32LE(sr * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 4, 40);
for (let i = 0; i < n; i++) { b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, L[i])) * 32767), 44 + i * 4); b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, R[i])) * 32767), 46 + i * 4); } fs.writeFileSync(out, b); console.log(only || 'all', (n / sr).toFixed(1), 's of sound in', ((Date.now() - t0) / 1000).toFixed(1), 's');
