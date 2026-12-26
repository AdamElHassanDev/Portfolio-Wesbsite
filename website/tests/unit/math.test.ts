import assert from 'node:assert/strict';
import { test } from 'node:test';
import { larger } from '../../src/world/math.ts';

test('the larger one of two numbers, wherever they are far enough apart', () => {
  assert.equal(larger(1, 2), 2);
  assert.equal(larger(30, 17), 30);
});

test('where one number overtakes the other, the larger one never changes its speed at once', () => {
  const step = 0.01;
  const way = Array.from({ length: 200 }, (_, i) => larger(1, i * step));
  const speeds = way.slice(1).map((now, i) => (now - way[i]) / step);
  for (const [i, now] of way.entries()) assert.ok(now >= Math.max(1, i * step) && now < Math.max(1, i * step) * 1.07);
  for (const [i, speed] of speeds.slice(1).entries()) assert.ok(Math.abs(speed - speeds[i]) < 0.05);
});
