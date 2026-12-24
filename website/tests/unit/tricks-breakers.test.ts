import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CHAPTERS } from '../../src/story/index.ts';
import { lerp, type Vec } from '../../src/world/math.ts';
import type { Frame } from '../../src/world/render/frame.ts';
import { BOARD, WEST } from '../../src/world/scene/plan.ts';
import { BREAKERS } from '../../src/world/scene/switchboard.ts';
import { CLOCK, PLACES, nameOf } from './solar-screens.ts';
import { PHONE, Visitor } from './touching.ts';

const [MAIN, WORD, ROOMS, OUTSIDE] = [0, 1, 2, 3];
/** The camera is closest to the box here, and here the word can be read. */
const [CLOSE, READABLE] = [0.76, 0.55];
const middleOf = (i: number) => lerp(BREAKERS[i].room[0], BREAKERS[i].room[1], 0.5);
const BOX: Vec = [WEST, BOARD.y + BOARD.height / 2, BOARD.z];

const levers = ({ touched }: Frame) => touched?.levers?.map(Math.round);
const flip = (visitor: Visitor, i: number) =>
  visitor.tap(visitor.see('electrical', CLOSE), middleOf(i), `breaker ${i}`);
/** Every lamp of the house is on, and the net too. */
const evening = (visitor: Visitor) => visitor.see('networks', 0.5);
const EVENING = CHAPTERS.networks(0.5, PHONE, CLOCK);

test('close to the box a finger finds every breaker on every screen', () => {
  for (const place of PLACES)
    for (const i of BREAKERS.keys()) {
      const visitor = new Visitor(place);
      flip(visitor, i);
      visitor.wait(0.5);
      const down = BREAKERS.map((_, k) => (k === i ? 1 : 0));
      assert.deepEqual(levers(visitor.see('electrical', CLOSE)), down, `${i} on ${nameOf(place)}`);
    }
});

test('from far away on a phone the whole box is the main breaker', () => {
  for (const place of PLACES.filter(({ width }) => width < 400)) {
    const visitor = new Visitor(place);
    // In English and French the box comes back into the picture with the current.
    visitor.tap(visitor.see('electrical', READABLE), BOX, 'the box');
    visitor.wait(0.5);
    assert.deepEqual(levers(visitor.see('electrical', READABLE)), [1, 0, 0, 0]);
  }
});

test('nothing answers beside the box, behind the house, or where it is too small to be seen', () => {
  const visitor = new Visitor();
  assert.equal(visitor.find(visitor.see('electrical', CLOSE), [WEST, 5, 2]), null);
  for (const [chapter, t] of [
    ['open', 1],
    ['solar', 0.5],
    ['software', 0.6],
  ] as const) {
    // The windows of the block answer in the same place of the screen. They stand somewhere else.
    const found = visitor.find(visitor.see(chapter, t), BOX);
    found?.tap();
    visitor.wait(0.5);
    assert.equal(levers(visitor.see('electrical', CLOSE)), undefined, chapter);
  }
});

test('the main breaker takes everything', () => {
  const visitor = new Visitor();
  const before = visitor.see('electrical', CLOSE).flares;
  assert.ok(before.some(({ wired }) => wired === 'board') && before.some(({ wired }) => wired === 'word'));
  flip(visitor, MAIN);
  visitor.wait(0.5);
  const { board, cable, flares } = visitor.see('electrical', CLOSE);
  assert.deepEqual([board, cable!.current[1]], [0, 0]);
  for (const { wired, colour } of flares) if (wired) assert.ok(Math.max(...colour) < 1e-6, wired);
  assert.deepEqual(evening(visitor).lamps, [0, 0, 0, 0]);
  // The router has a small battery, as in every house here. The net stays.
  assert.deepEqual(evening(visitor).wave, EVENING.wave);
});

test('each of the others takes only what hangs on it', () => {
  const [living, upstairs, ground, garden] = EVENING.lamps;
  const current = EVENING.cable!.current[1];
  for (const [breaker, lamps, rest] of [
    [WORD, EVENING.lamps, 0],
    [ROOMS, [0, 0, 0, garden], current],
    [OUTSIDE, [living, upstairs, ground, 0], current],
  ] as const) {
    const visitor = new Visitor();
    flip(visitor, breaker);
    visitor.wait(0.5);
    const dark = evening(visitor);
    assert.deepEqual([dark.lamps, dark.cable!.current[1]], [lamps, rest]);
    assert.equal(dark.board, EVENING.board, 'the display hangs on the main breaker');
  }
});

test('switched on again, the lamps start one after the other and the current runs through the word once more', () => {
  const visitor = new Visitor();
  flip(visitor, MAIN);
  visitor.wait(1);
  flip(visitor, MAIN);
  visitor.wait(0.2);
  const { lamps, cable } = evening(visitor);
  assert.ok(lamps[0] > 0 && lamps[2] === 0, 'the living room is first');
  assert.ok(cable!.current[0] < 0.4, 'the current has just set off');
  const lit = (frame: Frame) => frame.dots.filter(({ wired }) => wired === 'word').map(({ colour }) => colour[0]);
  const wall = lit(CHAPTERS.electrical(READABLE, PHONE, CLOCK));
  assert.ok(wall.length > 0);
  const now = lit(visitor.see('electrical', READABLE));
  assert.ok(Math.max(...now) < Math.max(...wall) / 2, 'the lamps of the word wait for it');
  visitor.wait(3);
  assert.deepEqual(evening(visitor), EVENING, 'and then everything is as before');
});

test('the main breaker brings the others back too', () => {
  const visitor = new Visitor();
  const flipped = (i: number) => {
    flip(visitor, i);
    visitor.wait(1);
    return levers(visitor.see('electrical', CLOSE));
  };
  flipped(WORD);
  flipped(ROOMS);
  assert.deepEqual(flipped(MAIN), [1, 1, 1, 0]);
  assert.deepEqual(flipped(MAIN), [0, 0, 0, 0]);
});

test('when nobody switches it on again, somebody in the house does', () => {
  for (const i of BREAKERS.keys()) {
    const visitor = new Visitor();
    flip(visitor, i);
    visitor.wait(8);
    assert.notDeepEqual(evening(visitor), EVENING);
    visitor.wait(6);
    assert.deepEqual(evening(visitor), EVENING);
    assert.equal(visitor.tricks.isMoving, false);
  }
});

test('a picture that stands still is not drawn again and again while something is switched off', () => {
  const visitor = new Visitor();
  flip(visitor, MAIN);
  assert.equal(visitor.tricks.isMoving, true);
  visitor.wait(4);
  assert.equal(visitor.tricks.isMoving, false);
});
