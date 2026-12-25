// The line of a control: how far the day or our work has come, and a handle to pull it to any other place. Every piece
// takes as much of the line as of the time, so the handle moves evenly while everything plays.
import { clamp } from '../../world/math.ts';

/** When something is left out, the line still goes the whole way, in so many milliseconds. */
const JUMP = 450;
/** Nothing that plays or winds moves further than this from one picture to the next. A part of the line. */
const LEAP = 0.02;

/**
 * Tells the browser what `--behind` is: how far the line has to go until it is where the day is. Old ones cannot move
 * it. A page may say this only once, however many lines it has.
 */
const glides = (() => {
  try {
    CSS.registerProperty({ name: '--behind', syntax: '<number>', inherits: true, initialValue: '0' });
    return true;
  } catch {
    return false;
  }
})();

export class Line {
  /** Called with the second under the finger, again and again, and once more when it lets go. */
  onpull: (second: number, isOver: boolean) => void = () => {};
  private readonly element: HTMLElement;
  /** Seconds of the whole line. */
  private length = 1;
  /** Where the finger holds the handle, in seconds. */
  private pulled: number | null = null;
  private at = -1;

  constructor(element: HTMLElement, lengths: number[], signal: AbortSignal) {
    this.element = element;
    this.cut(lengths);
    const press = (event: PointerEvent) => {
      if (!event.isPrimary || event.button) return;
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

  /** Every piece gets as much of the line as it has seconds. */
  cut(lengths: number[]) {
    this.length = lengths.reduce((sum, length) => sum + length, 0);
    this.element.style.setProperty('--parts', lengths.map((length) => `minmax(0, ${length}fr)`).join(' '));
  }

  /** Shows a second. While somebody pulls the handle it stays under the finger. */
  show(second: number) {
    // So fine that no screen shows a step.
    const at = Math.round(((this.pulled ?? second) / this.length) * 2000) / 2000;
    if (at === this.at) return;
    const behind = this.at < 0 ? 0 : this.at - at;
    this.at = at;
    this.element.style.setProperty('--at', String(at));
    if (!glides || this.pulled !== null || Math.abs(behind) < LEAP) return;
    this.element.animate({ '--behind': [behind, 0] }, { duration: JUMP, easing: 'ease-out' });
  }

  private pull({ clientX }: PointerEvent) {
    const { left, right, width } = this.element.getBoundingClientRect();
    const isLeftwards = getComputedStyle(this.element).direction === 'rtl';
    this.pulled = this.length * clamp((isLeftwards ? right - clientX : clientX - left) / width);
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
