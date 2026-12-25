import assert from 'node:assert/strict';
import { test } from 'node:test';
import { drive } from '../../src/world/life/road.ts';
import { roadside } from '../../src/world/scene/terrain.ts';

/** Half of the length and of the width of a car. */
const [LONG, WIDE] = [2.1, 0.8];

for (const way of [1, -1] as const) {
  const { long, at } = drive(way);
  const name = way > 0 ? 'to the north' : 'to the west';
  const moments = Array.from({ length: Math.floor(long * 10) }, (_, i) => i / 10);

  test(`a car ${name} stays on the road, with all four corners`, () => {
    for (const now of moments) {
      const { place, angle } = at(now);
      const [c, s] = [Math.cos(angle), Math.sin(angle)];
      for (const [x, z] of [
        [LONG, WIDE],
        [LONG, -WIDE],
        [-LONG, WIDE],
        [-LONG, -WIDE],
      ])
        assert.ok(roadside(place[0] + x * c + z * s, place[2] - x * s + z * c) < 0, `beside the road after ${now} s`);
    }
  });

  test(`a car ${name} drives like a car: no jumps, slowly around the corner, never faster than on a village road`, () => {
    let slowest = Infinity;
    for (const now of moments.slice(1)) {
      const [before, after] = [at(now - 0.1), at(now)];
      const speed = (after.metres - before.metres) / 0.1;
      const turned = Math.atan2(Math.sin(after.angle - before.angle), Math.cos(after.angle - before.angle));
      assert.ok(speed > 2.5 && speed < 9.6, `${speed} m/s after ${now} s`);
      assert.ok(Math.abs(turned) < 0.1, `it turns by ${turned} in a tenth of a second after ${now} s`);
      assert.ok(Math.abs(after.pitch - before.pitch) < 0.08, `it jumps after ${now} s`);
      slowest = Math.min(slowest, speed);
    }
    assert.ok(slowest < 5, 'it does not brake before the corner');
  });
}
