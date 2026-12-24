// Turns the result of the light calculation into the two small pictures the site loads.
import { execFileSync } from 'node:child_process';
import { statSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './lib/server.ts';

const SOFT = join(ROOT, 'src/assets/world/light.webp');
const EXACT = join(ROOT, 'src/assets/world/light-exact.webp');

/** `rows` is the number of rows at the top of every layer that must not lose anything. */
export function storeLight(pgm: string, rows: number) {
  const [, height] = execFileSync('magick', ['identify', '-format', '%w %h', pgm]).toString().split(' ').map(Number);
  const layer = height / 3;
  const crops = [0, 1, 2].flatMap((i) => ['(', pgm, '-crop', `x${rows}+0+${i * layer}`, '+repage', ')']);
  execFileSync('magick', [pgm, '-quality', '78', '-define', 'webp:method=6', SOFT]);
  execFileSync('magick', [...crops, '-append', '-define', 'webp:lossless=true', '-define', 'webp:method=6', EXACT]);
  for (const file of [SOFT, EXACT]) console.log(file, `${Math.round(statSync(file).size / 1000)} kB`);
}
