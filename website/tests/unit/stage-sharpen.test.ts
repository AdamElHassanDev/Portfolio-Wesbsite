import assert from 'node:assert/strict';
import { test } from 'node:test';
import { surfacesFor } from '../../src/scripts/stage/sharpen.ts';

const [LAPTOP, PHONE] = [1440 * 812, 390 * 700];
const GOOD = { saveData: false, effectiveType: '4g', downlink: 10 };

test('large screens get large pictures of the surfaces, phones small ones', () => {
  assert.equal(surfacesFor(LAPTOP, GOOD), 'large');
  assert.equal(surfacesFor(PHONE, GOOD), 'small');
});

test('a browser that says nothing about the line gets them too, and so does one that does not know it yet', () => {
  assert.equal(surfacesFor(LAPTOP), 'large');
  assert.equal(surfacesFor(LAPTOP, {}), 'large');
  // Chrome starts with the usual speed of 4G, 1.6, and changes it by up to a tenth against tracking.
  assert.equal(surfacesFor(LAPTOP, { ...GOOD, downlink: 1.45 }), 'large');
});

test('nobody gets them who saves data or has a slow line', () => {
  for (const area of [LAPTOP, PHONE]) {
    assert.equal(surfacesFor(area, { ...GOOD, saveData: true }), null);
    for (const effectiveType of ['slow-2g', '2g', '3g'])
      assert.equal(surfacesFor(area, { ...GOOD, effectiveType }), null);
    assert.equal(surfacesFor(area, { ...GOOD, downlink: 0.9 }), null);
  }
});
