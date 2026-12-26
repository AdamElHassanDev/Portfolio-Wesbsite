// How fast the picture moves, measured with points on the house and on the land around it.
import assert from 'node:assert/strict';
import { split } from '../../src/scripts/stage/day.ts';
import { CHAPTERS } from '../../src/story/index.ts';
import { PACE, momentAfter } from '../../src/story/pace.ts';
import type { Clock, Place } from '../../src/story/place.ts';
import { dot, sub, transform, type Vec } from '../../src/world/math.ts';
import type { Frame } from '../../src/world/render/frame.ts';
import { viewOf } from '../../src/world/render/renderer.ts';
import { ROOF, SOUTH, TERRACE, WEST } from '../../src/world/scene/plan.ts';
import { CLOCK } from './screens.ts';

export const NAMES = Object.keys(PACE) as (keyof typeof PACE)[];

/** The picture of a second of the day, just as the page shows it. */
export function at(second: number, place: Place, clock: Clock = CLOCK): Frame {
  const { chapter, t } = split(momentAfter(second), NAMES.length);
  const name = NAMES[chapter];
  return name === 'contact' ? CHAPTERS.software(1 + t, place, clock) : CHAPTERS[name](t, place, clock);
}

/** Points on the floors of the house and on the land around it, on the west wall and on the front of the apartment block. */
const POINTS: Vec[] = [
  ...[-30, -20, -14, -8, -4, 0, 4, 7.2, 14, 25].flatMap((x) =>
    [-60, -30, -14, -8, -2, 3, 7, 11, 18, 30].map((z): Vec => {
      const inside = x >= WEST && x < 8 && z >= -8 && z <= SOUTH;
      return [x, inside ? (z < 3 ? ROOF : TERRACE) : -1, z];
    }),
  ),
  ...[0.5, 1.6, 3, 5].flatMap((y) => [-7, -4, -1, 2, 5, 8, 9.5].map((z): Vec => [WEST, y, z])),
  ...[-10, 10, 34, 58, 78].flatMap((x) => [5, 30, 60].map((y): Vec => [x, y, -200])),
];

/** Many more of them on the roof, the terrace and the panels. Close to them a phone shows hardly anything else. */
export const CLOSE: Vec[] = [
  ...POINTS,
  ...[-7, -5, -3, -1, 1, 3, 5, 7].flatMap((x) => [
    ...[-6, -4, -2, 0].map((z): Vec => [x, 8.8, z]),
    ...[-7, -5, -3, -1, 1].map((z): Vec => [x, ROOF, z]),
    ...[3.5, 5, 6.5, 8, 9.5].map((z): Vec => [x, TERRACE, z]),
  ]),
];

/** For every point its place on the screen, or how that changes. Null when the point is not in the picture. */
export type Arrows = ([right: number, up: number] | null)[];

/** Where the points stand, in heights of the part without text. */
export function seen(frame: Frame, { width, height, free: [, bottom, , top] }: Place, points = POINTS): Arrows {
  const view = viewOf(frame, width / height);
  const ahead = sub(frame.target, frame.eye);
  return points.map((point) => {
    if (dot(sub(point, frame.eye), ahead) <= 0) return null;
    const [x, y] = transform(view, point);
    return Math.max(Math.abs(x), Math.abs(y)) > 1 ? null : [(x * width) / height / (top - bottom), y / (top - bottom)];
  });
}

/** From the places of two pictures to the speed, and from two speeds to the change between them. */
export const change = (a: Arrows, b: Arrows, seconds = 1): Arrows =>
  a.map((from, i) => {
    const to = b[i];
    return from && to && [(to[0] - from[0]) / seconds, (to[1] - from[1]) / seconds];
  });

/** The middle one of the lengths. Single points close to the camera may move much faster. */
export function middle(arrows: Arrows) {
  const lengths = arrows.flatMap((arrow) => (arrow ? [Math.hypot(...arrow)] : [])).sort((a, b) => a - b);
  assert.ok(lengths.length > 5, 'too few of the points are in the picture');
  return lengths[lengths.length >> 1];
}
