// The street below the apartment block at night. The block has one car of its own in each direction; more of them come
// between the two, so there is always somebody on the way.
import type { Car } from '../../world/life/cars.ts';
import { rolling } from '../../world/life/cars.ts';
import { add, mul, placed, smooth, type Vec } from '../../world/math.ts';
import type { Body } from '../../world/render/bodies.ts';
import type { Flare } from '../../world/render/frame.ts';
import { CELL } from '../../world/render/storey.ts';
import { AT, windows } from '../apartments.ts';
import type { Life, Now } from './now.ts';

/** Measures of the street as in world/render/street.ts, seen from the middle of the block. */
const [STREET, WEST_LANE, EAST_LANE] = [-4.2, 7.3, 9.6];
/** A lamp for every two flats: distance, height, place across the street, and how bright one of them is. */
const LAMP = { every: 8 * CELL[0], high: 1.75, across: 11.5, power: 14 };
/** So many metres after the car of the block the others follow, all at the same speed: which car, and how far behind. */
const FOLLOWING: [car: number, metres: number][][] = [
  [
    [2, 96],
    [0, 236],
    [1, 402],
  ],
  [
    [1, 150],
    [2, 205],
    [0, 391],
  ],
];
/** The way of a car before it comes again, as in the shader of the block. */
const ROUND = 520;

export function street(cars: Car[], { chapter, frame, place, time }: Now): Life {
  if (chapter !== 'software' || !frame.block) return { bodies: [] };
  const half = (windows(place)[0] * CELL[0]) / 2;
  const bodies: Body[] = [];
  const glints: Flare[] = [];
  FOLLOWING.forEach((following, i) => {
    const way = i ? 1 : -1;
    for (const [car, behind] of following) {
      const metres = time * (8.6 + way * 0.7) + 262 + way * 41 + behind;
      const x = way * ((metres % ROUND) - ROUND / 2);
      const lit = smooth(18, 6, Math.abs(x) - half);
      if (lit <= 0) continue;
      const at = add(AT, [x, STREET, way > 0 ? EAST_LANE : WEST_LANE]);
      const matrix = placed(at, way > 0 ? 0 : Math.PI, 1);
      const first = Math.floor((x + half) / LAMP.every);
      const lamps = [first - 1, first, first + 1].flatMap((k) => [
        ...add(AT, [(k + 0.5) * LAMP.every - half, LAMP.high, LAMP.across]),
        LAMP.power,
      ]);
      const { body, lamps: glasses, nose, tail } = cars[car];
      bodies.push(
        { model: body, joints: rolling(matrix, metres, 0), lamps, seen: lit },
        { model: glasses, joints: [matrix], lamps, shine: lit, seen: lit },
      );
      for (const side of [-0.6, 0.6]) {
        const on = (ahead: number, high: number): Vec => add(at, [way * ahead, high, side]);
        glints.push(
          { at: on(nose + 0.15, 0.7), reach: 1.1, colour: mul([1, 0.86, 0.66], 0.55 * lit), horizon: -2 },
          { at: on(tail - 0.15, 0.8), reach: 0.55, colour: mul([1, 0.07, 0.03], 0.35 * lit), horizon: -2 },
        );
      }
    }
  });
  return { bodies, glints };
}
