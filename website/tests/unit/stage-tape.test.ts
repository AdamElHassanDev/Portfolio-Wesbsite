import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Hand, RUN, Tape } from '../../src/scripts/stage/tape.ts';
import { LENGTH, momentAfter, secondOf } from '../../src/story/pace.ts';

/** Lets a tape run and notes where it is after every step, in seconds of the day. `wish` is the speed it should have. */
function run(tape: Tape, seconds: number, wish = 1, rate = 60) {
  const way: { second: number; speed: number }[] = [];
  for (let i = 0; i < Math.round(seconds * rate); i++) {
    tape.step(1 / rate, wish);
    way.push({ second: secondOf(tape.moment), speed: tape.speed });
  }
  return way;
}
type Way = ReturnType<typeof run>;

const at = (tape: Tape) => secondOf(tape.moment);
const near = (a: number, b: number, slack: number, what = '') =>
  assert.ok(Math.abs(a - b) <= slack, `${what} ${a} is not ${b}`);
const last = (way: Way) => way[way.length - 1];
const isForwards = (way: Way) => way.every(({ second }, i) => !i || second >= way[i - 1].second);

/** The largest change of speed between two steps. */
const jolt = (way: Way) =>
  way.slice(1).reduce((most, { speed }, i) => Math.max(most, Math.abs(speed - way[i].speed)), 0);

/** A tape that plays at its own speed since a while. */
function playing(moment: number) {
  const tape = new Tape();
  tape.letGo(moment, 1);
  run(tape, 0.5);
  return tape;
}

test('it starts softly and then keeps the seconds of the day', () => {
  const tape = new Tape();
  const way = run(tape, 3);
  assert.ok(way[0].speed < 0.01);
  assert.ok(jolt(way) < 0.03);
  near(last(way).speed, 1, 1e-9);
  const before = at(tape);
  run(tape, 10);
  near(at(tape) - before, 10, 1e-3);
});

test('it plays the whole day and stops at its end', () => {
  const tape = new Tape();
  assert.ok(isForwards(run(tape, LENGTH + 5)));
  assert.equal(tape.moment, 6);
  assert.equal(tape.isOver, true);
  assert.equal(tape.speed, 0);
});

test('whoever comes to the end of the day finds it over', () => {
  const tape = new Tape();
  tape.start(momentAfter(LENGTH));
  assert.equal(tape.isOver, true);
  tape.start(momentAfter(LENGTH - 0.1));
  assert.equal(tape.isOver, false);
});

test('whoever holds a side lets it run at one even speed, and then it plays on without a stop', () => {
  const tape = playing(2.2);
  const [before, ahead] = [at(tape), run(tape, 2, RUN)];
  assert.ok(jolt(ahead) < 0.15);
  near(last(ahead).speed, RUN, 0.01);
  near(at(tape) - before, 2 * RUN, 1);
  const on = run(tape, 2);
  assert.ok(on.every(({ speed }) => speed > 0.99));
  near(last(on).speed, 1, 0.01);
});

test('held on the other side it runs back, and after that it turns round softly', () => {
  const tape = playing(3.5);
  const before = at(tape);
  const back = run(tape, 2, -RUN);
  near(last(back).speed, -RUN, 0.01);
  near(at(tape) - before, -2 * RUN, 1.4);
  const on = run(tape, 2);
  assert.ok(jolt([last(back), ...on]) < 0.25);
  near(last(on).speed, 1, 0.01);
});

test('it gives a reader some seconds, but never somebody who holds a side or presses Play', () => {
  const tape = new Tape();
  tape.start(2.5, 6);
  run(tape, 5.9);
  near(tape.moment, 2.5, 1e-6);
  run(tape, 2);
  assert.ok(tape.speed > 0.9);
  tape.start(2.5, 6);
  assert.ok(last(run(tape, 0.5, RUN)).speed > 1);
  tape.start(2.5, 6);
  tape.release();
  assert.ok(last(run(tape, 0.5)).speed > 0.1);
});

test('a push of the wheel goes as far as the page would have gone, on top of the day itself', () => {
  const [pushed, other] = [playing(2.2), playing(2.2)];
  pushed.push(3);
  const way = run(pushed, 2);
  run(other, 2);
  near(at(pushed) - at(other), 3, 0.02);
  assert.ok(isForwards(way));
  near(last(way).speed, 1, 0.01);
});

