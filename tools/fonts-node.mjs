// The page's own font, registered for the video's words.
import { GlobalFonts } from '@napi-rs/canvas'; import path from 'path'; import { fileURLToPath } from 'url'; import { font } from '../js/overlay.js';
const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'fonts');
export function registerFonts() { const ok = [400, 500, 600].map((w) => GlobalFonts.registerFromPath(path.join(dir, `schibsted-grotesk-latin-${w}-normal.woff2`), `NodeSG${w}`)); font.use = (px, w = 500) => `${px}px NodeSG${w}`; return ok.every(Boolean); }
