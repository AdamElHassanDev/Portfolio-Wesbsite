// Lets a test touch the scene as a visitor does, without a page.
import assert from 'node:assert/strict';
import { AT, windows } from '../../src/story/apartments.ts';
import { CHAPTERS } from '../../src/story/index.ts';
import type { Clock, Place } from '../../src/story/place.ts';
import { FINGER } from '../../src/tricks/aim.ts';
import { Tricks } from '../../src/tricks/index.ts';
import { add, transform, type Vec } from '../../src/world/math.ts';
import type { Frame } from '../../src/world/render/frame.ts';
import { viewOf } from '../../src/world/render/renderer.ts';
import { CELL } from '../../src/world/render/storey.ts';
import { CLOCK } from './solar-screens.ts';

/** The stage of six windows as the page lays it out, measured in a browser: the text takes a sheet below the picture, or a column beside it and the control a bar. */
const STAGES = [
  { width: 390, height: 656, sheet: 354 },
  { width: 360, height: 464, sheet: 288 },
  { width: 320, height: 392, sheet: 208 },
  { width: 768, height: 876, sheet: 344 },
  { width: 1440, height: 820, column: 490, bar: 68 },
  { width: 2560, height: 1176, column: 840, bar: 105 },
];

/** With all that `free` leaves, and nothing else, being seen. */
export const SCREENS: Place[] = STAGES.flatMap(({ width, height, sheet = 0, column = 0, bar = 0 }) =>
  (['en', 'ar'] as const).map((language) => {
    const [beside, below] = [(2 * column) / width, (2 * (sheet + bar)) / height];
    const isRight = language === 'ar';
    return { width, height, language, free: [isRight ? -1 : beside - 1, below - 1, isRight ? 1 - beside : 1, 1] };
  }),
);
export const PHONES = SCREENS.filter(({ width }) => width < 600);
export const LAPTOPS = SCREENS.filter(({ width }) => width > 1000);
export const [PHONE, LAPTOP] = [PHONES[0], LAPTOPS[0]];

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

/** The middle of a window in the block. */
export const windowAt = ({ place }: Visitor, column: number, row: number): Vec =>
  add(AT, [(column + 0.5 - windows(place)[0] / 2) * CELL[0], (row + 0.5) * CELL[1], 0.5]);

/** A window in the middle of the word that has lit windows on both sides. */
export function lightIn({ block }: Frame) {
  const { light, columns } = block!;
  const cells = [...light.keys()].filter((i) => light[i - 1] > 200 && light[i] > 200 && light[i + 1] > 200);
  const i = cells[cells.length >> 1];
  return [i % columns, Math.floor(i / columns)] as const;
}
