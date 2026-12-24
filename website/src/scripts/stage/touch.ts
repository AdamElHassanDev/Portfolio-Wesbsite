// Things in the picture that answer a finger or the mouse themselves: see tricks/. The rest of the picture belongs to the day.
import { Tricks } from '../../tricks/index.ts';
import type { Frame } from '../../world/render/frame.ts';
import type { Chapters } from './chapters.ts';
import { isGap } from './player.ts';
import type { Room } from './room.ts';

/** So many pixels around its tip belong to a finger, and to the mouse. */
const [FINGER, MOUSE] = [22, 8];
/** Seconds after which something else may have come under a mouse that rests. */
const OFTEN = 0.15;

export class Touch {
  private readonly tricks = new Tricks();
  private readonly room: Room;
  private readonly wake: () => void;
  /** Where the mouse is, as long as it is on the picture. */
  private mouse: { clientX: number; clientY: number } | null = null;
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
    const found = this.find(event, event.pointerType === 'mouse' ? MOUSE : FINGER);
    found?.tap();
    if (found) this.wake();
    return !!found;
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

  private find({ clientX, clientY }: { clientX: number; clientY: number }, reach: number) {
    const { left, top } = this.room;
    return this.tricks.find({ x: clientX - left, y: clientY - top, reach });
  }

  /** Over something that answers, the mouse is a hand. */
  private look() {
    this.frame = this.rested = 0;
    const { style } = document.documentElement;
    const cursor = this.mouse && this.find(this.mouse, MOUSE) ? 'pointer' : '';
    if (style.cursor !== cursor) style.cursor = cursor;
  }
}
