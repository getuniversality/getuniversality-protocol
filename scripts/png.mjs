// Minimal PNG reader/writer + premultiplied-alpha area resize. No dependencies.
import zlib from 'node:zlib';

const CH = { 0: 1, 2: 3, 4: 2, 6: 4 };

export function decodePng(buf) {
  let p = 8, ih = null; const idat = [];
  while (p < buf.length) {
    const len = buf.readUInt32BE(p), type = buf.toString('latin1', p + 4, p + 8), d = buf.subarray(p + 8, p + 8 + len);
    if (type === 'IHDR') ih = { w: d.readUInt32BE(0), h: d.readUInt32BE(4), bd: d[8], ct: d[9], il: d[12] };
    if (type === 'IDAT') idat.push(d);
    p += 12 + len;
  }
  if (!ih || ih.bd !== 8 || ih.il !== 0 || !CH[ih.ct]) throw new Error('unsupported PNG: ' + JSON.stringify(ih));
  const ch = CH[ih.ct], stride = ih.w * ch, raw = zlib.inflateSync(Buffer.concat(idat));
  const px = Buffer.alloc(stride * ih.h); let q = 0;
  for (let y = 0; y < ih.h; y++) {
    const f = raw[q++];
    for (let x = 0; x < stride; x++) {
      const v = raw[q++], a = x >= ch ? px[y * stride + x - ch] : 0, u = y ? px[(y - 1) * stride + x] : 0, c = x >= ch && y ? px[(y - 1) * stride + x - ch] : 0;
      let r;
      if (f === 0) r = v; else if (f === 1) r = v + a; else if (f === 2) r = v + u; else if (f === 3) r = v + ((a + u) >> 1);
      else { const pp = a + u - c, pa = Math.abs(pp - a), pb = Math.abs(pp - u), pc = Math.abs(pp - c); r = v + (pa <= pb && pa <= pc ? a : pb <= pc ? u : c); }
      px[y * stride + x] = r & 255;
    }
  }
  // normalise to RGBA
  const rgba = Buffer.alloc(ih.w * ih.h * 4);
  for (let i = 0; i < ih.w * ih.h; i++) {
    const o = i * ch;
    if (ch === 4) { rgba[i*4] = px[o]; rgba[i*4+1] = px[o+1]; rgba[i*4+2] = px[o+2]; rgba[i*4+3] = px[o+3]; }
    else if (ch === 3) { rgba[i*4] = px[o]; rgba[i*4+1] = px[o+1]; rgba[i*4+2] = px[o+2]; rgba[i*4+3] = 255; }
    else if (ch === 2) { rgba[i*4] = rgba[i*4+1] = rgba[i*4+2] = px[o]; rgba[i*4+3] = px[o+1]; }
    else { rgba[i*4] = rgba[i*4+1] = rgba[i*4+2] = px[o]; rgba[i*4+3] = 255; }
  }
  return { w: ih.w, h: ih.h, colorType: ih.ct, rgba };
}

const crcT = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc = (b) => { let c = 0xffffffff; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
function chunk(type, data) {
  const l = Buffer.alloc(4); l.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'latin1'), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td));
  return Buffer.concat([l, td, c]);
}
export function encodePng(w, h, rgba) {
  const ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 6;
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w * 4 + 1)] = 0; rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4); }
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

// Area-average resize of a source window, in PREMULTIPLIED space so transparent pure-black
// pixels never bleed a dark fringe into edges. Returns { w, h, rgba } (rgba un-premultiplied).
export function resizePremul(img, sx, sy, sw, sh, dw, dh) {
  const out = Buffer.alloc(dw * dh * 4);
  for (let y = 0; y < dh; y++) for (let x = 0; x < dw; x++) {
    const x0 = sx + (x * sw) / dw, x1 = sx + ((x + 1) * sw) / dw, y0 = sy + (y * sh) / dh, y1 = sy + ((y + 1) * sh) / dh;
    let r = 0, g = 0, b = 0, a = 0, wt = 0;
    for (let yy = Math.floor(y0); yy < Math.ceil(y1); yy++) {
      if (yy < 0 || yy >= img.h) continue;
      const wy = Math.min(yy + 1, y1) - Math.max(yy, y0);
      for (let xx = Math.floor(x0); xx < Math.ceil(x1); xx++) {
        if (xx < 0 || xx >= img.w) continue;
        const w = wy * (Math.min(xx + 1, x1) - Math.max(xx, x0)), o = (yy * img.w + xx) * 4, al = img.rgba[o + 3] / 255;
        r += img.rgba[o] * al * w; g += img.rgba[o + 1] * al * w; b += img.rgba[o + 2] * al * w; a += al * w; wt += w;
      }
    }
    const o = (y * dw + x) * 4; a /= wt; r /= wt; g /= wt; b /= wt;
    if (a > 0) { out[o] = Math.round(r / a); out[o + 1] = Math.round(g / a); out[o + 2] = Math.round(b / a); }
    out[o + 3] = Math.round(a * 255);
  }
  return { w: dw, h: dh, rgba: out };
}

export function alphaBBox(img, thr = 128) {
  let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
  for (let y = 0; y < img.h; y++) for (let x = 0; x < img.w; x++) if (img.rgba[(y * img.w + x) * 4 + 3] >= thr) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  return { x0, y0, x1, y1 };
}
