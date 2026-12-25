// What can be calculated about shapes that move, without a graphics card.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { add, len, lookAt, multiply, orthographic, random, sub, transform, type Vec } from '../../src/world/math.ts';
import { lampsAt, paint, shows } from '../../src/world/render/bodies.ts';
import { viewOf } from '../../src/world/render/renderer.ts';
import { JOINTS } from '../../src/world/render/shaders/bodies.ts';

const EYE: Vec = [25, 15, 33];
const VIEW = viewOf({ eye: EYE, target: [-8, 8.7, -6], fov: 33 }, 1.6);

/** Whether one point is on the screen. */
const isOn = (view: number[], point: Vec) => {
  const [x, y, z, w] = transform(view, point);
  return w > 0 && Math.max(Math.abs(x), Math.abs(y)) <= 1 && z >= -1;
};

test('a body is drawn as long as any part of it can be in the picture', () => {
  const r = random(5);
  const sun = multiply(orthographic(20, 1, 130), lookAt([40, 50, 20], [0, 0, 0]));
  for (const view of [VIEW, sun])
    for (let i = 0; i < 4000; i++) {
      const middle = [r.between(-60, 60), r.between(-10, 40), r.between(-60, 60)];
      const point = add(middle, [r.between(-1, 1), r.between(-1, 1), r.between(-1, 1)]);
      if (isOn(view, point)) assert.ok(shows(view, middle, len(sub(point, middle)) + 1e-6), `${middle}`);
    }
});

test('a body beside the picture or behind the camera costs nothing', () => {
  assert.ok(!shows(VIEW, add(EYE, [10, 2, 10]), 1), 'behind');
  assert.ok(!shows(VIEW, [60, 0, -30], 2), 'beside');
  assert.ok(shows(VIEW, [0, 3, 0], 1), 'in front');
});

test('the lamps at a point come from where they are, and fade with the square of the distance', () => {
  const lamps = [0, 5, 0, 7];
  const [near, far] = [1, 3].map((down) => lampsAt([0, 5 - down, 0], lamps));
  assert.deepEqual(near.slice(0, 3), [0, near[3], 0]);
  assert.ok(Math.abs(near[3] / far[3] - 9) < 1e-9);
  assert.deepEqual(lampsAt([1, 2, 3], []), [0, 0, 0, 0]);
});

test('surface and joint of a piece fit into one number of a shape', () => {
  for (const surface of ['matt', 'gloss', 'glass', 'lamp'] as const)
    assert.ok(paint('#ffffff', surface, JOINTS - 1).kind <= 127, surface);
});
