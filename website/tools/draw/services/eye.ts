// The one point of view of all service drawings. The house is cut at z = 0, so there a metre is a metre on the paper.
import type { Vec } from '../../../src/world/math.ts';
import type { Point } from '../model.ts';

/** From the right and from above, and far away: the lines that go into the depth stay calm. */
export const EYE: Vec = [12, 10.5, 36];

/** Where a place in the house is seen on the paper. */
export const seen = ([x, y, z]: Vec): Point => {
  const k = EYE[2] / (EYE[2] - z);
  return [EYE[0] + (x - EYE[0]) * k, EYE[1] + (y - EYE[1]) * k];
};

/** The place at a depth that is seen at this point of the paper. */
export const behind = ([x, y]: Point, z: number): Vec => {
  const k = (EYE[2] - z) / EYE[2];
  return [EYE[0] + (x - EYE[0]) * k, EYE[1] + (y - EYE[1]) * k, z];
};
