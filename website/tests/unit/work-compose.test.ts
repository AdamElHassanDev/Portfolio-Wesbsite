// Our work fills every window with whole pictures. These tests ask for the windows that people really have: a laptop
// loses 100 to 200 points of its height to the bars of the browser, a phone up to 180.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import sharp from 'sharp';
import { SERVICES, type Service } from '../../src/content/business.ts';
import { FILMS } from '../../src/content/films.ts';
import { filmOf, jobsOf, type Job } from '../../src/content/jobs.ts';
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

/** A composition, with what every picture loses in it. */
async function fill(jobs: Job[], [width, height]: number[]) {
  const shapes = await Promise.all(jobs.map(shapesOf));
  return compose(shapes, width / height).map(({ first, places }) =>
    places.map((place, i) => {
      const box = (place.width * width) / (place.height * height);
      const kept = shapes[first + i].map((shape) => Math.min(shape / box, box / shape));
      return { job: jobs[first + i], place, lost: 1 - Math.max(...kept) };
    }),
  );
}

const PAGES: [string, Service | undefined][] = [['the home page', undefined], ...SERVICES.map((s) => [s, s] as never)];

for (const [page, service] of PAGES)
  for (const [name, window] of Object.entries(WINDOWS))
    test(`${page} fills ${name}`, async () => {
      const jobs = jobsOf(service);
      const windows = await fill(jobs, window);
      assert.deepEqual(
        windows.flat().map(({ job }) => job),
        jobs,
        'every work is there once, in its order',
      );
      for (const pictures of windows) {
        const area = pictures.reduce((sum, { place }) => sum + place.width * place.height, 0);
        assert.ok(Math.abs(area - 1) < 1e-9, 'nothing is empty and nothing lies over something else');
      }
    });
