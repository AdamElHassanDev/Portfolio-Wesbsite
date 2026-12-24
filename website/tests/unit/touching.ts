// Lets a test touch the scene as a visitor does, without a page.
import assert from 'node:assert/strict';
import { CHAPTERS } from '../../src/story/index.ts';
import type { Clock, Place } from '../../src/story/place.ts';
import { Tricks } from '../../src/tricks/index.ts';
import { transform, type Vec } from '../../src/world/math.ts';
import type { Frame } from '../../src/world/render/frame.ts';
import { viewOf } from '../../src/world/render/renderer.ts';
import { CLOCK, PLACES } from './solar-screens.ts';

export const FINGER = 22;
export const MOUSE = 8;

export const PHONE = PLACES.find(({ width, language }) => width === 390 && language === 'en')!;
export const LAPTOP = PLACES.find(({ width, language }) => width === 1440 && language === 'en')!;

/** Where a point of the scene is on the screen, in pixels. */
export function on(frame: Frame, place: Place, at: Vec, reach = FINGER) {
  const [x, y] = transform(viewOf(frame, place.width / place.height), at);
  return { x: ((x + 1) / 2) * place.width, y: ((1 - y) / 2) * place.height, reach };
}

/** One visitor in front of one screen. */
export class Visitor {
  readonly tricks: Tricks;
  readonly place: Place;

  constructor(place = PHONE) {
    this.place = place;
    this.tricks = new Tricks(place.language);
  }

  /** The picture of a moment, with everything this visitor has changed. */
  see(chapter: keyof typeof CHAPTERS, t: number, clock: Partial<Clock> = {}) {
    const { width, height } = this.place;
    return this.tricks.dress(CHAPTERS[chapter](t, this.place, { ...CLOCK, ...clock }), [width, height]);
  }

  /** What lies under a finger there in the last picture. */
  find(frame: Frame, at: Vec, reach = FINGER) {
    return this.tricks.find(on(frame, this.place, at, reach));
  }

  tap(frame: Frame, at: Vec, what: string, reach = FINGER) {
    const found = this.find(frame, at, reach);
    assert.ok(found, `${what} does not answer on ${this.place.width}x${this.place.height} ${this.place.language}`);
    found.tap();
  }

  wait(seconds: number) {
    for (let s = 0; s < seconds; s += 0.02) this.tricks.advance(0.02);
  }
}
