#!/usr/bin/env node
/**
 * 사이트 아이콘 생성. 로고(components/brand/Logo.tsx의 LogoMark)를 어두운 둥근 사각형 위에 그려
 * app/icon.png(192), app/apple-icon.png(180), app/favicon.ico(16·32·48)를 만든다.
 * 로고를 바꾸면 이 스크립트를 다시 돌린다: node scripts/build_icons.mjs
 */
import { writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const APP = join(dirname(fileURLToPath(import.meta.url)), "..", "app");

const svg = (radius) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48">
  <defs>
    <linearGradient id="g" x1="4" y1="22" x2="20" y2="2" gradientUnits="userSpaceOnUse">
      <stop stop-color="#FF6B35"/>
      <stop offset="1" stop-color="#FFC29E"/>
    </linearGradient>
  </defs>
  <rect width="48" height="48" rx="${radius}" fill="#0B0B0F"/>
  <g transform="translate(7.2 6.4) scale(1.4)">
    <path d="M12 2.5c.6 3.1 3.9 4.9 5.2 8 1.6 3.8-.4 8.9-5.2 9.9-4.6 1-8.4-2.4-8.2-6.6.1-2.6 1.6-4.3 3-5.4.2 1.6.9 2.8 2.1 3.4-.4-3.7.9-6.8 3.1-9.3Z" fill="url(#g)"/>
    <path d="M8.4 16.2l2.3-2.4 1.9 1.6 3.2-3.6" fill="none" stroke="#0B0B0F" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
  </g>
</svg>
`;

const png = (size, radius) => sharp(Buffer.from(svg(radius)), { density: 72 * (size / 48) * 4 }).resize(size, size).png().toBuffer();

/** PNG를 그대로 담는 ICO 컨테이너. */
function ico(images) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);
  let offset = 6 + 16 * images.length;
  const entries = images.map(({ size, data }) => {
    const e = Buffer.alloc(16);
    e.writeUInt8(size, 0);
    e.writeUInt8(size, 1);
    e.writeUInt16LE(1, 4);
    e.writeUInt16LE(32, 6);
    e.writeUInt32LE(data.length, 8);
    e.writeUInt32LE(offset, 12);
    offset += data.length;
    return e;
  });
  return Buffer.concat([header, ...entries, ...images.map((i) => i.data)]);
}

writeFileSync(join(APP, "icon.png"), await png(192, 10));
// 애플 기기는 모서리를 직접 깎으므로 꽉 찬 사각형으로 준다.
writeFileSync(join(APP, "apple-icon.png"), await png(180, 0));
const sizes = [16, 32, 48];
writeFileSync(join(APP, "favicon.ico"), ico(await Promise.all(sizes.map(async (size) => ({ size, data: await png(size, 10) })))));
console.log("[icons] icon.png, apple-icon.png, favicon.ico 생성");
