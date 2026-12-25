import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CORNERS, WEAK, choose, finest, levels, within, type Quality } from '../../src/scripts/stage/quality.ts';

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
      const seen = plenty ? Math.max(density, 2) : Math.min(density, 2);
      assert.ok(list[0].ratio <= seen + 1e-9, 'never more pixels than can be seen');
      assert.ok(pixels[0] <= 8.3e6 + 1);
      assert.ok(Math.min(...pixels) >= Math.min(width * height, 0.6e6) - 1, 'never so few that it looks bad');
      for (let i = 1; i < list.length; i++) {
        assert.ok(pixels[i] <= pixels[i - 1] && pixels[i] >= pixels[i - 1] * 0.7, 'no visible leap between two levels');
        assert.ok(list[i].shadow <= list[i - 1].shadow && list[i].leaves <= list[i - 1].leaves);
      }
    });

test('the level that was chosen is found again by its pixels', () => {
  for (let width = 320; width < 1400; width += 7)
    for (const isPlain of [false, true]) {
      const height = 612;
      const list = levels(width, height, 3, 0, isPlain);
      const counts = list.map(({ ratio }) => ratio ** 2 * width * height);
      list.forEach(({ ratio }, level) => {
        const found = within(counts, ratio ** 2 * (width * height));
        // The last level has the pixels of the one before and fewer leaves.
        assert.equal(counts[found], counts[level], `level ${level} of ${width} x ${height}`);
      });
      assert.equal(within(counts, Infinity), 0);
      assert.equal(within(counts, 1), counts.length - 1, 'there is nothing quicker than the quickest');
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
  const level = await choose(list, area, () => always, time);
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

/** Milliseconds that an Adreno 610 has needed for the fewest pixels, on a phone with 90 turns of the screen a second. */
const ANSWERS = { 'has just been unlocked': 9.8, 'was unlocked a moment ago': 10.8, 'rests and is slow': 17.2 };
for (const [when, fewest] of Object.entries(ANSWERS))
  test(`a weak card never begins with more than it can move, when the phone ${when}`, async () => {
    const [area, turn] = [384 * 591, 1000 / 90];
    const list = levels(384, 591, 2.8125, 0, true);
    const limits = { ...WEAK, good: WEAK.good * turn };
    const level = await choose(
      list,
      area,
      () => fewest * CORNERS,
      () => Promise.resolve(fewest),
      limits,
    );
    // At full speed it needs 7.6 ms for the corners and 2.3 ms for the pixels of its quickest level.
    const taken = 7.6 + 2.3 * (list[level].ratio / list.at(-1)!.ratio) ** 2;
    assert.ok(taken < turn, `ratio ${list[level].ratio.toFixed(2)} takes ${taken.toFixed(1)} ms`);
  });

test('a graphics card that was asleep gets a second chance', async () => {
  const [awake, asleep] = [await chosen(1.5, 7), await chosen(1.5, 7, 1)];
  assert.equal(asleep.level, awake.level);
});

test('a picture that stands still gets every pixel of the screen when there is time for them, and never more', () => {
  const { width, height, density } = SCREENS[1];
  assert.equal(finest(width, height, density, 9e6), density);
  assert.equal(finest(width, height, density, width * height), 1);
  assert.ok(finest(2560, 1440, 3, Infinity) < 3, 'the largest screens would take too much memory');
});

test('a processor alone cannot do it, and is asked only once', async () => {
  assert.deepEqual(await chosen(90, 300), { level: -1, last: 8, asked: 1, taken: Infinity });
});
