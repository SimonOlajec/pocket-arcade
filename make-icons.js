// Spustenie: node make-icons.js  (bez externých balíkov)
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const BG = '#18181f';
// [farba, x, y, šírka, výška] v mriežke 16x16 (rovnaké ako icon.svg)
const RECTS = [
  ['#ff5a36', 3, 5, 10, 1], ['#ff5a36', 2, 6, 12, 4], ['#ff5a36', 2, 10, 3, 2], ['#ff5a36', 11, 10, 3, 2],
  [BG, 5, 6, 1, 3], [BG, 4, 7, 3, 1],
  ['#f2f2f5', 11, 6, 1, 1], ['#f2f2f5', 10, 8, 1, 1], ['#f2f2f5', 7, 2, 2, 3]
];

function crc(buf) {
  let c = ~0;
  for (const byte of buf) {
    c ^= byte;
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return ~c >>> 0;
}

function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type), data]);
  const out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE(crc(body), body.length + 4);
  return out;
}

// Okraj okolo kresby drží ikonu v bezpečnej zóne pre "maskable".
function png(size, scale) {
  const offset = (size - 16 * scale) / 2;
  const raw = Buffer.alloc(size * (size * 3 + 1));
  let p = 0;
  for (let y = 0; y < size; y++) {
    raw[p++] = 0;
    for (let x = 0; x < size; x++) {
      const gx = Math.floor((x - offset) / scale);
      const gy = Math.floor((y - offset) / scale);
      let color = BG;
      for (const [c, rx, ry, w, h] of RECTS) {
        if (gx >= rx && gx < rx + w && gy >= ry && gy < ry + h) color = c;
      }
      p += raw.write(color.slice(1), p, 'hex');
    }
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header[8] = 8;
  header[9] = 2;
  return Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', header),
    chunk('IDAT', zlib.deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0))
  ]);
}

for (const [size, scale] of [[192, 10], [512, 28]]) {
  fs.writeFileSync(path.join(__dirname, `icon-${size}.png`), png(size, scale));
  console.log(`icon-${size}.png hotová`);
}
