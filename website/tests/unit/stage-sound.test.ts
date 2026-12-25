import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ears } from '../../src/scripts/stage/ears.ts';
import { airAt, between, DAY, FILM } from '../../src/scripts/stage/moments.ts';
import { EVENING } from '../../src/story/evening.ts';
import { LENGTHS } from '../../src/story/pace.ts';
import type { Frame } from '../../src/world/render/frame.ts';
import type { Shape } from '../../src/world/render/shapes.ts';

test('every sound has its moment in the film or in the day, one after the other', () => {
  for (const [table, end] of [
    [FILM, EVENING.end],
    [DAY, LENGTHS.length],
  ] as const) {
    const times = table.map(([at]) => at);
    assert.deepEqual(
      times,
      [...times].sort((a, b) => a - b),
    );
    assert.ok(times.every((at) => at > 0 && at < end));
  }
});

test('whoever watches the day hears each of them once', () => {
  let [from, heard] = [0, 0];
  for (let to = 0.004; to < LENGTHS.length; to += 0.004) {
    heard += between(DAY, from, to, 0.05).length;
    from = to;
  }
  assert.equal(heard, DAY.length);
});

test('backwards, and where the day leaves something out, nothing is heard', () => {
  assert.deepEqual(between(DAY, 2.47, 2.45, 0.05), []);
  assert.deepEqual(between(DAY, 1, 4, 0.05), []);
});

test('birds by day, crickets in the evening', () => {
  assert.deepEqual([0, 1.5, 2.4, 2.9, 4.2].map(airAt), ['night', 'day', 'day', 'night', 'night']);
});

test('whoever is near is louder, and is heard from its own side', () => {
  const body = (voice: 'hen' | 'dog', x: number, z: number) => ({
    model: { make: () => ({}) as Shape, reach: 1, voice },
    joints: [[1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, 0, z, 1]],
  });
  const bodies = [body('hen', 30, -40), body('hen', 3, -4), body('dog', -6, -8)];
  const { hen, dog, car } = ears({ eye: [0, 0, 0], target: [0, 0, -1], bodies } as unknown as Frame);
  assert.ok(hen && dog && !car);
  assert.ok(hen.near > 0.8 && hen.side > 0 && dog.side < 0);
});
