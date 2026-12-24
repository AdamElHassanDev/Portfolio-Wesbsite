// The pole in the street, from which power and internet come to the house.
import type { Vec } from '../../../src/world/math.ts';
import type { Model, Point } from '../model.ts';
import { seen } from './eye.ts';

const LOOK = { weight: 'outline', rank: 2 } as const;
const HIGH = 7.7;

/** Gives the places on the paper where cables hang, from left to right. */
export function pole(m: Model, x: number, z: number): Point[] {
  const at = (dx: number, y: number): Vec => [x + dx, y, z + 0.12];
  m.turned(
    [x, 0, z],
    [
      [0.13, 0],
      [0.09, HIGH],
    ],
    LOOK,
  );
  m.box(x - 0.62, HIGH - 0.62, z - 0.05, x + 0.62, HIGH - 0.5, z + 0.12, LOOK);
  const cups = [-0.52, 0, 0.52].map((dx) => (dx ? [dx, HIGH - 0.5] : [dx, HIGH]));
  for (const [dx, y] of cups)
    m.turned(
      [x + dx, y, z + 0.03],
      [
        [0.07, 0],
        [0.09, 0.05],
        [0.09, 0.16],
        [0.06, 0.2],
      ],
    );
  return cups.map(([dx, y]) => seen(at(dx, y + 0.1)));
}
