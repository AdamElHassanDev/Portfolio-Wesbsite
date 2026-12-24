import type { Frame } from '../world/render/frame.ts';
import { blend, ease } from './blend.ts';
import { afternoon, dusk } from './handover.ts';
import type { Clock, Place } from './place.ts';

export function electrical(t: number, place: Place, clock: Clock): Frame {
  return blend(afternoon(place, clock), dusk(place, clock), ease(t));
}
