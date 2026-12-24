// People, as architects draw them: a calm outline that only says how large everything is.
import { TAU, type Vec } from '../../../src/world/math.ts';
import type { Model, Point } from '../model.ts';

const STANDING: Point[] = [
  [-0.03, 1.475],
  [-0.1, 1.4],
  [-0.135, 1.25],
  [-0.125, 1.08],
  [-0.115, 0.95],
  [-0.13, 0.84],
  [-0.115, 0.66],
  [-0.085, 0.45],
  [-0.1, 0.25],
  [-0.085, 0.09],
  [-0.1, 0.012],
  [-0.02, 0],
  [0.09, 0],
  [0.115, 0.025],
  [0.05, 0.07],
  [-0.012, 0.12],
  [0, 0.28],
  [0.012, 0.45],
  [0.05, 0.68],
  [0.07, 0.86],
  [0.075, 1],
  [0.09, 1.15],
  [0.095, 1.28],
  [0.07, 1.4],
  [0.035, 1.46],
];

const SITTING: Point[] = [
  [-0.04, 1.165],
  [-0.115, 1.08],
  [-0.145, 0.92],
  [-0.14, 0.72],
  [-0.15, 0.53],
  [-0.06, 0.465],
  [0.14, 0.455],
  [0.29, 0.44],
  [0.32, 0.28],
  [0.3, 0.09],
  [0.29, 0.012],
  [0.37, 0],
  [0.49, 0.002],
  [0.505, 0.028],
  [0.44, 0.07],
  [0.39, 0.13],
  [0.41, 0.32],
  [0.435, 0.52],
  [0.38, 0.6],
  [0.2, 0.62],
  [0.085, 0.67],
  [0.075, 0.84],
  [0.09, 0.98],
  [0.065, 1.09],
  [0.03, 1.155],
];

/** A bent arm, as if it held a phone or lay on a table. From the shoulder at 0 0. */
const ARM: Point[] = [
  [-0.03, 0],
  [-0.06, -0.13],
  [-0.055, -0.27],
  [-0.02, -0.33],
  [0.065, -0.295],
  [0.185, -0.21],
  [0.23, -0.175],
  [0.22, -0.135],
  [0.165, -0.145],
  [0.035, -0.22],
  [0.01, -0.15],
  [0.02, -0.02],
];

/** A soft closed line through all points. */
export function soft(points: Point[], steps = 5): Point[] {
  const at = (i: number) => points[(i + points.length) % points.length];
  return points.flatMap((p1, i) => {
    const [p0, p2, p3] = [at(i - 1), at(i + 1), at(i + 2)];
    return Array.from({ length: steps }, (_, s): Point => {
      const t = s / steps;
      return [0, 1].map(
        (k) =>
          0.5 *
          (2 * p1[k] +
            (p2[k] - p0[k]) * t +
            (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t * t +
            (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * t ** 3),
      ) as Point;
    });
  });
}

/** The same through a row of points that is not closed. */
export const open = (points: Point[], steps = 5): Point[] => {
  const [first, last] = [points[0], points[points.length - 1]];
  const line = soft([first, ...points, last], steps);
  return [...line.slice(steps, (points.length - 1) * steps + steps), last];
};

function person(m: Model, [x, y, z]: Vec, side: 1 | -1, body: Point[], tall: number) {
  const flat = (points: Point[], [dx, dy]: Point, lift: number) =>
    m.solid([points.map(([px, py]) => [x + side * (px + dx), y + py + dy, z + lift])], { round: true, rank: 2 });
  const head = Array.from({ length: 24 }, (_, i): Point => {
    const a = (i / 24) * TAU;
    const [u, v] = [Math.cos(a) * 0.075, Math.sin(a) * 0.102];
    return [0.035 + u * 0.97 + v * 0.25, tall - 0.11 - u * 0.25 + v * 0.97];
  });
  flat(soft(body), [0, 0], 0);
  flat(soft(ARM), [-0.012, tall - 0.35], 0.09);
  flat(head, [0, 0], 0);
}

/** Looks to the east (1) or to the west (-1), and holds something in front. */
export const standing = (m: Model, at: Vec, side: 1 | -1) => person(m, at, side, STANDING, 1.7);

/** Sits on a chair whose middle is at the given place. */
export const sitting = (m: Model, at: Vec, side: 1 | -1) => person(m, at, side, SITTING, 1.39);
