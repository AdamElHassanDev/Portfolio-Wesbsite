// Takes the still pictures of the home page, for every chapter, language and shape. Run it after a change of the scene:
//   node tools/stills.ts                        all of them, about a minute
//   node tools/stills.ts sunset networks        only these
// --lang    en,ar,fr         --shape   wide,tall
// --at      another moment of the chapter than the one below, to try something
// --quality 84; less makes smaller files as long as the scenes still change
// --out     another folder than src/assets/stills
import { execFileSync } from 'node:child_process';
import { mkdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import type { Language } from '../src/i18n/languages.ts';
import type { Area, Clock, Place } from '../src/story/index.ts';
import { MOMENTS, type Name, type Shape } from './draw/moments.ts';
import { openPage } from './lib/browser.ts';
import { ROOT, serve } from './lib/server.ts';
import type { Shot } from './scene/viewer.ts';

/*
 * Width and height in pixels. Everything else about a picture stands in draw/moments.ts, because its sketch shows the same.
 *
 * The shapes are those of real windows, which are lower than their screens because of the bars of the browser. Width by
 * height goes from 1 to 1.6 for a chapter, from 0.54 to 0.88 for the opening on upright screens and from 1.5 to 2.6 on
 * wide ones. The page cuts off the rest, and the word stands where it never cuts.
 */
const SERVICE = { wide: [1800, 1440], tall: [1080, 1080] };
/*
 * The living scene goes on from these two pictures, so they are what it draws in a common window of a laptop and of a
 * phone. On wide screens the scene keeps its size and shows more to the sides: so the picture is as wide as the widest of
 * them. The tall one is as slim as the slimmest phone. The words of the page stand on it, below the sign.
 */
const OPENING = { wide: [2400, 1090], tall: [1440, 2560] };
const sizeOf = (name: Name, shape: Shape) =>
  (name === 'open' || name === 'sunset' ? OPENING : SERVICE)[shape].join('x');

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    lang: { type: 'string', default: 'en,ar,fr' },
    shape: { type: 'string', default: 'wide,tall' },
    at: { type: 'string' },
    quality: { type: 'string', default: '84' },
    out: { type: 'string', default: join(ROOT, 'src/assets/stills') },
  },
});
const names = (positionals.length ? positionals : Object.keys(MOMENTS)) as Name[];
const folder = resolve(values.out);
mkdirSync(folder, { recursive: true });

/** In Arabic the words of the page stand on the other side. */
const mirrored = ([left, bottom, right, top]: Area): Area => [-right, bottom, -left, top];

/** Runs inside the page: composes the picture for its place and lets the viewer draw it. */
async function take({ name, t, place }: { name: Name; t: number; place: Place }) {
  const { CHAPTERS } = (await import('/src/story/index.ts' as string)) as typeof import('../src/story/index.ts');
  const [chapter, time, intro] = name === 'sunset' ? (['open', 0, 0] as const) : ([name, 5, 99] as const);
  const clock: Clock = { time, intro, pointer: [0, 0], writing: { text: '', since: 99 } };
  const frame = CHAPTERS[chapter](t, place, clock);
  return (window as unknown as { draw(shot: Shot): number }).draw({ chapter, t, clock, frame });
}

// The living scene takes over from its still, so they show the same surfaces: those of the first picture, before finer ones
// have arrived. Only the shadows are as fine as they can be.
const VIEW = 'first&shadow=4096';

const server = await serve();
for (const language of values.lang.split(',') as Language[])
  for (const shape of values.shape.split(',') as Shape[]) {
    for (const size of new Set(names.map((name) => sizeOf(name, shape)))) {
      const [width, height] = size.split('x').map(Number);
      const { page, close } = await openPage(`${server.origin}/tools/scene/index.html?lang=${language}&${VIEW}`, {
        width,
        height,
      });
      await page.waitForFunction(() => document.title === 'ready', null, { timeout: 60_000 });
      for (const name of names.filter((one) => sizeOf(one, shape) === size)) {
        const { at, free, window } = MOMENTS[name];
        const scale = window[shape] / width;
        const area = language === 'ar' ? mirrored(free[shape]) : free[shape];
        const place: Place = { width: width * scale, height: height * scale, free: area, language };
        const error = await page.evaluate(take, { name, t: Number(values.at ?? at), place });
        if (error) throw new Error(`WebGL error ${error} in ${name}`);
        const file = join(folder, `${name}-${shape}-${language}.webp`);
        const picture = await page.screenshot();
        execFileSync('magick', ['png:-', '-strip', '-quality', values.quality, '-define', 'webp:method=6', file], {
          input: picture,
        });
        console.log(file, `${Math.round(statSync(file).size / 1000)} kB`);
      }
      await close();
    }
  }
server.close();
