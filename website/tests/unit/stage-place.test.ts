import assert from 'node:assert/strict';
import { test } from 'node:test';
import { atLeast, beside, covers, freeOf, toArea, type Box } from '../../src/scripts/stage/place.ts';

const box = (left: number, top: number, right: number, bottom: number): Box => ({ left, top, right, bottom });

const DESKTOP = box(0, 0, 1440, 820);
const PHONE = box(0, 0, 390, 716);

test('a column at the side leaves the rest beside it', () => {
  assert.deepEqual(freeOf(DESKTOP, box(0, 0, 490, 820)), box(490, 0, 1440, 820));
  // In Arabic the column stands on the right.
  assert.deepEqual(freeOf(DESKTOP, box(950, 0, 1440, 820)), box(0, 0, 950, 820));
});

test('a sheet leaves the part above it', () => {
  assert.deepEqual(freeOf(PHONE, box(0, 362, 390, 716)), box(0, 0, 390, 362));
});

test('words that stand on the picture leave the larger side', () => {
  assert.deepEqual(freeOf(DESKTOP, box(60, 420, 520, 780)), box(520, 0, 1440, 820));
  assert.deepEqual(freeOf(DESKTOP, box(60, 620, 1300, 780)), box(0, 0, 1440, 620));
});

test('a box outside of the stage changes nothing', () => {
  assert.deepEqual(freeOf(PHONE, box(0, -64, 390, 0)), PHONE);
  assert.deepEqual(freeOf(PHONE, box(0, 900, 390, 1200)), PHONE);
});

test('text that needs nearly everything leaves a quarter to the picture', () => {
  assert.deepEqual(atLeast(box(0, 0, 390, 40), PHONE), box(0, 0, 390, 179));
  assert.deepEqual(atLeast(box(1300, 0, 1440, 820), DESKTOP), box(1080, 0, 1440, 820));
  assert.deepEqual(atLeast(box(0, 0, 100, 820), DESKTOP), box(0, 0, 360, 820));
  const enough = box(490, 0, 1440, 820);
  assert.deepEqual(atLeast(enough, DESKTOP), enough);
});

test('only a box over a whole side of the stage hides that side', () => {
  assert.deepEqual(beside(DESKTOP, box(0, 0, 490, 820)), box(490, 0, 1440, 820));
  assert.deepEqual(beside(PHONE, box(0, 362, 390, 716)), box(0, 0, 390, 362));
  assert.deepEqual(beside(DESKTOP, box(0, 0, 490, 819.4)), box(490, 0, 1440, 820), 'half a pixel is rounding');
  assert.equal(beside(DESKTOP, box(0, 0, 490, 760)), null, 'the picture goes on below the column');
  assert.equal(beside(DESKTOP, box(60, 420, 520, 780)), null);
  assert.equal(beside(PHONE, box(0, 900, 390, 1200)), null, 'it is not even there');
});

test('the measure of the story runs from -1 to 1 and upwards', () => {
  const stage = box(0, 100, 1000, 900);
  assert.deepEqual(toArea(stage, stage), [-1, -1, 1, 1]);
  assert.deepEqual(toArea(box(250, 100, 1000, 500), stage), [-0.5, 0, 1, 1]);
});

test('a film covers what can be seen when it is as large, give or take the rounding', () => {
  const seen = box(490, 0, 1440, 820);
  assert.equal(covers(box(490.4, 0, 1440, 819.6), seen), true);
  assert.equal(covers(box(520, 0, 1440, 820), seen), false);
});
