import sharp from 'sharp';
import { mkdirSync, writeFileSync } from 'node:fs';

const M_PATH = 'M0,100 L0,0 L35,55 L70,0 L70,100';

function iconSvg({ size, bg, stroke, accent, padScale, showAccentLine }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 200 200">
  <rect width="200" height="200" rx="46" fill="${bg}"/>
  <g transform="translate(63,58) scale(${padScale})">
    <path d="${M_PATH}" fill="none" stroke="${stroke}" stroke-width="20" stroke-linecap="round" stroke-linejoin="round"/>
  </g>
  ${showAccentLine ? `<line x1="66" y1="152" x2="134" y2="152" stroke="${accent}" stroke-width="11" stroke-linecap="round"/>` : ''}
</svg>`;
}

function maskableSvg({ size, bg, stroke, accent }) {
  // Больше безопасного отступа для maskable-иконок (padding ~20%)
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 200 200">
  <rect width="200" height="200" fill="${bg}"/>
  <g transform="translate(76,72) scale(0.55)">
    <path d="${M_PATH}" fill="none" stroke="${stroke}" stroke-width="20" stroke-linecap="round" stroke-linejoin="round"/>
  </g>
  <line x1="78" y1="140" x2="122" y2="140" stroke="${accent}" stroke-width="9" stroke-linecap="round"/>
</svg>`;
}

const outDir = new URL('../public/', import.meta.url).pathname;
mkdirSync(outDir, { recursive: true });

const dark = { bg: '#12141a', stroke: '#ffffff', accent: '#c6ff3d' };

const svg192 = iconSvg({ size: 192, ...dark, padScale: 0.74, showAccentLine: true });
const svg512 = iconSvg({ size: 512, ...dark, padScale: 0.74, showAccentLine: true });
const svgMaskable = maskableSvg({ size: 512, ...dark });

writeFileSync(outDir + 'icon-mask.svg', iconSvg({ size: 64, ...dark, padScale: 0.74, showAccentLine: true }));

await sharp(Buffer.from(svg192)).png().toFile(outDir + 'icon-192.png');
await sharp(Buffer.from(svg512)).png().toFile(outDir + 'icon-512.png');
await sharp(Buffer.from(svgMaskable)).resize(512, 512).png().toFile(outDir + 'icon-maskable-512.png');

// Apple touch icon needs opaque background, 180x180
const svgApple = iconSvg({ size: 180, ...dark, padScale: 0.74, showAccentLine: true });
await sharp(Buffer.from(svgApple)).png().toFile(outDir + 'apple-touch-icon.png');

console.log('Icons generated in', outDir);
