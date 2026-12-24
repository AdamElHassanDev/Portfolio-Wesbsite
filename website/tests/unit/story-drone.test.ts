import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ROOF_FILM, droneView } from '../../src/story/drone.ts';
import type { Place } from '../../src/story/place.ts';
import { add, cross, dot, norm, sub, transform, type Vec } from '../../src/world/math.ts';
import { viewOf } from '../../src/world/render/renderer.ts';
import { PLACES, nameOf } from './solar-screens.ts';

/** Where a point of the scene appears on the screen when the film is shown with object-fit: cover, from -1 to 1. */
function inFilm(point: Vec, place: Place) {
  const { eye, target } = droneView(place);
  const ahead = norm(sub(target, eye));
  const right = norm(cross(ahead, [0, 1, 0]));
  const up = cross(right, ahead);
  const way = sub(point, eye);
  const [x, y] = [right, up].map((side) => (ROOF_FILM.focal * dot(way, side)) / dot(way, ahead));

  const [left, bottom, end, top] = place.free;
  const [width, height] = [((end - left) / 2) * place.width, ((top - bottom) / 2) * place.height];
  const scale = Math.max(width / ROOF_FILM.width, height / ROOF_FILM.height);
  return [(left + end) / 2 + (2 * x * scale) / place.width, (bottom + top) / 2 + (2 * y * scale) / place.height];
}

/** Corners of the panels and the foot of the chimney. */
const POINTS: Vec[] = [
  [-7, 8.6, -5.2],
  [0.2, 9.1, -3.4],
  [6.8, 8.2, 1.4],
  [-4.6, 6.1, 1.2],
];

test('the drawing lies exactly under the film on every screen', () => {
  for (const place of PLACES) {
    const view = viewOf(droneView(place), place.width / place.height);
    for (const point of POINTS) {
      const [drawn, filmed] = [transform(view, point), inFilm(point, place)];
      for (const k of [0, 1]) assert.ok(Math.abs(drawn[k] - filmed[k]) < 1e-9, `${nameOf(place)} ${point}`);
    }
  }
});

test('a film that fills the whole screen keeps the lens of the drone', () => {
  const { fov, shift } = droneView({ width: 1920, height: 1080, free: [-1, -1, 1, 1], language: 'en' });
  assert.ok(Math.abs(fov - 39.99) < 0.01);
  assert.deepEqual(add(shift ?? [], [0, 0, 0]).slice(0, 2), [0, 0]);
});
