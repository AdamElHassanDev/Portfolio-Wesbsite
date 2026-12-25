// What answers a touch in the opening and in Software, and what holds for all of these things.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isDeepStrictEqual } from 'node:util';
import { CHAPTERS } from '../../src/story/index.ts';
import { ROUTER } from '../../src/story/router.ts';
import { FINGER, MOUSE } from '../../src/tricks/aim.ts';
import { BALL } from '../../src/tricks/ballShape.ts';
import { PLATES } from '../../src/world/lettering/sign.ts';
import { len, lerp, sub, transform, type Vec } from '../../src/world/math.ts';
import type { Frame } from '../../src/world/render/frame.ts';
import { RINGS } from '../../src/world/render/shaders/signal.ts';
import { BOARD, WEST } from '../../src/world/scene/plan.ts';
import { PANEL, ROOFS } from '../../src/world/scene/solar.ts';
import { BREAKERS } from '../../src/world/scene/switchboard.ts';
import { CLOCK, nameOf } from './solar-screens.ts';
import { LAPTOP, LAPTOPS, PHONES, SCREENS, Visitor, freeIn, lightIn, on, windowAt } from './touching.ts';

const ROOFTOP: Vec = [-3, 6.3, 2];
/** On the side of the car that one sees from the garden. */
const CAR: Vec = [-12.1, 0.7, -10.1];

