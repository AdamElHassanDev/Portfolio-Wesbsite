import type { Frame } from '../world/render/frame.ts';
import { blend, ease } from './blend.ts';
import { dusk, late } from './handover.ts';
import type { Clock, Place } from './place.ts';

export function networks(t: number, place: Place, clock: Clock): Frame {
  return blend(dusk(place, clock), late(place, clock), ease(t));
}
