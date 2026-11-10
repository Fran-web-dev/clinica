import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Genera el conjunto de iconos de la aplicación sin dependencias externas.
 * Salida: src-tauri/icons/{32x32.png,128x128.png,128x128@2x.png,icon.png,icon.ico}
 */

const projectRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
const iconsDir = join(projectRoot, 'src-tauri', 'icons');

const CRC_TABLE = (() => {
  const table = new Int32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c;
  }
  return table;
})();

function crc32(buffer) {
  let crc = -1;
  for (let i = 0; i < buffer.length; i += 1) {
    crc = CRC_TABLE[(crc ^ buffer[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ -1) >>> 0;
}

function pngChunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const typeBuffer = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])), 0);
  return Buffer.concat([length, typeBuffer, data, crc]);
}

function encodePng(size, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header[8] = 8; // profundidad de bits
  header[9] = 6; // color RGBA
  const stride = size * 4;
  const raw = Buffer.alloc((stride + 1) * size);
  for (let y = 0; y < size; y += 1) {
    raw[y * (stride + 1)] = 0; // filtro None
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  return Buffer.concat([
    signature,
    pngChunk('IHDR', header),
    pngChunk('IDAT', deflateSync(raw, { level: 9 })),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function insideRoundedRect(x, y, size, radius) {
  const nearX = Math.min(Math.max(x, radius), size - 1 - radius);
  const nearY = Math.min(Math.max(y, radius), size - 1 - radius);
  const dx = x - nearX;
  const dy = y - nearY;
  return dx * dx + dy * dy <= radius * radius;
}

function insideCross(x, y, size) {
  const thickness = Math.round(size * 0.16);
  const arm = Math.round(size * 0.62);
  const armStart = Math.round((size - arm) / 2);
  const armEnd = armStart + arm;
  const barStart = Math.round((size - thickness) / 2);
  const barEnd = barStart + thickness;
  const vertical = x >= barStart && x < barEnd && y >= armStart && y < armEnd;
  const horizontal = y >= barStart && y < barEnd && x >= armStart && x < armEnd;
  return vertical || horizontal;
}

function renderIcon(size) {
  const pixels = Buffer.alloc(size * size * 4);
  const radius = size * 0.18;
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const offset = (y * size + x) * 4;
      if (!insideRoundedRect(x, y, size, radius)) continue;
      const t = size > 1 ? y / (size - 1) : 0;
      let r = Math.round(12 + (2 - 12) * t);
      let g = Math.round(63 + (111 - 63) * t);
      let b = Math.round(109 + (196 - 109) * t);
      if (insideCross(x, y, size)) {
        r = 255;
        g = 255;
        b = 255;
      }
      pixels[offset] = r;
      pixels[offset + 1] = g;
      pixels[offset + 2] = b;
      pixels[offset + 3] = 255;
    }
  }
  return pixels;
}

function bitmapEntry(size, rgba) {
  const header = Buffer.alloc(40);
  header.writeUInt32LE(40, 0);
  header.writeInt32LE(size, 4);
  header.writeInt32LE(size * 2, 8);
  header.writeUInt16LE(1, 12);
  header.writeUInt16LE(32, 14);
  header.writeUInt32LE(0, 16);
  header.writeUInt32LE(size * size * 4, 20);

  const xor = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const src = ((size - 1 - y) * size + x) * 4;
      const dst = (y * size + x) * 4;
      xor[dst] = rgba[src + 2];
      xor[dst + 1] = rgba[src + 1];
      xor[dst + 2] = rgba[src];
      xor[dst + 3] = rgba[src + 3];
    }
  }

  const maskRow = Math.ceil(size / 32) * 4;
  const andMask = Buffer.alloc(maskRow * size);
  return Buffer.concat([header, xor, andMask]);
}

function encodeIco(sizes) {
  const images = sizes.map((size) => {
    const rgba = renderIcon(size);
    return { size, data: bitmapEntry(size, rgba) };
  });

  const directory = Buffer.alloc(6);
  directory.writeUInt16LE(0, 0);
  directory.writeUInt16LE(1, 2);
  directory.writeUInt16LE(images.length, 4);

  let offset = 6 + 16 * images.length;
  const entries = images.map(({ size, data }) => {
    const entry = Buffer.alloc(16);
    entry[0] = size >= 256 ? 0 : size;
    entry[1] = size >= 256 ? 0 : size;
    entry[2] = 0;
    entry[3] = 0;
    entry.writeUInt16LE(1, 4);
    entry.writeUInt16LE(32, 6);
    entry.writeUInt32LE(data.length, 8);
    entry.writeUInt32LE(offset, 12);
    offset += data.length;
    return entry;
  });

  return Buffer.concat([directory, ...entries, ...images.map((image) => image.data)]);
}

mkdirSync(iconsDir, { recursive: true });

const pngTargets = [
  { size: 32, file: '32x32.png' },
  { size: 128, file: '128x128.png' },
  { size: 256, file: '128x128@2x.png' },
  { size: 512, file: 'icon.png' },
];

for (const { size, file } of pngTargets) {
  writeFileSync(join(iconsDir, file), encodePng(size, renderIcon(size)));
}

writeFileSync(join(iconsDir, 'icon.ico'), encodeIco([16, 32, 48, 64, 128, 256]));

console.log(`Iconos generados en ${iconsDir}`);
