import assert from 'node:assert/strict';
import { test } from 'node:test';
import { EVENING } from '../../src/story/evening.ts';
import { FLIGHT } from '../../src/story/flight.ts';
import { night } from '../../src/story/handover.ts';
import { hillside } from '../../src/story/hillside.ts';
import { opening } from '../../src/story/opening.ts';
import type { Clock, Place } from '../../src/story/place.ts';
import { PLATES } from '../../src/world/lettering/sign.ts';
import { len, sub, transform, type Vec } from '../../src/world/math.ts';
import type { Frame } from '../../src/world/render/frame.ts';
import { viewOf } from '../../src/world/render/renderer.ts';
import { CLOCK, PLACES, nameOf } from './solar-screens.ts';

const steps = (from: number, to: number, count: number) =>
  Array.from({ length: count + 1 }, (_, i) => from + ((to - from) * i) / count);
const film = (intro: number, place: Place, pointer: Clock['pointer'] = [0, 0]) =>
  opening(0, place, { ...CLOCK, intro, pointer });

/** The corners of the writing on the screen, from −1 to 1. */
function writing(frame: Frame, place: Place): Vec[] {
  const { sign } = frame;
  if (!sign) return [];
  const { width, height, low } = PLATES[place.language === 'ar' ? 'arabic' : 'latin'];
  const view = viewOf(frame, place.width / place.height);
  return [0, width].flatMap((x) => [low, height].map((y) => transform(view, transform(sign.matrix, [x, y, 1.4]))));
}
const onScreen = (frame: Frame, place: Place, at: Vec) => transform(viewOf(frame, place.width / place.height), at);
const placeOf = ({ dots }: Frame) => dots[0].matrix.slice(12, 15);

test('ends exactly as the night begins, whether the film has finished or not', () => {
  for (const place of PLACES)
    for (const intro of [0, 3, 99]) {
      const clock = { ...CLOCK, intro };
      assert.deepEqual(opening(1, place, clock), night(place, clock));
    }
});

test('the whole name stands below the bar and between the edges, on every screen, wherever the mouse is', () => {
  for (const [i, place] of PLACES.entries())
    for (const [k, intro] of steps(0, EVENING.end, 20).entries()) {
      const frame = film(intro, place, [((i + k) % 3) - 1, (k % 2) * 2 - 1]);
      for (const [x, y] of writing(frame, place)) {
        assert.ok(Math.abs(x) < 0.985, `${nameOf(place)} at ${intro}: ${x} is beside the picture`);
        assert.ok(y < place.free[3], `${nameOf(place)} at ${intro}: ${y} is behind the bar`);
      }
    }
});

test('the name leaves over the upper edge and is never cut off at the side', () => {
  for (const place of PLACES)
    for (const t of steps(0, 1, 60)) {
      const corners = writing(opening(t, place, CLOCK), place);
      if (corners.length === 0 || Math.min(...corners.map(([, y]) => y)) > 1) continue;
      for (const [x] of corners) assert.ok(Math.abs(x) < 1, `${nameOf(place)} at ${t}: ${x}`);
    }
});

test('the sun stands over the sea in the first picture, beside or below the name', () => {
  for (const place of PLACES) {
    const frame = film(0, place);
    const [x, y] = onScreen(frame, place, placeOf(frame));
    const corners = writing(frame, place);
    const [left, right] = [Math.min(...corners.map((c) => c[0])), Math.max(...corners.map((c) => c[0]))];
    const low = Math.min(...corners.map((c) => c[1]));
    assert.ok(Math.abs(x) < 0.9 && y > hillside(place).horizon, `${nameOf(place)}: ${x}, ${y}`);
    assert.ok(x < left || x > right || y < low, `${nameOf(place)}: the sun is behind the letters`);
  }
});

test('the sun comes to rest where the logo has its dot', () => {
  for (const place of PLACES) {
    const { sign } = hillside(place);
    const { dots } = film(EVENING.end, place);
    assert.equal(dots.length, place.language === 'ar' ? 4 : 1);
    assert.ok(len(sub(placeOf({ dots } as Frame), sign.dots[0])) < 1e-6);
    assert.ok(Math.abs(len(dots[0].matrix.slice(4, 7)) - sign.size) < 1e-6);
    assert.equal(dots[0].paint, 1);
  }
});

test('the village loses its light, and the house and the sign keep theirs', () => {
  for (const place of PLACES) {
    const [before, after] = [film(EVENING.cut - 0.05, place), film(EVENING.end, place)];
    assert.ok(before.village[1] > 1 && before.flares.length > 5);
    assert.ok(after.village[1] === 0 && after.flares.length === 1);
    assert.deepEqual(after.lamps, before.lamps);
    const letters = PLATES[place.language === 'ar' ? 'arabic' : 'latin'].letters.length;
    assert.ok(after.sign?.lit.slice(0, letters).every((v) => v === 1));
  }
});

test('nothing jumps: camera, sun and dot move a little with every step of the film and of the scroll', () => {
  for (const place of PLACES) {
    const scroll = steps(0, 1, 400).map((t) => opening(t, place, CLOCK));
    const both = steps(0, 1, 400).map((t) => opening(t, place, { ...CLOCK, intro: 1 + t * 5 }));
    const seen = steps(0, EVENING.end, 516).map((intro) => film(intro, place));
    for (const frames of [scroll, both, seen])
      for (let i = 1; i < frames.length; i++) {
        const [a, b] = [frames[i - 1], frames[i]];
        assert.ok(len(sub(a.eye, b.eye)) < len(sub(a.eye, a.target)) / 40, `${nameOf(place)}: the camera at ${i}`);
        assert.ok(Math.abs(a.sun.height - b.sun.height) < 0.2, `${nameOf(place)}: the sun at ${i}`);
        assert.ok(Math.abs(a.sun.azimuth - b.sun.azimuth) < 1, `${nameOf(place)}: the sunset at ${i}`);
        if (!a.dots.length || !b.dots.length) continue;
        const [p, q] = [onScreen(a, place, placeOf(a)), onScreen(b, place, placeOf(b))];
        if (Math.max(p[1], q[1]) < 1)
          assert.ok(Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.12, `${nameOf(place)}: the dot at ${i}`);
      }
  }
});

test('the first letter lights up when the dot touches it, and the last one before the power fails', () => {
  for (const place of PLACES) {
    const lit = (intro: number) => film(intro, place).sign!.lit;
    assert.ok(lit(FLIGHT.lands - 0.01).every((v) => v === 0));
    assert.ok(lit(FLIGHT.lands + 0.02).filter((v) => v > 0).length === 1);
    assert.deepEqual(lit(EVENING.cut), lit(EVENING.end));
  }
});
