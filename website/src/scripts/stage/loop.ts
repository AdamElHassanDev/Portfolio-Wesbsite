// Decides when a picture is drawn: quickly while something moves, calmly for the wind, and never without a reason.
import { BUSINESS } from '../../content/business.ts';
import type { Chapters } from './chapters.ts';
import type { Movement } from './clock.ts';
import { follow, isJump, split } from './day.ts';
import type { Films } from './films.ts';
import type { Picture } from './picture.ts';
import type { Room } from './room.ts';

/** Shortest time between two pictures in milliseconds. A little less than at 60 a second, for screens that are not exact. */
const QUICK = 10;
/** Rest after a picture when only the wind blows. With the wait for the screen this makes about 30 a second. */
const REST = 25;
/** The longest time between two pictures that counts. After a pause nothing leaps. */
const LONGEST = 50;
/** Milliseconds for fading out before a long jump, and in after it. */
const [OUT, IN] = [110, 170];

export interface Scene {
  canvas: HTMLCanvasElement;
  chapters: Chapters;
  room: Room;
  movement: Movement;
  films: Films;
  picture: Picture;
  /** Aborted when the scene is closed. */
  signal: AbortSignal;
}

export class Loop {
  private readonly scene: Scene;
  /** The moment in the picture. It follows the page softly. */
  private shown: number;
  private frame = 0;
  private timer = 0;
  private last = 0;
  /** The picture before was drawn, and this one follows it directly. */
  private wasQuick = false;
  private isLeaping = false;

  constructor(scene: Scene) {
    this.scene = scene;
    this.shown = scene.chapters.moment;
  }

  /** Something has changed. */
  wake() {
    if (this.frame) return;
    clearTimeout(this.timer);
    this.frame = requestAnimationFrame((now) => this.next(now));
  }

  /** Nobody can see the stage. */
  sleep() {
    cancelAnimationFrame(this.frame);
    clearTimeout(this.timer);
    this.frame = 0;
    this.wasQuick = false;
    this.scene.films.update(this.shown, false);
  }

  /** Tells whether there was something to draw: a film can hide everything. */
  draw() {
    const { chapters, room, movement, films, picture } = this.scene;
    const { chapter } = split(this.shown, chapters.names.length);
    movement.write(chapters.names[chapter] === 'contact' ? BUSINESS.phoneShown : movement.typed);
    films.update(this.shown, movement.runs);
    const seen = room.seenAt(chapters.y);
    if (films.hide(seen)) return false;
    picture.draw(this.shown, movement, seen);
    return true;
  }

  private next(now: number) {
    const { chapters, movement, picture } = this.scene;
    this.frame = 0;
    const passed = now - this.last;
    if (passed < QUICK) return this.wake();
    this.last = now;
    const seconds = Math.min(passed, LONGEST) / 1000;

    if (!this.isLeaping) {
      if (isJump(this.shown, chapters.moment)) void this.leap();
      else this.shown = follow(this.shown, chapters.moment, seconds);
    }
    movement.advance(seconds);

    if (this.wasQuick) picture.note(passed);
    const isQuick = movement.isQuick || (!this.isLeaping && this.shown !== chapters.moment);
    this.wasQuick = this.draw() && isQuick;
    if (isQuick) this.wake();
    else if (movement.runs) this.timer = window.setTimeout(() => this.wake(), REST);
  }

  /** Too far to follow: the picture fades out, the day goes on behind it, and it fades in again. */
  private async leap() {
    const { canvas, chapters, signal } = this.scene;
    this.isLeaping = true;
    const out = canvas.animate({ opacity: 0 }, { duration: OUT, fill: 'forwards' });
    await out.finished;
    if (signal.aborted) return;
    this.isLeaping = false;
    this.shown = chapters.moment;
    this.draw();
    out.cancel();
    canvas.animate({ opacity: [0, 1] }, IN);
    this.wake();
  }
}
