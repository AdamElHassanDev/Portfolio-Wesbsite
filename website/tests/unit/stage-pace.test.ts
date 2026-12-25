import assert from 'node:assert/strict';
import { test } from 'node:test';
import { StrongPace, WeakPace, type Pace } from '../../src/scripts/stage/pace.ts';

/**
 * Lets a pretended graphics card draw: `cost` gives the milliseconds for a level, the screen shows 60 pictures a second.
 * As in a browser, one picture may wait while the next one is calculated. Returns all levels in their order.
 */
function play(
  pace: Pace,
  pictures: number,
  cost: (level: number) => number,
  { refresh = 1000 / 60, isKnown = false } = {},
) {
  const seen: number[] = [];
  let [now, last, before] = [0, 0, 0];
  for (let i = 0; i < pictures; i++) {
    let next = now + refresh;
    while (next - now < pace.rhythm - refresh / 2 || before > next) next += refresh;
    pace.note(next - now, isKnown ? cost(pace.level) : undefined);
    now = next;
    [before, last] = [last, Math.max(last, now) + cost(pace.level)];
    if (seen.at(-1) !== pace.level) seen.push(pace.level);
  }
  return seen;
}

test('nothing changes while pictures come in time', () => {
  assert.deepEqual(
    play(new StrongPace(0, 6), 5000, () => 9),
    [0],
  );
});

test('late pictures lead to a quicker level, step by step, until they come in time', () => {
  const pace = new StrongPace(0, 6);
  assert.deepEqual(
    play(pace, 200, (level) => 45 * 0.75 ** level),
    [0, 1, 2, 3],
  );
});

test('a single hiccup changes nothing', () => {
  const pace = new StrongPace(0, 6);
  for (let i = 0; i < 400; i++) pace.note(i % 60 === 0 ? 250 : 1000 / 60);
  assert.equal(pace.level, 0);
});

test('a phone that shows 30 pictures a second keeps its quality', () => {
  assert.deepEqual(
    play(new StrongPace(2, 8), 3000, () => 5, { refresh: 1000 / 30 }),
    [2],
  );
});

test('after the heat is over the quality comes back', () => {
  const pace = new StrongPace(1, 6);
  play(pace, 200, (level) => 30 * 0.75 ** level);
  assert.ok(pace.level > 1);
  play(pace, 6000, () => 6);
  assert.equal(pace.level, 0);
});

test('a phone that was only busy when it was measured gets the finest level, also without a clock of its card', () => {
  const pace = new StrongPace(4, 6);
  play(pace, 120, () => 30);
  play(pace, 60 * 25, () => 4);
  assert.equal(pace.level, 0);
});

/** Seconds until a card that does not tell its time draws as finely as it can. The first `busy` ones its device is busy. */
function secondsToFinest(first: number, busy: number, isLate: (picture: number) => boolean = () => false) {
  const pace = new StrongPace(first, 6);
  let now = 0;
  for (let i = 0; pace.level > 0 && now < 120_000; i++) {
    const interval = (now < busy * 1000 ? i % 2 : isLate(i)) ? 2000 / 60 : 1000 / 60;
    pace.note(interval);
    now += interval;
  }
  return now / 1000;
}

test('a phone that is busy for some seconds after a poor start still gets the finest level soon', () => {
  for (const first of [6, 4, 2])
    for (const busy of [0, 2, 4, 6]) {
      const seconds = secondsToFinest(first, busy);
      assert.ok(seconds < busy + 20, `from level ${first}, busy for ${busy} s: ${seconds} s`);
    }
});

test('a phone whose pictures are late now and then, whatever it draws, gets the finest level too', () => {
  for (const often of [40, 20, 12, 8]) {
    const seconds = secondsToFinest(6, 2, (i) => i % often === 0);
    assert.ok(seconds < 30, `every ${often}th picture is late: ${seconds} s`);
  }
});

test('a finer level that is only a little too slow is given up at the first late pictures', () => {
  const pace = new StrongPace(1, 6);
  let late = 0;
  const { note } = pace;
  pace.note = (interval, ...rest) => {
    if (interval > 17) late++;
    note.call(pace, interval, ...rest);
  };
  play(pace, 60 * 60, (level) => (level ? 12 : 19));
  assert.equal(pace.level, 1);
  assert.ok(late < 40, `${late} late pictures in a minute`);
});

test('a finer level is given up as well when every picture takes two turns of the screen with it', () => {
  const pace = new StrongPace(1, 6);
  let isTried = false;
  for (let i = 0; i < 1000; i++) {
    isTried ||= !pace.level;
    pace.note(pace.level ? 1000 / 60 : 2000 / 60);
  }
  assert.ok(isTried);
  assert.equal(pace.level, 1);
});

