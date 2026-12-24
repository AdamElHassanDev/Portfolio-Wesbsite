import assert from 'node:assert/strict';
import { test } from 'node:test';
import { track } from '../../src/story/track.ts';

const points: [number, number][] = [
  [0, -14],
  [0.1, 1],
  [0.4, 33],
  [0.5, 33.5],
  [0.8, 30],
  [1, 30],
];
const way = track(points);

test('the way goes through every point and rests before the first and after the last', () => {
  for (const [at, value] of points) assert.ok(Math.abs(way(at) - value) < 1e-9);
  assert.equal(way(-1), -14);
  assert.equal(way(2), 30);
});

test('it never leaves the values of the two moments around it', () => {
  for (let i = 1; i < points.length; i++) {
    const [[from, a], [to, b]] = [points[i - 1], points[i]];
    for (let k = 0; k <= 50; k++) {
      const value = way(from + ((to - from) * k) / 50);
      assert.ok(value >= Math.min(a, b) - 1e-9 && value <= Math.max(a, b) + 1e-9, `${value} between ${a} and ${b}`);
    }
  }
});

test('it bends without a corner', () => {
  const step = 1e-5;
  for (const [at] of points.slice(1, -1)) {
    const [before, after] = [way(at) - way(at - step), way(at + step) - way(at)];
    assert.ok(Math.abs(before - after) / step < 0.5, `a corner at ${at}`);
  }
});
