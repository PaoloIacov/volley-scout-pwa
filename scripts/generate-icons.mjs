/**
 * Genera la favicon e le icone PWA per Hitora Banzai:
 * monogramma "HB" grande stilizzato su badge rosso gradiente con accento oro.
 *
 *   npm run icons
 *
 * Output:
 *   public/favicon.ico            (16/32/48)
 *   public/icons/icon-*.png       (72…512)
 */
import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(
  dirname(import.meta.url.startsWith('file:') ? fileURLToPath(import.meta.url) : import.meta.url),
  '..',
);

const SIZES_PWA = [72, 96, 128, 144, 152, 192, 384, 512];
const SIZES_ICO = [16, 32, 48];

/** Test punto in poligono (ray casting) in coordinate 0..120. */
function pointInPoly(x, y, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    const intersect = yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

/** Test punto dentro rettangolo arrotondato (cx, cy, w, h, r). */
function inRoundedRect(x, y, x0, y0, x1, y1, r) {
  if (x < x0 || x > x1 || y < y0 || y > y1) return false;
  const cx = x < x0 + r ? x0 + r : x > x1 - r ? x1 - r : x;
  const cy = y < y0 + r ? y0 + r : y > y1 - r ? y1 - r : y;
  const dx = x - cx;
  const dy = y - cy;
  return dx * dx + dy * dy <= r * r;
}

/** Poligono H inclinata sportiva (coordinate 0..120). */
const POLY_H = [
  [21, 28],
  [35.5, 28],
  [32.2, 53],
  [48.5, 53],
  [51.8, 28],
  [66.3, 28],
  [57.5, 92],
  [43, 92],
  [46.6, 66],
  [30.3, 66],
  [26.7, 92],
  [12.2, 92],
];

/** Barra centrale dorata della H. */
const POLY_H_BAR = [
  [31.5, 55.5],
  [49.8, 55.5],
  [48.7, 63.5],
  [30.4, 63.5],
];

/**
 * Testa se il punto (x, y) cade dentro la lettera B stilizzata inclinata.
 * Lavora nel sistema locale raddrizzato (shear inverso -0.1375) per curve pulite.
 */
function inLetterB(x, y) {
  // Inversa dello slant della H (~ -8° rispetto all'asse Y)
  const ux = x + (y - 60) * 0.1375;
  const uy = y;
  if (ux < 63 || ux > 107 || uy < 28 || uy > 92) return false;

  // Asta verticale sinistra della B
  if (ux <= 77) return true;

  // Anello superiore (y: 28..60)
  if (uy <= 60.5) {
    const cy = 44.2;
    const rxOut = 27;
    const ryOut = 16.2;
    const dx = (ux - 77) / rxOut;
    const dy = (uy - cy) / ryOut;
    if (dx * dx + dy * dy <= 1) {
      // Foro interno superiore
      const dxIn = (ux - 77) / 14.5;
      const dyIn = (uy - cy) / 6.6;
      return !(ux >= 77 && dxIn * dxIn + dyIn * dyIn <= 1);
    }
  }

  // Anello inferiore (y: 56..92)
  if (uy >= 55.5) {
    const cy = 73.8;
    const rxOut = 29.5;
    const ryOut = 18.2;
    const dx = (ux - 77) / rxOut;
    const dy = (uy - cy) / ryOut;
    if (dx * dx + dy * dy <= 1) {
      // Foro interno inferiore
      const dxIn = (ux - 77) / 16;
      const dyIn = (uy - cy) / 7.6;
      return !(ux >= 77 && dxIn * dxIn + dyIn * dyIn <= 1);
    }
  }

  return false;
}

/** Colore RGBA di un singolo punto in coordinate 0..120. */
function sampleHB(x, y) {
  if (!inRoundedRect(x, y, 2, 2, 118, 118, 28)) return [0, 0, 0, 0];

  if (pointInPoly(x, y, POLY_H_BAR)) return [253, 224, 71, 255];
  if (pointInPoly(x, y, POLY_H) || inLetterB(x, y)) return [255, 255, 255, 255];

  // Gradiente sfondo rosso Hitora Banzai
  const t = Math.min(1, Math.max(0, ((x - 10) + (y - 10)) / 200));
  let r = Math.round(239 * (1 - t) + 127 * t);
  let g = Math.round(68 * (1 - t) + 29 * t);
  let b = Math.round(68 * (1 - t) + 29 * t);

  // Tagli diagonali dinamici scuri agli angoli
  if (x + y < 44 || x + y > 202) {
    r = Math.round(r * 0.84);
    g = Math.round(g * 0.84);
    b = Math.round(b * 0.84);
  }
  return [r, g, b, 255];
}

/** Renderizza l'icona HB a `size × size` con supersampling 4×4. */
function renderHB(size) {
  const out = new Uint8Array(size * size * 4);
  const ss = 4;
  for (let py = 0; py < size; py += 1) {
    for (let px = 0; px < size; px += 1) {
      let sr = 0;
      let sg = 0;
      let sb = 0;
      let sa = 0;
      for (let sy = 0; sy < ss; sy += 1) {
        for (let sx = 0; sx < ss; sx += 1) {
          const x = ((px + (sx + 0.5) / ss) / size) * 120;
          const y = ((py + (sy + 0.5) / ss) / size) * 120;
          const [r, g, b, a] = sampleHB(x, y);
          sr += r * a;
          sg += g * a;
          sb += b * a;
          sa += a;
        }
      }
      const o = (py * size + px) * 4;
      const alpha = Math.round(sa / (ss * ss));
      out[o + 3] = alpha;
      if (sa > 0) {
        out[o] = Math.round(sr / sa);
        out[o + 1] = Math.round(sg / sa);
        out[o + 2] = Math.round(sb / sa);
      }
    }
  }
  return out;
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePNG(width, height, rgba) {
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const stride = width * 4;
  const raw = Buffer.alloc(height * (stride + 1));
  for (let y = 0; y < height; y += 1) {
    raw[y * (stride + 1)] = 0;
    Buffer.from(rgba.buffer, rgba.byteOffset + y * stride, stride).copy(
      raw,
      y * (stride + 1) + 1,
    );
  }
  return Buffer.concat([
    sig,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', deflateSync(raw, { level: 9 })),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function encodeICO(entries) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(entries.length, 4);
  let offset = 6 + entries.length * 16;
  const dirs = [];
  const datas = [];
  for (const { size, png } of entries) {
    const dir = Buffer.alloc(16);
    dir[0] = size >= 256 ? 0 : size;
    dir[1] = size >= 256 ? 0 : size;
    dir[2] = 0;
    dir[3] = 0;
    dir.writeUInt16LE(1, 4);
    dir.writeUInt16LE(32, 6);
    dir.writeUInt32LE(png.length, 8);
    dir.writeUInt32LE(offset, 12);
    dirs.push(dir);
    datas.push(png);
    offset += png.length;
  }
  return Buffer.concat([header, ...dirs, ...datas]);
}

function main() {
  console.log('Genero le icone HB per Hitora Banzai…');
  mkdirSync(resolve(ROOT, 'public', 'icons'), { recursive: true });

  const icoEntries = SIZES_ICO.map((size) => ({
    size,
    png: encodePNG(size, size, renderHB(size)),
  }));
  writeFileSync(resolve(ROOT, 'public', 'favicon.ico'), encodeICO(icoEntries));
  console.log('  public/favicon.ico');

  for (const size of SIZES_PWA) {
    const png = encodePNG(size, size, renderHB(size));
    writeFileSync(resolve(ROOT, 'public', 'icons', `icon-${size}x${size}.png`), png);
    console.log(`  public/icons/icon-${size}x${size}.png`);
  }
}

main();
