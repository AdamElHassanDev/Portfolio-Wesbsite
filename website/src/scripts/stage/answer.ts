// The answer of the day to a tap on the picture, and to somebody who holds a side of it.
import type { Chapters } from './chapters.ts';
import type { Room } from './room.ts';
import { Sign } from './sign.ts';

/** Milliseconds in which the sign of a held side goes. */
const FADE = 180;
/** Distance from the edges of the picture, in pixels. */
const GAP = 12;

export class Answer {
  private readonly element: HTMLElement;
  private readonly sign: Sign;
  private readonly chapters: Chapters;
  private readonly room: Room;

  constructor(element: HTMLElement, chapters: Chapters, room: Room) {
    this.element = element;
    this.sign = new Sign(element);
    this.chapters = chapters;
    this.room = room;
  }

  /** The day stops, or goes on: in the middle of the picture. */
  flash(sign: 'pause' | 'play') {
    const { width, height } = this.room;
    const [left, bottom, right, top] = this.room.freeAt(this.chapters.moment);
    this.sign.flash(sign, ((left + right + 2) / 4) * width, ((2 - top - bottom) / 4) * height);
  }

  /** The day runs to the right (1) or to the left (-1) as long as somebody holds that side. 0 ends it. */
  run(way: -1 | 0 | 1) {
    if (!way) return this.sign.fade({ opacity: [1, 0] }, FADE);
    const { left, right, top } = this.room.seenAt(this.chapters.y);
    this.element.style.setProperty('--way', String(way));
    this.sign.show('run', way > 0 ? right - GAP : left + GAP, top + GAP, way > 0 ? 1 : 0, 0);
  }
}
