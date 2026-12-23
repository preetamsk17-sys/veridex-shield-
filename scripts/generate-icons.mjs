import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const OUT_DIR = path.resolve(process.cwd(), 'public/icons');

const TILE_PATH = 'M96 96 H352 L416 160 V416 H96 Z';
const V_PATH = 'M144 150 H200 L256 276 L312 150 H368 L284 370 H228 Z';
const SEAM_PATH = 'M384 128 L330 188 L300 214 L256 276 L262 330 L236 384 L228 416';

function buildSeamTileSvg({ background, scale = 1 }) {
  const offset = (512 * (1 - scale)) / 2;
  const inner = `
    <defs>
      <linearGradient id="vx-tile-grad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#FAF9F6" />
        <stop offset="100%" stop-color="#E9E3D5" />
      </linearGradient>
      <linearGradient id="vx-gold-grad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#9E7728" />
        <stop offset="50%" stop-color="#DFBE6F" />
        <stop offset="100%" stop-color="#8A6420" />
      </linearGradient>
    </defs>
    <path d="${TILE_PATH}" fill="url(#vx-tile-grad)" stroke="#141413" stroke-width="12" stroke-linejoin="miter" />
    <path d="${V_PATH}" fill="#141413" />
    <path d="${SEAM_PATH}" fill="none" stroke="url(#vx-gold-grad)" stroke-width="8" stroke-linejoin="miter" stroke-linecap="butt" />
    <path d="${SEAM_PATH}" fill="none" stroke="#FFF6DC" stroke-width="2" stroke-linejoin="miter" stroke-linecap="butt" opacity="0.85" />
  `;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512" fill="none">
    <rect width="512" height="512" fill="${background}" />
    <g transform="translate(${offset}, ${offset}) scale(${scale})">
      ${inner}
    </g>
  </svg>`;
}

const TARGETS = [
  {
    file: 'icon-192.png',
    size: 192,
    svg: buildSeamTileSvg({ background: '#FAF9F6', scale: 1 }),
    background: '#FAF9F6',
  },
  {
    file: 'icon-512.png',
    size: 512,
    svg: buildSeamTileSvg({ background: '#FAF9F6', scale: 1 }),
    background: '#FAF9F6',
  },
  {
    file: 'icon-maskable-512.png',
    size: 512,
    svg: buildSeamTileSvg({ background: '#141413', scale: 0.8 }),
    background: '#141413',
  },
  {
    file: 'apple-touch-icon-180.png',
    size: 180,
    svg: buildSeamTileSvg({ background: '#141413', scale: 0.8 }),
    background: '#141413',
  },
];

async function generate() {
  await fs.mkdir(OUT_DIR, { recursive: true });
  for (const target of TARGETS) {
    const outPath = path.join(OUT_DIR, target.file);
    await sharp(Buffer.from(target.svg), { density: 300 })
      .resize(target.size, target.size, { fit: 'contain', background: target.background })
      .flatten({ background: target.background })
      .png({ compressionLevel: 9 })
      .toFile(outPath);
    const stat = await fs.stat(outPath);
    const meta = await sharp(outPath).metadata();
    console.log(`Generated ${target.file}: ${meta.width}x${meta.height}, ${meta.channels}ch, ${stat.size}B`);
  }
}

generate().catch((err) => {
  console.error('Icon generation failed:', err);
  process.exit(1);
});
