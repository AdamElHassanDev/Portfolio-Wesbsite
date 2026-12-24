import type { Point } from '../model.ts';
import { panels, tank } from './gear.ts';
import { HOME, cuts, home } from './home.ts';
import { standing } from './people.ts';
import { FRAME, type Plate } from './plate.ts';
import { counter, goods, phone, rack } from './shop.ts';
import { pine } from './trees.ts';

/** From the phone in your hand to the screen on the counter, and on to the box in the store room. */
export function software(): Plate {
  const { west, back, ground, roof } = HOME;
  const plan = { east: 4.9, inner: 2.2, shop: true };
  const m = home(plan);
  tank(m, [0.65, roof, -1.9], false);
  panels(m, [1.7, roof + 0.5, -0.6], 2, roof, false);

  goods(m, west + 0.5, 1.75, ground, back);
  const screen = counter(m, [-0.1, ground, -1.1]);
  standing(m, [0.75, ground, -1.75], -1);
  const box = rack(m, 2.42, 4.04, ground, back + 0.6);
  // One line, a little below the ceiling, with a branch down to everything that needs to know.
  const level = 2.7;
  const near = phone(m, [-5.4, 0.35], level);

  const down = ([x, y]: Point): Point[] => [
    [x, level],
    [x, y],
  ];
  return {
    model: m,
    flats: (view) => pine(view, [-1.9, 0], 8.35, 3.9),
    cuts: cuts(plan),
    layers: near.layers,
    frame: { left: FRAME.left - 2.75, right: FRAME.right - 2.75, bottom: FRAME.bottom },
    ways: [{ points: [near.send, ...down(box)] }, { points: down(screen) }],
    dots: [
      [-5.4, 5.35],
      [screen[0] - 0.92, screen[1] - 0.2],
      [box[0] - 0.94, box[1] - 0.02],
    ],
  };
}
