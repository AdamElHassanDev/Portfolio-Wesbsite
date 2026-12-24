// What moves without scrolling: the wind, the film at the beginning, the mouse, and the name somebody types.
import type { Clock } from '../../story/place.ts';

/** More seconds than anything in the story lasts. */
const OVER = 99;
/** The opening film and a change of the windows are over by then, so 30 pictures a second are enough again. */
const [FILM, CHANGE] = [12, 2];
/** Letters that fit into the windows of the building. */
const LONGEST = 24;

/** The name as the windows can write it: one line, not too long. */
export const lettersOf = (text: string) =>
  [...text.normalize('NFC').replace(/\s+/g, ' ').trim()].slice(0, LONGEST).join('');

/** Follows the mouse softly, equally fast at every frame rate. */
export const drift = (from: number, to: number, seconds: number) =>
  Math.abs(to - from) < 2e-3 ? to : to + (from - to) * Math.exp(-seconds / 0.25);

export class Movement implements Clock {
  time = 0;
  intro = OVER;
  pointer: [number, number] = [0, 0];
  /** `before` is what the windows wrote until now. */
  writing = { text: '', since: OVER, before: '' };
  private mouse: [number, number] = [0, 0];
  private stopped = false;

  /** `onchange` is called when there is something new to draw. */
  constructor(onchange: () => void, signal: AbortSignal) {
    const point = (x: number, y: number) => {
      this.mouse = [x, y];
      if (!this.stopped) onchange();
    };
    window.addEventListener(
      'pointermove',
      ({ pointerType, clientX, clientY }) => {
        if (pointerType === 'mouse') point((clientX / innerWidth) * 2 - 1, 1 - (clientY / innerHeight) * 2);
      },
      { passive: true, signal },
    );
    document.documentElement.addEventListener('pointerleave', () => point(0, 0), { signal });

    const form = document.querySelector('[data-naming]');
    const input = form?.querySelector('input');
    const type = (typed = '') => {
      const { text: before } = this.writing;
      const text = lettersOf(typed);
      if (text === before) return;
      this.writing = { text, since: this.stopped ? OVER : 0, before };
      onchange();
    };
    input?.addEventListener('input', () => type(input.value), { signal });
    form?.addEventListener('reset', () => type(), { signal });
    // After a reload the browser may have kept the name.
    this.writing.text = lettersOf(input?.value ?? '');
  }

  /** The film at the beginning. It runs once. */
  begin() {
    if (!this.stopped) this.intro = 0;
  }

  /** Stops everything in its final state, or lets it go on. */
  hold(stopped: boolean) {
    this.stopped = stopped;
    if (!stopped) return;
    this.intro = this.writing.since = OVER;
    this.pointer = this.mouse = [0, 0];
  }

  advance(seconds: number) {
    if (this.stopped) return;
    this.time += seconds;
    this.intro += seconds;
    this.writing.since += seconds;
    const [x, y] = this.pointer;
    this.pointer = [drift(x, this.mouse[0], seconds), drift(y, this.mouse[1], seconds)];
  }

  /** The wind blows. Nothing in the picture stands completely still. */
  get runs() {
    return !this.stopped;
  }

  /** Something moves that would jerk at 30 pictures a second. */
  get isQuick() {
    const follows = this.pointer.some((x, i) => x !== this.mouse[i]);
    return !this.stopped && (follows || this.intro < FILM || this.writing.since < CHANGE);
  }
}
