// The camera flies from any picture of the day straight to any other one. These tests fly all the ways there are between
// the chapters, and many that begin somewhere on the way.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { USUAL, journey, swingOf, type Journey } from '../../src/story/journey.ts';
import { flock } from '../../src/story/life/flock.ts';
import { people } from '../../src/story/life/people.ts';
import { LENGTH, secondOf } from '../../src/story/pace.ts';
import type { Place } from '../../src/story/place.ts';
import { EARLIER, READABLE } from '../../src/story/readable.ts';
import { PLATES } from '../../src/world/lettering/sign.ts';
import type { Frame } from '../../src/world/render/frame.ts';
import { highest } from './heights.ts';
import { NAMES, at, change, middle, seen } from './moving.ts';
import { PLACES, nameOf } from './solar-screens.ts';

/** A wide window, a laptop, a tablet and a phone, each in the two directions of writing. */
const SCREENS = PLACES.filter(
  ({ width, height, language }) => [2560, 1440, 768, 390].includes(width) && height > 800 && language !== 'fr',
);
const FRAME = 1 / 60;

/** Where the word of every chapter can be read, and where the camera lands while the day plays, in seconds of the day. */
const STOPS = NAMES.map((name, i) => {
  const reading = secondOf(i + (name === 'contact' ? 1 : READABLE[name]));
  return { name, reading, landing: Math.max(secondOf(i), reading - EARLIER) };
});

interface Flight {
  name: string;
  way: Journey;
  /** The picture so many seconds after the start. */
  show: (second: number) => Frame;
}

/** A flight as the page makes it: the day plays while the camera comes, or it stands still. */
function fly(from: number, to: number, place: Place, plays: boolean, name: string): Flight {
  const goal = (second: number) => at(plays ? Math.max(0, to + second - USUAL) : to, place);
  const way = journey(at(from, place), goal(USUAL), place);
  return { name: `${nameOf(place)}, ${name}`, way, show: (second) => way.at(second, goal(second)) };
}

/** All thirty ways between two chapters. */
const ways = (place: Place) =>
  STOPS.flatMap((from) =>
    STOPS.filter((to) => to !== from).flatMap((to) => [
      fly(from.reading, to.reading, place, false, `from ${from.name} to ${to.name}`),
      fly(from.reading, to.landing, place, true, `from ${from.name} to ${to.name} while the day plays`),
    ]),
  );

const times = (way: Journey, step = FRAME) =>
  Array.from({ length: Math.floor(way.seconds / step) + 1 }, (_, i) => Math.min(way.seconds, i * step));

test('a flight begins with the picture that somebody sees and ends with that of the goal', () => {
  for (const place of SCREENS)
    for (const [i, from] of STOPS.entries()) {
      const to = STOPS[(i + 2) % STOPS.length];
      const [here, there] = [from.reading, to.reading].map((second) => at(second, place));
      const way = journey(here, there, place);
      assert.equal(way.at(way.seconds, there), there);
      for (const [end, second] of [
        [here, 0],
        [there, way.seconds - 1e-4],
      ] as const) {
        const now = way.at(second, there);
        assert.ok(middle(change(seen(end, place), seen(now, place))) < 1e-4);
        for (const what of ['height', 'azimuth'] as const) {
          const turn = Math.abs(now.sun[what] - end.sun[what]) % 360;
          assert.ok(Math.min(turn, 360 - turn) < 1e-3, `${to.name}: the sun`);
        }
      }
    }
});

test('no flight takes long, and none comes close to a wall, a tree or the ground', () => {
  for (const place of SCREENS)
    for (const { name, way, show } of ways(place)) {
      assert.ok(way.seconds >= 1.2 && way.seconds <= 1.9, `${name}: ${way.seconds} s`);
      for (const second of times(way, 0.05)) {
        const { eye } = show(second);
        const room = eye[1] - highest(eye, 2);
        assert.ok(room > 1.9, `${name}, after ${second.toFixed(2)} s: ${room.toFixed(1)} m over the next thing`);
      }
    }
});

/** Metres over everything that is close. */
const clear = ({ eye }: Frame) => eye[1] - highest(eye, 1);

test('from wherever somebody leaves, the camera rises over everything that stands in between', () => {
  for (const place of SCREENS)
    for (let from = 0; from < LENGTH; from += 1.7)
      for (const { name: to, landing } of STOPS) {
        const { name, way, show } = fly(from, landing, place, true, `from second ${from.toFixed(1)} to ${to}`);
        // At the board the day itself stands close to the ground.
        const least = Math.min(1.5, ...[0, way.seconds].map((second) => clear(show(second)) - 0.05));
        for (const second of times(way, 0.05)) {
          const room = clear(show(second));
          assert.ok(room > least, `${name}, after ${second.toFixed(2)} s: ${room.toFixed(1)} m over the next thing`);
        }
      }
});

