import assert from 'node:assert/strict';
import { test } from 'node:test';
import { electrical } from '../../src/story/electrical.ts';
import { FILMS } from '../../src/story/films.ts';
import { dusk, late } from '../../src/story/handover.ts';
import { networks } from '../../src/story/networks.ts';
import { CLOCK, PLACES, nameOf } from './solar-screens.ts';

test('the word of the cables glows on just as its chapter leaves it', () => {
  for (const place of PLACES) {
    const [before, after] = [electrical(FILMS.electrical.from, place, CLOCK), dusk(place, CLOCK)].map(
      ({ cable, dots }) => [
        cable!.pull,
        ...cable!.current,
        ...dots.flatMap(({ matrix, colour, paint }) => [...matrix, ...colour, paint]),
      ],
    );
    assert.equal(after.length, before.length, nameOf(place));
    after.forEach((value, i) => assert.ok(Math.abs(value - before[i]) < 1e-9, `${nameOf(place)}: value ${i}`));
  }
});

test('nothing of it is in the picture any more when the camera turns to the building', () => {
  for (const place of PLACES) assert.deepEqual(networks(1, place, CLOCK), late(place, CLOCK), nameOf(place));
});
