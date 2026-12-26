// Generates the PNG app icons (192, 512, 512 maskable) without extra dependencies.
// Draws the same leaf mark as public/icons/icon.svg using simple geometry.
import { deflateSync } from 'node:zlib';
import { writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const outDir = fileURLToPath(new URL('../public/icons/', import.meta.url));
mkdirSync(outDir, { recursive: true });

const crcTable = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (buf) => {
  let c = 0xffffffff;
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const chunk = (type, data) => {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
};

const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
const DARK = [13, 59, 38];
const MID = [31, 122, 61];
const LEAF_A = [143, 227, 159];
const LEAF_B = [62, 240, 192];

function render(size, { maskable }) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  const radius = maskable ? 0 : 0.22;
  const scale = maskable ? 0.72 : 1; // keep the leaf inside the maskable safe zone
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    for (let x = 0; x < size; x++) {
      const u = (x + 0.5) / size;
      const v = (y + 0.5) / size;
      // rounded-square mask
      const dx = Math.max(Math.abs(u - 0.5) - (0.5 - radius), 0);
      const dy = Math.max(Math.abs(v - 0.5) - (0.5 - radius), 0);
      const inside = radius === 0 || dx * dx + dy * dy <= radius * radius;
      let col = mix(MID, DARK, (u + v) / 2);
      let alpha = inside ? 255 : 0;

      // leaf: intersection of two circles, rotated 45°
      const lu = (u - 0.5) / scale;
      const lv = (v - 0.5) / scale;
      const a = (lu - lv) / Math.SQRT2; // along the leaf axis (bottom-left → top-right)
      const b = (lu + lv) / Math.SQRT2;
      const r = 0.38;
      const off = 0.2;
      const inLeaf = (b - off) ** 2 + a * a < r * r && (b + off) ** 2 + a * a < r * r;
      if (inside && inLeaf) {
        col = mix(LEAF_A, LEAF_B, Math.min(Math.max(-a / 0.5 + 0.5, 0), 1));
        if (Math.abs(b) < 0.018 && Math.abs(a) < 0.24) col = DARK; // midrib
      }
      const i = y * (size * 4 + 1) + 1 + x * 4;
      raw[i] = col[0];
      raw[i + 1] = col[1];
      raw[i + 2] = col[2];
      raw[i + 3] = alpha;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

writeFileSync(outDir + 'icon-192.png', render(192, { maskable: false }));
writeFileSync(outDir + 'icon-512.png', render(512, { maskable: false }));
writeFileSync(outDir + 'icon-512-maskable.png', render(512, { maskable: true }));
console.log('Icons written to', outDir);
