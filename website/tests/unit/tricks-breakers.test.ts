import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CHAPTERS } from '../../src/story/index.ts';
import type { Place } from '../../src/story/place.ts';
import { Tricks } from '../../src/tricks/index.ts';
import { lerp, transform, type Vec } from '../../src/world/math.ts';
import type { Frame } from '../../src/world/render/frame.ts';
import { viewOf } from '../../src/world/render/renderer.ts';
import { BOARD, WEST } from '../../src/world/scene/plan.ts';
import { BREAKERS } from '../../src/world/scene/switchboard.ts';
import { CLOCK, PLACES, nameOf } from './solar-screens.ts';

const FINGER = 22;
const [MAIN, WORD, ROOMS, OUTSIDE] = [0, 1, 2, 3];
/** The camera is closest to the box here, and here the word can be read. */
const [CLOSE, READABLE] = [0.76, 0.55];
const DARK = [0, 0, 0, 0];

const sizeOf = ({ width, height }: Place): [number, number] => [width, height];
const middleOf = (i: number) => lerp(BREAKERS[i].room[0], BREAKERS[i].room[1], 0.5);

/** A point of the scene as a finger finds it on the screen. */
function on(frame: Frame, place: Place, at: Vec, reach = FINGER) {
  const [x, y] = transform(viewOf(frame, place.width / place.height), at);
  return { x: ((x + 1) / 2) * place.width, y: ((1 - y) / 2) * place.height, reach };
}

/** Somebody sees a moment and touches these breakers. Answers with a way to see what comes after that. */
function open(place: Place, breakers: number[] = [], t = CLOSE) {
  const tricks = new Tricks();
  const frame = CHAPTERS.electrical(t, place, CLOCK);
  const touch = (i: number) => {
    tricks.dress(frame, sizeOf(place));
    const found = tricks.find(on(frame, place, middleOf(i)));
    assert.ok(found, `breaker ${i} does not answer on ${nameOf(place)}`);
    found.tap();
  };
  const after = (seconds: number, picture = frame) => {
    for (let s = 0; s < seconds; s += 0.02) tricks.advance(0.02);
    return tricks.dress(picture, sizeOf(place));
  };
  breakers.forEach(touch);
  return { tricks, frame, touch, after };
}

const PHONE = PLACES.find(({ width, language }) => width === 390 && language === 'en')!;
/** Every lamp of the house is on here. */
const evening = CHAPTERS.networks(0.5, PHONE, CLOCK);
const levers = ({ touched }: Frame) => touched?.levers?.map(Math.round);

test('while nobody touches anything, a picture stays exactly what it was', () => {
  const { tricks, frame, after } = open(PHONE);
  assert.equal(after(5), frame);
  assert.equal(tricks.isMoving, false);
});

test('close to the box a finger finds every breaker on every screen', () => {
  for (const place of PLACES)
    for (const i of BREAKERS.keys()) {
      const { after } = open(place, [i]);
      assert.deepEqual(
        levers(after(0.5)),
        BREAKERS.map((_, k) => (k === i ? 1 : 0)),
        `${i} on ${nameOf(place)}`,
      );
    }
});

test('from far away on a phone the whole box is the main breaker', () => {
  for (const place of PLACES.filter(({ width }) => width < 400)) {
    const tricks = new Tricks();
    // In English and French the box comes back into the picture with the current.
    const frame = tricks.dress(CHAPTERS.electrical(READABLE, place, CLOCK), sizeOf(place));
    const found = tricks.find(on(frame, place, [WEST, BOARD.y + BOARD.height / 2, BOARD.z]));
    assert.ok(found, nameOf(place));
    found.tap();
    assert.deepEqual(levers(tricks.dress(frame, sizeOf(place))), [0, 0, 0, 0]);
    tricks.advance(0.5);
    assert.deepEqual(levers(tricks.dress(frame, sizeOf(place))), [1, 0, 0, 0]);
  }
});

