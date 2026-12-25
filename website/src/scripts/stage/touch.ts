// Things in the picture that answer a finger or the mouse themselves: see tricks/. The rest of the picture belongs to the day.
import type { Language } from '../../i18n/languages.ts';
import { FINGER, MOUSE } from '../../tricks/aim.ts';
import { Tricks } from '../../tricks/index.ts';
import type { Say } from '../../tricks/trick.ts';
import type { Frame } from '../../world/render/frame.ts';
import type { Renderer } from '../../world/render/renderer.ts';
import type { Chapters, Name } from './chapters.ts';
import { split } from './day.ts';
import { isGap } from './player.ts';
import type { Place } from './press.ts';
import type { Room } from './room.ts';

/** Seconds after which something else may have come under a mouse that rests. */
const OFTEN = 0.15;
/** Where each chapter gives its one hint, as progress of the chapter: the word can be read, and the thing can be seen. */
const HINTS: Partial<Record<Name, number>> = { solar: 0.42, electrical: 0.73, networks: 0.5, software: 0.5 };
/** So much of the chapter later it is too late for it. */
const LATE = 0.12;

export class Touch {
  /** Called when something makes a noise because somebody has touched it. */
  onnoise: Say | null = null;
  /** The picture on the stage. */
  seen: Frame | null = null;
  private readonly tricks = new Tricks(document.documentElement.lang as Language, (...noise) =>
    this.onnoise?.(...noise),
  );
  private readonly room: Room;
  private readonly wake: () => void;
  /** Where the mouse is, as long as it is on the picture. */
  private mouse: Place | null = null;
  private frame = 0;
  private rested = 0;
  /** What the mouse is on. */
  private over: unknown;
  /** Chapters that have given their hint. */
  private readonly hinted = new Set<Name>();
  /** The visitor knows by now that things answer. */
  private isFound = false;
  private readonly chapters: Chapters;

  constructor(chapters: Chapters, room: Room, wake: () => void, signal: AbortSignal) {
    const { stage } = chapters;
    this.chapters = chapters;
    this.room = room;
    this.wake = wake;
    const follow = (mouse: Place | null) => {
      this.mouse = mouse;
      this.frame ||= requestAnimationFrame(() => this.look());
    };
    const move = ({ pointerType, clientX, clientY, target }: PointerEvent) => {
      if (pointerType !== 'mouse' || !(target instanceof Element)) return;
      follow(stage.contains(target) || isGap(target) ? { clientX, clientY } : null);
    };
    window.addEventListener('pointermove', move, { passive: true, signal });
    document.documentElement.addEventListener('pointerleave', () => follow(null), { signal });
    signal.addEventListener('abort', () => cancelAnimationFrame(this.frame));
  }

  /** Tells whether something in this place has answered, so the tap does not mean the day. */
  tap(event: PointerEvent) {
    const found = this.tricks.find(this.pointAt(event, event.pointerType === 'mouse' ? MOUSE : FINGER));
    if (!found) return false;
    found.tap();
    this.wake();
    if (found.isLarge) return false;
    this.isFound = true;
    return true;
  }

  /** Somebody pulls a finger or the mouse across the picture, first from one place to another. Tells whether something follows. */
  stroke(to: Place, from?: Place) {
    const follows =
      (!from || this.tricks.stroke(this.pointAt(from, 0), true)) && this.tricks.stroke(this.pointAt(to, 0), false);
    if (follows) {
      this.isFound = true;
      this.wake();
    }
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

  /** Puts what the visitor has changed into a picture of the story. */
  dress(frame: Frame) {
    return this.tricks.dress(frame, this.size);
  }

  /** The visitor sees this picture now. */
  show(frame: Frame) {
    this.seen = frame;
    this.tricks.show(frame, this.size);
  }

  private get size(): [number, number] {
    return [this.room.width, this.room.height];
  }

  advance(seconds: number) {
    this.tricks.advance(seconds);
    this.rested += seconds;
    if (this.rested < OFTEN) return;
    this.rested = 0;
    if (this.mouse) this.look();
    else if (matchMedia('(hover: none)').matches) this.hint();
  }

  private get chapter() {
    const { moment, names } = this.chapters;
    const { chapter, t } = split(moment, names.length);
    return { name: names[chapter], t };
  }

  /** Once in every chapter, for fingers: they cannot feel what answers, as a mouse does. */
  private hint() {
    const { name, t } = this.chapter;
    const at = HINTS[name];
    if (this.isFound || name === 'contact' || at === undefined || t < at || t > at + LATE || this.hinted.has(name))
      return;
    this.hinted.add(name);
    this.tricks.hint(name);
  }

  get isMoving() {
    return this.tricks.isMoving;
  }

  private pointAt({ clientX, clientY }: Place, reach: number) {
    const { left, top } = this.room;
    return { x: clientX - left, y: clientY - top, reach };
  }

  /** Over something that answers, the mouse is a hand, and the thing gives way a little. */
  private look() {
    this.frame = 0;
    const found = this.mouse && this.tricks.find(this.pointAt(this.mouse, MOUSE));
    if (found?.thing === this.over) return;
    this.over = found?.thing;
    document.documentElement.style.cursor = found && !found.isLarge ? 'pointer' : '';
    found?.lean?.();
    this.wake();
  }
}
