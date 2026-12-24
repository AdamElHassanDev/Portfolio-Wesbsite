// The day as a tape: it plays, it keeps the swing somebody gives it, it rests, and it winds to a chapter. There is no
// page and no clock in here. Time comes in steps, and the answer is a moment of the day.
import { LENGTH, momentAfter, secondOf } from '../../story/pace.ts';
import { clamp, mix, smooth } from '../../world/math.ts';

/** Seconds until the tape is back at its own speed after somebody has let go of it. */
const CALM = 1.5;
/** For so many seconds a tape that was turned back still runs back, and so long it then waits. */
const [BACK, WAIT] = [1, 1.5];
/** So long a picture stands still that somebody has asked for. */
export const REST = 3;
/** Faster than this nobody can follow. In seconds of the day for every second. */
const FASTEST = 5;
/** Seconds for stopping softly while something makes the tape wait, and for starting again. */
const [STOP, START] = [0.4, 1.2];

/** The speed of the tape, so long after somebody let go of it with a speed. Before that, below 0, it stands still. */
export function speedAfter(given: number, since: number) {
  const left = 1 - clamp(since / (given < 0 ? BACK : CALM));
  if (given < 0) return given * left * left;
  // A quick tape loses its swing at once, and a slow one gets going gently.
  return mix(1, given, given > 1 ? left * left : smooth(0, 1, left));
}

/** Seconds for winding from one moment to another: about 2.5 for a chapter. */
export const windingTime = (from: number, to: number) => Math.max(1, 2.5 * Math.sqrt(Math.abs(to - from)));

/** The way from 0 to `length` in a share of its time. It starts with a speed, for the whole time, and ends softly. */
export function wind(length: number, speed: number, share: number) {
  const k = clamp(share);
  const [a, b, c] = [10 * length - 6 * speed, 8 * speed - 15 * length, 6 * length - 3 * speed];
  return speed * k + k * k * k * (a + k * (b + k * c));
}

interface Winding {
  from: number;
  length: number;
  /** Speed at the start. */
  speed: number;
  seconds: number;
  passed: number;
}

export class Tape {
  /** Seconds of the day for every second, at this instant. */
  speed = 0;
  /** The day has passed so many seconds. */
  private second = 0;
  /** The speed somebody has given it, and the seconds since then. */
  private given = 0;
  private since = 0;
  /** 1 while nothing makes it wait. */
  private grip = 0;
  private winding: Winding | null = null;

  get moment() {
    return momentAfter(this.second);
  }

  get isWinding() {
    return !!this.winding;
  }

  get isOver() {
    return this.second >= LENGTH && !this.winding;
  }

  /** Somebody lets go of the day at a moment, with a speed. Backwards is below 0. */
  letGo(moment: number, speed = 0) {
    this.set(moment, clamp(speed, -FASTEST, FASTEST), 0);
  }

  /** Stands still at a moment and then goes on. */
  rest(moment: number, seconds = REST) {
    this.set(moment, 0, -seconds);
  }

  /** Winds to a moment and rests there. */
  windTo(moment: number) {
    const { second, speed } = this;
    const seconds = windingTime(this.moment, moment);
    const length = secondOf(moment) - second;
    // Whoever changes the direction does not want to see much more of the old one.
    const swing = speed * length < 0 ? speed * 0.3 : speed;
    this.winding = { from: second, length, speed: swing * seconds, seconds, passed: 0 };
  }

  /** After an interruption it starts as softly as at the beginning. */
  soften() {
    this.grip = 0;
  }

  /** Goes on for some seconds. While it is not free it stops, but it always winds to the end. */
  step(seconds: number, isFree = true) {
    const { second, winding } = this;
    if (winding) {
      winding.passed += seconds;
      const share = winding.passed / winding.seconds;
      this.second = clamp(winding.from + wind(winding.length, winding.speed, share), 0, LENGTH);
      if (share >= 1) this.rest(this.moment);
      else this.speed = (this.second - second) / seconds;
      return;
    }
    this.grip = clamp(this.grip + (isFree ? seconds / START : -seconds / STOP));
    this.since += seconds;
    if (this.given < 0 && this.since >= BACK) [this.given, this.since] = [0, this.since - BACK - WAIT];
    this.speed = speedAfter(this.given, this.since) * smooth(0, 1, this.grip);
    this.second = clamp(second + this.speed * seconds, 0, LENGTH);
  }

  private set(moment: number, given: number, since: number) {
    this.second = secondOf(moment);
    [this.given, this.since] = [given, since];
    this.speed = given;
    this.grip = 1;
    this.winding = null;
  }
}

/** Seconds of a movement that count for its speed. One step of a wheel is short, but it is not a race. */
const WINDOW = 0.35;
/** No swing, only the direction of it. */
const HARDLY = 1e-3;

/** Measures how fast a hand turns the tape. */
export class Hand {
  private turns: { time: number; second: number }[] = [];

  /** The hand touches the tape at a moment. `time` is in seconds. */
  take(time: number, moment: number) {
    this.turns = [{ time, second: secondOf(moment) }];
  }

  turn(time: number, moment: number) {
    this.turns.push({ time, second: secondOf(moment) });
    // One turn from before the window stays: the movement came from there.
    while (this.turns.length > 2 && this.turns[1].time <= time - WINDOW) this.turns.shift();
  }

  /** Seconds of the day for every second. A hand that rests before it lets go gives no swing. */
  speed(time: number) {
    const [first, last] = [this.turns[0], this.turns[this.turns.length - 1]];
    if (!first) return 0;
    const way = last.second - first.second;
    if (time - last.time > WINDOW) return Math.sign(way) * HARDLY;
    return way / Math.max(WINDOW, last.time - first.time);
  }
}
