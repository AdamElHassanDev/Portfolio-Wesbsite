import assert from 'node:assert/strict';
import { test } from 'node:test';
import { covers, freeOf, toArea, type Box } from '../../src/scripts/stage/place.ts';

const box = (left: number, top: number, right: number, bottom: number): Box => ({ left, top, right, bottom });

test('a column at the side leaves the rest beside it', () => {
  const stage = box(0, 88, 1440, 900);
  assert.deepEqual(freeOf(stage, [box(0, 88, 490, 900)]), box(490, 88, 1440, 900));
  // In Arabic the column stands on the right.
  assert.deepEqual(freeOf(stage, [box(950, 88, 1440, 900)]), box(0, 88, 950, 900));
});

test('a sheet and the bar below it leave the part above', () => {
  const stage = box(0, 64, 390, 844);
  const [sheet, bar] = [box(0, 426, 390, 780), box(0, 780, 390, 844)];
  assert.deepEqual(freeOf(stage, [bar, sheet]), box(0, 64, 390, 426));
});

test('a header over the stage takes only its own height', () => {
  assert.deepEqual(freeOf(box(0, 0, 1000, 800), [box(0, 0, 1000, 80)]), box(0, 80, 1000, 800));
});

test('text that stands on the picture leaves the larger side', () => {
  const stage = box(0, 80, 1600, 900);
  assert.deepEqual(freeOf(stage, [box(60, 500, 620, 860)]), box(620, 80, 1600, 900));
  assert.deepEqual(freeOf(stage, [box(60, 700, 1500, 860)]), box(0, 80, 1600, 700));
});

test('boxes outside of the stage change nothing', () => {
  const stage = box(0, 64, 390, 844);
  assert.deepEqual(freeOf(stage, [box(0, 0, 390, 64), box(0, 900, 390, 1200)]), stage);
});

test('the measure of the story runs from -1 to 1 and upwards', () => {
  const stage = box(0, 100, 1000, 900);
  assert.deepEqual(toArea(stage, stage), [-1, -1, 1, 1]);
  assert.deepEqual(toArea(box(250, 100, 1000, 500), stage), [-0.5, 0, 1, 1]);
});

test('a film covers the free part when it is as large, give or take the rounding', () => {
  const free = box(490, 88, 1440, 900);
  assert.equal(covers(box(490.4, 88, 1440, 899.6), free), true);
  assert.equal(covers(box(520, 88, 1440, 900), free), false);
});
