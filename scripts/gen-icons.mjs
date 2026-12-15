import sharp from 'sharp';
import { mkdirSync, writeFileSync } from 'node:fs';
const outDir = new URL('../public/',import.meta.url).pathname;
mkdirSync(outDir,{recursive:true});
const svg=(size,mask=false)=>`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 200 200"><rect width="200" height="200" rx="${mask?0:46}" fill="#111111"/><g transform="${mask?'translate(20 20) scale(.8)':''}" fill="none" stroke="#fff" stroke-width="16" stroke-linecap="round" stroke-linejoin="round"><path d="M75 58 L40 110 H91 M75 59 V142 M146 58 H108 V96 Q150 82 150 119 Q150 145 108 140"/><circle cx="170" cy="146" r="8" fill="#D4FF00" stroke="none"/></g></svg>`;
writeFileSync(outDir+'icon-mask.svg',svg(64));
for(const [name,size,mask] of [['icon-192.png',192,false],['icon-512.png',512,false],['icon-maskable-512.png',512,true],['apple-touch-icon.png',180,false]]) await sharp(Buffer.from(svg(size,mask))).png().toFile(outDir+name);
