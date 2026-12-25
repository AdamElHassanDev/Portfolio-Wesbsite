// The car in the carport. Touched, it is unlocked and blinks twice; touched again, it is locked and blinks once.
import { add, clamp, mul, type Vec } from '../world/math.ts';
import type { Flare, Frame } from '../world/render/frame.ts';
import type { Aim, Box } from './aim.ts';
import { twitch, type Found, type Say, type Trick } from './trick.ts';

/** Its place, see world/scene/carport.ts, and the room it takes up around it. */
const CAR: Vec = [-12.1, 0.04, -10.9];
const BOX: Box = [add(CAR, [-2.1, 0.1, -0.85]), add(CAR, [2.1, 1.4, 0.85])];
/** The lamps at its four corners. */
const LAMPS: Vec[] = [
  [2.02, 0.7, 0.62],
  [2.02, 0.7, -0.62],
  [-2.05, 0.83, 0.62],
  [-2.05, 0.83, -0.62],
].map((at) => add(CAR, at));
const AMBER: Vec = [1.5, 0.62, 0.06];

/** From when to when the lamps are on, in seconds. */
const UNLOCKED = [
  [0, 0.26],
  [0.5, 0.76],
];
const LOCKED = [[0, 0.55]];
/** How quickly a bulb reaches its brightness and loses it again, and when all of it is over. */
const [FADE, OVER] = [0.09, 1];
/** The car needs a moment to understand its key. By then a finger has gone out of the way. */
const DELAY = 0.15;
/** Seconds in which the lamps shine faintly when only the mouse has come. */
const GLINT = 0.5;

export class Car implements Trick {
  private isLocked = true;
  private since = OVER;
  private leant = OVER;
  private readonly say: Say;

  constructor(say: Say) {
    this.say = say;
  }

  find(aim: Aim): Found | null {
    const away = aim.to(BOX);
    const middle = add(CAR, [0, 0.8, 0]);
    if (away === Infinity || aim.isHidden(middle)) return null;
    const lean = () => (this.leant = 0);
    return { away, depth: aim.place(middle)!.away, thing: CAR, tap: () => this.press(), lean };
  }

  /** The key in somebody's pocket. */
  private press() {
    this.isLocked = !this.isLocked;
    this.since = -DELAY;
    this.say('car', this.isLocked ? 1 : 0);
  }

  advance(seconds: number) {
    this.since += seconds;
    this.leant += seconds;
  }

  get isMoving() {
    return this.since < OVER || this.leant < GLINT;
  }

  dress(frame: Frame): Frame {
    if (!this.isMoving) return frame;
    const power = (this.isLocked ? LOCKED : UNLOCKED).reduce(
      (sum, [from, to]) => sum + clamp((this.since - from) / FADE) * clamp((to + FADE - this.since) / FADE),
      0.3 * twitch(this.leant, GLINT),
    );
    const lamps: Flare[] = LAMPS.map((at) => ({ at, reach: 1, colour: mul(AMBER, power), horizon: -2 }));
    return { ...frame, flares: [...frame.flares, ...lamps] };
  }
}