test('a push back turns it round at once, and it plays on without a stop', () => {
  const tape = playing(3.5);
  const before = at(tape);
  tape.push(-2);
  const way = run(tape, 3);
  const furthest = before - Math.min(...way.map(({ second }) => second));
  assert.ok(furthest > 1.6 && furthest < 2, `${furthest}`);
  assert.ok(way.filter(({ speed }) => Math.abs(speed) < 0.1).length < 12, 'nobody sees it stand');
  near(last(way).speed, 1, 0.01);
});

test('who turns it forward by hand gives it swing, and soon it has its own speed again', () => {
  const tape = new Tape();
  tape.letGo(2.2, 4);
  const way = run(tape, 2);
  assert.ok(way[0].speed > 3.8);
  assert.ok(way.every(({ speed }, i) => !i || speed <= way[i - 1].speed + 1e-9));
  near(way[90].speed, 1, 0.01);
  assert.ok(jolt(way) < 0.2);
});

test('who turns it slowly lets it get faster gently', () => {
  const tape = new Tape();
  tape.letGo(2.2, 0.3);
  const way = run(tape, 2);
  assert.ok(way.every(({ speed }, i) => !i || speed >= way[i - 1].speed - 1e-9));
  near(last(way).speed, 1, 0.01);
});

test('who turns it back by hand sees it run back a little, turn round softly and play on', () => {
  const tape = new Tape();
  tape.letGo(3.5, -3);
  const way = run(tape, 3);
  const turn = way.findIndex(({ speed }) => speed > 0);
  assert.ok(turn / 60 < 0.6, 'nothing stands still');
  assert.ok(way.slice(turn).every(({ speed }) => speed > 0));
  const furthest = secondOf(3.5) - way[turn - 1].second;
  assert.ok(furthest > 0.2 && furthest < 1.2, `${furthest}`);
  assert.ok(jolt(way) < 0.25);
  near(last(way).speed, 1, 1e-3);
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
  const least = (way: Way) => Math.min(...way.map(({ second }) => second));
  tape.letGo(0.01, -5);
  near(least(run(tape, 1)), 0, 1e-6);
  tape.push(-9);
  near(least(run(tape, 1)), 0, 1e-6);
  tape.letGo(5.99, 5);
  run(tape, 1);
  assert.equal(tape.isOver, true);
});

test('a pause stops it at once, but not with a jerk, and it goes on softly', () => {
  const tape = playing(1.3);
  const stop = run(tape, 1, 0);
  assert.ok(jolt(stop) < 0.1);
  near(stop.findIndex(({ speed }) => speed < 0.05) / 60, 0.4, 0.1, 'seconds until it stands');
  assert.equal(last(stop).speed, 0);
  const on = run(tape, 2);
  assert.ok(on[0].speed < 0.01 && jolt(on) < 0.03);
  near(last(on).speed, 1, 0.01);
});

test('on the way to a chapter it sets off at once and slows down softly, and the day takes over its speed', () => {
  const tape = new Tape();
  tape.start(1.44);
  tape.windTo(2.5);
  const way = run(tape, 5);
  assert.ok(isForwards(way));
  assert.ok(way[11].speed > 3, 'after a fifth of a second it can be seen');
  const there = way.findIndex(({ second }) => second >= secondOf(2.5));
  assert.ok(there / 60 < 3, `it took ${there / 60} seconds`);
  assert.ok(
    way.slice(20).every(({ speed }) => speed > 0.99),
    'it never stands still',
  );
  assert.ok(jolt(way) < 1);
  assert.equal(tape.isWinding, false);
  near(last(way).speed, 1, 0.01);
});

test('where nothing plays it lands softly at the exact moment and stays there', () => {
  const tape = new Tape();
  tape.start(1.44);
  tape.windTo(2.5);
  const all = secondOf(2.5) - secondOf(1.44);
  const way = run(tape, 4, 0);
  assert.ok(isForwards(way));
  assert.ok(way[11].speed > 3, 'after a fifth of a second it can be seen');
  assert.ok(
    way.every(({ speed }) => speed < 11),
    'nobody gets dizzy',
  );
  assert.ok(way[119].second - secondOf(1.44) > all * 0.85, 'after two seconds it is nearly there');
  assert.ok(jolt(way) < 1);
  near(tape.moment, 2.5, 1e-6);
  assert.equal(tape.isWinding, false);
  assert.equal(tape.speed, 0);
  run(tape, 2);
  assert.ok(tape.moment > 2.5, 'until somebody presses Play');
});

