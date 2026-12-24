import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Hand, REST, Tape, speedAfter, wind, windingTime } from '../../src/scripts/stage/tape.ts';
import { LENGTH, momentAfter, secondOf } from '../../src/story/pace.ts';

/** Lets a tape run and notes where it is after every step, in seconds of the day. */
function run(tape: Tape, seconds: number, isFree = true, rate = 60) {
  const way: { second: number; speed: number }[] = [];
  for (let i = 0; i < Math.round(seconds * rate); i++) {
    tape.step(1 / rate, isFree);
    way.push({ second: secondOf(tape.moment), speed: tape.speed });
  }
  return way;
}
const at = (tape: Tape) => secondOf(tape.moment);
const near = (a: number, b: number, slack: number, what = '') =>
  assert.ok(Math.abs(a - b) <= slack, `${what} ${a} is not ${b}`);

/** The largest change of speed between two steps. */
const jolt = (way: { speed: number }[]) =>
  way.slice(1).reduce((most, { speed }, i) => Math.max(most, Math.abs(speed - way[i].speed)), 0);

test('it starts softly and then keeps the seconds of the day', () => {
  const tape = new Tape();
  const way = run(tape, 3);
  assert.ok(way[0].speed < 0.01);
  assert.ok(jolt(way) < 0.03);
  near(way.at(-1)!.speed, 1, 1e-9);
  const before = at(tape);
  run(tape, 10);
  near(at(tape) - before, 10, 1e-3);
});

test('it plays the whole day and stops at its end', () => {
  const tape = new Tape();
  const way = run(tape, LENGTH + 5);
  assert.ok(way.every(({ second }, i) => !i || second >= way[i - 1].second));
  assert.equal(tape.moment, 6);
  assert.equal(tape.isOver, true);
});

test('who turns it forward gives it swing, and after a second and a half it has its own speed again', () => {
  const tape = new Tape();
  tape.letGo(2.2, 4);
  const way = run(tape, 2);
  assert.ok(way[0].speed > 3.8);
  assert.ok(way.every(({ speed }, i) => !i || speed <= way[i - 1].speed + 1e-9));
  near(way[Math.round(1.5 * 60)].speed, 1, 1e-3);
  assert.ok(jolt(way) < 0.12);
});

test('who turns it slowly lets it get faster gently', () => {
  const tape = new Tape();
  tape.letGo(2.2, 0.3);
  const way = run(tape, 2);
  assert.ok(way.every(({ speed }, i) => !i || speed >= way[i - 1].speed - 1e-9));
  near(way.at(-1)!.speed, 1, 1e-9);
});

test('who turns it back sees it run back a little, rest, and play on', () => {
  const tape = new Tape();
  tape.letGo(3.5, -3);
  const start = secondOf(3.5);
  const way = run(tape, 5);
  const [back, still, on] = [way.slice(0, 60), way.slice(61, 60 + 88), way.slice(60 + 92)];
  assert.ok(back.every(({ speed }) => speed <= 0));
  near(back.at(-1)!.second, start - 1, 0.05, 'the way back');
  assert.ok(still.every(({ speed }) => speed === 0));
  assert.ok(on.every(({ speed }) => speed > 0));
  assert.ok(jolt(way) < 0.12);
  near(way.at(-1)!.speed, 1, 1e-9);
});

test('a wild hand does not make it race', () => {
  const tape = new Tape();
  tape.letGo(1.1, 400);
  run(tape, 1.5);
  assert.ok(at(tape) - secondOf(1.1) < 5);
  tape.letGo(1.1, -400);
  assert.ok(run(tape, 1).every(({ speed }) => speed >= -5));
});

test('it never leaves the day', () => {
  const tape = new Tape();
  tape.letGo(0.05, -5);
  run(tape, 1);
  assert.equal(tape.moment, 0);
  tape.letGo(5.99, 5);
  run(tape, 1);
  assert.equal(tape.isOver, true);
});

test('while something makes it wait it stops softly, and goes on softly', () => {
  const tape = new Tape();
  tape.letGo(1.3, 1);
  run(tape, 2);
  const stop = run(tape, 1, false);
  assert.ok(jolt(stop) < 0.07);
  assert.equal(stop.at(-1)!.speed, 0);
  near(stop.at(-1)!.second - stop[0].second, 0.2, 0.05, 'the way until it stands');
  const on = run(tape, 2);
  assert.ok(on[0].speed < 0.01 && jolt(on) < 0.03);
  near(on.at(-1)!.speed, 1, 1e-9);
});

