// What the ball looks like: a plain ball for children, red, paled by the sun, with a white band between two thin lines.
import { TAU, type Vec } from '../world/math.ts';
import { paint, type Model } from '../world/render/bodies.ts';
import { Shapes } from '../world/render/shapes.ts';

const [RED, CREAM, LINE] = ['#a8452c', '#d8cfbd', '#2f3b40'];
/** Its colours from one pole to the other: up to which height, for a ball of 1. */
const BANDS: [height: number, colour: string][] = [
  [-0.62, RED],
  [-0.36, RED],
  [-0.29, LINE],
  [0, CREAM],
  [0.29, CREAM],
  [0.36, LINE],
  [0.62, RED],
  [1, RED],
];
const SIDES = 20;

function make() {
  const shapes = new Shapes();
  const on = (height: number, side: number): Vec => {
    const [wide, angle] = [Math.sqrt(1 - height ** 2), (side / SIDES) * TAU];
    return [Math.cos(angle) * wide, height, -Math.sin(angle) * wide];
  };
  const rows = BANDS.flatMap(([to, colour], i) => {
    const from = i ? BANDS[i - 1][0] : -1;
    // Near the poles the surface bends quickly.
    const steps = Math.abs(to + from) > 1.2 ? [0, 0.12, 0.45, 1] : [0, 1];
    const at = from < 0 ? steps : steps.map((s) => 1 - s).reverse();
    return at.slice(1).map((s, k) => [from + (to - from) * at[k], from + (to - from) * s, colour] as const);
  });
  for (const [low, high, colour] of rows)
    for (let side = 0; side < SIDES; side++) {
      const corners = [on(low, side), on(low, side + 1), on(high, side + 1), on(high, side)];
      shapes.polygon(corners, paint(colour, 'gloss', 0, 0.35), corners);
    }
  return shapes.finish();
}

export const BALL: Model = { make, reach: 1.01 };
