import assert from 'node:assert/strict';
import { test } from 'node:test';
import { EVENING } from '../../src/story/evening.ts';
import { FLIGHT } from '../../src/story/flight.ts';
import { night } from '../../src/story/handover.ts';
import { hillside } from '../../src/story/hillside.ts';
import { opening } from '../../src/story/opening.ts';
import type { Clock, Place } from '../../src/story/place.ts';
import { PLATES } from '../../src/world/lettering/sign.ts';
import { RAD, dot, len, sub, transform, type Vec } from '../../src/world/math.ts';
import type { Frame } from '../../src/world/render/frame.ts';
import { viewOf } from '../../src/world/render/renderer.ts';
import { EAST, SOUTH, TERRACE, WEST } from '../../src/world/scene/plan.ts';
import { motif } from '../../tools/draw/moments.ts';
import { STAGES, type Stage } from './opening-screens.ts';

const CLOCK: Clock = { time: 5, intro: 99, pointer: [0, 0], writing: { text: '', since: 99 } };
const steps = (from: number, to: number, count: number) =>
  Array.from({ length: count + 1 }, (_, i) => from + ((to - from) * i) / count);
const film = (intro: number, place: Place, pointer: Clock['pointer'] = [0, 0]) =>
  opening(0, place, { ...CLOCK, intro, pointer });
const plateOf = ({ language }: Place) => PLATES[language === 'ar' ? 'arabic' : 'latin'];

/** Edges of some points in pixels: left, top, right, bottom. */
function box(frame: Frame, { width, height }: Place, points: Vec[]) {
  const view = viewOf(frame, width / height);
  const seen = points.map((point) => transform(view, point));
  const [x, y] = [seen.map((p) => ((p[0] + 1) / 2) * width), seen.map((p) => ((1 - p[1]) / 2) * height)];
  return { left: Math.min(...x), top: Math.min(...y), right: Math.max(...x), bottom: Math.max(...y) };
}
/** Where the writing stands on the screen, or nothing when there is no sign. */
function nameIn(frame: Frame, place: Place) {
  const { width, height, low } = plateOf(place);
  const { sign } = frame;
  return (
    sign &&
    box(
      frame,
      place,
      [0, width].flatMap((x) => [low, height].map((y) => transform(sign.matrix, [x, y, 1.4]))),
    )
  );
}
const placeOf = ({ dots }: Frame) => dots[0].matrix.slice(12, 15);
/** Corners of the front of the house, up to the terrace. */
const FRONT = [WEST, EAST].flatMap((x) => [0, TERRACE].map((y): Vec => [x, y, SOUTH]));
/** The film with the mouse in every corner. */
const restless = (place: Stage, i: number) =>
  steps(0, EVENING.end, 20).map((intro, k) => film(intro, place, [((i + k) % 3) - 1, (k % 2) * 2 - 1]));

test('ends exactly as the night begins, whether the film has finished or not', () => {
  for (const place of STAGES)
    for (const intro of [0, 3, 99]) {
      const clock = { ...CLOCK, intro };
      assert.deepEqual(opening(1, place, clock), night(place, clock));
    }
});

test('the whole name stands in the picture on every screen, and on upright ones in the middle', () => {
  for (const [i, place] of STAGES.entries())
    for (const frame of restless(place, i)) {
      const name = nameIn(frame, place)!;
      assert.ok(
        name.left > 4 && name.right < place.width - 4 && name.top > 4,
        `${place.name}: ${JSON.stringify(name)}`,
      );
    }
  for (const place of STAGES.filter(({ width, height }) => width < height)) {
    const { left, right } = nameIn(film(99, place), place)!;
    assert.ok(Math.abs(left + right - place.width) < 0.02 * place.width, `${place.name}: from ${left} to ${right}`);
  }
});

test('the title stands beside the house on wide screens, and on upright ones it leaves the lit upper floor free', () => {
  for (const place of STAGES) {
    const front = box(film(EVENING.end, place), place, FRONT);
    if (place.width < place.height) {
      // Where even less is left above the title, the name comes first, and the house stands behind the words.
      if (place.title / place.width > 0.65) assert.ok(place.title > front.top, `${place.name}: ${front.top}`);
    } else if (place.language === 'ar') assert.ok(front.right < place.title, `${place.name}: ${front.right}`);
    else assert.ok(front.left > place.title, `${place.name}: ${front.left}`);
  }
});

test('a small window that is wider than high shows the house, although the title has no room beside it', () => {
  for (const [width, height] of [
    [560, 460],
    [683, 523],
    [700, 520],
    [844, 500],
    [900, 640],
  ])
    for (const language of ['en', 'ar'] as const) {
      const place: Place = { width, height, language, free: language === 'ar' ? [-1, -1, 0, 1] : [0, -1, 1, 1] };
      const { left, right } = box(film(EVENING.end, place), place, FRONT);
      const seen = Math.min(right, width) - Math.max(left, 0);
      const name = `${width}x${height} ${language}: from ${left} to ${right}`;
      assert.ok(seen > 0.9 * (right - left) && seen > 0.15 * width, name);
    }
});

