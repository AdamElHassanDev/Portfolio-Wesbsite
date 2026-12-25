import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Language } from '../../src/i18n/languages.ts';
import { electrical } from '../../src/story/electrical.ts';
import { afternoon, dusk } from '../../src/story/handover.ts';
import type { Place } from '../../src/story/place.ts';
import { TABLE, createCable, pose, type Cable } from '../../src/world/lettering/cable.ts';
import { LANE } from '../../src/world/lettering/cableLetters.ts';
import { route } from '../../src/world/lettering/cableRoute.ts';
import { laid } from '../../src/world/lettering/slack.ts';
import { transform, type Vec } from '../../src/world/math.ts';
import { WORDS } from '../../src/world/parts.ts';
import type { Frame } from '../../src/world/render/frame.ts';
import { viewOf } from '../../src/world/render/renderer.ts';
import { BOARD, WEST } from '../../src/world/scene/plan.ts';
import { CLOCK, PLACES, nameOf } from './solar-screens.ts';

const at = (t: number, place: Place) => electrical(t, place, CLOCK);
const steps = (from: number, to: number, count: number) =>
  Array.from({ length: count + 1 }, (_, i) => from + ((to - from) * i) / count);

const LANGUAGES = Object.keys(WORDS) as Language[];
const cables = new Map(LANGUAGES.map((language) => [language, createCable(WORDS[language].cable)]));

/** What a ring of the table says: its place, the metres along the live cable, and whether it is loose, laid or in the wall. */
interface Ring {
  place: Vec;
  beside: number;
  state: number;
}

/** The camera is closest to the board. */
const CLOSEST = 0.75;
/** It has risen so far that the whole word is in the picture again. */
const ABOVE = 0.9;

/** The three cables after a share of the work, ring by ring. */
function ringsOf(cable: Cable, pull: number): Ring[][] {
  const table = pose(cable, pull, new Float32Array(TABLE.width * TABLE.height * 4));
  const cell = (row: number, i: number) => (row * TABLE.width + i) * 4;
  return [0, 1, 2].map((lane) =>
    Array.from({ length: TABLE.width }, (_, i) => ({
      place: [...table.subarray(cell(lane * 3, i), cell(lane * 3, i) + 3)],
      beside: table[cell(lane * 3 + 1, i) + 3],
      state: table[cell(lane * 3 + 2, i) + 3],
    })),
  );
}

/** Corners of the front of the breaker box. */
const FRONT: Vec[] = [BOARD.y, BOARD.y + BOARD.height].flatMap((y) =>
  [-1, 1].map((side) => [WEST - BOARD.depth, y, BOARD.z + (side * BOARD.width) / 2]),
);

/** The room between some points and the nearest edge of the free part, as a share of that part. */
function room(points: Vec[], frame: Frame, place: Place) {
  const view = viewOf(frame, place.width / place.height);
  const [left, bottom, right, top] = place.free;
  const [w, h] = [right - left, top - bottom];
  return Math.min(
    ...points.flatMap((point) => {
      const [x, y] = transform(view, point);
      return [(x - left) / w, (right - x) / w, (y - bottom) / h, (top - y) / h];
    }),
  );
}

test('begins with the afternoon and ends with the dusk', () => {
  for (const place of PLACES) {
    const { cable, ...first } = at(0, place);
    const { cable: before, ...picture } = afternoon(place, CLOCK);
    assert.deepEqual(first, picture);
    assert.deepEqual([cable?.pull, cable?.current[1]], [before?.pull, 0]);
    assert.deepEqual(at(1, place), dusk(place, CLOCK));
  }
});

test('the whole tangle is in the picture before the first cable moves', () => {
  for (const place of PLACES) {
    const loose = ringsOf(cables.get(place.language)!, 0)
      .flat()
      .filter(({ state }) => state === 0);
    const free = room(
      loose.map((ring) => ring.place),
      at(0.14, place),
      place,
    );
    assert.ok(free > 0, `${nameOf(place)}: ${free}`);
  }
});

test('the word, and then the board, stay clear of the text on every screen', () => {
  for (const place of PLACES) {
    const { corners } = route(WORDS[place.language].cable);
    for (const t of steps(0.42, 0.6, 18))
      assert.ok(room(corners, at(t, place), place) > 0.02, `${nameOf(place)}: the word at ${t}`);
    for (const t of [...steps(0.565, 0.6, 7), CLOSEST])
      assert.ok(room(FRONT, at(t, place), place) > 0.03, `${nameOf(place)}: the board at ${t}`);
  }
});

test('the lamps go on only after the current has come through the word', () => {
  for (const place of PLACES) {
    const frames = steps(0.36, 0.6, 240).map((t) => at(t, place));
    // Until then they have the red of the logo.
    const lit = frames.find(({ dots }) => dots.some(({ colour }) => colour[0] > 0.6));
    assert.ok(lit?.cable && lit.cable.pull === 1 && lit.cable.current[0] >= 1, nameOf(place));
    const digits = frames.find(({ board }) => board > 0);
    const arrived = digits?.cable?.current[0] ?? 0;
    // In Arabic the current comes out of the board, so the digits are first there.
    assert.ok(place.language === 'ar' ? arrived === 0 : arrived >= 1, `${nameOf(place)}: ${arrived}`);
  }
});

test('the last sun falls on the board, and the word glows on the dark wall while the camera rises', () => {
  for (const place of PLACES) {
    const [close, above] = [at(CLOSEST, place), at(ABOVE, place)];
    assert.ok(Math.abs(close.sun.height) < 1, `the sun stands at ${close.sun.height}`);
    assert.ok(above.sun.height < -3 && above.cable!.current[1] > 0.5);
    const free = room(route(WORDS[place.language].cable).corners, above, place);
    assert.ok(free > 0.04, `${nameOf(place)}: ${free}`);
  }
});

test('the loose cables hang in front of the wall', () => {
  for (const [language, cable] of cables)
    for (const pull of steps(0, 1, 40))
      ringsOf(cable, pull).forEach((rings, lane) => {
        const hand = laid(cable.loose[lane], pull);
        rings.forEach(({ place, state }, i) => {
          assert.ok(place.every(Number.isFinite), `${language} at ${pull}`);
          // Close to the hand that lays it, a cable may still come out of the wall.
          if (state !== 0 || cable.along[lane * TABLE.width + i] < hand + 1) return;
          assert.ok(place[0] < WEST - cable.radius / 2, `${language} at ${pull}: ${place}`);
        });
      });
});

test('in the finished word the cables keep the same distance everywhere', () => {
  for (const [language, cable] of cables) {
    const { size, corners } = route(WORDS[language].cable);
    const [upper, live, lower] = ringsOf(cable, 1);
    const metres = cable.along.subarray(TABLE.width, 2 * TABLE.width);
    for (const { place, beside, state } of [...upper, ...lower]) {
      const [x, y, z] = place;
      if (state !== 1 || x > WEST - cable.radius * 0.3 || z < corners[0][2] || z > corners[1][2]) continue;
      const next = Math.max(
        1,
        metres.findIndex((m) => m >= beside),
      );
      const [a, b] = [live[next - 1].place, live[next].place];
      const k = (beside - metres[next - 1]) / (metres[next] - metres[next - 1]);
      const away = Math.hypot(y - a[1] - (b[1] - a[1]) * k, z - a[2] - (b[2] - a[2]) * k);
      assert.ok(Math.abs(away / (LANE * size) - 1) < 0.02, `${language}: ${away} at ${place}`);
    }
  }
});
