// The line of the control: how far the day has come, and a handle to pull it to any other place. Every chapter takes as
// much of the line as of the day, so the handle moves evenly while the day plays.
import { LENGTH, LENGTHS } from '../../story/pace.ts';
import { clamp } from '../../world/math.ts';

/** When the day leaves something out, the line still goes the whole way, in so many milliseconds: about as long as the camera flies. */
const JUMP = 1200;
/** Nothing that plays or winds moves further than this from one picture to the next. A part of the line. */
const LEAP = 0.02;

/** Tells the browser what `--behind` is: how far the line has to go until it is where the day is. Old ones cannot move it. */
function canGlide() {
  try {
    CSS.registerProperty({ name: '--behind', syntax: '<number>', inherits: true, initialValue: '0' });
    return true;
  } catch {
    return false;
  }
}

export class Line {
  /** Called with the second of the day under the finger, again and again, and once more when it lets go. */
  onpull: (second: number, isOver: boolean) => void = () => {};
  private readonly element: HTMLElement;
  private readonly glides = canGlide();
  /** Where the finger holds the handle, in seconds of the day. */
  private pulled: number | null = null;
  private at = -1;

  constructor(element: HTMLElement, signal: AbortSignal) {
    this.element = element;
    element.style.gridTemplateColumns = LENGTHS.map((length) => `minmax(0, ${length}fr)`).join(' ');
    const press = (event: PointerEvent) => {
      if (!event.isPrimary || event.button) return;
      // From now on the handle is where the finger is.
      for (const glide of element.getAnimations()) glide.finish();
      element.setPointerCapture(event.pointerId);
      element.dataset.pulled = '';
      this.pull(event);
    };
    element.addEventListener('pointerdown', press, { signal });
    // Chrome on a phone gives a finger to the nearest thing that listens to a click: without this, to the button below.
    element.addEventListener('click', (event) => event.preventDefault(), { signal });
    // At the edge of the window Safari would go back to the page before.
    const stay = (event: TouchEvent) => event.cancelable && event.preventDefault();
    element.addEventListener('touchstart', stay, { passive: false, signal });
    element.addEventListener('pointermove', (event) => this.pulled !== null && this.pull(event), { signal });
    for (const name of ['pointerup', 'pointercancel']) element.addEventListener(name, () => this.release(), { signal });
  }

  /** Shows a second of the day. While somebody pulls the handle it stays under the finger. */
  show(second: number) {
    // So fine that no screen shows a step.
    const at = Math.round(((this.pulled ?? second) / LENGTH) * 2000) / 2000;
    if (at === this.at) return;
    const { element } = this;
    const behind = this.at < 0 ? 0 : this.at - at;
    this.at = at;
    element.style.setProperty('--at', String(at));
    if (!this.glides || this.pulled !== null || Math.abs(behind) < LEAP) return;
    // It may still be on its way to another place.
    const late = Number(getComputedStyle(element).getPropertyValue('--behind'));
    element.animate({ '--behind': [behind + late, 0] }, { duration: JUMP, easing: 'ease-in-out' });
  }

  private pull({ clientX }: PointerEvent) {
    const { left, right, width } = this.element.getBoundingClientRect();
    const isLeftwards = getComputedStyle(this.element).direction === 'rtl';
    this.pulled = LENGTH * clamp((isLeftwards ? right - clientX : clientX - left) / width);
    this.show(this.pulled);
    this.onpull(this.pulled, false);
  }

  private release() {
    const { pulled } = this;
    if (pulled === null) return;
    this.pulled = null;
    delete this.element.dataset.pulled;
    this.onpull(pulled, true);
  }
}