test('the name leaves over the upper edge and is never cut off at the side', () => {
  for (const place of STAGES)
    for (const t of steps(0, 1, 60)) {
      const name = nameIn(opening(t, place, CLOCK), place);
      if (!name || name.bottom < 0) continue;
      assert.ok(name.left > 0 && name.right < place.width, `${place.name} at ${t}: ${name.left} to ${name.right}`);
    }
});

test('the sun stands over the sea in the first picture, beside or below the name', () => {
  for (const place of STAGES) {
    const frame = film(0, place);
    const { matrix } = frame.dots[0];
    const sun = box(
      frame,
      place,
      [-1.12, 1.12].flatMap((x) => [-0.7, 0.7].map((y) => transform(matrix, [x, y, 0]))),
    );
    const name = nameIn(frame, place)!;
    const [x, y, z] = sub(frame.target, frame.eye);
    const horizon = ((1 + y / Math.hypot(x, z) / Math.tan((frame.fov * RAD) / 2)) / 2) * place.height;
    assert.ok(sun.left > 0 && sun.right < place.width && sun.bottom < horizon + 1, `${place.name}: ${sun.bottom}`);
    assert.ok(
      sun.right < name.left || sun.left > name.right || sun.top > name.bottom,
      `${place.name}: the sun reaches ${sun.top}, the letters ${name.bottom}`,
    );
  }
});

test('the sun stays in the picture until it has sunk', () => {
  for (const place of STAGES)
    for (const intro of steps(0, FLIGHT.sunk - 0.3, 10)) {
      const frame = film(intro, place);
      const sun = box(
        frame,
        place,
        [-1.12, 1.12].map((x) => transform(frame.dots[0].matrix, [x, 0, 0])),
      );
      assert.ok(sun.left > 3 && sun.right < place.width - 3, `${place.name} at ${intro}: ${sun.left} to ${sun.right}`);
    }
});

test('the sun comes to rest where the logo has its dot', () => {
  for (const place of STAGES) {
    const { sign } = hillside(place, EVENING.end);
    const frame = film(EVENING.end, place);
    assert.equal(frame.dots.length, place.language === 'ar' ? 4 : 1);
    assert.ok(len(sub(placeOf(frame), sign.dots[0])) < 1e-6);
    assert.ok(Math.abs(len(frame.dots[0].matrix.slice(4, 7)) - sign.size) < 1e-6);
    assert.equal(frame.dots[0].paint, 1);
  }
});

test('the village loses its light, and the house and the sign keep theirs', () => {
  for (const place of STAGES) {
    const [before, after] = [film(EVENING.cut - 0.05, place), film(EVENING.end, place)];
    assert.ok(before.village[1] > 1 && before.flares.length > 5);
    assert.ok(after.village[1] === 0 && after.flares.length === 1);
    assert.deepEqual(after.lamps, before.lamps);
    assert.ok(after.sign!.lit.slice(0, plateOf(place).letters.length).every((v) => v === 1));
  }
});

test('the first letter lights up when the dot touches it, and the last one before the power fails', () => {
  for (const place of STAGES) {
    const lit = (intro: number) => film(intro, place).sign!.lit;
    assert.ok(lit(FLIGHT.lands - 0.01).every((v) => v === 0));
    assert.equal(lit(FLIGHT.lands + 0.02).filter((v) => v > 0).length, 1);
    assert.deepEqual(lit(EVENING.cut), lit(EVENING.end));
  }
});

test('no part of the upper word stands alone in the light, where it could be read as another word', () => {
  for (const place of STAGES) {
    const { letters } = plateOf(place);
    const upper = Math.max(...letters.map(([, line]) => line));
    for (const second of steps(FLIGHT.lands - 0.1, EVENING.end, 300)) {
      const { lit } = film(second, place).sign!;
      const lamps = letters.flatMap(([, line], i) => (line === upper ? [lit[i]] : []));
      assert.equal(new Set(lamps).size, 1, `${place.language}, second ${second.toFixed(2)}`);
    }
  }
});

test('the camera comes down and closer from the first picture on, and still moves when the day begins', () => {
  for (const place of STAGES) {
    const frames = steps(0, 8, 80).map((intro) => film(intro, place));
    for (let i = 1; i < frames.length; i++) {
      const [a, b] = [frames[i - 1].eye, frames[i].eye];
      assert.ok(b[1] < a[1] && len(b) < len(a), `${place.name}: it turns back at ${i}`);
      assert.ok(i < 5 || len(sub(a, b)) > 0.05, `${place.name}: it nearly stops at ${i}`);
    }
    const [first, last] = [frames[0], film(99, place)].map((frame) => nameIn(frame, place)!);
    assert.ok(last.right - last.left > 1.04 * (first.right - first.left), `${place.name}: hardly any way`);
    const end = place.language === 'ar' ? 'left' : 'right';
    assert.ok(Math.abs(last[end] - first[end]) < 0.01 * place.width, `${place.name}: the end of the name moves`);
  }
});

