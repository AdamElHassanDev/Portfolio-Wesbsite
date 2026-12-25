// What comes after the day. The phone number stands there for a while, and then the page goes on to the photos, as softly
// as the day moves it: a browser is there in a quarter of a second. Whoever does anything meanwhile wants to stay.
import { mix, smooth } from '../../world/math.ts';
import type { Chapters } from './chapters.ts';
import type { Control } from './control.ts';

/** So many milliseconds the number stands there. */
const REST = 10_000;
/** So many milliseconds the way to the photos takes. */
const WAY = 3600;
/** The longest time between two steps that counts. After a pause nothing leaps. */
const LONGEST = 50;
/** By these somebody shows that they are there. */
const SIGNS = ['pointerdown', 'pointermove', 'wheel', 'keydown', 'click', 'focusin'] as const;

/** Something else has come under a mouse that rests. */
const isStill = ({ movementX, movementY }: PointerEvent) => !movementX && !movementY;

export class Epilogue {
  private readonly chapters: Chapters;
  private readonly control: Control;
  private readonly isBusy: () => boolean;
  private timer = 0;
  private frame = 0;

  constructor(chapters: Chapters, control: Control, isBusy: () => boolean, signal: AbortSignal) {
    this.chapters = chapters;
    this.control = control;
    this.isBusy = isBusy;
    const notice = (event: Event) => {
      // Nobody stops the page half way by moving the mouse. And Pause speaks for itself.
      const isMouse = event.type === 'pointermove' && (this.frame > 0 || isStill(event as PointerEvent));
      if (this.isOn && !isMouse && !control.isButton(event.target as Node)) this.end();
    };
    for (const name of SIGNS) window.addEventListener(name, notice, { passive: true, capture: true, signal });
    // Whoever turns to another window finds the number when they come back.
    const turn = () => this.timer && this.end();
    window.addEventListener('blur', turn, { signal });
    document.addEventListener('visibilitychange', turn, { signal });
    signal.addEventListener('abort', () => this.stop());
  }

  get isOn() {
    return this.timer > 0 || this.frame > 0;
  }

  begin() {
    this.timer = window.setTimeout(() => (this.isBusy() ? this.end() : this.go()), REST);
  }

  stop() {
    clearTimeout(this.timer);
    cancelAnimationFrame(this.frame);
    this.timer = this.frame = 0;
  }

  private go() {
    const { chapters } = this;
    const from = scrollY;
    let [gone, last] = [0, performance.now()];
    const step = (now: number) => {
      gone += Math.min(now - last, LONGEST) / WAY;
      last = now;
      chapters.move(mix(from, chapters.after, smooth(0, 1, gone)));
      if (gone < 1) this.frame = requestAnimationFrame(step);
      else this.end();
    };
    this.stop();
    this.frame = requestAnimationFrame(step);
  }

  /** The page has arrived, or it stays where it is. */
  private end() {
    this.stop();
    this.control.state = 'ended';
  }
}
