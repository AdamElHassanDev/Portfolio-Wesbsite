import { pen, section, type Section } from '../services/section.ts';
import type { Sheet } from '../view.ts';
import { SOURCES } from './day.ts';
import { floors } from './floors.ts';
import { LOADS } from './phases.ts';
import { SMALL, WIDE, pump } from './pump.ts';
import { DEEP, rooms } from './rooms.ts';

/** Units of the drawing for one metre. */
const METRE = 100;

/** Draws a section `high` metres high. `wide` is how many pixels it has on a large screen, `small` on a phone. */
function drawn(name: string, what: Section, high: number, [wide, small]: [number, number?]) {
  const width = Math.round((what.frame.right - what.frame.left) * METRE);
  const sheet: Sheet = { width, height: Math.round(high * METRE), pixel: width / wide };
  const usual = { gap: 2.4, shortest: 4 };
  const k = small ? wide / small : 1;
  const phone = { gap: 2.2 * k, shortest: 4 * k, smallest: 6 * k };
  const { lines, fine, cables } = section(what, sheet, small ? [phone, usual] : [usual]);
  return pen(name, lines) + (fine && pen(`${name}-fine`, fine)) + (cables && pen(`${name}-way`, cables));
}

/** Things that a figure puts together itself, each `wide` pixels wide and `high` times as high. */
const apart = (things: Record<string, Section>, wide: number, high: number) =>
  Object.entries(things)
    .map(([name, what]) => drawn(name, what, (what.frame.right - what.frame.left) * high, [wide]))
    .join('');

/** The drawings in the guides. A file holds everything that one figure needs. */
export const GUIDES: Record<string, () => string> = {
  floors: () =>
    [false, true].map((reaches) => drawn(reaches ? 'after' : 'before', floors(reaches), 10.1, [430, 164])).join(''),
  pump: () => drawn('wide', pump(WIDE), 12.7, [768]) + drawn('small', pump(SMALL), 12.7, [300]),
  day: () => apart(SOURCES, 60, 0.8),
  phases: () => apart(LOADS, 48, 1),
  rooms: () => drawn('flat', rooms(), DEEP, [768]),
};

export const guide = (name: string) => `<svg xmlns="http://www.w3.org/2000/svg">${GUIDES[name]()}</svg>\n`;
