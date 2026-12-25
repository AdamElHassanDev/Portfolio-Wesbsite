// What moves without scrolling: the wind, the film at the beginning, the mouse, and the name somebody types.
import { EVENING } from '../../story/evening.ts';
import type { Clock } from '../../story/place.ts';
import { clamp, smooth } from '../../world/math.ts';

/** More seconds than anything in the story lasts. */
const OVER = 99;
/** A change of the windows is over by then, so 30 pictures a second are enough again. */
const CHANGE = 2;
/** So many seconds after the last movement the wind stops, the last of them slowly. The device can rest, and the eyes. */
const [BREEZE, CALMING] = [6, 2];
/** Seconds in which everything comes to rest after Pause, and gets going after Play. */
const SETTLING = 0.8;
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
  lively = 1;
  intro = OVER;
  nearer = 1;
  pointer: [number, number] = [0, 0];
  /** `before` is what the windows wrote until now. */
  writing = { text: '', since: OVER, before: '', byHand: false };
  /** Nothing moves by itself. */
  isStopped = false;
  private mouse: [number, number] = [0, 0];
  private wind = BREEZE;

  /** `onchange` is called when there is something new to draw. */
  constructor(onchange: () => void, signal: AbortSignal) {
    const point = (x: number, y: number) => {
      if (this.isStopped) return;
      this.mouse = [x, y];
      this.stir();
      onchange();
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
      this.writing = { text, since: this.isStopped ? OVER : 0, before, byHand: !!text };
      this.stir();
      onchange();
    };
    input?.addEventListener('input', () => type(input.value), { signal });
    form?.addEventListener('reset', () => type(), { signal });
    // After a reload the browser may have kept the name.
    this.writing.text = lettersOf(input?.value ?? '');
  }

  /** The film at the beginning. The first time it goes on from the still picture, which has come closer until now. */
  begin() {
    const isSeen = !('ready' in document.documentElement.dataset);
    const still = document.querySelector('[data-nearer]');
    this.nearer = (isSeen && still && Number(getComputedStyle(still).scale)) || 1;
    this.intro = 0;
  }

  /** Stops everything, or lets it go on. */
  hold(isStopped: boolean) {
    this.isStopped = isStopped;
    this.stir();
    if (!isStopped) return;
    if (!this.time) this.lively = 0;
    this.writing.since = OVER;
    this.mouse = [...this.pointer];
  }

  /** Something has moved. From now on the wind blows for a while. */
  stir() {
    this.wind = BREEZE;
  }

  advance(seconds: number) {
    this.wind = Math.max(0, this.wind - seconds);
    const [aim, step] = [this.isStopped ? 0 : smooth(0, CALMING, this.wind), seconds / SETTLING];
    this.lively = clamp(aim, this.lively - step, this.lively + step);
    this.time += seconds * this.lively;
    if (this.isStopped) return;
    this.intro += seconds;
    this.writing.since += seconds;
    const [x, y] = this.pointer;
    this.pointer = [drift(x, this.mouse[0], seconds), drift(y, this.mouse[1], seconds)];
  }

  /** The wind blows. */
  get runs() {
    return this.lively > 0 || (!this.isStopped && this.wind > 0);
  }

  /** Something moves that would jerk at 30 pictures a second. */
  get isQuick() {
    const follows = this.pointer.some((x, i) => x !== this.mouse[i]);
    return !this.isStopped && (follows || this.intro < EVENING.end || this.writing.since < CHANGE);
  }
}
