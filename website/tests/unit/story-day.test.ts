// The whole day is one movement of the camera. These tests let it play and look for a jump, a jolt or a cut.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { split } from '../../src/scripts/stage/day.ts';
import { CHAPTERS } from '../../src/story/index.ts';
import { LENGTH, PACE, momentAfter, secondOf } from '../../src/story/pace.ts';
import type { Place } from '../../src/story/place.ts';
import { dot, sub, transform, type Vec } from '../../src/world/math.ts';
import type { Frame } from '../../src/world/render/frame.ts';
import { viewOf } from '../../src/world/render/renderer.ts';
import { ROOF, SOUTH, TERRACE, WEST } from '../../src/world/scene/plan.ts';
import { CLOCK, PLACES, nameOf } from './solar-screens.ts';

const NAMES = Object.keys(PACE) as (keyof typeof PACE)[];
/** A laptop, a tablet and a phone, each in three languages. */
const SCREENS = PLACES.filter(({ width }) => [1440, 768, 390].includes(width));
/** Seconds between two pictures of the walk. */
const STEP = 0.05;

/** The picture of a second, just as the page shows it. */
function at(second: number, place: Place): Frame {
  const { chapter, t } = split(momentAfter(second), NAMES.length);
  const name = NAMES[chapter];
  return name === 'contact' ? CHAPTERS.software(1 + t, place, CLOCK) : CHAPTERS[name](t, place, CLOCK);
}

/** Chapter and progress, for the messages. */
function nameAt(second: number) {
  const { chapter, t } = split(momentAfter(second), NAMES.length);
  return `${second.toFixed(2)} s, ${NAMES[chapter]} at ${t.toFixed(3)}`;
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

/** For every point its place on the screen, or how that changes. Null when the point is not in the picture. */
type Arrows = ([right: number, up: number] | null)[];

/** Where the points stand, in heights of the part without text. */
function seen(frame: Frame, { width, height, free: [, bottom, , top] }: Place): Arrows {
  const view = viewOf(frame, width / height);
  const ahead = sub(frame.target, frame.eye);
  return POINTS.map((point) => {
    if (dot(sub(point, frame.eye), ahead) <= 0) return null;
    const [x, y] = transform(view, point);
    return Math.max(Math.abs(x), Math.abs(y)) > 1 ? null : [(x * width) / height / (top - bottom), y / (top - bottom)];
  });
}

/** From the places of two pictures to the speed, and from two speeds to the change between them. */
const change = (a: Arrows, b: Arrows, seconds = 1): Arrows =>
  a.map((from, i) => {
    const to = b[i];
    return from && to && [(to[0] - from[0]) / seconds, (to[1] - from[1]) / seconds];
  });

/** The middle one of the lengths. Single points close to the camera may move much faster. */
function middle(arrows: Arrows) {
  const lengths = arrows.flatMap((arrow) => (arrow ? [Math.hypot(...arrow)] : [])).sort((a, b) => a - b);
  assert.ok(lengths.length > 5, 'too few of the points are in the picture');
  return lengths[lengths.length >> 1];
}

test('nothing in the picture jumps or starts with a jolt, from the first second of the day to the last', () => {
  for (const place of SCREENS) {
    const first = seen(at(0, place), place);
    let [last, speed] = [first, change(first, first)];
    for (let second = STEP; second <= LENGTH; second += STEP) {
      const now = seen(at(second, place), place);
      const next = change(last, now, STEP);
      const [fast, jolt] = [middle(next), middle(change(speed, next))];
      const message = `${nameOf(place)}, ${nameAt(second)}`;
      assert.ok(fast < 1.2, `${message}: ${fast.toFixed(2)} heights a second are a jump`);
      assert.ok(jolt < 0.12, `${message}: the speed changes by ${jolt.toFixed(2)} at once`);
      [last, speed] = [now, next];
    }
  }
});

test('lens and light change softly all day', () => {
  for (const place of SCREENS) {
    let last = at(0, place);
    for (let second = STEP; second <= LENGTH; second += STEP) {
      const now = at(second, place);
      const changes: [what: string, change: number, limit: number][] = [
        ['the lens', now.fov - last.fov, 1.5],
        ['the sun', now.sun.height - last.sun.height, 1.2],
        ['the exposure', (now.exposure ?? 1) - (last.exposure ?? 1), 0.04],
        ['the stars', now.stars - last.stars, 0.1],
      ];
      for (const [what, change, limit] of changes)
        assert.ok(Math.abs(change) < limit, `${nameOf(place)}, ${nameAt(second)}: ${what} jumps by ${change}`);
      last = now;
    }
  }
});

/** The second at which every chapter but the first one begins. */
const BORDERS = NAMES.slice(1).map((name, i) => [name, secondOf(i + 1)] as const);

test('the camera passes every border of the chapters without a stop, equally fast on both sides', () => {
  const short = 0.01;
  for (const place of SCREENS)
    for (const [name, second] of BORDERS) {
      const [a, b, c] = [-short, 0, short].map((away) => seen(at(second + away, place), place));
      const [before, after] = [change(a, b, short), change(b, c, short)];
      const message = `${nameOf(place)}, where ${name} begins`;
      assert.ok(middle(change(before, after)) < 0.03, `${message}: ${middle(before)} and then ${middle(after)}`);
      if (name !== 'contact') assert.ok(middle(after) > 0.02, `${message}: it stands still`);
    }
});

/** What stands in the picture besides the house and the land. The sign and the shadow of the solar letters are not in this list: at night nobody sees them. */
function things(frame: Frame, { width, height }: Place) {
  const view = viewOf(frame, width / height);
  const inside = ({ matrix }: Frame['dots'][number]) => {
    const [x, y] = transform(view, [matrix[12], matrix[13], matrix[14]]);
    return Math.max(Math.abs(x), Math.abs(y)) < 1;
  };
  return { cable: Boolean(frame.cable), block: frame.block ?? null, dots: frame.dots.filter(inside).length };
}

test('nothing comes or goes at a border', () => {
  for (const place of SCREENS)
    for (const [name, second] of BORDERS) {
      const [before, after] = [-1e-6, 1e-6].map((away) => things(at(second + away, place), place));
      assert.deepEqual(after, before, `${nameOf(place)}, where ${name} begins`);
    }
});
