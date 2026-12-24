// What the visitor is busy with. While they aim, write, choose or read with the keyboard, the page must not move away.
import type { Chapters } from './chapters.ts';
import { split } from './day.ts';

export const CONTROLS = 'a, button, input, label, summary';
/** Between two looks, in seconds. */
const OFTEN = 0.1;
/** Nobody asks again while the day stands still. These tell that the visitor may be done. */
const SIGNS = ['pointerup', 'pointercancel', 'touchend', 'touchcancel', 'keyup', 'focusin', 'focusout', 'toggle'];

export class Attention {
  /** A finger, or a button of the mouse, is down. */
  isPressed = false;
  /** The browser has found something for somebody who types into its own search field. */
  isSearching = false;
  private readonly chapters: Chapters;
  /** What the mouse was moved to, if it goes away with the page. What comes under a resting mouse does not count. */
  private aim: Element | null = null;
  /** The visitor is done with this one, although the mouse is still on it. */
  private done: Element | null = null;
  /** They have pressed Play and know what they are busy with. */
  private isWaved = false;
  /** The window had the focus and has lost it. A phone may never say that it has it, and that means nothing. */
  private isAway = false;
  private mouse = [NaN, NaN];
  private isBusy = false;
  private looked = -1;

  /** `onchange` is called whenever the day may be free again. */
  constructor(chapters: Chapters, control: HTMLElement, onchange: () => void, signal: AbortSignal) {
    this.chapters = chapters;
    const options = { passive: true, signal };
    const isOutside = ({ target }: Event) => !control.contains(target as Node);
    const press = (event: PointerEvent | TouchEvent) => {
      this.isPressed = isOutside(event);
      // After a touch some browsers invent a mouse in the same place. It has not moved.
      if ('clientX' in event) this.mouse = [event.clientX, event.clientY];
      // A press beside a text takes its selection away. Browsers forget that when the press lands on a picture.
      if (chapters.stage.contains(event.target as Node)) getSelection()?.removeAllRanges();
    };
    window.addEventListener('pointermove', (event) => this.point(event), options);
    document.documentElement.addEventListener('pointerleave', () => (this.aim = this.done = null), options);
    for (const name of ['pointerdown', 'touchstart'] as const) window.addEventListener(name, press, options);
    for (const name of ['pointerup', 'pointercancel'])
      window.addEventListener(name, () => (this.isPressed = false), options);
    // A finger that starts to move the page ends its pointer, but it is still there.
    for (const name of ['touchmove', 'touchend', 'touchcancel'] as const)
      window.addEventListener(name, (event) => (this.isPressed = !!event.touches.length && isOutside(event)), options);
    window.addEventListener('blur', () => ([this.isPressed, this.isAway] = [false, true]), options);
    window.addEventListener('focus', () => (this.isSearching = this.isAway = false), options);
    for (const name of SIGNS) document.addEventListener(name, onchange, { ...options, capture: true });
    document.addEventListener('selectionchange', onchange, options);
    window.addEventListener('focus', onchange, options);
    visualViewport?.addEventListener('resize', onchange, options);
  }

  /** Whoever turns the wheel or presses a link of the day wants to see it, wherever the mouse stands. */
  release() {
    this.done = this.aim ?? this.done;
    this.aim = null;
    this.back();
  }

  /** Whoever touches the page has come back to it. The browser inside another app may never say that it has the focus. */
  back() {
    this.isSearching = this.isAway = false;
    this.looked = -1;
  }

  /** Whoever presses Play means it, whatever else is open. */
  wave() {
    this.release();
    this.isWaved = true;
  }

  /** Nobody has moved the page in this window. While somebody searches in the bar of the browser, it waits for them. */
  found() {
    this.isSearching = this.isAway;
  }

  /** The mouse is on a button or a link that goes away with its text. */
  get isAiming() {
    return !!this.aim?.isConnected;
  }

  /** Tells whether something holds the day at this time, in seconds. */
  holds(time: number) {
    if (time - this.looked >= OFTEN) [this.looked, this.isBusy] = [time, this.look()];
    if (!this.isBusy) this.isWaved = false;
    return this.isBusy && !this.isWaved;
  }

  /** The visitor is busy with something, whatever they have said before. */
  look() {
    return (
      this.isSearching ||
      this.isReadingByKeys() ||
      getSelection()?.isCollapsed === false ||
      !!document.querySelector('details[open], dialog[open]') ||
      (visualViewport?.scale ?? 1) > 1.01
    );
  }

  private point({ pointerType, clientX, clientY, buttons, target }: PointerEvent) {
    const [x, y] = this.mouse;
    if (pointerType !== 'mouse' || Math.hypot(clientX - x, clientY - y) < 1) return;
    this.mouse = [clientX, clientY];
    if (!buttons) this.isPressed = false;
    const aim = target instanceof Element ? target.closest(CONTROLS) : null;
    if (aim !== this.done) this.done = null;
    this.aim = this.done || !aim?.closest('[data-chapter]') ? null : aim;
  }

  /** The focus of the keyboard, or somebody writes. In a chapter that has gone by it does not count any more. */
  private isReadingByKeys() {
    const { activeElement: focus } = document;
    const section = focus?.closest('[data-chapter]');
    if (!section || !focus?.matches(':focus-visible')) return false;
    const { moment, sections } = this.chapters;
    return section === sections[split(moment, sections.length).chapter];
  }
}
