// Genera los íconos de la app instalable (icons/*.png) sin dependencias: figuras geométricas, como el juego.
//   node scripts/make-icons.js
// El dibujo ocupa el centro (zona segura del 80%), así sirve también como ícono "maskable" (Android lo recorta en círculo o gota).
import { deflateSync } from 'node:zlib';
import { writeFileSync, mkdirSync } from 'node:fs';

const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);

// Escena en coordenadas 0..1: [color, x0, y0, x1, y1, radio]
const SHAPES = [
  ['#4c5a80', 0.10, 0.70, 0.90, 0.90, 0.03],   // suelo
  ['#6ee7a0', 0.10, 0.70, 0.90, 0.745, 0.02],  // pasto
  ['#4c5a80', 0.62, 0.38, 0.84, 0.47, 0.02],   // plataforma
  ['#6ee7a0', 0.62, 0.38, 0.84, 0.405, 0.015],
  ['#fcc419', 0.68, 0.21, 0.78, 0.31, 0.05],   // moneda
  ['#ff6b6b', 0.22, 0.42, 0.50, 0.70, 0.05],   // personaje (cubo rojo)
  ['#ffffff', 0.37, 0.49, 0.43, 0.57, 0.012],  // ojos
  ['#ffffff', 0.44, 0.49, 0.48, 0.57, 0.012],
  ['#0f1220', 0.395, 0.515, 0.425, 0.565, 0.008],
  ['#0f1220', 0.455, 0.515, 0.48, 0.565, 0.008],
];
const TOP = hex('#1b2a4e'), BOTTOM = hex('#3a2f5b');

const inRound = (x, y, [, x0, y0, x1, y1, r]) => {
  if (x < x0 || x > x1 || y < y0 || y > y1) return false;
  const cx = Math.max(x0 + r, Math.min(x1 - r, x)), cy = Math.max(y0 + r, Math.min(y1 - r, y));
  return (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
};

function pixel(x, y) {   // color de un punto 0..1
  let c = mix(TOP, BOTTOM, y);
  for (const s of SHAPES) if (inRound(x, y, s)) c = hex(s[0]);
  return c;
}

function png(size) {
  const SS = 4, raw = Buffer.alloc((size * 3 + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (size * 3 + 1)] = 0;
    for (let x = 0; x < size; x++) {
      const acc = [0, 0, 0];
      for (let j = 0; j < SS; j++) for (let i = 0; i < SS; i++) {   // suavizado: 16 muestras por píxel
        const c = pixel((x + (i + 0.5) / SS) / size, (y + (j + 0.5) / SS) / size);
        acc[0] += c[0]; acc[1] += c[1]; acc[2] += c[2];
      }
      const o = y * (size * 3 + 1) + 1 + x * 3;
      for (let k = 0; k < 3; k++) raw[o + k] = Math.round(acc[k] / (SS * SS));
    }
  }
  const crcT = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = b => { let c = ~0; for (const v of b) c = crcT[(c ^ v) & 255] ^ (c >>> 8); return ~c >>> 0; };
  const chunk = (type, data) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type), data]), c = Buffer.alloc(4); c.writeUInt32BE(crc(td));
    return Buffer.concat([len, td, c]);
  };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr[8] = 8; ihdr[9] = 2;   // RGB 8 bits
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

const dir = new URL('../icons/', import.meta.url);
mkdirSync(dir, { recursive: true });
for (const [name, size] of [['icon-192.png', 192], ['icon-512.png', 512], ['apple-touch-icon.png', 180], ['favicon-32.png', 32]]) {
  writeFileSync(new URL(name, dir), png(size));
  console.log(`icons/${name} (${size}x${size})`);
}
