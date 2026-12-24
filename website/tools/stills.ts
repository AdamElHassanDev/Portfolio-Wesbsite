// Takes the still pictures of the home page, for every chapter, language and shape. Run it after a change of the scene:
//   node tools/stills.ts                        all of them, about a minute
//   node tools/stills.ts solar networks         only these chapters
// --lang    en,ar,fr         --shape   wide,tall
// --at      another moment of the chapter than the one below, to try something
// --quality 84; less makes smaller files as long as the scenes still change
// --out     another folder than src/assets/stills
import { execFileSync } from 'node:child_process';
import { mkdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import type { Area, CHAPTERS, Clock } from '../src/story/index.ts';
import { openPage } from './lib/browser.ts';
import { ROOT, serve } from './lib/server.ts';
import type { Shot } from './scene/viewer.ts';

type Chapter = keyof typeof CHAPTERS;
type Shape = 'wide' | 'tall';

interface Plan {
  /** The moment, as progress of the chapter from 0 to 1. */
  at: number;
  size: Record<Shape, [width: number, height: number]>;
  /** Where the word stands. The page cuts off what lies outside when its window has another shape. */
  free: Record<Shape, Area>;
}

/*
 * The shapes are those of real windows, which are lower than their screens because of the bars of the browser. Width by
 * height goes from 1 to 1.6 for a chapter, from 0.54 to 0.88 for the opening on upright screens and from 1.5 to 2.6 on
 * wide ones. The page cuts off the rest, and the word stands where it never cuts.
 */

const SERVICE: Omit<Plan, 'at'> = {
  size: { wide: [1800, 1440], tall: [1080, 1080] },
  free: { wide: [-0.77, -0.6, 0.77, 0.6], tall: [-0.96, -0.64, 0.96, 0.64] },
};
const PLANS: Record<Chapter, Plan> = {
  // The words of the page stand on this picture: at the side on wide screens, in the lower part on tall ones. The sign
  // stands at the top and as wide as the screen, so the tall picture is as slim as the slimmest phone.
  open: {
    at: 0,
    size: { wide: [2400, 1200], tall: [1440, 2560] },
    free: { wide: [-1, -1, 1, 0.94], tall: [-1, 0.15, 1, 0.95] },
  },
  solar: { at: 0.5, ...SERVICE },
  electrical: { at: 0.6, ...SERVICE },
  networks: { at: 0.6, ...SERVICE },
  software: { at: 0.6, ...SERVICE },
};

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
const chapters = (positionals.length ? positionals : Object.keys(PLANS)) as Chapter[];
const folder = resolve(values.out);
mkdirSync(folder, { recursive: true });

/** In Arabic the words of the page stand on the other side. */
const mirrored = ([left, bottom, right, top]: Area): Area => [-right, bottom, -left, top];

/** Runs inside the page: composes the picture for its place and lets the viewer draw it. */
async function take({ chapter, t, place }: { chapter: Chapter; t: number; place: object }) {
  const { CHAPTERS } = (await import('/src/story/index.ts' as string)) as typeof import('../src/story/index.ts');
  const clock: Clock = { time: 5, intro: 99, pointer: [0, 0], writing: { text: '', since: 99 } };
  const frame = CHAPTERS[chapter](t, place as never, clock);
  return (window as unknown as { draw(shot: Shot): number }).draw({ chapter, t, clock, frame });
}

const server = await serve();
for (const language of values.lang.split(','))
  for (const shape of values.shape.split(',') as Shape[]) {
    const sizes = new Set(chapters.map((chapter) => PLANS[chapter].size[shape].join('x')));
    for (const size of sizes) {
      const [width, height] = size.split('x').map(Number);
      const { page, close } = await openPage(`${server.origin}/tools/scene/index.html?lang=${language}`, {
        width,
        height,
      });
      await page.waitForFunction(() => document.title === 'ready', null, { timeout: 60_000 });
      for (const chapter of chapters.filter((name) => PLANS[name].size[shape].join('x') === size)) {
        const { at, free } = PLANS[chapter];
        const area = language === 'ar' ? mirrored(free[shape]) : free[shape];
        const t = Number(values.at ?? at);
        const error = await page.evaluate(take, { chapter, t, place: { width, height, free: area, language } });
        if (error) throw new Error(`WebGL error ${error} in ${chapter}`);
        const file = join(folder, `${chapter}-${shape}-${language}.webp`);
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
