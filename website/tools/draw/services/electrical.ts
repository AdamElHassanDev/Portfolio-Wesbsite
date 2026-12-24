import type { Vec } from '../../../src/world/math.ts';
import type { Point } from '../model.ts';
import { seen } from './eye.ts';
import { breakerBox, lamp, panels, pump, socket, tank } from './gear.ts';
import { HOME, cuts, home } from './home.ts';
import { sitting, standing } from './people.ts';
import { FRAME, type Plate } from './plate.ts';
import { pole } from './street.ts';
import { chair, kitchen, table } from './things.ts';
import { pine } from './trees.ts';

/** From the pole in the street to the breaker box, and from there to everything in the house that needs power. */
export function electrical(): Plate {
  const { west, middle, east, back, ground, ceiling, upper, upperCeiling, roof } = HOME;
  const m = home();
  tank(m, [0.95, roof, -1.7], true);
  panels(m, [2.15, roof + 0.5, -0.6], 3, roof, false);
  kitchen(m, west + 0.2, middle - 0.75, ground, back, false);
  standing(m, [-1.25, ground, -1], -1);
  table(m, [3.1, upper, -1.4], 0.7);
  chair(m, [2.15, upper, -1.4], 1);
  sitting(m, [2.15, upper, -1.4], 1);
  chair(m, [4.05, upper, -1.4], -1);

  const [cable] = pole(m, 7.6, -0.15);
  breakerBox(m, [4.5, 1.3, back]);
  const { outlet, motor } = pump(m, [1.85, ground, -1.6]);
  const lamps = {
    kitchen: lamp(m, [-1.68, ceiling, -1.2], 0.74),
    lower: lamp(m, [2.7, ceiling, -1.2], 0.8),
    upper: lamp(m, [3.1, upperCeiling, -1.4], 1.05),
  };
  const outlets: Vec[] = [
    [-3.08, ground + 1.32, back],
    [0.62, upper + 0.45, back],
  ];
  for (const at of outlets) socket(m, at);

  const wall = (x: number, y: number) => seen([x, y, back + 0.14]);
  const [kitchenSocket, upperSocket] = outlets.map(([x, y, z]) => seen([x, y + 0.1, z]));
  const box = { top: wall(4.5, 2.1), side: wall(4.93, 1.72), foot: wall(4.25, 1.3) };
  // The middle of the floors and of the wall that were cut.
  const [slab, cover, outer] = [(ceiling + upper) / 2, (upperCeiling + roof) / 2, east - 0.1];
  const enter: Point = [east + 0.24, 5.3];
  const inlet = seen([0.95, roof + 1.14, -1.7]);
  const [pipe, aside] = [seen(outlet), inlet[0] + 0.72];
  return {
    model: m,
    flats: (view) => pine(view, [-2.15, 0], 8.35, 3.9),
    cuts: cuts(),
    frame: FRAME,
    pipe: {
      points: [pipe, [pipe[0], roof + 0.28], [aside, roof + 0.28], [aside, inlet[1]], [inlet[0] + 0.42, inlet[1]]],
    },
    ways: [
      { points: [cable, [6.75, enter[1]], enter], hangs: true },
      { points: [enter, [outer, enter[1]], [outer, box.side[1]], box.side] },
      { points: [box.top, [box.top[0], slab], [kitchenSocket[0], slab], kitchenSocket] },
      { points: [[lamps.lower[0], slab], lamps.lower] },
      { points: [[lamps.kitchen[0], slab], lamps.kitchen] },
      { points: [[box.top[0], slab], [box.top[0], cover], [upperSocket[0], cover], upperSocket] },
      { points: [[lamps.upper[0], cover], lamps.upper] },
      { points: [box.foot, [box.foot[0], motor[1]], motor] },
    ],
    dots: [
      [6.86, 5.85],
      [box.foot[0] - 0.56, box.side[1]],
      [2.45, slab],
      [0.94, 1.36],
    ],
  };
}
