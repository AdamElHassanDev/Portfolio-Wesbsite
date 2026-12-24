import type { Point } from '../model.ts';
import { camera, desk, router, television, wifiPoint } from './devices.ts';
import { seen } from './eye.ts';
import { panels, tank } from './gear.ts';
import { HOME, cuts, home } from './home.ts';
import { sitting, standing } from './people.ts';
import { FRAME, type Plate } from './plate.ts';
import { pole } from './street.ts';
import { chair, kitchen } from './things.ts';
import { pine } from './trees.ts';

/** From the pole to the router, from there to a Wi-Fi point on each floor and to everything that stands still. */
export function networks(): Plate {
  const { west, middle, east, back, ground, ceiling, upper, upperCeiling, roof } = HOME;
  const m = home();
  tank(m, [0.6, roof, -1.9], false);
  panels(m, [1.8, roof + 0.5, -0.6], 3, roof, false);
  kitchen(m, west + 0.2, middle - 0.75, ground, back);
  standing(m, [-1.25, ground, -1], -1);

  const [cable] = pole(m, 7.6, -0.15);
  const layers = router(m, [4.5, upper + 1.18, back]);
  const screen = television(m, [1.05, upper, back]);
  chair(m, [3.35, upper, -1.4], -1);
  sitting(m, [3.35, upper, -1.4], -1);
  const work = desk(m, [2.6, ground, -1.5]);
  chair(m, [3.7, ground, -1.5], -1);
  sitting(m, [3.7, ground, -1.5], -1);
  camera(m, [west, upper + 0.36, -0.3]);
  const points = [wifiPoint(m, [2.95, upperCeiling, -0.3]), wifiPoint(m, [1, ceiling, -0.3])];

  const wall = (x: number, y: number) => seen([x, y, back + 0.14]);
  const box = { side: wall(4.96, upper + 1.34), left: wall(4.04, upper + 1.34), foot: wall(4.5, upper + 1.18) };
  const [slab, cover, outer] = [(ceiling + upper) / 2, (upperCeiling + roof) / 2, east - 0.1];
  const enter: Point = [east + 0.24, 5.3];
  const eye = seen([west - 0.05, upper + 0.38, -0.3]);
  return {
    model: m,
    flats: (view) => pine(view, [-2.15, 0], 8.35, 3.9),
    cuts: cuts(),
    frame: FRAME,
    layers: [...layers, ...points.map(({ layer }) => layer)],
    ways: [
      { points: [cable, [6.75, enter[1]], enter], hangs: true },
      { points: [enter, [outer, enter[1]], [outer, box.side[1]], box.side] },
      { points: [box.left, [box.left[0] - 0.3, box.left[1]], [box.left[0] - 0.3, cover], [screen[0], cover], screen] },
      { points: [[points[0].end[0], cover], points[0].end] },
      { points: [box.foot, [box.foot[0], slab], [west + 0.1, slab], [west + 0.1, eye[1]], eye] },
      { points: [[points[1].end[0], slab], points[1].end] },
      { points: [[work[0] - 0.3, slab], [work[0] - 0.3, work[1]], work] },
    ],
    dots: [
      [6.86, 5.85],
      [box.side[0] - 0.02, box.side[1] - 0.72],
      [points[0].end[0] - 1.02, 5.5],
      [3.9, slab],
    ],
  };
}
