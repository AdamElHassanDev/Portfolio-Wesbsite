// Takes pictures of the story: node tools/look.ts <chapter> <moments> [options]
//   node tools/look.ts solar 0,0.5,1 --lang ar --size 390x844 --out /tmp/solar --text
// --out     beginning of the file names (default tools/output/look)
// --lang    en, ar or fr            --size   width x height     --scale  pixels per CSS pixel
// --clock   JSON with parts of Clock, for example {"intro":3}
// --frame   JSON with parts of Frame that replace those of the chapter
// --touch   JSON with fingers that touch the picture one after the other: x, y, and the seconds that pass afterwards
// --text    shows where the text of the page will stand
// --first   the scene as it appears, before its surfaces, shadows and edges become clearer
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { openPage } from './lib/browser.ts';
import { ROOT, serve } from './lib/server.ts';
import type { Shot } from './scene/viewer.ts';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    out: { type: 'string', default: join(ROOT, 'tools/output/look') },
    lang: { type: 'string', default: 'en' },
    size: { type: 'string', default: '1440x900' },
    scale: { type: 'string', default: '1' },
    clock: { type: 'string', default: '{}' },
    frame: { type: 'string', default: '{}' },
    touch: { type: 'string', default: '[]' },
    text: { type: 'boolean', default: false },
    first: { type: 'boolean', default: false },
  },
});
const [chapter, moments = '0.5'] = positionals;
const [width, height] = values.size.split('x').map(Number);
const server = await serve();
const { page, close } = await openPage(
  `${server.origin}/tools/scene/index.html?lang=${values.lang}${values.first ? '&first' : ''}`,
  { width, height },
  Number(values.scale),
);
await page.waitForFunction(() => document.title === 'ready', null, { timeout: 60_000 });
for (const t of moments.split(',').map(Number)) {
  const shot = {
    chapter,
    t,
    clock: JSON.parse(values.clock),
    frame: JSON.parse(values.frame),
    touches: JSON.parse(values.touch),
    text: values.text,
  } as Shot;
  const error = await page.evaluate((s) => (window as unknown as { draw(s: Shot): number }).draw(s), shot);
  const file = `${values.out}-${chapter}-${t}-${values.lang}-${values.size}.png`;
  await page.screenshot({ path: file });
  console.log(file, error ? `WebGL error ${error}` : '');
}
await close();
server.close();
