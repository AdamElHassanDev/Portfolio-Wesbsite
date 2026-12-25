// The end of the day. The phone number stands there for a while, and then the page goes on. Whoever does anything
// meanwhile wants to stay.
import type { Control } from './control.ts';

/** So many milliseconds the number stands there. */
const LENGTH = 10_000;
/** By these somebody shows that they are there. */
const SIGNS = ['pointerdown', 'pointermove', 'wheel', 'keydown', 'click', 'focusin'] as const;

/** Something else has come under a mouse that rests. */
const isStill = (event: Event) =>
  event.type === 'pointermove' && !(event as PointerEvent).movementX && !(event as PointerEvent).movementY;

export class Rest {
  private timer = 0;
  private readonly onover: (isDisturbed: boolean) => void;

  /** `onover` is called when the time is over, or earlier when somebody disturbs it. */
  constructor(control: Control, onover: (isDisturbed: boolean) => void, signal: AbortSignal) {
    this.onover = onover;
    const disturb = () => this.isOn && this.end(true);
    // Pause speaks for itself.
    const notice = (event: Event) => !isStill(event) && !control.isButton(event.target as Node) && disturb();
    for (const name of SIGNS) window.addEventListener(name, notice, { passive: true, capture: true, signal });
    // Whoever turns to another window finds the number when they come back.
    window.addEventListener('blur', disturb, { signal });
    document.addEventListener('visibilitychange', disturb, { signal });
    signal.addEventListener('abort', () => this.stop());
  }

  get isOn() {
    return this.timer > 0;
  }

  begin() {
    this.timer = window.setTimeout(() => this.end(false), LENGTH);
  }

  stop() {
    clearTimeout(this.timer);
    this.timer = 0;
  }

  private end(isDisturbed: boolean) {
    this.stop();
    this.onover(isDisturbed);
  }
}
