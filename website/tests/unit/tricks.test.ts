// What answers a touch in the opening and in Software, and what holds for all of these things.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AT, windows } from '../../src/story/apartments.ts';
import { CHAPTERS } from '../../src/story/index.ts';
import { PLATES } from '../../src/world/lettering/sign.ts';
import { add, transform, type Vec } from '../../src/world/math.ts';
import type { Frame } from '../../src/world/render/frame.ts';
import { CELL } from '../../src/world/render/storey.ts';
import { CLOCK, PLACES, nameOf } from './solar-screens.ts';
import { LAPTOP, MOUSE, PHONE, Visitor, on } from './touching.ts';

test('while nobody touches anything, a picture stays exactly what it was', () => {
  for (const place of PLACES)
    for (const chapter of Object.keys(CHAPTERS) as (keyof typeof CHAPTERS)[])
      for (const t of [0, 0.4, 0.8]) {
        const { tricks } = new Visitor(place);
        const frame = CHAPTERS[chapter](t, place, CLOCK);
        tricks.advance(1);
        assert.equal(tricks.dress(frame, [place.width, place.height]), frame, `${chapter} on ${nameOf(place)}`);
        assert.equal(tricks.isMoving, false);
      }
});

test('nothing answers before the first picture', () => {
  assert.equal(new Visitor().tricks.find({ x: 100, y: 100, reach: 22 }), null);
});

// --- The sign ---

test('every letter of the sign goes out under a finger, tries a few times and burns again', () => {
  for (const place of PLACES) {
    const { letters } = PLATES[place.language === 'ar' ? 'arabic' : 'latin'];
    letters.forEach(([x, y], i) => {
      const visitor = new Visitor(place);
      const before = visitor.see('open', 0);
      visitor.tap(before, transform(before.sign!.matrix, [x, y, 0]).slice(0, 3), `letter ${i}`);
      const lit = () => visitor.see('open', 0).sign!.lit;
      visitor.wait(0.2);
      const dark = lit().map((v, k) => v < before.sign!.lit[k] / 10);
      assert.deepEqual(
        [...dark.keys()].filter((k) => dark[k] && before.sign!.lit[k] > 0),
        [i],
        `on ${nameOf(place)}`,
      );
      visitor.wait(2);
      assert.deepEqual(lit(), before.sign!.lit);
      assert.equal(visitor.tricks.isMoving, false);
    });
  }
});

test('a letter answers as long as it is dark, but not before it has ever burned', () => {
  const visitor = new Visitor();
  const early = visitor.see('open', 0, { intro: 1 });
  const at = (frame: Frame, i: number) => {
    const [x, y] = PLATES.latin.letters[i];
    return transform(frame.sign!.matrix, [x, y, 0]).slice(0, 3);
  };
  assert.equal(visitor.find(early, at(early, 5)), null);
  const late = visitor.see('open', 0);
  visitor.tap(late, at(late, 5), 'a letter');
  visitor.wait(0.2);
  const dark = visitor.see('open', 0);
  assert.ok(visitor.find(dark, at(dark, 5)), 'otherwise a second tap would stop the day');
});

// --- The windows ---

/** The middle of a window in the block. */
const windowAt = (visitor: Visitor, column: number, row: number): Vec =>
  add(AT, [(column + 0.5 - windows(visitor.place)[0] / 2) * CELL[0], (row + 0.5) * CELL[1], 0.5]);
const lightOf = ({ block }: Frame, column: number, row: number) => block!.light[row * block!.columns + column];
const isLit = (frame: Frame, column: number, row: number) => lightOf(frame, column, row) > 200;
/** The word can be read, and nothing else is going to change. */
const READ = 0.5;

test('a tap switches the light of one window, and the next one switches it back', () => {
  for (const place of PLACES)
    for (const cell of [
      [1, 1],
      [20, 2],
    ] as const) {
      const visitor = new Visitor(place);
      const before = visitor.see('software', READ);
      const changed = () => {
        const { light } = visitor.see('software', READ).block!;
        return [...light.keys()].filter((i) => light[i] > 200 !== before.block!.light[i] > 200);
      };
      assert.equal(isLit(before, ...cell), false);
      const toggle = () => visitor.tap(visitor.see('software', READ), windowAt(visitor, ...cell), 'a window');
      toggle();
      visitor.wait(1);
      assert.deepEqual(changed(), [cell[1] * before.block!.columns + cell[0]], nameOf(place));
      toggle();
      visitor.wait(1);
      assert.deepEqual(changed(), []);
    }
});

test('a letter of the word loses the light of a window too', () => {
  const visitor = new Visitor(LAPTOP);
  const before = visitor.see('software', READ);
  const { light, columns } = before.block!;
  const i = light.findIndex((v) => v > 200);
  const cell = [i % columns, Math.floor(i / columns)] as const;
  visitor.tap(before, windowAt(visitor, ...cell), 'a window');
  visitor.wait(1);
  assert.equal(lightOf(visitor.see('software', READ), ...cell), 0);
});

test('a stroke across the front draws a line without gaps', () => {
  const visitor = new Visitor();
  const frame = visitor.see('software', READ);
  const point = (column: number, row: number) => on(frame, visitor.place, windowAt(visitor, column, row), 0);
  const { tricks } = visitor;
  assert.ok(tricks.stroke(point(3, 1), true));
  assert.ok(tricks.stroke(point(30, 4), false));
  visitor.wait(1);
  const after = visitor.see('software', READ);
  for (let column = 3; column <= 30; column++)
    assert.ok(
      [1, 2, 3, 4].some((row) => isLit(after, column, row)),
      `column ${column}`,
    );
  // Off the edge of the building the finger still draws, as long as it stays down.
  assert.ok(tricks.stroke({ x: -50, y: 10, reach: 0 }, false));
  assert.equal(tricks.stroke({ x: -50, y: 10, reach: 0 }, true), false, 'but nothing begins there');
});

test('elsewhere a stroke is nothing, so the page can move', () => {
  const visitor = new Visitor();
  visitor.see('solar', 0.5);
  assert.equal(visitor.tricks.stroke({ x: 200, y: 200, reach: 0 }, true), false);
});

test('when the building writes something else, all windows are its own again', () => {
  for (const [name, t, clock] of [
    ['the phone number', 1.3, {}],
    ['what a visitor types', READ, { writing: { text: 'Hotel', since: 5, before: '' } }],
  ] as const) {
    const visitor = new Visitor();
    visitor.tap(visitor.see('software', READ), windowAt(visitor, 4, 1), 'a window');
    visitor.wait(1);
    visitor.see('software', READ);
    const { block } = CHAPTERS.software(t, PHONE, { ...CLOCK, ...clock });
    assert.deepEqual(visitor.see('software', t, clock).block, block, name);
  }
});

test('after a while the people in the building have switched everything back', () => {
  const visitor = new Visitor();
  const before = visitor.see('software', READ).block;
  for (const column of [2, 5, 9]) visitor.tap(visitor.see('software', READ), windowAt(visitor, column, 1), 'a window');
  visitor.wait(8);
  assert.notDeepEqual(visitor.see('software', READ).block, before);
  visitor.wait(10);
  assert.deepEqual(visitor.see('software', READ).block, before);
});

test('far away the windows are too small to be meant', () => {
  const visitor = new Visitor(PLACES.find(({ width }) => width === 320));
  const frame = visitor.see('networks', 1);
  assert.equal(visitor.find(frame, windowAt(visitor, 20, 10), MOUSE), null);
});
