// Build: src/ -> dist/ (override with --out). Copies the app, derives every raster/vector brand asset
// from brand/ (premultiplied resize), traces the favicon from the real pixel grid, then verifies the logo
// is in the output and referenced by index.html with a correct relative path.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { decodePng, encodePng, resizePremul, alphaBBox } from './png.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (n) => { const i = process.argv.indexOf('--' + n); return i > -1 ? process.argv[i + 1] : null; };
const out = path.resolve(root, arg('out') || 'dist'); const ca = arg('ca');
if (!out.startsWith(root + path.sep) && !out.includes('scratchpad')) throw new Error('refusing to write outside the project: ' + out);

fs.rmSync(out, { recursive: true, force: true });
fs.cpSync(path.join(root, 'src'), out, { recursive: true });

if (ca) { // branch proofs only: state a CA in the built register
  const f = path.join(out, 'js', 'register.js'); const t = fs.readFileSync(f, 'utf8');
  const n = t.replace(/export const CA_VALUE = .*;/, `export const CA_VALUE = ${JSON.stringify(ca)};`);
  if (n === t) throw new Error('CA anchor not found in register.js'); fs.writeFileSync(f, n);
}

// ---- brand assets
const SRC = path.join(root, 'brand', 'LOGO UNIVERSALITY PNG...png'); // colour-type 6, pure-black transparent regions
const img = decodePng(fs.readFileSync(SRC));
if (img.colorType !== 6) throw new Error('expected an RGBA logo asset');
const bb = alphaBBox(img); const side = Math.round(Math.max(bb.x1 - bb.x0, bb.y1 - bb.y0) * 1.08);
const sx = Math.round((bb.x0 + bb.x1) / 2 - side / 2), sy = Math.round((bb.y0 + bb.y1) / 2 - side / 2);
fs.mkdirSync(path.join(out, 'brand'), { recursive: true });
for (const s of [1024, 512, 192, 180]) {
  const r = resizePremul(img, sx, sy, side, side, s, s);
  fs.writeFileSync(path.join(out, 'brand', `logo-${s}.png`), encodePng(s, s, r.rgba));
}
fs.copyFileSync(SRC, path.join(out, 'brand', 'logo-2000.png'));

// ---- favicon: 32x32 grid sampled from the asset, run-length traced to <rect>s
const tokens = fs.readFileSync(path.join(root, 'src', 'css', 'tokens.css'), 'utf8');
const hex = (v) => tokens.match(new RegExp('--color-' + v + ':\\s*(#[0-9a-fA-F]{6})'))[1];
const pal = { accent: hex('accent'), fg: hex('fg') };
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const g = resizePremul(img, sx, sy, side, side, 32, 32);
const cls = (x, y) => {
  const o = (y * 32 + x) * 4; if (g.rgba[o + 3] < 128) return null;
  const c = [g.rgba[o], g.rgba[o + 1], g.rgba[o + 2]];
  const d = (k) => rgb(pal[k]).reduce((a, v, i) => a + (v - c[i]) ** 2, 0);
  return d('accent') <= d('fg') ? 'accent' : 'fg';
};
let rects = '';
for (let y = 0; y < 32; y++) { let x = 0; while (x < 32) { const c = cls(x, y); if (!c) { x++; continue; } let e = x; while (e < 32 && cls(e, y) === c) e++; rects += `<rect x="${x}" y="${y}" width="${e - x}" height="1" fill="${pal[c]}"/>`; x = e; } }
fs.writeFileSync(path.join(out, 'favicon.svg'), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="32" height="32" shape-rendering="crispEdges">${rects}</svg>`);

// ---- verify logo made it and index.html points at it
const html = fs.readFileSync(path.join(out, 'index.html'), 'utf8');
const refs = [...html.matchAll(/(?:src|href|srcset)="([^"]+)"/g)].flatMap((m) => m[1].split(',').map((s) => s.trim().split(' ')[0]));
const need = ['brand/logo-512.png', 'brand/logo-1024.png', 'brand/logo-192.png', 'brand/logo-180.png', 'favicon.svg'];
for (const n of need) { if (!refs.includes(n)) throw new Error('index.html does not reference ' + n); if (!fs.existsSync(path.join(out, n))) throw new Error('missing in output: ' + n); }
if (!fs.existsSync(path.join(out, 'brand', 'logo-2000.png'))) throw new Error('source logo not copied');
console.log('build ok ->', path.relative(root, out) || '.', '| logo crop', side + 'px @', sx + ',' + sy, '| favicon rects', (rects.match(/<rect/g) || []).length);
for (const n of [...need, 'brand/logo-2000.png']) console.log('  ', n, fs.statSync(path.join(out, n)).size, 'bytes');
