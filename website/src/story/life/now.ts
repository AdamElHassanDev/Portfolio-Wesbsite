import type { Body } from '../../world/render/bodies.ts';
import type { Beam, Flare, Frame } from '../../world/render/frame.ts';
import type { Place } from '../place.ts';

/** What everything that lives knows about the picture it is going to be in. */
export interface Now {
  frame: Frame;
  place: Place;
  /** Seconds, and how much of all movement is there: 0 is rest. */
  time: number;
  lively: number;
}

export interface Life {
  bodies: Body[];
  glints?: Flare[];
  beams?: Beam[];
}

/** Seconds since the last start of something that happens again after every `round` seconds, for the first time at `first`. */
export const since = (time: number, first: number, round: number) => (((time - first) % round) + round) % round;
