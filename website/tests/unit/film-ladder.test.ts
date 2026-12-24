import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ladder } from '../../tools/films/ladder.ts';

const heights = (width: number, height: number) => ladder(width, height).map((size) => size.height);

test('the smallest size comes first and needs less than 200 kbit a second', () => {
  const limits = ladder(1920, 1080).map(({ limit }) => limit);
  assert.ok(limits[0] < 200);
  assert.deepEqual(
    limits,
    limits.toSorted((a, b) => a - b),
  );
});

test('a wide film gets the usual sizes', () => {
  assert.deepEqual(heights(1920, 1080), [240, 360, 540, 720, 1080]);
  assert.deepEqual(heights(3840, 2160), [240, 360, 540, 720, 1080]);
});

test('a film is never enlarged', () => {
  assert.deepEqual(heights(1280, 720), [240, 360, 540, 720]);
  assert.deepEqual(ladder(1080, 1350).at(-1), { width: 1080, height: 1350, crf: 20, limit: 2391 });
  assert.deepEqual(heights(320, 180), [180]);
});

test('an upright film keeps its shape and has as many dots as a wide one on every step', () => {
  for (const height of [1350, 1440, 1920]) {
    const sizes = ladder(1080, height);
    assert.equal(sizes.length, 5);
    for (const [i, size] of sizes.entries()) {
      const wide = ladder(1920, 1080)[i];
      const dots = (size.width * size.height) / Math.min(wide.width * wide.height, 1080 * height);
      assert.ok(Math.abs(dots - 1) < 0.01, `${size.width}x${size.height} has ${dots} times the dots`);
      assert.ok(Math.abs((size.width / size.height) * (height / 1080) - 1) < 0.005, `${size.width}x${size.height}`);
      assert.deepEqual([size.width % 2, size.height % 2], [0, 0]);
    }
  }
});
