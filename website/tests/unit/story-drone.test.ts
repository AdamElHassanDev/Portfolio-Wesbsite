import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CUTS, LENS, TALL_BELOW, droneView } from '../../src/story/drone.ts';
import type { Place } from '../../src/story/place.ts';
import { cross, dot, norm, sub, transform, type Vec } from '../../src/world/math.ts';
import { viewOf } from '../../src/world/render/renderer.ts';
import { PLACES, nameOf } from './screens.ts';

/** The free part of the screen in CSS pixels. */
function windowOf({ width, height, free: [left, bottom, right, top] }: Place) {
  const [x, y] = [((left + 1) / 2) * width, ((1 - top) / 2) * height];
  return { x, y, w: ((right - left) / 2) * width, h: ((top - bottom) / 2) * height };
}

/** Above a text the picture has the whole width of the screen. */
const isAbove = ({ free: [left, , right] }: Place) => right - left === 2;

/** Where the film of the drone would show a point if it lay in the free part with object-fit: cover, in CSS pixels. */
function inFilm(point: Vec, place: Place) {
  const { eye, target } = droneView(place);
  const ahead = norm(sub(target, eye));
  const right = norm(cross(ahead, [0, 1, 0]));
  const up = cross(right, ahead);
  const way = sub(point, eye);
  const px = LENS.x + (LENS.focal * dot(way, right)) / dot(way, ahead);
  const py = LENS.y - (LENS.focal * dot(way, up)) / dot(way, ahead);

  const { x, y, w, h } = windowOf(place);
  const [left, top, width, height] = isAbove(place) || w / h < TALL_BELOW ? CUTS.tall : CUTS.wide;
  const scale = isAbove(place) ? w / width : Math.max(w / width, h / height);
  return [x + (w - width * scale) / 2 + (px - left) * scale, y + (h - height * scale) / 2 + (py - top) * scale];
}

/** Corners of the panels and the foot of the chimney. */
const POINTS: Vec[] = [
  [-7, 8.6, -5.2],
  [0.2, 9.1, -3.4],
  [6.8, 8.2, 1.4],
  [-4.6, 6.1, 1.2],
];

test('the drawing shows the roof just as the drone did, on every screen', () => {
  for (const place of PLACES) {
    const view = viewOf(droneView(place), place.width / place.height);
    for (const point of POINTS) {
      const [x, y] = transform(view, point);
      const drawn = [((x + 1) / 2) * place.width, ((1 - y) / 2) * place.height];
      inFilm(point, place).forEach((filmed, k) =>
        assert.ok(Math.abs(drawn[k] - filmed) < 1e-6, `${nameOf(place)} ${point}: ${drawn} instead of ${filmed}`),
      );
    }
  }
});

test('the screens of the test need the whole picture of the drone and its middle', () => {
  const shapes = PLACES.filter((place) => !isAbove(place))
    .map(windowOf)
    .map(({ w, h }) => w / h < TALL_BELOW);
  assert.deepEqual(new Set(shapes), new Set([true, false]));
});

test('a free part as large as the film keeps the lens of the drone', () => {
  const { fov, shift } = droneView({ width: 2400, height: 1080, free: [-0.6, -1, 1, 1], language: 'en' });
  assert.ok(Math.abs(fov - 39.99) < 0.01);
  [-0.2, 0].forEach((side, i) => assert.ok(Math.abs(shift![i] - side) < 1e-12));
});

test('while a text below the picture goes and comes, the lens stays the same', () => {
  const phone = { width: 393, height: 471, language: 'en' } as const;
  const lenses = [-1, -0.6, -0.2, 0.2].map((bottom) => droneView({ ...phone, free: [-1, bottom, 1, 1] }).fov);
  assert.equal(new Set(lenses).size, 1);
});
