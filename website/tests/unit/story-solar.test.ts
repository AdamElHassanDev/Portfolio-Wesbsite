import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Language } from '../../src/i18n/languages.ts';
import { droneView } from '../../src/story/drone.ts';
import { afternoon, night } from '../../src/story/handover.ts';
import type { Clock, Place } from '../../src/story/place.ts';
import { LETTERS, shadowOf } from '../../src/story/shadowWord.ts';
import { solar } from '../../src/story/solar.ts';
import { spell } from '../../src/world/lettering/alphabet.ts';
import { TABLE, createCable, pose } from '../../src/world/lettering/cable.ts';
import { thinWord } from '../../src/world/lettering/solid.ts';
import { compass, len, sub, transform, type Vec } from '../../src/world/math.ts';
import { WORDS } from '../../src/world/parts.ts';
import { viewOf } from '../../src/world/render/renderer.ts';
import { EAST, LIVING_SOUTH, SOUTH, TERRACE, WEST } from '../../src/world/scene/plan.ts';
import { covered } from './covered.ts';
import { CLOCK, PLACES, nameOf } from './solar-screens.ts';

const at = (t: number, place: Place) => solar(t, place, CLOCK);
const steps = (from: number, to: number, count: number) =>
  Array.from({ length: count + 1 }, (_, i) => from + ((to - from) * i) / count);
/** While these moments pass, anybody must be able to read the word. */
const READABLE = steps(0.36, 0.58, 22);

test('begins with the night and ends with the afternoon', () => {
  for (const place of PLACES) {
    assert.deepEqual(at(0, place), night(place, CLOCK));
    assert.deepEqual(at(1, place), afternoon(place, CLOCK));
  }
});

test('the word stays inside the free part of every screen while it can be read, wherever the mouse is', () => {
  for (const [i, place] of PLACES.entries())
    for (const [k, t] of READABLE.entries()) {
      const pointer: Clock['pointer'] = [((i + k) % 3) - 1, (k % 2) * 2 - 1];
      const frame = solar(t, place, { ...CLOCK, pointer });
      const view = viewOf(frame, place.width / place.height);
      const [left, bottom, right, top] = place.free;
      for (const corner of shadowOf(place.language, frame.sun)) {
        const [x, y] = transform(view, corner);
        assert.ok(x > left && x < right && y > bottom && y < top, `${nameOf(place)} at ${t}: ${x}, ${y}`);
      }
    }
});

test('the word lies on the floor between the walls, clear of the shadow of the parapet', () => {
  for (const language of Object.keys(LETTERS) as Language[])
    for (const t of READABLE) {
      const { sun } = at(t, { ...PLACES[0], language });
      const towards = compass(sun.azimuth, sun.height);
      const parapet = SOUTH - 0.23 - (0.93 * towards[2]) / towards[1];
      for (const [x, y, z] of shadowOf(language, sun)) {
        assert.ok(Math.abs(y - TERRACE) < 1e-9);
        assert.ok(x > WEST + 0.2 && x < EAST - 0.2, `${language} at ${t} reaches ${x}`);
        assert.ok(z > LIVING_SOUTH && z < parapet - 0.2, `${language} at ${t} reaches ${z}, the parapet ${parapet}`);
      }
    }
});

test('the measures of the letters are those of the drawn word', () => {
  for (const [language, { width, low, high }] of Object.entries(LETTERS)) {
    const { position, width: drawn } = thinWord(spell(WORDS[language as Language].shadow, 120));
    const heights = position.filter((_, i) => i % 3 === 1);
    const measured = [drawn, Math.min(...heights), Math.max(...heights)];
    [width, low, high].forEach((value, i) =>
      assert.ok(Math.abs(value - measured[i]) < 0.02, `${language} ${measured}`),
    );
  }
});

/** Where the tangle of the next chapter comes over the edge of the roof. The rest of it hangs on the outer side of the west wall. */
const overTheEdge = Object.fromEntries(
  Object.entries(WORDS).map(([language, { cable }]) => {
    const table = pose(createCable(cable), 0, new Float32Array(TABLE.width * TABLE.height * 4));
    const rings = [0, 3, 6].flatMap((row) =>
      Array.from({ length: TABLE.width }, (_, i) => (row * TABLE.width + i) * 4),
    );
    return [language, rings.map((i): Vec => [table[i], table[i + 1], table[i + 2]]).filter(([x]) => x > WEST)];
  }),
);

test('the camera comes close to the panels, and there nobody sees the letters go and the cables come', () => {
  for (const place of PLACES) {
    const frames = steps(0.7, 0.9, 200).map((t) => at(t, place));
    const { eye } = droneView(place);
    assert.ok(Math.min(...frames.map((frame) => len(sub(frame.eye, eye)))) < 0.2, nameOf(place));

    const change = frames.findIndex(({ word }) => !word);
    assert.deepEqual([!!frames[change - 1].cable, !!frames[change].cable], [false, true]);
    const now = frames[change];
    const view = viewOf(now, place.width / place.height);
    const [left, bottom, right, top] = place.free;
    for (const corner of shadowOf(place.language, now.sun))
      assert.ok(transform(view, corner)[1] < bottom, `${nameOf(place)}: the shadow can still be seen`);
    assert.ok(now.eye[0] > WEST, `${nameOf(place)}: the west wall can already be seen`);
    for (const ring of overTheEdge[place.language]) {
      const [x, y] = transform(view, ring);
      const outside = x < left || x > right || y < bottom || y > top;
      assert.ok(outside || covered(now.eye, ring), `${nameOf(place)}: the cables come where one can see them`);
    }
  }
});

test('there is no cut: the camera and the sun move a little with every step', () => {
  for (const place of PLACES) {
    const frames = steps(0, 1, 400).map((t) => at(t, place));
    for (let i = 1; i < frames.length; i++) {
      const [a, b] = [frames[i - 1], frames[i]];
      const away = len(sub(a.eye, a.target));
      assert.ok(len(sub(a.eye, b.eye)) < away / 10, `${nameOf(place)}: the camera jumps at ${i / 400}`);
      assert.ok(Math.abs(a.fov - b.fov) < 1.5, `${nameOf(place)}: the lens jumps at ${i / 400}`);
      assert.ok(Math.abs(a.sun.height - b.sun.height) < 1, `the sun jumps at ${i / 400}`);
    }
  }
});