test('a finer level that fails is tried less and less often', () => {
  const pace = new StrongPace(0, 6);
  const changes = play(pace, 20_000, (level) => (level < 2 ? 26 : 10)).length;
  assert.ok(changes < 14, `${changes} changes in five minutes of scrolling`);
  assert.equal(pace.level, 2);
});

test('a busy device keeps its quality while the graphics card rests', () => {
  const pace = new StrongPace(0, 6);
  // Half of the pictures come too late, but the card has worked on each of them for a millisecond only.
  for (let i = 0; i < 2000; i++) pace.note(i % 2 ? 50 : 1000 / 60, 1);
  assert.equal(pace.level, 0);
});

test('a first choice that was too careful is corrected soon when the card tells its time', () => {
  const pace = new StrongPace(3, 6);
  play(pace, 280, (level) => 4 * 0.75 ** level, { isKnown: true });
  assert.equal(pace.level, 0);
});

test('a finer level is not even tried when the card says that it would take too long', () => {
  assert.deepEqual(
    play(new StrongPace(2, 6), 5000, (level) => 16 * 0.75 ** level, { isKnown: true }),
    [2],
  );
});

test('a graphics card that is really slow gets a quicker level, whether it tells its time or not', () => {
  for (const isKnown of [true, false]) {
    const pace = new StrongPace(0, 6);
    play(pace, 500, (level) => 30 * 0.75 ** level, { isKnown });
    assert.ok(pace.level >= 1 && pace.level <= 4, `level ${pace.level}`);
  }
});

test('when a quicker level does not help, the quality comes back', () => {
  const pace = new StrongPace(0, 6);
  // The page itself takes 25 ms for every picture.
  const levels = play(pace, 6000, () => 25);
  assert.equal(pace.level, 0);
  assert.ok(levels.length < 10, `${levels.length} changes`);
});

const at = (hertz: number) => 1000 / hertz;
/** Seven levels in the steps that `levels` makes, in thousands of pixels, and what the scene sends to the card for each. */
const PIXELS = Array.from({ length: 7 }, (_, i) => 1000 * 0.75 ** i);
const weak = (first: number, hertz: number) => new WeakPace(first, PIXELS, at(hertz));

test('on a screen with 90 pictures a second a card has to be quicker, or the pictures come unevenly', () => {
  const pace = weak(0, 90);
  play(pace, 400, (level) => 15 * 0.75 ** level, { refresh: at(90) });
  assert.ok(pace.level > 0, 'it gets less to do');
  assert.equal(pace.every, 1);
});

test('a screen that shows more than anybody needs gets the same picture several times', () => {
  for (const [hertz, every] of [
    [60, 1],
    [75, 1],
    [90, 1],
    [100, 1],
    [120, 2],
    [144, 2],
    [165, 2],
    [240, 3],
  ]) {
    const pace = new StrongPace(0, 6, at(hertz));
    assert.equal(pace.every, every, `${hertz} a second`);
    assert.ok(1000 / pace.rhythm > 59.9);
  }
});

test('the first second and a half say nothing about the card', () => {
  for (const pace of [weak(0, 90), new StrongPace(0, 6, at(90))]) {
    for (let i = 0; i < 30; i++) pace.note(50);
    play(pace, 1000, () => 6, { refresh: at(90) });
    assert.deepEqual([pace.level, pace.every], [0, 1]);
  }
});

/** What a pretended weak card is given to do, as often as that changes: the level, and the turns a picture stays. */
function steps(pace: Pace, seconds: number, cost: (level: number) => number, refresh: number) {
  const seen: string[] = [];
  for (let spent = 0; spent < seconds * 1000;) {
    const now = `${pace.level}/${pace.every}`;
    if (seen.at(-1) !== now) seen.push(now);
    // It takes as many turns as it needs, on average.
    const turns = Math.max(pace.every, cost(pace.level) / refresh);
    const rest = ((spent / refresh) % 1) + turns;
    const interval = Math.max(pace.every, Math.floor(rest)) * refresh;
    pace.note(interval);
    spent += turns * refresh;
  }
  return seen;
}

test('a weak card gives up pixels, and only then turns of the screen', () => {
  for (const hertz of [60, 90]) {
    const pace = weak(3, hertz);
    const seen = steps(pace, 9, () => at(hertz) * 1.8, at(hertz));
    const half = seen.indexOf('4/2');
    assert.equal(seen[half - 1], '6/1', `${hertz} a second`);
    assert.ok(seen.slice(0, half).every((step) => step.endsWith('/1')));
  }
});

test('a weak card that misses a turn now and then keeps all of them', () => {
  const pace = weak(6, 90);
  // One of ten: 82 pictures a second.
  for (let i = 0; i < 5000; i++) {
    pace.note(i % 10 ? at(90) : 2 * at(90));
    assert.equal(pace.every, 1);
  }
});

