import assert from 'node:assert/strict';
import { test } from 'node:test';
import { speedOf, surfacesFor } from '../../src/scripts/stage/sharpen.ts';

const [LAPTOP, PHONE] = [1440 * 812, 390 * 700];
const GOOD = { saveData: false, effectiveType: '4g', downlink: 10 };

test('large screens get large pictures of the surfaces, phones small ones', () => {
  assert.equal(surfacesFor(LAPTOP, GOOD), 'large');
  assert.equal(surfacesFor(PHONE, GOOD), 'small');
});

test('a browser that says nothing about the line gets them too, and so does one that does not know it yet', () => {
  assert.equal(surfacesFor(LAPTOP), 'large');
  assert.equal(surfacesFor(LAPTOP, {}), 'large');
  // Chrome starts with 1.456 on a cable and with more on every other line, and changes it by up to a tenth against tracking.
  assert.equal(surfacesFor(LAPTOP, { ...GOOD, downlink: 1.3 }), 'large');
});

test('nobody gets them who saves data or has a slow line', () => {
  for (const area of [LAPTOP, PHONE]) {
    assert.equal(surfacesFor(area, { ...GOOD, saveData: true }), null);
    for (const effectiveType of ['slow-2g', '2g', '3g'])
      assert.equal(surfacesFor(area, { ...GOOD, effectiveType }), null);
    assert.equal(surfacesFor(area, { ...GOOD, downlink: 0.9 }), null);
    assert.equal(surfacesFor(area, GOOD, 0.8), null, 'the files of the page have shown it');
    assert.equal(surfacesFor(area, {}, 0.8), null, 'also when the browser says nothing');
  }
});

test('the files of a page tell how quick the line is', () => {
  const file = (transferSize: number, responseStart: number, responseEnd: number) => ({
    transferSize,
    responseStart,
    responseEnd,
  });
  const picture = file(41_430, 1870, 2308);
  assert.equal(speedOf([picture]).toFixed(2), '0.76', 'the first picture on a line of 100 kB a second');
  assert.equal(speedOf([picture, file(65_000, 0, 130)]), 4, 'files that come at the same time share the line');
  assert.equal(speedOf([file(900, 0, 100), file(0, 5, 6)]), Infinity, 'small ones and those from before say nothing');
});
