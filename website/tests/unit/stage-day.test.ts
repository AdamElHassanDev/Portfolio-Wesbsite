import assert from 'node:assert/strict';
import { test } from 'node:test';
import { follow, heightOf, isJump, momentAt, shareOf, split } from '../../src/scripts/stage/day.ts';

/** Three chapters of different length, and the end. */
const TOPS = [64, 1064, 4064, 5064];

test('a chapter begins when its upper edge reaches the stage', () => {
  assert.equal(momentAt(64, TOPS), 0);
  assert.equal(momentAt(564, TOPS), 0.5);
  assert.equal(momentAt(1064, TOPS), 1);
  assert.equal(momentAt(1062.9, TOPS) < 1, true);
  assert.equal(momentAt(2564, TOPS), 1.5);
});

test('a page that stands a fraction of a pixel before a chapter shows that chapter', () => {
  assert.equal(momentAt(1063.4, TOPS), 1);
  assert.equal(momentAt(4063.6, TOPS), 2);
});

test('pulling the page past its ends changes nothing', () => {
  assert.equal(momentAt(-300, TOPS), 0);
  assert.equal(momentAt(9000, TOPS), 3);
});

test('heights and moments are the inverse of each other', () => {
  for (const moment of [0, 0.25, 1, 1.4, 2, 2.99, 3])
    assert.ok(Math.abs(momentAt(heightOf(moment, TOPS), TOPS) - moment) < 1e-9);
});

test('an empty page does not divide by zero', () => {
  assert.equal(momentAt(0, [0, 0, 0]), 1);
});

test('the end belongs to the last chapter', () => {
  assert.deepEqual(split(1.25, 3), { chapter: 1, t: 0.25 });
  assert.deepEqual(split(3, 3), { chapter: 2, t: 1 });
  assert.deepEqual(split(-1, 3), { chapter: 0, t: 0 });
});

/** Follows a goal for a time at a given number of pictures a second. */
function run(rate: number, seconds: number, from = 0, goal = 0.1) {
  let shown = from;
  for (let i = 0; i < Math.round(rate * seconds); i++) shown = follow(shown, goal, 1 / rate);
  return shown;
}

test('smoothing is the same at every frame rate', () => {
  const [slow, fast] = [run(30, 0.1), run(120, 0.1)];
  assert.ok(Math.abs(slow - fast) < 1e-6, `${slow} and ${fast}`);
});

test('smoothing ends exactly on the goal, and soon', () => {
  assert.equal(run(60, 0.6), 0.1);
  assert.equal(run(60, 0.6, 5, 4.9), 4.9);
});

test('smoothing never overshoots, even after a long pause', () => {
  assert.equal(follow(0, 0.5, 10), 0.5);
  assert.ok(follow(0, 0.5, 0.016) < 0.5);
  assert.equal(follow(0.5, 0.5, 0), 0.5);
});

test('only more than a chapter is a jump', () => {
  assert.equal(isJump(1, 1.9), false);
  assert.equal(isJump(1, 2.2), true);
  assert.equal(isJump(4, 0), true);
});

test('the dot stands on a stop at its moment, and between two of them on its way', () => {
  const stops = [0, 1.44, 2.5, 4];
  stops.forEach((stop, i) => assert.ok(Math.abs(shareOf(stop, stops) - i / 3) < 1e-12));
  assert.ok(Math.abs(shareOf(1.97, stops) - 0.5) < 1e-12);
  assert.equal(shareOf(-1, stops), 0);
  assert.equal(shareOf(9, stops), 1);
});
