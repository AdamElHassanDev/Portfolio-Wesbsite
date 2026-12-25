// What can be heard in the day, and when. The sounds themselves are made in instrument.ts.
import { EVENING } from '../../story/evening.ts';
import { FLIGHT } from '../../story/flight.ts';
import type { Name } from './chapters.ts';

export type Noise = 'dot' | 'cut' | 'battery' | 'glass' | 'cable' | 'lever' | 'lamp' | 'ring' | 'key';
/** When it is heard, what it is, and which one of its row. */
export type Moment = [at: number, noise: Noise, step: number];
export type Air = 'day' | 'night';

const row = (chapter: number, noise: Noise, ...times: number[]) =>
  times.map((t, step): Moment => [chapter + t, noise, step]);

/** In seconds of the film at the beginning: the dot lands on the sign, the power fails, and the battery takes over. */
export const FILM = [
  ...row(0, 'dot', FLIGHT.lands),
  ...row(EVENING.cut, 'cut', 0, 0.2),
  ...row(EVENING.cut, 'battery', 0.35),
];

/** In moments of the day: 2.38 is in the third chapter, where the cables are tight. */
export const DAY = [
  ...row(1, 'glass', 0.64, 0.67, 0.7, 0.73),
  ...row(2, 'cable', 0.38),
  ...row(2, 'lever', 0.458),
  ...row(2, 'lamp', 0.472),
  ...row(3, 'ring', 0.25, 0.5),
  ...row(4, 'key', 0.22, 0.248, 0.276, 0.304, 0.332, 0.36, 0.388, 0.416),
  ...row(5, 'dot', 0.3),
];

/** What answers a finger in every chapter, and how that sounds. */
export const TRICKS: Record<Name, Noise> = {
  open: 'key',
  solar: 'glass',
  electrical: 'lever',
  networks: 'ring',
  software: 'key',
  contact: 'key',
};

/** From the first light until the evening, in the third chapter. */
export const airAt = (moment: number): Air => (moment > 1.1 && moment < 2.75 ? 'day' : 'night');

/** What lies between two pictures. Backwards, and where the day leaves something out, nobody hears anything. */
export const between = (table: Moment[], from: number, to: number, far: number) =>
  to > from && to - from < far ? table.filter(([at]) => at > from && at <= to) : [];
