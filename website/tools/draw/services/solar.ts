import type { Point } from '../model.ts';
import { seen } from './eye.ts';
import { battery, breakerBox, inverter, lamp, panels, slope, tank } from './gear.ts';
import { HOME, cuts, home } from './home.ts';
import { sitting, standing } from './people.ts';
import { FRAME, type Plate } from './plate.ts';
import { bicycle, chair, festoon, kitchen, table } from './things.ts';
import { cypress, pine } from './trees.ts';

/** From the panels down to the inverter, the battery and the breaker box, and up again to a lamp. */
export function solar(): Plate {
  const { west, middle, back, ground, upper, upperCeiling, roof } = HOME;
  const m = home();
  const corner = [1.05, roof + 0.5, -0.6];
  panels(m, corner, 4, roof, true);
  tank(m, [0.6, roof, -1.9], false);
  kitchen(m, west + 0.2, middle - 0.75, ground, back);
  standing(m, [-1.25, ground, -1], -1);
  bicycle(m, [4.35, ground, back + 0.9]);
  festoon(m, [west + 0.08, 5.7, -0.1], [middle - 0.1, 5.55, -1.9], 0.3, 8);
  m.line([
    [west + 0.08, upper + 0.86, -0.1],
    [west + 0.08, 5.7, -0.1],
  ]);

  inverter(m, [1.3, 1.33, back]);
  battery(m, [1.3, ground, back]);
  breakerBox(m, [3.3, 1.34, back]);
  const light = lamp(m, [3.6, upperCeiling, -1.4], 1.12);
  table(m, [3.6, upper, -1.4], 0.7);
  chair(m, [2.65, upper, -1.4], 1);
  sitting(m, [2.65, upper, -1.4], 1);
  chair(m, [4.55, upper, -1.4], -1);

  const wall = (x: number, y: number) => seen([x, y, back + 0.24]);
  const [top, side, foot] = [wall(1.3, 2.19), wall(1.64, 1.72), wall(1.3, 1.33)];
  const box = [wall(2.87, 1.72), seen([3.3, 2.14, back + 0.14])];
  const edge = seen(slope(corner, 22)(1, 0, 0));
  const [low, over]: Point[] = [
    [0, 3.38],
    [2.5, 5.52],
  ];
  return {
    model: m,
    flats: (view) => [
      ...pine(view, [-2.15, 0], 8.35, 3.9),
      cypress(view, [7.3, 0.6], 4.7, 9, 5),
      cypress(view, [7.98, 0.5], 3.5, 10, 9),
    ],
    cuts: cuts(),
    frame: FRAME,
    ways: [
      { points: [[top[0], edge[1]], top] },
      { points: [foot, [foot[0], seen([1.3, 1.1, back + 0.34])[1]]] },
      { points: [side, box[0]] },
      { points: [box[1], [box[1][0], low[1]], [over[0], low[1]], over, [light[0], over[1]], light] },
    ],
    dots: [seen([3.25, 7.05, -1.4]), [(side[0] + box[0][0]) / 2, side[1] + 0.36], wall(0.34, 0.6), wall(4.32, 1.74)],
  };
}
