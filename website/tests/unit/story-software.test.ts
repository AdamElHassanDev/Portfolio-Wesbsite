import assert from 'node:assert/strict';
import { test } from 'node:test';
import { carry, type Light } from '../../src/story/carry.ts';
import { late } from '../../src/story/handover.ts';
import type { Clock, Place } from '../../src/story/place.ts';
import { software } from '../../src/story/software.ts';
import { add, len, placed, sub, transform, type Vec } from '../../src/world/math.ts';
import type { Frame } from '../../src/world/render/frame.ts';
import { viewOf } from '../../src/world/render/renderer.ts';
import { CELL } from '../../src/world/render/storey.ts';
import { CLOCK, PLACES, nameOf } from './solar-screens.ts';

const TEXTS = [
  '',
  'a',
  'Cedar Bakery',
  'مطعم الأرز',
  'Électroménager',
  'International Constructi',
  'WWWWWWWWWWWWWWWWWWWWWWWW',
];

/** The corners of every window that belongs to the text. Neighbours who are still awake have much weaker lamps. */
function lettersOf({ block }: Frame): Vec[] {
  const { columns, at, light } = block!;
  return [...light.keys()]
    .filter((i) => light[i] > 200)
    .flatMap((i) => {
      const [x, y] = [((i % columns) - columns / 2) * CELL[0], Math.floor(i / columns) * CELL[1]];
      return [add(at, [x, y, 0]), add(at, [x + CELL[0], y + CELL[1], 0])];
    });
}

function assertInside(points: Vec[], frame: Frame, place: Place, message: string) {
  const view = viewOf(frame, place.width / place.height);
  const [left, bottom, right, top] = place.free;
  for (const point of points) {
    const [x, y] = transform(view, point);
    assert.ok(x > left && x < right && y > bottom && y < top, `${message}: ${x.toFixed(3)}, ${y.toFixed(3)}`);
  }
}

test('begins with the picture in which the chapter before ends', () => {
  for (const place of PLACES) assert.deepEqual(software(0, place, CLOCK), late(place, CLOCK));
});

test('every text and its cursor stand inside the free part of every screen, wherever the mouse is', () => {
  for (const [i, place] of PLACES.entries())
    for (const [k, text] of TEXTS.entries())
      for (const t of [0.43, 0.6, 0.83, 1, 1.4, 2]) {
        const pointer: Clock['pointer'] = [((i + k) % 3) - 1, (k % 2) * 2 - 1];
        const frame = software(t, place, { ...CLOCK, pointer, writing: { text, since: 99 } });
        const { matrix } = frame.dots[0];
        const cursor = [-1.12, 1.12].map((x) => transform(matrix, [x, 0, 0]));
        assertInside([...lettersOf(frame), ...cursor], frame, place, `${nameOf(place)}, "${text}" at ${t}`);
      }
});

test('the whole building can be seen once, from the street to the roof', () => {
  for (const place of PLACES) {
    const frame = software(0.21, place, CLOCK);
    const { columns, rows, at } = frame.block!;
    const corners = [-1, 1].flatMap((side) =>
      [-4, rows * CELL[1] + 2].map((y) => add(at, [(side * columns * CELL[0]) / 2, y, 0])),
    );
    assertInside(corners, frame, place, nameOf(place));
  }
});

test('whoever jumps to the contact details finds the whole number, whatever was typed', () => {
  for (const place of PLACES) {
    const lamps = ['', 'Cedar Bakery'].map((text) => {
      const { block } = software(1, place, { ...CLOCK, writing: { text, since: 0 } });
      return block!.light.map((v) => (v > 200 ? 1 : 0));
    });
    assert.deepEqual(lamps[0], lamps[1]);
    assert.ok(lamps[0].filter(Boolean).length > 100);
  }
});

test('whoever writes before the lights do sees every letter at once', () => {
  for (const place of PLACES) {
    const lampsAt = (t: number, writing: Clock['writing']) =>
      software(t, place, { ...CLOCK, writing }).block!.light.map((v) => (v > 200 ? 1 : 0));
    const name = { text: 'Cedar Bakery', since: 2, before: 'Cedar Baker' };
    const all = lampsAt(0.6, name);
    for (const t of [0.05, 0.21, 0.3]) assert.deepEqual(lampsAt(t, { ...name, byHand: true }), all, `at ${t}`);
    assert.ok(
      lampsAt(0.3, name).filter(Boolean).length < all.filter(Boolean).length,
      'otherwise the lights take their time',
    );
    const first = lampsAt(0.1, { text: 'C', since: 0, before: '', byHand: true });
    assert.ok(!first.some(Boolean), 'the name of the service does not flash up');
  }
});

test('the red dot never leaves the picture on its way from the roof to the building', () => {
  for (const place of PLACES)
    for (let t = 0; t <= 0.3; t += 0.01) {
      const frame = software(t, place, CLOCK);
      assertInside([frame.dots[0].matrix.slice(12, 15)], frame, place, `${nameOf(place)} at ${t.toFixed(2)}`);
    }
});

const light = (at: Vec, size: number, reach: number): Light => ({
  dot: { matrix: placed(at, 0.3, size), colour: [1, 0.1, 0], paint: 0.5, horizon: -1 },
  flare: { at: add(at, [0, 0, size]), reach, colour: [1, 0.1, 0], horizon: -1 },
});

test('a light that is carried starts and ends exactly in its places', () => {
  const [eye, later] = [
    [-4, 24, 29],
    [14, 31, -50],
  ];
  const [from, to] = [light([0, 7.4, -1.4], 0.26, 2.6), light([-18, 27, -197], 2.3, 9)];
  const close = (a: Vec, b: Vec) => a.forEach((x, i) => assert.ok(Math.abs(x - b[i]) < 1e-9, `${a} and ${b}`));
  for (const [k, end, camera] of [[0, from, eye] as const, [1, to, later] as const]) {
    const { dot, flare } = carry(from, eye, to, camera, k);
    close(dot.matrix, end.dot.matrix);
    close([...flare.at, flare.reach], [...end.flare.at, end.flare.reach]);
  }

  // In the picture it grows steadily, however far it flies.
  let before = 0;
  for (let k = 0; k <= 1; k += 0.05) {
    const { matrix } = carry(from, eye, to, eye, k).dot;
    const seen = Math.hypot(matrix[0], matrix[1], matrix[2]) / len(sub(matrix.slice(12, 15), eye));
    assert.ok(seen > before);
    before = seen;
  }
});
