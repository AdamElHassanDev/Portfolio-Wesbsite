import type { Frame } from '../world/render/frame.ts';
import type { Aim, Size } from './aim.ts';

/** Something in the scene that answers a touch. */
export interface Found {
  /** Pixels from the point. The nearest thing is the one that is meant. */
  away: number;
  /** Metres from the camera. Of two things one behind the other, the front one is meant. */
  depth: number;
  tap: () => void;
}

/** One kind of things that answer, with everything somebody has changed about them. */
export interface Trick {
  /** The thing under a finger or the mouse. */
  find: (aim: Aim, frame: Frame) => Found | null;
  /** A finger is pulled across the picture. Tells whether something follows it. */
  stroke?: (aim: Aim, frame: Frame, isFirst: boolean) => boolean;
  advance: (seconds: number) => void;
  /** Needs every picture. */
  readonly isMoving: boolean;
  /** Puts what has changed into a picture. While nobody has touched anything it is the same picture. */
  dress: (frame: Frame, size: Size) => Frame;
}
