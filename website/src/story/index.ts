// One day in the life of a house, told while the visitor scrolls. Nothing in this folder touches the page.
import type { Frame } from '../world/render/frame.ts';
import { electrical } from './electrical.ts';
import { networks } from './networks.ts';
import { opening } from './opening.ts';
import type { Clock, Place } from './place.ts';
import { software } from './software.ts';
import { solar } from './solar.ts';

export type { Area, Clock, Place } from './place.ts';

/** From the progress inside a chapter, 0 to 1, to a complete picture. */
export type Chapter = (t: number, place: Place, clock: Clock) => Frame;

/** In the order of the page. */
export const CHAPTERS: Record<'open' | 'solar' | 'electrical' | 'networks' | 'software', Chapter> = {
  open: opening,
  solar,
  electrical,
  networks,
  software,
};
