// Things in the picture that answer a finger or the mouse themselves: see tricks/. The rest of the picture belongs to the day.
import type { Language } from '../../i18n/languages.ts';
import { Tricks } from '../../tricks/index.ts';
import type { Frame } from '../../world/render/frame.ts';
import type { Renderer } from '../../world/render/renderer.ts';
import type { Chapters } from './chapters.ts';
import { isGap } from './player.ts';
import type { Place } from './press.ts';
import type { Room } from './room.ts';

/** So many pixels around its tip belong to a finger, and to the mouse. */
const [FINGER, MOUSE] = [22, 8];
/** Seconds after which something else may have come under a mouse that rests. */
const OFTEN = 0.15;

export class Touch {
  private readonly tricks = new Tricks(document.documentElement.lang as Language);
  private readonly room: Room;
  private readonly wake: () => void;
  /** Where the mouse is, as long as it is on the picture. */
  private mouse: Place | null = null;
  private frame = 0;
  private rested = 0;

  constructor({ stage }: Chapters, room: Room, wake: () => void, signal: AbortSignal) {
    this.room = room;
    this.wake = wake;
    const move = ({ pointerType, clientX, clientY, target }: PointerEvent) => {
      if (pointerType !== 'mouse' || !(target instanceof Element)) return;
      this.mouse = stage.contains(target) || isGap(target) ? { clientX, clientY } : null;
      this.frame ||= requestAnimationFrame(() => this.look());
    };
    window.addEventListener('pointermove', move, { passive: true, signal });
    signal.addEventListener('abort', () => cancelAnimationFrame(this.frame));
  }

  /** Tells whether something in this place has answered. */
  tap(event: PointerEvent) {
    const found = this.tricks.find(this.pointAt(event, event.pointerType === 'mouse' ? MOUSE : FINGER));
    found?.tap();
    if (found) this.wake();
    return !!found;
  }

  /** Somebody pulls a finger or the mouse across the picture, first from one place to another. Tells whether something follows. */
  stroke(to: Place, from?: Place) {
    const follows =
      (!from || this.tricks.stroke(this.pointAt(from, 0), true)) && this.tricks.stroke(this.pointAt(to, 0), false);
    if (follows) this.wake();
    return follows;
  }

  /** What is only needed for playing comes when the scene stands. Without it everything else still works. */
  async equip(renderer: Renderer, signal: AbortSignal) {
    const [{ prepare }, { BALL }] = await Promise.all([
      import('../../world/render/bodies.ts'),
      import('../../tricks/ballShape.ts'),
    ]);
    if (signal.aborted) return;
    await prepare(renderer, [BALL]);
    this.tricks.bring(BALL);
    this.wake();
  }

  dress(frame: Frame) {
    return this.tricks.dress(frame, [this.room.width, this.room.height]);
  }

  advance(seconds: number) {
    this.tricks.advance(seconds);
    this.rested += seconds;
    if (this.mouse && this.rested > OFTEN) this.look();
  }

  get isMoving() {
    return this.tricks.isMoving;
  }

  private pointAt({ clientX, clientY }: Place, reach: number) {
    const { left, top } = this.room;
    return { x: clientX - left, y: clientY - top, reach };
  }

  /** Over something that answers, the mouse is a hand. */
  private look() {
    this.frame = this.rested = 0;
    const { style } = document.documentElement;
    const cursor = this.mouse && this.tricks.find(this.pointAt(this.mouse, MOUSE)) ? 'pointer' : '';
    if (style.cursor !== cursor) style.cursor = cursor;
  }
}
