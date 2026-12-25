import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Pace } from '../../src/scripts/stage/pace.ts';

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
    play(new Pace(1, 6), 5000, () => 9),
    [1],
  );
});

test('late pictures lead to a quicker level, step by step, until they come in time', () => {
  const pace = new Pace(0, 6);
  assert.deepEqual(
    play(pace, 200, (level) => 45 * 0.75 ** level),
    [0, 1, 2, 3],
  );
});

test('a single hiccup changes nothing', () => {
  const pace = new Pace(0, 6);
  for (let i = 0; i < 400; i++) pace.note(i % 60 === 0 ? 250 : 1000 / 60);
  assert.equal(pace.level, 0);
});

test('a phone that shows 30 pictures a second keeps its quality', () => {
  assert.deepEqual(
    play(new Pace(2, 8), 3000, () => 5, { refresh: 1000 / 30 }),
    [2],
  );
});

test('after the heat is over the quality comes back, but only to where it began', () => {
  const pace = new Pace(1, 6);
  play(pace, 200, (level) => 30 * 0.75 ** level);
  assert.ok(pace.level > 1);
  play(pace, 6000, () => 6);
  assert.equal(pace.level, 1);
});

test('a finer level that fails is tried less and less often', () => {
  const pace = new Pace(0, 6);
  const changes = play(pace, 20_000, (level) => (level < 2 ? 26 : 10)).length;
  assert.ok(changes < 14, `${changes} changes in five minutes of scrolling`);
  assert.equal(pace.level, 2);
});

test('a busy device keeps its quality while the graphics card rests', () => {
  const pace = new Pace(0, 6);
  // Half of the pictures come too late, but the card has worked on each of them for a millisecond only.
  for (let i = 0; i < 2000; i++) pace.note(i % 2 ? 50 : 1000 / 60, 1);
  assert.equal(pace.level, 0);
});

test('a first choice that was too careful is corrected soon when the card tells its time', () => {
  const pace = new Pace(3, 6);
  play(pace, 280, (level) => 4 * 0.75 ** level, { isKnown: true });
  assert.equal(pace.level, 0);
});

test('a finer level is not even tried when the card says that it would take too long', () => {
  assert.deepEqual(
    play(new Pace(2, 6), 5000, (level) => 16 * 0.75 ** level, { isKnown: true }),
    [2],
  );
});

test('a graphics card that is really slow gets a quicker level, whether it tells its time or not', () => {
  for (const isKnown of [true, false]) {
    const pace = new Pace(0, 6);
    play(pace, 500, (level) => 30 * 0.75 ** level, { isKnown });
    assert.ok(pace.level >= 1 && pace.level <= 4, `level ${pace.level}`);
  }
});

test('when a quicker level does not help, the quality comes back', () => {
  const pace = new Pace(0, 6);
  // The page itself takes 25 ms for every picture.
  const levels = play(pace, 6000, () => 25);
  assert.equal(pace.level, 0);
  assert.ok(levels.length < 10, `${levels.length} changes`);
});

const at = (hertz: number) => 1000 / hertz;
test('on a screen with 90 pictures a second a card has to be quicker, or the pictures come unevenly', () => {
  const pace = new Pace(0, 6, { beat: at(90), isWeak: true });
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
    const pace = new Pace(0, 6, { beat: at(hertz) });
    assert.equal(pace.every, every, `${hertz} a second`);
    assert.ok(1000 / pace.rhythm > 59.9);
  }
});

test('the first second and a half say nothing about the card', () => {
  for (const isWeak of [true, false]) {
    const pace = new Pace(0, 6, { beat: at(90), isWeak });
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
    const pace = new Pace(3, 6, { beat: at(hertz), isWeak: true });
    const seen = steps(pace, 9, () => at(hertz) * 1.8, at(hertz));
    assert.deepEqual(seen.slice(0, 5), ['3/1', '4/1', '5/1', '6/1', '4/2'], `${hertz} a second`);
  }
});

test('a weak card that misses a turn now and then keeps all of them', () => {
  const pace = new Pace(6, 6, { beat: at(90), isWeak: true });
  // One of ten: 82 pictures a second.
  for (let i = 0; i < 5000; i++) {
    pace.note(i % 10 ? at(90) : 2 * at(90));
    assert.equal(pace.every, 1);
  }
});

test('45 even pictures a second are better than 70 uneven ones, but 45 uneven ones are better than 30', () => {
  const after = (hertz: number, one: number) => {
    const pace = new Pace(6, 6, { beat: at(hertz), isWeak: true });
    for (let i = 0; i < 300 && pace.every === 1; i++) pace.note(i % one ? at(hertz) : 2 * at(hertz));
    return pace.every;
  };
  assert.equal(after(90, 4), 2);
  assert.equal(after(60, 4), 1);
  assert.equal(after(60, 2), 2);
});

test('a weak card begins every chapter as carefully as the day', () => {
  const pace = new Pace(3, 6, { beat: at(90), isWeak: true });
  play(pace, 3000, () => 6, { refresh: at(90) });
  assert.ok(pace.level < 3, 'an easy chapter gets finer pictures');
  pace.renew();
  assert.equal(pace.level, 3);
  play(pace, 500, () => 6, { refresh: at(90) });
  assert.equal(pace.level, 3, 'and nothing finer is tried in the first seconds');
  const strong = new Pace(3, 6, { beat: at(90) });
  play(strong, 300, () => 4, { refresh: at(90), isKnown: true });
  strong.renew();
  assert.ok(strong.level < 3, 'a strong one keeps what it can do');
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
  const pace = new Pace(6, 6, { beat: at(90), isWeak: true });
  assert.deepEqual(halves(pace, 60, () => 20, at(90)).slice(0, 4), [3, 6, 12, 12]);
});

test('a new chapter is a new chance, and a success stays', () => {
  const pace = new Pace(6, 6, { beat: at(90), isWeak: true });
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
  const pace = new Pace(0, 6, { beat: at(90), isWeak: true });
  play(pace, 1000, () => 20, { refresh: at(90) });
  assert.equal(pace.every, 2);
  play(pace, 4000, () => 6, { refresh: at(90) });
  assert.equal(pace.every, 1);
});

test('a strong card never gives up turns of the screen', () => {
  const pace = new Pace(0, 6);
  play(pace, 3000, () => 25);
  assert.equal(pace.every, 1);
});
