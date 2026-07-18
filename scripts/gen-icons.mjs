import sharp from 'sharp';
import { mkdirSync, writeFileSync } from 'node:fs';

// Тот же «бабл»-контур буквы М, что и в src/components/Logo.tsx
const M_PATH = 'M0,100 L0,0 L35,55 L70,0 L70,100';
const STROKE = 42;

function iconSvg({ size, bg, stroke }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 200 200">
  <rect width="200" height="200" rx="46" fill="${bg}"/>
  <g transform="translate(74,63) scale(0.74)">
    <path d="${M_PATH}" fill="none" stroke="${stroke}" stroke-width="${STROKE}" stroke-linecap="round" stroke-linejoin="round"/>
  </g>
</svg>`;
}

function maskableSvg({ size, bg, stroke }) {
  // Больше безопасного отступа для maskable-иконок (padding ~20%)
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 200 200">
  <rect width="200" height="200" fill="${bg}"/>
  <g transform="translate(81,73) scale(0.55)">
    <path d="${M_PATH}" fill="none" stroke="${stroke}" stroke-width="${STROKE}" stroke-linecap="round" stroke-linejoin="round"/>
  </g>
</svg>`;
}

const outDir = new URL('../public/', import.meta.url).pathname;
mkdirSync(outDir, { recursive: true });

const dark = { bg: '#12141a', stroke: '#ffffff' };

const svg192 = iconSvg({ size: 192, ...dark });
const svg512 = iconSvg({ size: 512, ...dark });
const svgMaskable = maskableSvg({ size: 512, ...dark });

writeFileSync(outDir + 'icon-mask.svg', iconSvg({ size: 64, ...dark }));

await sharp(Buffer.from(svg192)).png().toFile(outDir + 'icon-192.png');
await sharp(Buffer.from(svg512)).png().toFile(outDir + 'icon-512.png');
await sharp(Buffer.from(svgMaskable)).resize(512, 512).png().toFile(outDir + 'icon-maskable-512.png');

// Apple touch icon needs opaque background, 180x180
const svgApple = iconSvg({ size: 180, ...dark });
await sharp(Buffer.from(svgApple)).png().toFile(outDir + 'apple-touch-icon.png');

console.log('Icons generated in', outDir);
