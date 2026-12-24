// The windows and doors of the house.
import type { Opening } from './walls.ts';

const barred = (from: number, to: number, panes = 2): Opening => ({
  from,
  to,
  low: 1,
  high: 2.35,
  kind: 'grille',
  panes,
  curtains: [(to - from) * 0.22, (to - from) * 0.18],
});

const window = (from: number, to: number, panes = 2): Opening => ({
  from,
  to,
  low: 4.1,
  high: 5.45,
  kind: 'window',
  panes,
  curtains: [(to - from) * 0.2, (to - from) * 0.16],
});

const slide = (from: number, to: number, curtains: [number, number]): Opening => ({
  from,
  to,
  low: 3.24,
  high: 5.225,
  kind: 'slide',
  curtains,
});

/** By wall, from west to east or from north to south. Sills and heads lie on the joints between two courses of stone, see masonry.ts. */
export const OPENINGS = {
  south: [
    barred(-6.4, -4.6),
    barred(-2.9, -1.1),
    { from: 0.5, to: 1.5, low: 0.02, high: 2.35, kind: 'door' },
    barred(3.2, 5.5, 3),
  ],
  /** The last one is a store with closed shutters. */
  east: [barred(7.4, 9.2), barred(1.2, 2.9), { from: -5.4, to: -3.8, low: 1, high: 2.35, kind: 'shut' }],
  living: [
    slide(-7.5, -4.8, [0.55, 0.45]),
    slide(-4.2, -1.5, [0.35, 0.45]),
    { from: -1, to: 0, low: 4.1, high: 5.225, kind: 'window', curtains: [0.22, 0.2] },
  ],
  upper: [{ from: 1.1, to: 2, low: 3.24, high: 5.45, kind: 'door' }, window(3.6, 5.9, 3)],
  aboveEast: [window(-1.6, 0.4), window(-6.4, -4.8)],
} satisfies Record<string, Opening[]> as Record<'south' | 'east' | 'living' | 'upper' | 'aboveEast', Opening[]>;
