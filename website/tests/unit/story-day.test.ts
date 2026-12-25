// The whole day is one movement of the camera. These tests let it play and look for a jump, a jolt or a cut.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { split } from '../../src/scripts/stage/day.ts';
import { LENGTH, momentAfter, secondOf } from '../../src/story/pace.ts';
import type { Place } from '../../src/story/place.ts';
import { transform } from '../../src/world/math.ts';
import type { Frame } from '../../src/world/render/frame.ts';
import { viewOf } from '../../src/world/render/renderer.ts';
import { NAMES, at, change, middle, seen } from './moving.ts';
import { PLACES, nameOf } from './solar-screens.ts';

/** A laptop, a tablet and a phone, each in three languages. */
const SCREENS = PLACES.filter(({ width }) => [1440, 768, 390].includes(width));
/** Seconds between two pictures of the walk. */
const STEP = 0.05;

/** Chapter and progress, for the messages. */
function nameAt(second: number) {
  const { chapter, t } = split(momentAfter(second), NAMES.length);
  return `${second.toFixed(2)} s, ${NAMES[chapter]} at ${t.toFixed(3)}`;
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