test('on every upright screen the film begins with the house where the still picture has it', () => {
  // In widths of the window: the page puts the still picture at its upper edge and makes it as wide as the window.
  const corners = (frame: Frame, { width, height }: { width: number; height: number }) =>
    FRONT.map((point) => transform(viewOf(frame, width / height), point)).flatMap(([x, y]) => [
      (x + 1) / 2,
      (((1 - y) / 2) * height) / width,
    ]);
  for (const place of STAGES.filter(({ width, height }) => width < height)) {
    const { frame, sheet } = motif('sunset', 'tall', place.language);
    const still = corners(frame, sheet);
    const away = corners(film(0, place), place).map((v, i) => Math.abs(v - still[i]));
    assert.ok(Math.max(...away) < 0.015, `${place.name}: ${Math.max(...away)}`);
  }
});

test('on every upright screen the house only grows during the film', () => {
  for (const place of STAGES.filter(({ width, height }) => width < height)) {
    const fronts = steps(0, EVENING.end, 60).map((intro) => box(film(intro, place), place, FRONT));
    const widths = fronts.map(({ left, right }) => right - left);
    const turn = widths.findIndex((width, i) => width <= widths[i - 1]);
    assert.equal(turn, -1, `${place.name}: ${widths[turn - 1]} and then ${widths[turn]} pixels`);
  }
});

test('the film goes on from a still picture that has come closer', () => {
  for (const place of STAGES) {
    const nearer = 1.05;
    const [still, frame] = [1, nearer].map((nearer) =>
      nameIn(opening(0, place, { ...CLOCK, intro: 0, nearer }), place),
    ) as { left: number; right: number; bottom: number }[];
    const grown = (x: number) => place.width / 2 + (x - place.width / 2) * nearer;
    assert.ok(Math.abs(frame.left - grown(still.left)) < 0.5 && Math.abs(frame.right - grown(still.right)) < 0.5);
    assert.ok(Math.abs(frame.bottom - still.bottom) < 2, `${place.name}: ${still.bottom} and ${frame.bottom}`);
    assert.ok(frame.left > 0 && frame.right < place.width, `${place.name}: the name is cut off`);
    assert.deepEqual(opening(0, place, { ...CLOCK, nearer }), opening(0, place, CLOCK));
  }
});

test('nothing jumps: camera, sun and dot move a little with every step of the film and of the scroll', () => {
  for (const place of STAGES) {
    const scroll = steps(0, 1, 400).map((t) => opening(t, place, CLOCK));
    const both = steps(0, 1, 400).map((t) => opening(t, place, { ...CLOCK, intro: 1 + t * 5 }));
    const seen = steps(0, EVENING.end, 516).map((intro) => film(intro, place));
    const onScreen = (frame: Frame) => box(frame, place, [placeOf(frame)]);
    for (const frames of [scroll, both, seen])
      for (let i = 1; i < frames.length; i++) {
        const [a, b] = [frames[i - 1], frames[i]];
        assert.ok(len(sub(a.eye, b.eye)) < len(sub(a.eye, a.target)) / 40, `${place.name}: the camera at ${i}`);
        assert.ok(Math.abs(a.sun.height - b.sun.height) < 0.2, `${place.name}: the sun at ${i}`);
        assert.ok(Math.abs(a.sun.azimuth - b.sun.azimuth) < 1, `${place.name}: the sunset at ${i}`);
        if (!a.dots.length || !b.dots.length) continue;
        const [p, q] = [onScreen(a), onScreen(b)];
        if (Math.min(p.top, q.top) < 0) continue;
        const way = Math.hypot((p.left - q.left) / place.width, (p.top - q.top) / place.height);
        assert.ok(way < 0.06, `${place.name}: the dot at ${i}`);
      }
  }
});

test('nobody sees where the land ends in front of the house, not even on the tallest screens', () => {
  // Its southern edge, in metres. There the meadow is about 4 m lower than the garden.
  const edge = steps(-230, 119, 60).map((x): Vec => [x, -4, 65]);
  for (const place of STAGES)
    // Later the text of the next chapter covers the lower part.
    for (const frame of [film(0, place), ...steps(0, 0.5, 10).map((t) => opening(t, place, CLOCK))]) {
      const view = viewOf(frame, place.width / place.height);
      const ahead = sub(frame.target, frame.eye);
      for (const point of edge) {
        if (dot(sub(point, frame.eye), ahead) <= 0) continue;
        const [x, y] = transform(view, point);
        assert.ok(Math.abs(x) > 1 || Math.abs(y) > 1, `${place.name}: ${x}, ${y}`);
      }
    }
});

test('the landscape does not follow the text of the next chapter', () => {
  for (const place of STAGES) {
    const matrix = opening(0.4, place, CLOCK).sign!.matrix;
    const next: Place = { ...place, free: [-1, 0.2, 1, 1] };
    assert.deepEqual(opening(0.6, next, CLOCK).sign!.matrix, matrix);
  }
});
