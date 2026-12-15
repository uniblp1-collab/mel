import sharp from 'sharp';
import { mkdirSync, writeFileSync } from 'node:fs';
const outDir = new URL('../public/',import.meta.url).pathname;
mkdirSync(outDir,{recursive:true});
const paths=["M39 7 Q35 5 31 11 L5 46 Q0 54 7 61 Q10 64 16 64 H34 V72 Q34 81 44 81 Q54 81 54 72 V64 H58 Q66 64 66 54 Q66 45 58 45 H54 V15 Q54 5 44 5 Q41 5 39 7 Z M34 30 V45 H23 Z","M78 6 H115 Q125 6 125 15 Q125 25 115 25 H91 L89 34 Q98 30 109 33 Q129 38 129 56 Q129 82 100 82 Q85 82 74 75 Q66 70 71 62 Q75 55 84 59 Q94 65 101 63 Q110 62 110 56 Q110 49 101 49 Q96 49 90 53 Q81 58 74 52 Q69 48 71 40 L75 15 Q76 6 78 6 Z"];
const svg=(size,mask=false)=>`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 200 200"><rect width="200" height="200" rx="${mask?0:46}" fill="#111111"/><g transform="${mask?'translate(37 66) scale(.8)':'translate(23 53) scale(1.05)'}" fill="#fff" fill-rule="evenodd">${paths.map(d=>'<path d="'+d+'"/>').join('')}<circle cx="143" cy="72" r="9" fill="#D4FF00"/></g></svg>`;
writeFileSync(outDir+'icon-mask.svg',svg(64));
for(const [name,size,mask] of [['icon-192.png',192,false],['icon-512.png',512,false],['icon-maskable-512.png',512,true],['apple-touch-icon.png',180,false]]) await sharp(Buffer.from(svg(size,mask))).png().toFile(outDir+name);
