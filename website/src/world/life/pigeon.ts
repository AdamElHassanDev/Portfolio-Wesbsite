import type { Matrix } from '../math.ts';
import { paint, type Model } from '../render/bodies.ts';
import { Shapes } from '../render/shapes.ts';
import { joint, limb } from './figure.ts';

/** Where the wings are fixed, and where they fold. */
const [SHOULDER, WRIST] = [0.03, 0.17];

/** A pigeon with its wings spread. They let the light through. */
function pigeon(body: string, wings: string, tips: string) {
  const s = new Shapes();
  const fan = [-0.19, 0, 0.003, 0.05];
  limb(
    s,
    [
      [fan[0], 0, fan[2], fan[3]],
      [-0.1, 0, 0.014, 0.028],
      [-0.03, 0, 0.044, 0.045],
      [0.05, 0.006, 0.052, 0.05],
      [0.11, 0.024, 0.032, 0.03],
      [0.145, 0.034, 0.026, 0.024],
      [0.172, 0.03, 0.01, 0.009],
      [0.19, 0.026, 0, 0],
    ],
    0,
    (ring) => paint(ring ? body : tips),
    6,
  );
  for (const side of [-1, 1]) {
    const place = ([x, z]: number[]) => [x, 0.02, side * z];
    const first = side < 0 ? 1 : 3;
    const inner = [
      [0.06, SHOULDER],
      [0.085, WRIST],
      [-0.055, WRIST],
      [-0.06, SHOULDER],
    ];
    const outer = [
      [0.085, WRIST],
      [0.045, 0.29],
      [-0.01, 0.345],
      [-0.05, 0.27],
      [-0.055, WRIST],
    ];
    s.polygon(inner.map(place), paint(wings, 'matt', first, 0.5));
    s.polygon(outer.map(place), paint(tips, 'matt', first + 1, 0.6));
  }
  return s.finish();
}

const model = (...colours: [string, string, string]): Model => ({
  make: () => pigeon(...colours),
  reach: 0.4,
  rank: 2,
  voice: 'pigeon',
});

/** Grey, white and rust, as they are bred on the roofs. */
export const PIGEONS = [
  model('#7d8590', '#a9afb6', '#565d68'),
  model('#e9e6de', '#f1eee6', '#dcd8cd'),
  model('#8d5f4a', '#b58d74', '#e4ded2'),
];

/** `up` is how far the wings are raised, in radians; the tips follow with `tips`. */
export function fly(body: Matrix, up: number, tips: number): Matrix[] {
  const wing = (side: number) => {
    const inner = joint(body, [0, 0.02, side * SHOULDER], 0, 0, -side * up);
    return [inner, joint(inner, [0, 0.02, side * WRIST], 0, 0, -side * tips)];
  };
  return [body, ...wing(-1), ...wing(1)];
}
