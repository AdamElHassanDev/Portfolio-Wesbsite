import type { Frame } from '../world/render/frame.ts';
import type { Aim, Size } from './aim.ts';

/** Something in the scene that answers a touch. */
export interface Found {
  /** Pixels from the point. The nearest thing is the one that is meant. */
  away: number;
  /** Metres from the camera. Of two things one behind the other, the front one is meant. */
  depth: number;
  /** Stays the same as long as a mouse stays on the same thing. */
  thing: unknown;
  tap: () => void;
  /** A little of what a tap would do. The mouse has just come over it. */
  lean?: () => void;
  /** So much of the picture that a tap on it means the day as well. */
  isLarge?: boolean;
}

/** What one hears of it. */
export type Answer = 'chair' | 'pot' | 'dish' | 'ball' | 'lever' | 'car' | 'tube' | 'panel' | 'ring' | 'window';
/** For whoever listens: which one of its kind it is, and how much of it there is, up to 1. */
export type Say = (noise: Answer, step?: number, loud?: number) => void;

/** One kind of things that answer, with everything somebody has changed about them. */
export interface Trick {
  /** The thing under a finger or the mouse. */
  find: (aim: Aim, frame: Frame) => Found | null;
  /** A finger is pulled across the picture. Tells whether something follows it. */
  stroke?: (aim: Aim, frame: Frame, isFirst: boolean) => boolean;
  /** Shows once, for those without a mouse, that something can be touched here. */
  hint?: (frame: Frame) => void;
  advance: (seconds: number) => void;
  /** Needs every picture. */
  readonly isMoving: boolean;
  /** Puts what has changed into a picture. While nobody has touched anything it is the same picture. */
  dress: (frame: Frame, size: Size) => Frame;
}

/** Up and down again within so many seconds, from 0 to 1. */
export const twitch = (seconds: number, length: number) =>
  seconds > 0 && seconds < length ? Math.sin((seconds / length) * Math.PI) ** 2 : 0;
