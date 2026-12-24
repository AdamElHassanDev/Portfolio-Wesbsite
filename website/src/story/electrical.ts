import type { Frame } from '../world/render/frame.ts';
import { calm } from './calm.ts';
import type { Clock, Place } from './place.ts';

export function electrical(_t: number, _place: Place, clock: Clock): Frame {
  return calm(clock);
}
