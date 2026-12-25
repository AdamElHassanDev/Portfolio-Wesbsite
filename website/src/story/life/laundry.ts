// Washing dries between the house and the fence, beside the orange trees. In the evening nobody has taken it in yet.
import { WASHING, hanging } from '../../world/life/washing.ts';
import { placed, smooth } from '../../world/math.ts';
import { ground } from '../../world/scene/land.ts';
import { EAST } from '../../world/scene/plan.ts';
import type { Life, Now } from './now.ts';

/** The hook in the east wall. */
const [X, Z] = [EAST + 0.02, 5.2];
const PLACE = placed([X, ground(X + 5, Z), Z], -0.06, 1);

/** The gust of render/shaders/wind.ts at a place, from 0 to 1: trees and washing answer to the same one. */
export function gust(x: number, z: number, time: number) {
  const [run, side] = [x * 0.066 - z * 0.024, x * 0.024 + z * 0.066];
  const wave = Math.sin(run - time * 0.5 + 0.8 * Math.sin(side * 0.9 + time * 0.13));
  return smooth(-0.5, 1.45, wave + 0.5 * Math.sin(run * 2.2 - side * 0.9 - time * 1.05));
}

export function laundry({ frame, time }: Now): Life {
  const lifts = (at: number, second: number) => 0.04 + 0.4 * gust(X + at, Z, second - at * 0.05);
  return {
    bodies: [{ model: WASHING, joints: hanging(PLACE, lifts, time), casts: frame.sun.height > 0 }],
  };
}
