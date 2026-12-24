// Makes the icons in public/ from the approved logo: node tools/icons.ts
//   favicon.svg, favicon.ico      the browser tab: there is no room for a name, so the dot stands alone
//   apple-touch-icon.png, icon-*  the home screen of a phone: the Arabic name, which stays readable at the smallest size
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { colour } from '../src/styles/tokens.ts';
import { openPage } from './lib/browser.ts';
import { ROOT } from './lib/server.ts';

const PUBLIC = join(ROOT, 'public');
const tokens = readFileSync(join(ROOT, 'src/styles/tokens.css'), 'utf8');
const name = readFileSync(join(ROOT, '../identity/logo/svg/logo-arabic-white.svg'), 'utf8');
const RED = colour(tokens, 'red', 'light');

/** The dot is 224 wide and 140 high. As 16 to 10 its edges fall on whole pixels at 16, 32 and 48. */
const dot = (style = '') =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16">${style}<rect y="3" width="16" height="10" rx="5" fill="${RED}"/></svg>`;

/** The name in white on the red, `width` percent wide. */
function tile(width: number) {
  const [, across, down] = /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(name)!.map(Number);
  const height = (width * down) / across;
  // A little below the middle, because the upper line of the name is the lighter one.
  const box = `x="${50 - width / 2}" y="${51.2 - height / 2}" width="${width}" height="${height}"`;
  return `<svg viewBox="0 0 100 100"><rect width="100" height="100" fill="${RED}"/>${name.replace('<svg', `<svg ${box}`)}</svg>`;
}

/** An .ico file is a short table of contents followed by ordinary PNG pictures. */
function ico(pictures: { size: number; png: Buffer }[]) {
  const table = Buffer.alloc(6 + 16 * pictures.length);
  table.writeUInt16LE(1, 2);
  table.writeUInt16LE(pictures.length, 4);
  let start = table.length;
  pictures.forEach(({ size, png }, i) => {
    const entry = 6 + 16 * i;
    table.writeUInt8(size, entry);
    table.writeUInt8(size, entry + 1);
    table.writeUInt16LE(1, entry + 4);
    table.writeUInt16LE(32, entry + 6);
    table.writeUInt32LE(png.length, entry + 8);
    table.writeUInt32LE(start, entry + 12);
    start += png.length;
  });
  return Buffer.concat([table, ...pictures.map(({ png }) => png)]);
}

const { page, close } = await openPage('about:blank', { width: 512, height: 512 });

async function draw(svg: string, size: number) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<style>body{margin:0}body>svg{display:block;width:100vw;height:100vh}</style>${svg}`);
  return page.screenshot({ omitBackground: true });
}

const save = (file: string, content: string | Buffer) => writeFileSync(join(PUBLIC, file), content);

mkdirSync(PUBLIC, { recursive: true });
// White on a dark browser bar. The colour stands on the shape too, for programs that skip the style.
save('favicon.svg', dot('<style>@media (prefers-color-scheme:dark){rect{fill:#fff}}</style>'));
const pictures = [];
for (const size of [16, 32, 48, 96]) pictures.push({ size, png: await draw(dot(), size) });
save('favicon.ico', ico(pictures));
save('apple-touch-icon.png', await draw(tile(76), 180));
save('icon-192.png', await draw(tile(76), 192));
save('icon-512.png', await draw(tile(76), 512));
// Android cuts this one to a circle, a square or a drop, and promises to keep a circle of 80 percent of the width.
// At 66 percent the letters just stay inside it.
save('icon-maskable-512.png', await draw(tile(66), 512));
await close();
