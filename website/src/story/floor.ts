// A word on a level floor in the air. Seen from the projector it lies in true perspective, whatever is below it:
// terrace, roof, wall or garden. From everywhere else it falls apart along their edges.
import { add, dot, mul, sub, type Matrix, type Vec } from '../world/math.ts';

export interface Floor {
  /** Middle of the word. Its height is the height of the floor. */
  middle: Vec;
  /** How far the writing line turns away from the front of the house, in radians. */
  turn: number;
  /** Size of the word in metres: along the writing line, and from the foot of the letters to their top. */
  width: number;
  depth: number;
}

const axes = (turn: number): [along: Vec, up: Vec] => [
  [Math.cos(turn), 0, Math.sin(turn)],
  [Math.sin(turn), 0, -Math.cos(turn)],
];

/** The corners of the word, for the camera to frame. */
export function corners({ middle, turn, width, depth }: Floor): Vec[] {
  const [along, up] = axes(turn);
  return [-0.5, 0.5].flatMap((x) =>
    [-0.5, 0.5].map((y) => add(middle, add(mul(along, x * width), mul(up, y * depth)))),
  );
}

/** Takes every point of the scene along the ray from the projector to the floor: metres from the middle of the word. */
export function thrown(projector: Vec, { middle, turn }: Floor): Matrix {
  const fall = 1 / (projector[1] - middle[1]);
  const row = (axis: Vec) => {
    const lean = dot(axis, sub(projector, middle)) * fall;
    return [axis[0], axis[1] - lean, axis[2], lean * projector[1] - dot(axis, projector)];
  };
  const [along, up] = axes(turn).map(row);
  const deep = [0, -fall, 0, projector[1] * fall];
  return [0, 1, 2, 3].flatMap((column) => [along[column], up[column], 0, deep[column]]);
}