test('45 even pictures a second are better than 70 uneven ones, but 45 uneven ones are better than 30', () => {
  const after = (hertz: number, one: number) => {
    const pace = weak(6, hertz);
    for (let i = 0; i < 300 && pace.every === 1; i++) pace.note(i % one ? at(hertz) : 2 * at(hertz));
    return pace.every;
  };
  assert.equal(after(90, 4), 2);
  assert.equal(after(60, 4), 1);
  assert.equal(after(60, 2), 2);
});

/** Seconds with half of the turns, before all of them are tried again. */
function halves(pace: Pace, seconds: number, cost: () => number, refresh: number) {
  const list: number[] = [];
  let [spent, since] = [0, -1];
  while (spent < seconds * 1000) {
    if (pace.every > 1 && since < 0) since = spent;
    if (pace.every === 1 && since >= 0) {
      list.push(Math.round((spent - since) / 1000));
      since = -1;
    }
    const interval = Math.max(pace.every, cost() / refresh) * refresh;
    pace.note(interval);
    spent += interval;
  }
  return list;
}

test('all turns of the screen are tried again soon, and after every failure a little later', () => {
  const pace = weak(6, 90);
  assert.deepEqual(halves(pace, 60, () => 20, at(90)).slice(0, 4), [3, 6, 12, 12]);
});

test('a new chapter is a new chance, and a success stays', () => {
  const pace = weak(6, 90);
  halves(pace, 30, () => 20, at(90));
  while (pace.every === 1) pace.note(22);
  pace.renew();
  assert.equal(pace.every, 1);
  assert.deepEqual(
    halves(pace, 20, () => 6, at(90)),
    [],
  );
});

test('when the hard part is over a weak card comes back to every turn of the screen', () => {
  const pace = weak(0, 90);
  play(pace, 1000, () => 20, { refresh: at(90) });
  assert.equal(pace.every, 2);
  play(pace, 4000, () => 6, { refresh: at(90) });
  assert.equal(pace.every, 1);
});

test('a strong card never gives up turns of the screen', () => {
  const pace = new StrongPace(0, 6);
  play(pace, 3000, () => 25);
  assert.equal(pace.every, 1);
});

/**
 * Lets a pretended weak card draw for some seconds. It holds so many corners and pixels in one turn of the screen, and the
 * scene has `corners`. Returns how many pictures came late.
 */
function draw(pace: WeakPace, seconds: number, corners: number, holds = 1000) {
  let [late, debt] = [0, 0];
  for (let i = 0; i < seconds * 90; i++) {
    debt = Math.max(0, debt + (corners + PIXELS[pace.level]) / holds - 1);
    const isLate = debt >= 1;
    if (isLate) debt--;
    late += Number(isLate);
    pace.weigh(corners);
    pace.note(at(90) * (isLate ? 2 : 1));
  }
  return late;
}

test('the corners of the scene tell a weak card how many pixels there is time for', () => {
  const pace = weak(6, 90);
  assert.ok(draw(pace, 10, 800) < 4);
  assert.ok(pace.level >= 5, 'a hard chapter leaves no room');
  assert.equal(draw(pace, 5, 300), 0);
  assert.ok(pace.level <= 3, 'an easy one gets finer pictures soon');
  assert.ok(draw(pace, 5, 800) < 4, 'and before the next hard one they are coarse again');
  assert.ok(pace.level >= 5);
});

test('a weak card shows by itself how much it holds', () => {
  for (const holds of [700, 1000, 1500]) {
    const pace = weak(6, 90);
    draw(pace, 60, 300, holds);
    const late = draw(pace, 60, 300, holds);
    assert.ok(late < 60, `${late} late pictures in a minute`);
    const asked = 300 + PIXELS[pace.level];
    assert.ok(asked > holds * 0.7 && asked < holds * 1.1, `${asked} of ${holds}`);
  }
});

test('a flight begins as carefully as the day, but the next chapter goes on as the last one', () => {
  const pace = weak(5, 90);
  draw(pace, 20, 200);
  const { level } = pace;
  assert.ok(level < 5);
  pace.renew();
  assert.equal(pace.level, level);
  pace.hurry();
  assert.equal(pace.level, 5);
  draw(pace, 1, 200);
  assert.equal(pace.level, 5, 'it lands before anything changes');
  draw(pace, 5, 200);
  assert.equal(pace.level, level, 'what the card has shown is not forgotten');
});

test('after the phone was turned a flight still begins as carefully as the day', () => {
  // The day began at the fifth level, and the card has reached the finest one since.
  const pace = new WeakPace(0, PIXELS, at(90), 5);
  assert.equal(pace.level, 0);
  pace.hurry();
  assert.equal(pace.level, 5);
});
