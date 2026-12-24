// What the visitor is busy with. While they aim, write, choose or read with the keyboard, the page must not move away.
import type { Chapters } from './chapters.ts';
import { split } from './day.ts';

const CONTROLS = 'a, button, input, label, summary';
/** Between two looks, in seconds. */
const OFTEN = 0.1;

export class Attention {
  /** A finger, or a button of the mouse, is down. */
  isPressed = false;
  /** The browser has found something for somebody who types into its own search field. */
  isSearching = false;
  private readonly chapters: Chapters;
  private readonly control: HTMLElement;
  /** What the mouse was moved to. What comes under a resting mouse by itself does not count. */
  private aim: Element | null = null;
  /** The visitor is done with this one, although the mouse is still on it. */
  private done: Element | null = null;
  private mouse = [NaN, NaN];
  private isBusy = false;
  private looked = -1;

  constructor(chapters: Chapters, control: HTMLElement, signal: AbortSignal) {
    this.chapters = chapters;
    this.control = control;
    const options = { passive: true, signal };
    const isOutside = ({ target }: Event) => !control.contains(target as Node);
    const press = (event: Event) => {
      this.isPressed = isOutside(event);
      // A press beside a text takes its selection away. Browsers forget that when the press lands on a picture.
      if (chapters.stage.contains(event.target as Node)) getSelection()?.removeAllRanges();
    };
    window.addEventListener('pointermove', (event) => this.point(event), options);
    document.documentElement.addEventListener('pointerleave', () => (this.aim = this.done = null), options);
    for (const name of ['pointerdown', 'touchstart']) window.addEventListener(name, press, options);
    for (const name of ['pointerup', 'pointercancel', 'blur'])
      window.addEventListener(name, () => (this.isPressed = false), options);
    // A finger that starts to move the page ends its pointer, but it is still there.
    for (const name of ['touchmove', 'touchend', 'touchcancel'] as const)
      window.addEventListener(name, (event) => (this.isPressed = !!event.touches.length && isOutside(event)), options);
    window.addEventListener('focus', () => (this.isSearching = false), options);
  }

  /** Whoever turns the wheel or presses a link of the day wants to see it, wherever the mouse stands. */
  release() {
    this.done = this.aim ?? this.done;
    this.aim = null;
    // The browser inside another app may never say that the page has the focus.
    this.isSearching = false;
    this.looked = -1;
  }

  /** Tells whether something holds the day at this time, in seconds. */
  holds(time: number) {
    if (time - this.looked >= OFTEN) [this.looked, this.isBusy] = [time, this.look()];
    return this.isBusy;
  }

  private point({ pointerType, clientX, clientY, buttons, target }: PointerEvent) {
    const [x, y] = this.mouse;
    if (pointerType !== 'mouse' || (clientX === x && clientY === y)) return;
    this.mouse = [clientX, clientY];
    if (!buttons) this.isPressed = false;
    const aim = (target as Element).closest(CONTROLS);
    if (aim !== this.done) this.done = null;
    this.aim = this.done ? null : aim;
  }

  private look() {
    return (
      this.isPressed ||
      this.isSearching ||
      !!this.aim?.isConnected ||
      this.isReadingByKeys() ||
      getSelection()?.isCollapsed === false ||
      !!document.querySelector('details[open], dialog[open]') ||
      (visualViewport?.scale ?? 1) > 1.01
    );
  }

  /** The focus of the keyboard, or somebody writes. In a chapter that has gone by it does not count any more. */
  private isReadingByKeys() {
    const { activeElement: focus } = document;
    if (!focus?.matches(':focus-visible') || this.control.contains(focus)) return false;
    const { moment, sections } = this.chapters;
    const section = focus.closest('[data-chapter]');
    return !section || section === sections[split(moment, sections.length).chapter];
  }
}