/** High over the valley there may be too few points to say anything. */
const length = (arrows: ReturnType<typeof seen>) => (arrows.filter(Boolean).length > 5 ? middle(arrows) : 0);

test('the picture sets off and lands softly, and is never quicker than an eye can follow', () => {
  for (const place of SCREENS)
    for (const { name, way, show } of ways(place)) {
      let [last, fastest] = [seen(show(0), place), 0];
      const pace = times(way)
        .slice(1)
        .map((second) => {
          const now = seen(show(second), place);
          const fast = length(change(last, now, FRAME));
          [last, fastest] = [now, Math.max(fastest, fast)];
          return fast;
        });
      assert.ok(fastest < 8, `${name}: ${fastest.toFixed(2)} heights a second`);
      assert.ok(pace[0] < 0.4 && pace[pace.length - 2] < 0.4, `${name}: it starts or ends with a jolt`);
    }
});

test('on the way it is never darker than at both ends, unless a night lies between them', () => {
  for (const place of SCREENS.slice(0, 2))
    for (const { name, way, show } of ways(place)) {
      const heights = times(way).map((second) => show(second).sun.height);
      const lowest = Math.min(heights[0], heights[heights.length - 1]);
      assert.ok(Math.min(...heights) > lowest - 2, `${name}: the sun sinks to ${Math.min(...heights)}`);
    }
});

test('on the Arabic sign the end of the upper word never burns without its beginning: it would be another word', () => {
  const { letters } = PLATES.arabic;
  const line = Math.max(...letters.map(([, up]) => up));
  const upper = [...letters.keys()].filter((i) => letters[i][1] === line).sort((a, b) => letters[b][0] - letters[a][0]);
  for (const place of SCREENS.filter(({ language }) => language === 'ar'))
    for (const { name, way, show } of ways(place).filter(({ name }) => name.includes('open')))
      for (const second of times(way)) {
        const { sign } = show(second);
        const [first, ...others] = upper.map((i) => sign?.lit[i] ?? 0);
        assert.ok(Math.min(...others) < first + 0.05, `${name}, after ${second.toFixed(2)} s: ${first} and ${others}`);
      }
});

test('nobody appears or vanishes at once, neither at the table nor in the sky, and a new morning begins without them', () => {
  /** How much of them is there: they fade, and the birds become small. */
  const presence = (frame: Frame, place: Place) =>
    [people, flock].map((life) => {
      const [body] = life({ frame, place, time: 20, lively: 1 }).bodies;
      return body ? (body.seen ?? 1) * Math.min(1, Math.hypot(...body.joints[0].slice(0, 3))) : 0;
    });
  for (const place of SCREENS)
    for (const { name, way, show } of ways(place)) {
      const all = [...times(way), way.seconds].map((second) => presence(show(second), place));
      for (const [i, now] of all.entries())
        for (const [k, there] of now.entries()) {
          const jump = Math.abs(there - (all[i - 1] ?? now)[k]);
          assert.ok(
            jump < 0.65,
            `${name}, after ${(i * FRAME).toFixed(2)} s: ${jump} of the ${k ? 'birds' : 'people'}`,
          );
        }
      const isNight = show(0).sun.height < -8;
      if (isNight && name.includes('to solar'))
        assert.ok(!all.slice(all.length >> 1).some(([sitting]) => sitting), `${name}: somebody sits there at dawn`);
    }
});

test('whoever changes their mind on the way sees no jolt', () => {
  for (const place of SCREENS)
    for (const { name, way, show } of ways(place))
      for (const share of [0.3, 0.5, 0.7]) {
        const [a, b, c] = [2, 1, 0].map((frames) => show(way.seconds * share - frames * FRAME));
        const goal = at(STOPS[1].reading, place);
        const next = journey(c, goal, place, swingOf(b, c, FRAME));
        const speeds = [a, b, c, next.at(FRAME, goal), next.at(2 * FRAME, goal)]
          .map((frame) => seen(frame, place))
          .flatMap((now, i, all) => (i ? [change(all[i - 1], now, FRAME)] : []));
        const jolts = speeds.slice(1).map((now, i) => length(change(speeds[i], now)));
        const message = `${name}: changed after ${(way.seconds * share).toFixed(2)} s`;
        assert.ok(Math.max(...jolts) < 1.1, `${message}, the picture jumps by ${jolts.join(' and ')}`);
      }
});
