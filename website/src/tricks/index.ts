// Small things in the scene that answer a touch. The story does not know them: they change its finished pictures.
// Nothing in this folder touches the page.
import type { Language } from '../i18n/languages.ts';
import type { READABLE } from '../story/readable.ts';
import type { Model } from '../world/render/bodies.ts';
import type { Frame } from '../world/render/frame.ts';
import { Aim, type Point, type Size } from './aim.ts';
import { Ball } from './ball.ts';
import { Breakers } from './breakers.ts';
import { Car } from './car.ts';
import { Letters } from './letters.ts';
import { Panels } from './panels.ts';
import { Signal } from './signal.ts';
import { Things } from './things.ts';
import type { Found, Say, Trick } from './trick.ts';
import { Windows } from './windows.ts';

export class Tricks {
  private readonly all: Trick[];
  private readonly ball: Ball;
  /** What gives a hint in a chapter. In the opening only the name itself answers, and nobody plays with that but the visitor. */
  private readonly hints: Partial<Record<keyof typeof READABLE, Trick>>;
  private seen: { frame: Frame; size: Size } | null = null;

  /** `say` is called whenever something can be heard. */
  constructor(language: Language, say: Say = () => {}) {
    const things = new Things(say);
    this.ball = new Ball(things, say);
    const [electrical, networks, software] = [new Breakers(say), new Signal(say), new Windows(say)];
    const [letters, car, panels] = [new Letters(language, say), new Car(say), new Panels(say)];
    this.all = [things, this.ball, letters, electrical, car, panels, networks, software];
    this.hints = { solar: this.ball, electrical, networks, software };
  }

  /** The shape of the ball is there. */
  bring(ball: Model) {
    this.ball.model = ball;
  }

  /** Puts everything that has been changed into a picture for a stage of this size. */
  dress(frame: Frame, size: Size) {
    return this.all.reduce((picture, trick) => trick.dress(picture, size), frame);
  }

  /** This is on the stage now: a finger means what lies under it there. */
  show(frame: Frame, size: Size) {
    this.seen = { frame, size };
  }

  /** The thing under a point of the stage. */
  find(point: Point): Found | null {
    if (!this.seen) return null;
    const { frame, size } = this.seen;
    const aim = new Aim(frame, size, point);
    return this.all.reduce<Found | null>((best, trick) => {
      const found = trick.find(aim, frame);
      if (!found || !best) return found ?? best;
      return found.away < best.away || (found.away === best.away && found.depth < best.depth) ? found : best;
    }, null);
  }

  /** Shows that something in this chapter can be touched. */
  hint(chapter: keyof typeof READABLE) {
    if (this.seen) this.hints[chapter]?.hint?.(this.seen.frame);
  }

  /** A finger is pulled across the stage. Tells whether something there follows it. */
  stroke(point: Point, isFirst: boolean) {
    if (!this.seen) return false;
    const { frame, size } = this.seen;
    const aim = new Aim(frame, size, point);
    return this.all.some((trick) => trick.stroke?.(aim, frame, isFirst));
  }

  advance(seconds: number) {
    for (const trick of this.all) trick.advance(seconds);
  }

  /** Something needs every picture. */
  get isMoving() {
    return this.all.some((trick) => trick.isMoving);
  }
}