test('it winds to a moment in its time, softly at both ends, and rests there', () => {
  const tape = new Tape();
  tape.rest(1.44);
  tape.windTo(2.5);
  const seconds = windingTime(1.44, 2.5);
  near(seconds, 2.57, 0.01);
  const way = run(tape, seconds + 0.02);
  assert.ok(way.every(({ second }, i) => !i || second >= way[i - 1].second));
  // Even at its fastest place it speeds up and slows down over many pictures.
  assert.ok(jolt(way) < way.reduce((most, { speed }) => Math.max(most, speed), 0) / 12);
  near(tape.moment, 2.5, 1e-6);
  assert.equal(tape.isWinding, false);
  const rest = run(tape, REST - 0.1);
  assert.ok(rest.every(({ speed }) => speed === 0));
  run(tape, 2);
  assert.ok(tape.moment > 2.5);
});

test('it winds to the end even while something would make it wait', () => {
  const tape = new Tape();
  tape.windTo(1.44);
  run(tape, 4, false);
  near(tape.moment, 1.44, 1e-6);
});

test('a second wish on the way takes over the speed', () => {
  const tape = new Tape();
  tape.rest(1.44);
  tape.windTo(2.5);
  const first = run(tape, 1);
  tape.windTo(3.5);
  const second = run(tape, windingTime(tape.moment, 3.5) + 0.02);
  near(second[0].speed, first.at(-1)!.speed, first.at(-1)!.speed * 0.1);
  near(tape.moment, 3.5, 1e-6);
});

test('whoever turns round on the way is not carried far in the old direction', () => {
  const tape = new Tape();
  tape.rest(1.44);
  tape.windTo(2.5);
  run(tape, 1.2);
  const turn = at(tape);
  tape.windTo(1.44);
  const furthest = Math.max(...run(tape, 4).map(({ second }) => second));
  assert.ok(furthest - turn < 2, `${furthest - turn} seconds of the day too far`);
  near(tape.moment, 1.44, 1e-6);
});

test('a winding ends exactly, whatever its first speed is', () => {
  for (const speed of [0, 4, -9]) {
    near(wind(20, speed, 0), 0, 1e-12);
    near(wind(20, speed, 1), 20, 1e-9);
    near((wind(20, speed, 1) - wind(20, speed, 0.999)) / 0.001, 0, 0.01);
    near((wind(20, speed, 0.0001) - wind(20, speed, 0)) / 0.0001, speed, 0.01);
  }
});

test('it goes equally far at 30 and at 120 pictures a second', () => {
  const [slow, fast] = [30, 120].map((rate) => {
    const tape = new Tape();
    tape.letGo(2.1, 4);
    run(tape, 4, true, rate);
    return at(tape);
  });
  near(slow, fast, 0.1);
});

test('the speed after letting go begins with what was given', () => {
  for (const given of [-4, -0.5, 0, 0.4, 1, 3]) near(speedAfter(given, 0), given, 1e-12);
  assert.equal(speedAfter(0, -2), 0);
  assert.equal(speedAfter(3, 9), 1);
  near(speedAfter(-3, 9), 0, 0);
});

test('a hand is as fast as its last movements', () => {
  const hand = new Hand();
  const seconds = (moment: number) => momentAfter(secondOf(1.5) + moment);
  hand.take(10, seconds(0));
  // Half a second long, four seconds of the day in every second.
  for (let i = 1; i <= 30; i++) hand.turn(10 + i / 60, seconds((i / 60) * 4));
  near(hand.speed(10.5), 4, 0.2);
  near(hand.speed(10.6), 4, 0.2);
  near(hand.speed(11), 0, 0.01);
});

test('one short step of a wheel is not a race', () => {
  const hand = new Hand();
  const from = secondOf(1.5);
  hand.take(10, 1.5);
  hand.turn(10.02, momentAfter(from + 0.7));
  near(hand.speed(10.1), 2, 0.01);
});

test('a finger that slows down at the end gives little swing', () => {
  const hand = new Hand();
  const from = secondOf(2.5);
  hand.take(0, 2.5);
  let [second, speed] = [0, 12];
  for (let i = 1; i <= 120; i++) {
    second += speed / 60;
    speed *= 0.95;
    hand.turn(i / 60, momentAfter(from + second));
  }
  assert.ok(hand.speed(2.1) < 0.2, `${hand.speed(2.1)}`);
});

test('who has turned it back and then rests still wants to see it once more', () => {
  const hand = new Hand();
  hand.take(0, 2.5);
  for (let i = 1; i <= 30; i++) hand.turn(i / 60, 2.5 - i / 100);
  const tape = new Tape();
  tape.letGo(2.2, hand.speed(3));
  assert.ok(run(tape, 2.4).every(({ speed }) => speed <= 0));
  assert.ok(run(tape, 1).at(-1)!.speed > 0);
});

test('a hand that never touched it has no speed', () => {
  assert.equal(new Hand().speed(3), 0);
});