test('while nobody touches anything, a picture stays exactly what it was', () => {
  for (const place of SCREENS)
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

test('under a mouse everything answers a little, and then stands as before', () => {
  for (const [chapter, t, find] of [
    ['open', 0, (frame: Frame) => transform(frame.sign!.matrix, [...PLATES.latin.letters[4], 0]).slice(0, 3)],
    ['electrical', 0.76, () => [WEST, BOARD.y + BOARD.height / 2 + 0.2, BOARD.z - 0.2]],
    ['networks', 0.5, () => CAR],
    ['software', 0.5, () => windowAt(new Visitor(LAPTOP), 20, 2)],
  ] as [keyof typeof CHAPTERS, number, (frame: Frame) => Vec][]) {
    const visitor = new Visitor(LAPTOP);
    const before = visitor.see(chapter, t);
    const found = visitor.find(before, find(before), MOUSE);
    assert.ok(found?.lean, chapter);
    found.lean();
    visitor.wait(0.14);
    assert.notDeepEqual(visitor.see(chapter, t), before, `${chapter} moves`);
    visitor.wait(2);
    assert.deepEqual(visitor.see(chapter, t), before, `${chapter} is as it was`);
    assert.equal(visitor.tricks.isMoving, false);
  }
});

/** The moments in which a finger is most likely to come: the word can be read, or the camera is close to something. */
const MOMENTS = {
  open: [0, 0.5],
  solar: [0.1, 0.44, 0.8, 0.9],
  electrical: [0.1, 0.5, 0.76],
  networks: [0.5],
  software: [0.5],
};

test('most of what a phone shows of the picture belongs to the day, where a tap stops it', () => {
  for (const place of PHONES)
    for (const [chapter, moments] of Object.entries(MOMENTS) as [keyof typeof CHAPTERS, number[]][])
      for (const t of moments) {
        const visitor = new Visitor(place);
        visitor.see(chapter, t);
        const seen = ((1 - freeIn(place, chapter)[1]) / 2) * place.height;
        let [all, answering] = [0, 0];
        for (let x = 5; x < place.width; x += 10)
          for (let y = 5; y < seen; y += 10) {
            all++;
            const found = visitor.tricks.find({ x, y, reach: FINGER });
            if (found && !found.isLarge) answering++;
          }
        const share = Math.round((100 * answering) / all);
        assert.ok(share < 40, `${chapter} ${t} on ${nameOf(place)}: ${share} %`);
      }
});

test('light runs over the panels under a tap, and it means the day as well', () => {
  const visitor = new Visitor(LAPTOP);
  const see = () => visitor.see('solar', 0.8);
  const { at, columns } = ROOFS[0];
  const middle = at((columns / 2) * PANEL.width, PANEL.length / 2);
  assert.equal(see().touched?.gleam, undefined);
  assert.ok(visitor.find(see(), middle, MOUSE)?.isLarge);
  visitor.tap(see(), middle, 'the panel', MOUSE);
  visitor.wait(0.2);
  assert.ok(see().touched?.gleam);
});

test('what one should find stands beside the text and above the control on every screen', () => {
  for (const place of SCREENS) {
    const visitor = new Visitor(place);
    visitor.tricks.bring(BALL);
    const expectFree = (chapter: keyof typeof CHAPTERS, t: number, placeOf: (frame: Frame) => Vec) => {
      const frame = visitor.see(chapter, t);
      const { x, y } = on(frame, place, placeOf(frame));
      const [left, bottom, right, top] = freeIn(place, chapter);
      const [across, up] = [(2 * x) / place.width - 1, 1 - (2 * y) / place.height];
      const isFree = across > left && across < right && up > bottom && up < top;
      assert.ok(isFree, `${chapter} ${t} at ${Math.round(x)}, ${Math.round(y)} on ${nameOf(place)}`);
    };
    expectFree('solar', 0.44, ({ bodies }) => bodies![0].joints[0].slice(12, 15));
    for (const { room } of BREAKERS) expectFree('electrical', 0.76, () => lerp(...room, 0.5));
    expectFree('networks', 0.5, () => ROOFTOP);
    expectFree('software', 0.5, (frame) => windowAt(visitor, ...lightIn(frame)));
  }
});

test('every chapter can give a hint, and changes nothing by it', () => {
  for (const [chapter, t] of [
    ['electrical', 0.75],
    ['networks', 0.5],
    ['software', 0.5],
  ] as const) {
    const visitor = new Visitor();
    const before = visitor.see(chapter, t);
    visitor.tricks.hint(chapter);
    let changes = 0;
    for (let i = 0; i < 60; i++) {
      visitor.wait(0.1);
      if (!isDeepStrictEqual(visitor.see(chapter, t), before)) changes++;
    }
    assert.ok(changes > 2, `${chapter} shows something`);
    assert.deepEqual(visitor.see(chapter, t), before);
    assert.equal(visitor.tricks.isMoving, false, chapter);
  }
});

// --- The sign ---

test('every letter of the sign goes out under a finger, tries a few times and burns again', () => {
  for (const place of SCREENS) {
    const isArabic = place.language === 'ar';
    const { letters } = PLATES[isArabic ? 'arabic' : 'latin'];
    letters.forEach(([x, y], i) => {
      // An Arabic word goes out as a whole: without its first letters it could be read as another one.
      const together = [...letters.keys()].filter((k) => (isArabic ? letters[k][1] === y : k === i));
      const visitor = new Visitor(place);
      const before = visitor.see('open', 0);
      visitor.tap(before, transform(before.sign!.matrix, [x, y, 0]).slice(0, 3), `letter ${i}`);
      const lit = () => visitor.see('open', 0).sign!.lit;
      visitor.wait(0.2);
      const dark = lit().map((v, k) => v < before.sign!.lit[k] / 10);
      assert.deepEqual(
        [...dark.keys()].filter((k) => dark[k] && before.sign!.lit[k] > 0),
        together,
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

const lightOf = ({ block }: Frame, column: number, row: number) => block!.light[row * block!.columns + column];
const isLit = (frame: Frame, column: number, row: number) => lightOf(frame, column, row) > 200;
/** The word can be read, and nothing else is going to change. */
const READ = 0.5;

/** The windows that are not as the building lights them. */
const changedIn = (frame: Frame, { block }: Frame) =>
  [...block!.light.keys()].filter((i) => frame.block!.light[i] > 200 !== block!.light[i] > 200);

test('a click switches the light of one window, and the next one switches it back', () => {
  for (const place of LAPTOPS)
    for (const [column, row] of [
      [1, 1],
      [20, 2],
    ]) {
      const visitor = new Visitor(place);
      const see = () => visitor.see('software', READ);
      const before = see();
      assert.equal(isLit(before, column, row), false);
      const toggle = () => {
        visitor.tap(see(), windowAt(visitor, column, row), 'a window', MOUSE);
        visitor.wait(1);
        return changedIn(see(), before);
      };
      assert.deepEqual(toggle(), [row * before.block!.columns + column], nameOf(place));
      assert.deepEqual(toggle(), []);
    }
});

test('a finger on a light switches a whole apartment, so that something of it is seen beside the finger', () => {
  for (const place of PHONES) {
    const visitor = new Visitor(place);
    const see = () => visitor.see('software', READ);
    const before = see();
    const { columns, rows } = before.block!;
    const [column, row] = lightIn(before);
    const i = row * columns + column;
    const press = () => {
      visitor.tap(see(), windowAt(visitor, column, row), 'an apartment');
      visitor.wait(1);
      return changedIn(see(), before);
    };
    const switched = press();
    assert.ok([i - 1, i, i + 1].every((k) => switched.includes(k)) && switched.every((k) => Math.abs(k - i) < 3));
    const [left, right] = [switched[0], switched.at(-1)! + 1].map(
      (k) => on(before, place, windowAt(visitor, k % columns, row)).x,
    );
    assert.ok(right - left > 18, `${right - left} pixels on ${nameOf(place)}`);
    assert.deepEqual(press(), [], 'and back');
    assert.deepEqual(see().block, before.block, 'just as bright as before');
    assert.equal(visitor.find(see(), windowAt(visitor, columns / 2, rows - 2)), null, 'in the dark it stops the day');
  }
});

test('the hint of the windows stays away from the word', () => {
  for (const place of SCREENS) {
    const visitor = new Visitor(place);
    const { block } = visitor.see('software', READ);
    const { light, columns } = block!;
    const cellOf = (i: number) => [i % columns, Math.floor(i / columns)];
    visitor.tricks.hint('software');
    visitor.wait(0.2);
    const now = visitor.see('software', READ).block!.light;
    const changed = [...light.keys()].filter((i) => now[i] !== light[i]);
    assert.equal(changed.length, 3, nameOf(place));
    for (const i of light.keys())
      if (light[i] > 200)
        for (const k of changed) {
          const [[a, b], [c, d]] = [cellOf(i), cellOf(k)];
          assert.ok(Math.max(Math.abs(a - c), Math.abs(b - d)) > 3, `${c}, ${d} beside ${a}, ${b} on ${nameOf(place)}`);
        }
    // Whoever has seen it tries that window.
    const [column, row] = cellOf(changed[1]);
    visitor.wait(2);
    visitor.tap(visitor.see('software', READ), windowAt(visitor, column, row), 'the hint');
    visitor.wait(1);
    const switched = changedIn(visitor.see('software', READ), { block } as Frame);
    assert.ok(switched.includes(changed[1]) && switched.every((i) => Math.abs(i - changed[1]) < 3), nameOf(place));
  }
});

test('a letter of the word loses the light of a window too', () => {
  const visitor = new Visitor(LAPTOP);
  const before = visitor.see('software', READ);
  const { light, columns } = before.block!;
  const i = light.findIndex((v) => v > 200);
  const cell = [i % columns, Math.floor(i / columns)] as const;
  visitor.tap(before, windowAt(visitor, ...cell), 'a window', MOUSE);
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

test('nobody can spoil the phone number', () => {
  for (const place of SCREENS) {
    const visitor = new Visitor(place);
    for (const [column, row] of [
      [0, 1],
      [24, 10],
    ])
      for (const reach of [FINGER, MOUSE])
        assert.equal(
          visitor.find(visitor.see('software', 1.5), windowAt(visitor, column, row), reach),
          null,
          nameOf(place),
        );
  }
});

test('when the building writes something else, all windows are its own again', () => {
  for (const [name, t, clock] of [
    ['the phone number', 1.3, {}],
    ['what a visitor types', READ, { writing: { text: 'Hotel', since: 5, before: '' } }],
  ] as const) {
    const visitor = new Visitor(LAPTOP);
    visitor.tap(visitor.see('software', READ), windowAt(visitor, 4, 1), 'a window', MOUSE);
    visitor.wait(1);
    visitor.see('software', READ);
    const { block } = CHAPTERS.software(t, LAPTOP, { ...CLOCK, ...clock });
    assert.deepEqual(visitor.see('software', t, clock).block, block, name);
  }
});

test('after a while the people in the building have switched everything back', () => {
  const visitor = new Visitor(LAPTOP);
  const before = visitor.see('software', READ).block;
  for (const column of [2, 5, 9])
    visitor.tap(visitor.see('software', READ), windowAt(visitor, column, 1), 'a window', MOUSE);
  visitor.wait(8);
  assert.notDeepEqual(visitor.see('software', READ).block, before);
  visitor.wait(10);
  assert.deepEqual(visitor.see('software', READ).block, before);
});

test('far away the windows are too small to be meant', () => {
  const visitor = new Visitor(PHONES.at(-1));
  const frame = visitor.see('networks', 1);
  assert.equal(visitor.find(frame, windowAt(visitor, 20, 10), MOUSE), null);
});

// --- The signal ---

const TERRACE: Vec = [-2, 3.2, 8];
const GARDEN: Vec = [-12, 0, 14];

test('a tap on the roof sends a ring from there, and the router answers when it has arrived', () => {
  for (const place of SCREENS) {
    const visitor = new Visitor(place);
    const rings = () => visitor.see('networks', 0.5).touched?.rings ?? [];
    const lamp = () => visitor.see('networks', 0.5).dots[0].colour[0];
    visitor.tap(visitor.see('networks', 0.5), ROOFTOP, 'the net');
    visitor.wait(0.1);
    const [[x, y, z, run], ...more] = rings();
    assert.ok(len(sub([x, y, z], ROOFTOP)) < 0.2, `it comes from ${[x, y, z]} on ${nameOf(place)}`);
    assert.ok(run > 0.5 && !more.length, 'the router has not heard it yet');
    assert.equal(lamp(), 1);
    visitor.wait(len(sub(ROOFTOP, ROUTER)) / 10);
    assert.deepEqual(rings().at(-1)!.slice(0, 3), ROUTER);
    assert.ok(lamp() < 0.8, 'its lamp blinks');
    visitor.wait(6);
    assert.equal(visitor.tricks.isMoving, false);
    assert.deepEqual(rings(), []);
  }
});

test('beside the roof, and while the net is not there, a tap belongs to the day', () => {
  const visitor = new Visitor();
  assert.equal(visitor.find(visitor.see('networks', 0.1), ROOFTOP), null, 'before the net is there');
  assert.equal(visitor.find(visitor.see('networks', 0.5), TERRACE), null, 'on the word');
  assert.equal(visitor.find(visitor.see('networks', 0.5), GARDEN), null, 'in the garden');
  assert.equal(visitor.find(visitor.see('networks', 0.5), [-24, 0, 14]), null, 'on the land around');
  assert.equal(visitor.find(visitor.see('networks', 0.8), ROOFTOP), null, 'when it goes to sleep');
  assert.equal(visitor.find(visitor.see('solar', 0.5), [0, 3.1, 8]), null, 'by day');
});

test('many quick taps never ask for more rings than can be drawn', () => {
  const visitor = new Visitor();
  for (let i = 0; i < 12; i++) visitor.tap(visitor.see('networks', 0.5), ROOFTOP, 'the net');
  visitor.wait(1);
  assert.ok(visitor.see('networks', 0.5).touched!.rings!.length <= RINGS);
});

// --- The car ---

test('the car blinks twice when it is unlocked, and once when it is locked', () => {
  const visitor = new Visitor(LAPTOP);
  const before = visitor.see('networks', 0.5);
  const blinks = () => {
    visitor.tap(visitor.see('networks', 0.5), CAR, 'the car');
    let [count, wasOn] = [0, false];
    while (visitor.tricks.isMoving) {
      visitor.wait(0.02);
      const lamps = visitor.see('networks', 0.5).flares.slice(before.flares.length);
      const isOn = lamps.some(({ colour }) => colour[0] > 0.5);
      if (isOn && !wasOn) count++;
      wasOn = isOn;
    }
    return count;
  };
  assert.deepEqual([blinks(), blinks(), blinks()], [2, 1, 2]);
  assert.deepEqual(visitor.see('networks', 0.5), before);
});

test('behind the house nobody can touch the car', () => {
  const visitor = new Visitor(LAPTOP);
  assert.equal(visitor.find(visitor.see('open', 0.5), CAR, MOUSE), null);
});
