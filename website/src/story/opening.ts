import type { Frame } from '../world/render/frame.ts';
import { blend, ease } from './blend.ts';
import { calm } from './calm.ts';
import { night } from './handover.ts';
import type { Clock, Place } from './place.ts';

export function opening(t: number, place: Place, clock: Clock): Frame {
  return blend(calm(clock), night(place, clock), ease(t));
}
