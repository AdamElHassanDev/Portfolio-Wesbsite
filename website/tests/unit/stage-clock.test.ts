import assert from 'node:assert/strict';
import { test } from 'node:test';
import { drift, lettersOf, Movement } from '../../src/scripts/stage/clock.ts';
import { EVENING } from '../../src/story/evening.ts';

test('a name becomes one short line', () => {
  assert.equal(lettersOf('  Hotel   Sannine \n'), 'Hotel Sannine');
  assert.equal(lettersOf(''), '');
  assert.equal(lettersOf(' \t '), '');
  assert.equal(lettersOf('A very long name that no building could ever carry'), 'A very long name that no');
});

test('a letter of several parts is never cut in the middle', () => {
  assert.equal([...lettersOf('🏠'.repeat(30))].length, 24);
  assert.equal(lettersOf('🏠'.repeat(30)).isWellFormed(), true);
  assert.equal(lettersOf('Cafe\u0301'), 'Café');
});

test('the picture follows the mouse equally fast at every frame rate, and arrives', () => {
  const run = (rate: number, seconds: number) => {
    let at = 0;
    for (let i = 0; i < Math.round(rate * seconds); i++) at = drift(at, 1, 1 / rate);
    return at;
  };
  const first = run(60, 1 / 60);
  assert.ok(first > 0 && first < 0.2, 'softly');
  assert.ok(Math.abs(run(30, 0.4) - run(120, 0.4)) < 1e-6);
  assert.equal(run(60, 2.5), 1);
});

/** A page with a mouse and without a field for the name. */
const page = Object.assign(new EventTarget(), { dataset: {} });
Object.assign(globalThis, {
  window: page,
  document: { documentElement: page, querySelector: () => null },
  innerWidth: 1000,
  innerHeight: 500,
});
const move = (pointerType: string, clientX: number, clientY: number) =>
  page.dispatchEvent(Object.assign(new Event('pointermove'), { pointerType, clientX, clientY }));

function start() {
  const drawn = { asked: 0 };
  const movement = new Movement(() => drawn.asked++, new AbortController().signal);
  /** Seconds until `isGoing` says no, a minute at most. */
  const last = (isGoing: () => boolean) => {
    let time = 0;
    for (; isGoing() && time < 60; time += 1 / 60) movement.advance(1 / 60);
    return time;
  };
  return { movement, drawn, last };
}

test('the wind dies down soon after the last movement, so that the device can rest', () => {
  const { movement, last } = start();
  const length = last(() => movement.runs);
  assert.ok(length > 5 && length < 8, `${length} s`);
  const { time } = movement;
  assert.ok(time > 4 && time < length, 'the last seconds pass slowly');
  movement.advance(1);
  assert.equal(movement.time, time);
  movement.stir();
  assert.ok(movement.runs, 'and the next movement brings it back');
});

test('Pause stops the film where it is, the wind dies down within a second, and Play lets both go on', () => {
  const { movement, drawn, last } = start();
  movement.begin();
  movement.advance(0.5);
  movement.hold(true);
  const { time, intro, pointer } = movement;
  move('mouse', 900, 100);
  const calm = last(() => movement.runs);
  assert.ok(calm > 0.5 && calm < 1, `${calm} s`);
  assert.equal(movement.lively, 0);
  assert.ok(movement.time > time && movement.time - time < 0.6);
  assert.deepEqual([movement.intro, movement.pointer], [intro, pointer]);
  assert.deepEqual([movement.isQuick, drawn.asked], [false, 0]);
  const still = movement.time;
  movement.advance(1);
  assert.equal(movement.time, still);
  movement.hold(false);
  for (let i = 0; i < 60; i++) movement.advance(1 / 60);
  assert.equal(movement.lively, 1);
  assert.ok(movement.runs && movement.time > still && movement.intro > intro);
});

test('a visitor who has paused before sees everything at rest from the first picture on', () => {
  const { movement } = start();
  movement.hold(true);
  movement.advance(1);
  assert.deepEqual([movement.time, movement.lively, movement.runs], [0, 0, false]);
});

test('there are more pictures while something would jerk: the film at the beginning, and the way after the mouse', () => {
  const { movement, drawn, last } = start();
  assert.equal(movement.isQuick, false);
  movement.begin();
  assert.ok(Math.abs(last(() => movement.isQuick) - EVENING.end) < 0.1);
  move('touch', 900, 100);
  assert.deepEqual([movement.isQuick, drawn.asked], [false, 0], 'a finger scrolls');
  move('mouse', 750, 125);
  assert.deepEqual([movement.isQuick, drawn.asked], [true, 1]);
  assert.ok(last(() => movement.isQuick) < 3);
  assert.deepEqual(movement.pointer, [0.5, 0.5]);
});
