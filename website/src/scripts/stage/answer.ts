// The answer to a tap on the picture, and to somebody who holds a side of it: a sign, for a moment and without a word.
import type { Chapters } from './chapters.ts';
import type { Room } from './room.ts';

/** Milliseconds in which the sign of a tap comes and goes, and in which that of a held side goes. */
const [FLASH, FADE] = [700, 180];
/** Distance from the edges of the picture, in pixels. */
const GAP = 12;

export class Answer {
  private readonly element: HTMLElement;
  private readonly chapters: Chapters;
  private readonly room: Room;
  private fading: Animation | null = null;

  constructor(element: HTMLElement, chapters: Chapters, room: Room) {
    this.element = element;
    this.chapters = chapters;
    this.room = room;
  }

  /** The day stops, or goes on: in the middle of the picture. */
  flash(sign: 'pause' | 'play') {
    const { width, height } = this.room;
    const [left, bottom, right, top] = this.room.freeAt(this.chapters.moment);
    this.show(sign, ((left + right + 2) / 4) * width, ((2 - top - bottom) / 4) * height, 0.5);
    this.fade({ opacity: [0, 1, 1, 0], offset: [0, 0.12, 0.6, 1] }, FLASH);
  }

  /** The day runs to the right (1) or to the left (-1) as long as somebody holds that side. 0 ends it. */
  run(way: -1 | 0 | 1) {
    if (!way) return this.fade({ opacity: [1, 0] }, FADE);
    const { left, right, top } = this.room.seenAt(this.chapters.y);
    this.element.style.setProperty('--way', String(way));
    this.show('run', way > 0 ? right - GAP : left + GAP, top + GAP, way > 0 ? 1 : 0, 0);
  }

  /** The sign with one of its points on a place in the picture. */
  private show(sign: string, x: number, y: number, anchorX: number, anchorY = anchorX) {
    const { element } = this;
    this.fading?.cancel();
    element.dataset.answer = sign;
    element.style.transform = `translate(calc(${x}px - ${anchorX * 100}%), calc(${y}px - ${anchorY * 100}%))`;
  }

  private fade(frames: PropertyIndexedKeyframes, duration: number) {
    const { element } = this;
    if (!element.dataset.answer) return;
    const fading = (this.fading = element.animate(frames, duration));
    fading.onfinish = () => (element.dataset.answer = '');
  }
}
