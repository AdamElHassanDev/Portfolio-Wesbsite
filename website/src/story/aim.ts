import { type Vec, add, sub } from '../world/math.ts';
import type { Camera } from '../world/render/frame.ts';

/** Which way a camera looks, in radians: its heading, clockwise from the north, and how far up. */
export const aimOf = ({ eye, target }: Pick<Camera, 'eye' | 'target'>) => {
  const [x, y, z] = sub(target, eye);
  return [Math.atan2(x, -z), Math.atan2(y, Math.hypot(x, z))];
};

/** The point one metre ahead of an eye that looks this way. The horizon stays level. */
export const ahead = (eye: Vec, turn: number, rise: number): Vec =>
  add(eye, [Math.sin(turn) * Math.cos(rise), Math.sin(rise), -Math.cos(turn) * Math.cos(rise)]);
