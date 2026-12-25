import { add, cross, dot, mul, type Matrix, type Vec } from '../world/math.ts';

/** Turned around an axis through a point, against the clock when the axis points at the eye. */
export function turned(axis: Vec, angle: number, point: Vec): Matrix {
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  const column = (v: Vec) => add(add(mul(v, c), mul(cross(axis, v), s)), mul(axis, dot(axis, v) * (1 - c)));
  const [x, y, z] = [column([1, 0, 0]), column([0, 1, 0]), column([0, 0, 1])];
  const at = add(point, mul(add(add(mul(x, point[0]), mul(y, point[1])), mul(z, point[2])), -1));
  return [...x, 0, ...y, 0, ...z, 0, ...at, 1];
}
