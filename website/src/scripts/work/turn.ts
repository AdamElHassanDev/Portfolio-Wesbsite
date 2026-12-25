// The time of one work: how long the light stays on it, and when its film begins once more.

import type { State } from '../film/control.ts';

/** Seconds for a photo. */
const PHOTO = 5.5;
/** Seconds in which the last picture of a film stands still, before it begins again or gives way to the next work. */
const REST = 1.2;
/** A film that is shorter than this, in seconds, comes twice. */
const SHORT = 4.5;
/**
 * Seconds that everything waits for a film that does not come, or comes no further. After that its picture counts as a
 * photo, and the film goes on when it can.
 */
const PATIENCE = 3;

/** What it needs to know about a film: see film/control.ts. */
interface Moving {
  readonly state: State;
  readonly length: number;
  readonly second: number;
  again(): void;
}

export class Turn {
  /** Seconds since it began. */
  second = 0;
  private readonly film: Moving | undefined;
  private rounds = 0;
  /** So long nothing new has come from the film, in seconds. */
  private waited = 0;

  constructor(film?: Moving) {
    this.film = film;
  }

  /** In seconds. */
  get length() {
    return this.film ? this.times * this.round : PHOTO;
  }

  /** So many seconds are left. */
  get rest() {
    return this.length - this.second;
  }

  /** From the beginning. */
  begin() {
    this.second = this.rounds = this.waited = 0;
  }

  /** Lets time pass, in seconds, and tells whether the turn is over. */
  pass(seconds: number) {
    const { film } = this;
    const state = this.waited > PATIENCE ? 'broken' : film?.state;
    if (state === 'still' || state === 'loading') {
      this.waited += seconds;
      return false;
    }
    if (state === 'moving') {
      const second = this.rounds * this.round + film!.second;
      this.waited = second > this.second ? 0 : this.waited + seconds;
      this.second = Math.max(this.second, second);
    } else this.second = Math.min(this.length, this.second + seconds);
    if (state === 'over' && this.rest > 0 && this.second >= (this.rounds + 1) * this.round) {
      this.rounds++;
      film!.again();
    }
    return state !== 'moving' && this.rest <= 0;
  }

  /** The film once, and its rest. */
  private get round() {
    return this.film!.length + REST;
  }

  private get times() {
    return this.film!.length < SHORT ? 2 : 1;
  }
}
