// What can be heard in the day, and when. How it sounds stands in noises.ts.
import { EVENING } from '../../story/evening.ts';
import { FLIGHT } from '../../story/flight.ts';
import type { Answer } from '../../tricks/trick.ts';

/** What moves by itself, and what answers a visitor. */
export type Noise = Answer | 'dot' | 'cut' | 'battery' | 'glass' | 'pull' | 'cable' | 'lamp' | 'key';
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
  // The tangle of cables is pulled straight, see PULL in story/electrical.ts.
  ...row(2, 'pull', 0.115, 0.143, 0.17, 0.195, 0.218, 0.24, 0.261, 0.281, 0.3, 0.318, 0.335, 0.351, 0.366),
  ...row(2, 'cable', 0.38),
  ...row(2, 'lever', 0.458).map(([at, noise]): Moment => [at, noise, 1]),
  ...row(2, 'lamp', 0.472),
  ...row(3, 'ring', 0.25, 0.5),
  ...row(4, 'key', 0.22, 0.248, 0.276, 0.304, 0.332, 0.36, 0.388, 0.416),
  ...row(5, 'dot', 0.3),
];

/** From the first light until the evening, in the third chapter. */
export const airAt = (moment: number): Air => (moment > 1.1 && moment < 2.75 ? 'day' : 'night');

/** What lies between two pictures. Backwards, and where the day leaves something out, nobody hears anything. */
export const between = (table: Moment[], from: number, to: number, far: number) =>
  to > from && to - from < far ? table.filter(([at]) => at > from && at <= to) : [];
