// Our work fills every window with whole pictures. These tests ask for the windows that people really have: a laptop
// loses 100 to 200 points of its height to the bars of the browser, a phone up to 180.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import sharp from 'sharp';
import { SERVICES, type Service } from '../../src/content/business.ts';
import { FILMS } from '../../src/content/films.ts';
import { filmOf, hasWords, jobsOf, type Job } from '../../src/content/jobs.ts';
import { compose } from '../../src/scripts/work/compose.ts';

const ASSETS = join(import.meta.dirname, '../../src/assets');

async function shapesOf(job: Job) {
  const film = filmOf(job);
  const files = film
    ? Object.keys(FILMS[film]).map((shape) => `posters/${film}-${shape}-last.webp`)
    : [`jobs/${job}.webp`];
  return Promise.all(
    files.map(async (file) => {
      const { width, height } = await sharp(readFileSync(join(ASSETS, file))).metadata();
      return width / height;
    }),
  );
}

/** What the pictures get of a window: without the bars of the browser, the bars of the page and the control. */
const WINDOWS = {
  'a phone': [390, 596],
  'a phone with all bars of its browser': [390, 416],
  'a small phone': [360, 476],
  'a phone on its side': [844, 260],
  'an upright tablet': [768, 812],
  'a tablet on its side': [1024, 610],
  'a small laptop': [1366, 510],
  'a laptop': [1440, 630],
  'a large screen': [1920, 790],
  'a very wide screen': [3440, 1080],
};

/** A composition, with how much of every picture is seen in it, from side to side and from top to bottom. */
function fill(shapes: number[][], window: number, words?: boolean[]) {
  return compose(shapes, window, words).map(({ first, places }) =>
    places.map((place, i) => {
      const box = (window * place.width) / place.height;
      const parts = shapes[first + i].map((shape) => ({
        across: Math.min(1, box / shape),
        down: Math.min(1, shape / box),
      }));
      const [seen] = parts.sort((one, other) => other.across * other.down - one.across * one.down);
      return { at: first + i, place, ...seen };
    }),
  );
}

type Filled = ReturnType<typeof fill>[number][number];

/** Nobody has to guess a word: nothing is cut off at the sides, and on a phone it is as large as it can be. */
function expectReadable({ place, across, down }: Filled, window: number) {
  assert.ok(across > 1 - 1e-9, 'every line is there from its beginning to its end');
  if (window < 1.4) assert.equal(place.width, 1, 'it has the whole width');
  else assert.ok(down > 0.7, 'most of it is seen');
}

const PAGES: [string, Service | undefined][] = [['the home page', undefined], ...SERVICES.map((s) => [s, s] as never)];

for (const [page, service] of PAGES)
  for (const [name, window] of Object.entries(WINDOWS))
    test(`${page} fills ${name}`, async () => {
      const jobs = jobsOf(service);
      const shapes = await Promise.all(jobs.map(shapesOf));
      const shape = window[0] / window[1];
      const windows = fill(
        shapes,
        shape,
        jobs.map((job) => !!hasWords(job)),
      );
      assert.deepEqual(
        windows.flat().map(({ at }) => jobs[at]),
        jobs,
        'every work is there once, in its order',
      );
      for (const picture of windows.flat()) if (hasWords(jobs[picture.at])) expectReadable(picture, shape);
      for (const pictures of windows) {
        const area = pictures.reduce((sum, { place }) => sum + place.width * place.height, 0);
        assert.ok(Math.abs(area - 1) < 1e-9, 'nothing is empty and nothing lies over something else');
      }
    });

test('words can be read, whatever stands beside them', () => {
  const [film, app, photo] = [[16 / 9, 0.8], [9 / 16], [0.785]];
  for (const shapes of [
    [film, app],
    [app, photo, film],
    [photo, app, app, film],
  ])
    for (let window = 0.6; window < 2.6; window += 0.05) {
      const words = shapes.map((one) => one === app);
      const pictures = fill(shapes, window, words).flat();
      for (const picture of pictures.filter(({ at }) => words[at])) expectReadable(picture, window);
    }
});
