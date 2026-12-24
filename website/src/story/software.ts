import type { Frame } from '../world/render/frame.ts';
import { blend, ease } from './blend.ts';
import { calm } from './calm.ts';
import { late } from './handover.ts';
import type { Clock, Place } from './place.ts';

export function software(t: number, place: Place, clock: Clock): Frame {
  return blend(late(place, clock), { ...calm(clock), sun: { height: -10, azimuth: 300 } }, ease(t));
}
