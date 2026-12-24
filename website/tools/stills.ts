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
import type { Area, CHAPTERS, Clock, Place } from '../src/story/index.ts';
import { openPage } from './lib/browser.ts';
import { ROOT, serve } from './lib/server.ts';
import type { Shot } from './scene/viewer.ts';

type Chapter = keyof typeof CHAPTERS;
/** The opening has two: the lit sign at night, and the sunset with which its film begins. */
type Name = Chapter | 'sunset';
type Shape = 'wide' | 'tall';

interface Plan {
  /** The moment, as progress of the chapter from 0 to 1. */
  at: number;
  size: Record<Shape, [width: number, height: number]>;
  /** Where the word stands. The page cuts off what lies outside when its window has another shape. */
  free: Record<Shape, Area>;
  /** Width of the window that the picture shall match, in pixels of the page. The scene makes room for words of that size. */
  window?: Record<Shape, number>;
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
/*
 * The living scene goes on from these two pictures, so they are what it draws in a common window of a laptop and of a
 * phone. On wide screens the scene keeps its size and shows more to the sides: so the picture is as wide as the widest of
 * them. The tall one is as slim as the slimmest phone. The words of the page stand on it, below the sign.
 */
const OPENING: Plan = {
  at: 0,
  size: { wide: [2400, 1090], tall: [1440, 2560] },
  free: { wide: [-1, -1, 1, 1], tall: [-1, 0.2, 1, 1] },
  window: { wide: 1536, tall: 390 },
};
const PLANS: Record<Name, Plan> = {
  open: OPENING,
  sunset: OPENING,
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
const names = (positionals.length ? positionals : Object.keys(PLANS)) as Name[];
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
    const sizes = new Set(names.map((name) => PLANS[name].size[shape].join('x')));
    for (const size of sizes) {
      const [width, height] = size.split('x').map(Number);
      const { page, close } = await openPage(`${server.origin}/tools/scene/index.html?lang=${language}&${VIEW}`, {
        width,
        height,
      });
      await page.waitForFunction(() => document.title === 'ready', null, { timeout: 60_000 });
      for (const name of names.filter((one) => PLANS[one].size[shape].join('x') === size)) {
        const { at, free, window } = PLANS[name];
        const scale = window ? window[shape] / width : 1;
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
