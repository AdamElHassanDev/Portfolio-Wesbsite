import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Pace, choose, levels, type Quality } from '../../src/scripts/stage/quality.ts';

const SCREENS = [
  { name: 'cheap phone', width: 360, height: 736, density: 2 },
  { name: 'phone', width: 393, height: 788, density: 3 },
  { name: 'small phone at density 1', width: 320, height: 500, density: 1 },
  { name: 'laptop', width: 1440, height: 812, density: 1 },
  { name: 'laptop with a fine screen', width: 1512, height: 860, density: 2 },
  { name: '4K without scaling', width: 3840, height: 2072, density: 1 },
  { name: '4K with scaling', width: 1920, height: 992, density: 2 },
];

for (const { name, width, height, density } of SCREENS)
  for (const plenty of [0, Infinity])
    test(`levels for a ${name}${plenty ? ' with a very strong graphics card' : ''}`, () => {
      const list = levels(width, height, density, plenty);
      const pixels = list.map(({ ratio }) => width * height * ratio ** 2);
      const shadow = (name.includes('phone') ? 1024 : 2048) * (plenty ? 2 : 1);
      assert.ok(list.length >= 2);
      assert.deepEqual(list[0], { ratio: list[0].ratio, shadow, leaves: 1 });
      assert.ok(list[0].ratio <= (plenty ? 2 : Math.min(density, 2)) + 1e-9, 'never more pixels than can be seen');
      assert.ok(pixels[0] <= 8.3e6 + 1);
      assert.ok(Math.min(...pixels) >= Math.min(width * height, 0.6e6) - 1, 'never so few that it looks bad');
      for (let i = 1; i < list.length; i++) {
        assert.ok(pixels[i] <= pixels[i - 1] && pixels[i] >= pixels[i - 1] * 0.7, 'no visible leap between two levels');
        assert.ok(list[i].shadow <= list[i - 1].shadow && list[i].leaves <= list[i - 1].leaves);
      }
    });

test('the plain programs give up nothing but pixels', () => {
  for (const { name, width, height, density } of SCREENS) {
    const plain = levels(width, height, density, 0, true);
    const last = plain.at(-1)!;
    assert.ok(
      plain.every(({ shadow }) => shadow === 1024),
      'a new shadow map would stop the day for a moment',
    );
    assert.ok(
      plain.every(({ leaves }) => leaves === 1),
      'they choose their leaves themselves',
    );
    const least = Math.min(1, Math.sqrt(0.6e6 / (width * height)));
    assert.ok(last.ratio >= least * (name.includes('phone') ? 0.848 : 1) - 1e-9, `${name}: ${last.ratio}`);
    for (let i = 1; i < plain.length; i++)
      assert.ok(plain[i].ratio >= plain[i - 1].ratio * 0.83, 'no visible leap between two levels');
  }
});

test('only the time that is left makes the picture finer than the screen', () => {
  const [width, height] = [2048, 996];
  const best = (plenty: number) => levels(width, height, 1, plenty)[0];
  assert.deepEqual(best(20e6), { ratio: 2, shadow: 4096, leaves: 1 });
  assert.ok(Math.abs(best(4e6).ratio ** 2 * width * height - 4e6) < 1, 'as many pixels as the card has time for');
  assert.deepEqual(best(3e6), { ratio: 1, shadow: 4096, leaves: 1 }, 'a little more would not be seen');
  assert.deepEqual(levels(width, height, 1, 1.5e6), levels(width, height, 1), 'a card with enough to do gets nothing');
  const list = levels(width, height, 1, 20e6);
  assert.ok(
    list.every(({ ratio, shadow }) => shadow < 4096 || ratio >= 1),
    'whoever has to save saves on the shadows too',
  );
});

/** The level for a graphics card that needs some time for every picture and more for every million pixels. */
async function chosen(always: number, million: number, coldPictures = 0) {
  const area = 1920 * 992;
  const list = levels(1920, 992, 2);
  let asked = 0;
  const time = ({ ratio }: Quality) => {
    const cold = asked++ < coldPictures ? 2.5 : 1;
    return Promise.resolve((always + (million * area * ratio ** 2) / 1e6) * cold);
  };
  const level = await choose(list, area, always, time);
  const taken = level < 0 ? Infinity : always + (million * area * list[level].ratio ** 2) / 1e6;
  return { level, last: list.length - 1, asked, taken };
}

test('the first level follows from what the graphics card can do', async () => {
  const strong = await chosen(0.3, 0.3);
  assert.equal(strong.level, 0, 'a strong card draws every pixel');
  assert.equal(strong.asked, 2, 'and proves it at once');
  const weak = await chosen(1.5, 7);
  assert.ok(weak.level > 0 && weak.level < weak.last, 'a weak one draws fewer');
  assert.ok(weak.taken <= 13 && weak.taken > 8, `as many as it can: ${weak.taken}`);
  const poor = await chosen(5, 13);
  assert.equal(poor.level, poor.last, 'a very weak one the fewest');
});

test('a graphics card that was asleep gets a second chance', async () => {
  const [awake, asleep] = [await chosen(1.5, 7), await chosen(1.5, 7, 1)];
  assert.equal(asleep.level, awake.level);
});

test('a processor alone cannot do it, and is asked only once', async () => {
  assert.deepEqual(await chosen(90, 300), { level: -1, last: 8, asked: 1, taken: Infinity });
});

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
