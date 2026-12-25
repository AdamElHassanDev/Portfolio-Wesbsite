import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { LENGTH, LENGTHS, PACE, momentAfter, secondOf } from '../../src/story/pace.ts';
import { READABLE } from '../../src/story/readable.ts';

const chapters = Object.entries(PACE);
/** The second at which every chapter begins. */
const starts = chapters.map((_, i) => chapters.slice(0, i).reduce((sum, [, points]) => sum + points.at(-1)![1], 0));

/** Moments a second, seen over a hundredth of a second to one side. */
const speed = (second: number, side: 1 | -1) =>
  ((momentAfter(second + side * 0.01) - momentAfter(second)) / 0.01) * side;

test('every chapter has its points in order, from its beginning to its end', () => {
  for (const [name, points] of chapters) {
    assert.deepEqual(points[0], [0, 0], name);
    assert.equal(points.at(-1)![0], 1, name);
    for (const [i, [progress, second]] of points.slice(1).entries())
      assert.ok(progress > points[i][0] && second > points[i][1], `${name} goes back at ${progress}`);
  }
});

test('the day goes always forward, from its first moment to its last', () => {
  assert.equal(momentAfter(0), 0);
  assert.equal(momentAfter(LENGTH), chapters.length);
  let before = 0;
  for (let second = 0.05; second < LENGTH; second += 0.05) {
    const now = momentAfter(second);
    assert.ok(now > before, `it stands still at ${second.toFixed(2)}`);
    before = now;
  }
});

test('it comes through its points at their seconds', () => {
  for (const [i, [name, points]] of chapters.entries())
    for (const [progress, second] of points)
      assert.ok(Math.abs(momentAfter(starts[i] + second) - i - progress) < 1e-9, `${name} at ${progress}`);
});

test('a chapter passes its borders with the speed of its outer points, without a stop', () => {
  for (const [i, [name, points]] of chapters.slice(0, -1).entries()) {
    const slope = ([[a, from], [b, to]]: [number, number][]) => (b - a) / (to - from);
    const [first, last] = [slope(points.slice(0, 2)), slope(points.slice(-2))];
    assert.ok(Math.abs(speed(starts[i], 1) / first - 1) < 0.02, `${name} at its beginning`);
    assert.ok(Math.abs(speed(starts[i + 1], -1) / last - 1) < 0.02, `${name} at its end`);
  }
});

test('inside a chapter the speed never jumps', () => {
  for (const [i, [name, points]] of chapters.entries())
    for (const [progress, second] of points.slice(1, -1)) {
      const [before, after] = [speed(starts[i] + second, -1), speed(starts[i] + second, 1)];
      assert.ok(Math.abs(after / before - 1) < 0.02, `${name} at ${progress}`);
    }
});

test('the last picture comes to rest', () => {
  assert.ok(speed(LENGTH, -1) < 0.01);
  assert.ok(speed(LENGTH - 1, 1) > 0.03);
});

test('a moment and its second belong together, also at the borders', () => {
  for (let moment = 0; moment <= chapters.length; moment += 0.125)
    assert.ok(Math.abs(momentAfter(secondOf(moment)) - moment) < 1e-6, `${moment}`);
  assert.ok(secondOf(0) < 1e-6);
  assert.ok(Math.abs(secondOf(chapters.length) - LENGTH) < 1e-3);
});

test('outside of the day there is nothing', () => {
  assert.equal(momentAfter(-3), 0);
  assert.equal(momentAfter(LENGTH + 5), chapters.length);
});

test('a chapter leaves time to read its text once', () => {
  // The words of a panel need about ten seconds, and they stand still until the next panel comes.
  for (const name of Object.keys(READABLE).filter((name) => name !== 'open') as (keyof typeof PACE)[])
    assert.ok(PACE[name].at(-1)![1] >= 11, name);
});

test('every chapter has as much of the line as of the day', () => {
  const styles = readFileSync(new URL('../../src/styles/story.css', import.meta.url), 'utf8');
  const parts = /--parts: (.*);/.exec(styles)![1];
  assert.equal(parts, LENGTHS.map((length) => `minmax(0, ${length}fr)`).join(' '));
});