test('a cut leaves out the way and comes from just before the goal, moving', () => {
  const tape = playing(4.4);
  tape.cutTo(2.5);
  const before = secondOf(2.5) - at(tape);
  assert.ok(before > 1 && before < 3);
  assert.ok(tape.speed > 2);
  const way = run(tape, 2.5);
  assert.ok(isForwards(way) && way.every(({ speed }) => speed > 0.99));
  assert.ok(at(tape) > secondOf(2.5));
  assert.equal(tape.isWinding, false);
});

test('a cut to the very beginning comes from the other side', () => {
  const tape = playing(3);
  tape.cutTo(0);
  assert.ok(tape.moment > 0 && tape.speed < 0);
  run(tape, 3, 0);
  near(tape.moment, 0, 1e-6);
});

test('it winds to the end even while something would make it wait', () => {
  const tape = new Tape();
  tape.windTo(1.44);
  run(tape, 5, 0);
  near(tape.moment, 1.44, 1e-6);
});

test('a second wish on the way takes over the speed', () => {
  const tape = new Tape();
  tape.start(1.44);
  tape.windTo(2.5);
  const first = run(tape, 0.8);
  tape.windTo(3.5);
  assert.ok(jolt([last(first), ...run(tape, 1)]) < 1);
  run(tape, 5, 0);
  near(tape.moment, 3.5, 1e-6);
});

test('whoever turns round on the way is not carried far in the old direction', () => {
  const tape = new Tape();
  tape.start(1.44);
  tape.windTo(2.5);
  run(tape, 0.8);
  const turn = at(tape);
  tape.windTo(1.44);
  const furthest = Math.max(...run(tape, 5, 0).map(({ second }) => second));
  assert.ok(furthest - turn < 2, `${furthest - turn} seconds of the day too far`);
  near(tape.moment, 1.44, 1e-6);
});

test('whoever pulls the line has the day under the finger, and it waits there', () => {
  const tape = playing(1.5);
  const goal = secondOf(1.5) + 8;
  tape.pullTo(goal, true);
  run(tape, 0.4);
  near(at(tape), goal, 0.6, 'after 0.4 seconds');
  run(tape, 10);
  near(at(tape), goal, 1e-6);
  // Let go, it plays on from there. Stopped, it stays exactly there.
  tape.pullTo(goal, false);
  run(tape, 2);
  assert.ok(at(tape) > goal + 0.7);
  tape.pullTo(goal, false);
  run(tape, 2, 0);
  near(at(tape), goal, 1e-6);
});

test('what the browser moves by itself changes nothing but the place', () => {
  const tape = playing(2.2);
  tape.shift(2.3);
  near(tape.moment, 2.3, 1e-6);
  near(tape.speed, 1, 0.01);
});

test('it goes equally far at 24 and at 120 pictures a second', () => {
  const [slow, fast] = [24, 120].map((rate) => {
    const tape = new Tape();
    tape.letGo(2.1, 4);
    run(tape, 2, 1, rate);
    tape.push(2);
    run(tape, 1, RUN, rate);
    run(tape, 1, 1, rate);
    return at(tape);
  });
  near(slow, fast, 0.01);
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

test('one short step of a key is not a race', () => {
  const hand = new Hand();
  hand.take(10, 1.5);
  hand.turn(10.02, momentAfter(secondOf(1.5) + 0.7));
  near(hand.speed(10.1), 2, 0.01);
});

/** A finger has pushed the page, and it runs out: 12 seconds of the day a second at first, then less and less. */
function swing(until: number) {
  const hand = new Hand();
  const from = secondOf(2.5);
  hand.take(0, 2.5);
  let [second, speed, time] = [0, 12, 0];
  for (; time < until; time += 1 / 60) {
    second += speed / 60;
    speed *= 0.95;
    hand.turn(time, momentAfter(from + second));
  }
  return { hand, time };
}

test('the day takes over a swing when it is only as quick as the day itself', () => {
  const [early, late] = [swing(0.5), swing(1)];
  assert.equal(early.hand.isOver(early.time, true), false);
  assert.equal(late.hand.isOver(late.time, true), true);
  assert.equal(late.hand.isOver(late.time, false), false, 'without a day that plays nothing takes over');
  assert.equal(late.hand.isOver(late.time + 0.2, false), true, 'the page has come to rest');
});

test('a hand that never touched it has no speed', () => {
  assert.equal(new Hand().speed(3), 0);
  assert.equal(new Hand().isOver(3, true), true);
});
