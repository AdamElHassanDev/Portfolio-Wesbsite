import type { Frame } from '../world/render/frame.ts';
import { blend, ease } from './blend.ts';
import { afternoon, night } from './handover.ts';
import type { Clock, Place } from './place.ts';

export function solar(t: number, place: Place, clock: Clock): Frame {
  return blend(night(place, clock), afternoon(place, clock), ease(t));
}
