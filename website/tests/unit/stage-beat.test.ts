import assert from 'node:assert/strict';
import { test } from 'node:test';
import { turnIn } from '../../src/scripts/stage/beat.ts';

/** What the first turns of real visits looked like, in milliseconds. */
const VISITS: [what: string, turn: number, gaps: number[]][] = [
  [
    'Chrome misses turns while it loads, but its gaps are exact',
    11.1,
    [55.6, 11.1, 22.2, 11.1, 33.3, 22.2, 22.2, 11.1, 44.4, 22.2, 33.3, 22.2, 11.1, 22.2, 33.4, 22.2, 22.2, 77.8, 22.2],
  ],
  [
    'WebKit tells when a page with little to do had its turn',
    16.7,
    [53, 26, 8, 16, 16, 16, 17, 14, 16, 16, 16, 16, 16, 16, 16, 16, 56, 32, 13, 12, 17, 16, 19, 14],
  ],
  [
    'WebKit on a busy device',
    16.7,
    [20, 4, 16, 20, 5, 19, 19, 21, 13, 59, 52, 34, 3, 19, 7, 16, 22, 22, 21, 4, 21, 7, 20, 19],
  ],
  [
    'Chrome stops for a long while, and the steps of its clock add up',
    16.7,
    [33.3, 16.6, 33.4, 33.3, 450, 33.3, 16.6, 33.4, 33.3, 16.6, 33.3, 33.4, 50, 33.3, 33.4, 33.3, 16.7, 33.3],
  ],
  ['a clock of whole milliseconds that ran twice', 16.7, [0, 1, 1, 17, 33, 17, 16, 17, 17, 16, 17, 17, 16, 17]],
  ['a phone that saves its battery', 33.3, [33, 34, 33, 33, 67, 33, 33, 34, 33, 33, 34, 33]],
  ['a quick screen', 8.3, [8.3, 8.4, 16.7, 8.3, 8.3, 25, 8.3, 8.4, 8.3, 8.3, 8.3, 16.6]],
];

for (const [what, turn, gaps] of VISITS)
  test(`the turn of the screen is found: ${what}`, () => {
    const found = turnIn(gaps);
    // Then a picture in time never counts as late, and one that has missed its turn always does.
    assert.ok(found > turn * 0.8 && found < turn * 1.3, `${found} instead of ${turn}`);
  });
