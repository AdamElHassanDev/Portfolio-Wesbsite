// Lets a test touch the scene as a visitor does, without a page.
import assert from 'node:assert/strict';
import { AT, windows } from '../../src/story/apartments.ts';
import { CHAPTERS } from '../../src/story/index.ts';
import type { Area, Clock, Place } from '../../src/story/place.ts';
import { FINGER } from '../../src/tricks/aim.ts';
import { Tricks } from '../../src/tricks/index.ts';
import { add, transform, type Vec } from '../../src/world/math.ts';
import type { Frame } from '../../src/world/render/frame.ts';
import { viewOf } from '../../src/world/render/renderer.ts';
import { CELL } from '../../src/world/render/storey.ts';
import { CLOCK } from './solar-screens.ts';

/**
 * The stage of common windows as the page lays it out, measured in a browser. So many pixels of it are hidden: at the
 * lower edge by the text of a phone and, in the second one, by the bars of the browser, or at the lower edge by the
 * control and on one side by the column with the text. In Software the text of a phone has a field and is higher.
 */
const STAGES = [
  { width: 390, height: 476, below: 294, typing: 345 },
  { width: 390, height: 557, below: 375, typing: 426 },
  { width: 390, height: 656, below: 354, typing: 382 },
  { width: 360, height: 464, below: 288, typing: 269 },
  { width: 320, height: 392, below: 208, typing: 238 },
  { width: 768, height: 884, below: 344, typing: 349 },
  { width: 1366, height: 688, below: 60, column: 464 },
  { width: 1440, height: 820, below: 60, column: 490 },
  { width: 2560, height: 1176, below: 93, column: 840 },
];

export interface Screen extends Place {
  /** What is free in Software. */
  typing?: Area;
}

/** With all that is free, and nothing else, being seen. */
export const SCREENS: Screen[] = STAGES.flatMap(({ width, height, below, typing = below, column = 0 }) =>
  (['en', 'ar'] as const).map((language) => {
    const beside = (2 * column) / width;
    const above = (hidden: number): Area =>
      language === 'ar'
        ? [-1, (2 * hidden) / height - 1, 1 - beside, 1]
        : [beside - 1, (2 * hidden) / height - 1, 1, 1];
    return { width, height, language, free: above(below), typing: above(typing) };
  }),
);
/** The part of the picture that nothing hides while the text of a chapter stands there. */
export const freeIn = ({ free, typing }: Screen, chapter: keyof typeof CHAPTERS) =>
  (chapter === 'software' && typing) || free;
export const PHONES = SCREENS.filter(({ width }) => width < 600);
export const LAPTOPS = SCREENS.filter(({ width }) => width > 1000);
export const [PHONE, LAPTOP] = [390, 1440].map((width) =>
  SCREENS.findLast((screen) => screen.width === width && screen.language === 'en')!,
);

/** Where a point of the scene is on the screen, in pixels. */
export function on(frame: Frame, place: Place, at: Vec, reach = FINGER) {
  const [x, y] = transform(viewOf(frame, place.width / place.height), at);
  return { x: ((x + 1) / 2) * place.width, y: ((1 - y) / 2) * place.height, reach };
}

/** One visitor in front of one screen. */
export class Visitor {
  readonly tricks: Tricks;
  readonly place: Screen;

  constructor(place = PHONE) {
    this.place = place;
    this.tricks = new Tricks(place.language);
  }

  /** The picture of a moment, with everything this visitor has changed. */
  see(chapter: keyof typeof CHAPTERS, t: number, clock: Partial<Clock> = {}) {
    const { width, height } = this.place;
    const place = { ...this.place, free: freeIn(this.place, chapter) };
    const frame = this.tricks.dress(CHAPTERS[chapter](t, place, { ...CLOCK, ...clock }), [width, height]);
    this.tricks.show(frame, [width, height]);
    return frame;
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
