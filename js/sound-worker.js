// Works the sound loops out away from the page's main thread.
import { loop, LAYERS } from './audio.js';
onmessage = (e) => { for (const k of LAYERS) { const o = loop(k, e.data.sr); postMessage({ k, o, sr: e.data.sr }, o.map((x) => x.buffer)); } };