test('nothing answers beside the box, behind the house, or where it is too small to be seen', () => {
  const { tricks, frame } = open(PHONE);
  tricks.dress(frame, sizeOf(PHONE));
  assert.equal(tricks.find(on(frame, PHONE, [WEST, 5, 2])), null);
  const wall: Vec = [WEST, BOARD.y + BOARD.height / 2, BOARD.z];
  for (const [chapter, t] of [
    ['open', 1],
    ['solar', 0.5],
    ['software', 0.6],
  ] as const) {
    const away = CHAPTERS[chapter](t, PHONE, CLOCK);
    tricks.dress(away, sizeOf(PHONE));
    assert.equal(tricks.find(on(away, PHONE, wall)), null, chapter);
  }
});

test('the main breaker takes everything', () => {
  const { after, frame } = open(PHONE, [MAIN]);
  const close = after(0.5);
  assert.equal(close.board, 0);
  assert.equal(close.cable!.current[1], 0);
  assert.ok(frame.flares.some(({ wired }) => wired === 'board') && frame.flares.some(({ wired }) => wired === 'word'));
  for (const { wired, colour } of close.flares) if (wired) assert.ok(Math.max(...colour) < 1e-6, wired);
  assert.deepEqual(after(0, evening).lamps, DARK);
  // The router has a small battery, as in every house here: the net stays.
  assert.equal(after(0, evening).wave, evening.wave);
});

test('each of the others takes only what hangs on it', () => {
  const [living, upstairs, ground, garden] = evening.lamps;
  for (const [breaker, lamps, current] of [
    [WORD, evening.lamps, 0],
    [ROOMS, [0, 0, 0, garden], evening.cable!.current[1]],
    [OUTSIDE, [living, upstairs, ground, 0], evening.cable!.current[1]],
  ] as const) {
    const dark = open(PHONE, [breaker]).after(0.5, evening);
    assert.deepEqual(dark.lamps, lamps);
    assert.equal(dark.cable!.current[1], current);
    assert.equal(dark.board, evening.board, 'the display hangs on the main breaker');
  }
});

test('switched on again, the lamps start one after the other and the current runs through the word once more', () => {
  const { after, touch } = open(PHONE, [MAIN]);
  after(1);
  touch(MAIN);
  const early = after(0.2, evening);
  assert.ok(early.lamps[0] > 0 && early.lamps[2] === 0, 'the living room is first');
  assert.ok(early.cable!.current[0] < 0.4, 'the current has just set off');
  const wall = CHAPTERS.electrical(READABLE, PHONE, CLOCK);
  const lit = (frame: Frame) => frame.dots.filter(({ wired }) => wired === 'word').map(({ colour }) => colour[0]);
  assert.ok(lit(wall).length > 0);
  assert.ok(Math.max(...lit(after(0, wall))) < Math.max(...lit(wall)) / 2, 'the lamps of the word wait for it');
  assert.equal(after(3, evening), evening, 'and then everything is as before');
});

test('the main breaker brings the others back too', () => {
  const { after, touch } = open(PHONE, [WORD, ROOMS]);
  after(1);
  touch(MAIN);
  assert.deepEqual(levers(after(1)), [1, 1, 1, 0]);
  touch(MAIN);
  assert.deepEqual(levers(after(1)), [0, 0, 0, 0]);
});

test('when nobody switches it on again, somebody in the house does', () => {
  for (const i of BREAKERS.keys()) {
    const { after, tricks } = open(PHONE, [i]);
    assert.notEqual(after(8, evening), evening);
    assert.equal(after(6, evening), evening);
    assert.equal(tricks.isMoving, false);
  }
});

test('a picture that stands still is not drawn again and again while something is switched off', () => {
  const { after, tricks } = open(PHONE, [MAIN]);
  assert.equal(tricks.isMoving, true);
  after(4);
  assert.equal(tricks.isMoving, false);
});
