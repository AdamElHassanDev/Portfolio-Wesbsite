import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { test } from 'node:test';
import { FILMS } from '../../src/content/films.ts';
import { best } from '../../src/scripts/film/quality.ts';

/** Peaks as they come out of the ladder, in bytes a second. */
const WIDE = [
  { name: '240', width: 426, height: 240, peak: 24_000 },
  { name: '360', width: 640, height: 360, peak: 55_000 },
  { name: '540', width: 960, height: 540, peak: 110_000 },
  { name: '720', width: 1280, height: 720, peak: 230_000 },
  { name: '1080', width: 1920, height: 1080, peak: 440_000 },
];
const LAPTOP = { width: 950, height: 535 };
const FAST = 5_000_000;

test('a slow line gets the size it can carry without a stop', () => {
  assert.equal(best(WIDE, LAPTOP, 10_000).name, '240');
  assert.equal(best(WIDE, LAPTOP, 60_000).name, '240');
  assert.equal(best(WIDE, LAPTOP, 100_000).name, '360');
  assert.equal(best(WIDE, LAPTOP, 200_000).name, '540');
});

test('a fast line gets no more than the window can show', () => {
  assert.equal(best(WIDE, LAPTOP, FAST).name, '540');
  assert.equal(best(WIDE, { width: 1440, height: 810 }, FAST).name, '720');
  assert.equal(best(WIDE, { width: 3840, height: 2160 }, FAST).name, '1080');
});

test('the film covers a window of another shape, so the longer way counts', () => {
  assert.equal(best(WIDE, { width: 500, height: 700 }, FAST).name, '720');
});

test('a sharp screen gets a larger size, but only up to one and a half', () => {
  assert.equal(best(WIDE, LAPTOP, FAST, 1.5).name, '720');
  assert.equal(best(WIDE, LAPTOP, FAST, 3).name, '720');
});

test('every film in the list plays on a line of 60 kB a second and has its first and its last picture', () => {
  for (const [name, shapes] of Object.entries(FILMS))
    for (const [shape, { folder, qualities }] of Object.entries(shapes)) {
      assert.match(folder, new RegExp(`^${name}-${shape}-[0-9a-f]{8}$`));
      for (const picture of [`${name}-${shape}`, `${name}-${shape}-last`])
        assert.ok(existsSync(new URL(`../../src/assets/posters/${picture}.webp`, import.meta.url)), picture);
      // Where nothing fits, best() still answers with the smallest size.
      assert.ok(best(qualities, LAPTOP, 60_000).peak < 40_000, `${folder} is too large`);
    }
});
