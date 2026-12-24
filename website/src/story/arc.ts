import { mix, type Vec } from '../world/math.ts';
import type { Camera } from '../world/render/frame.ts';

/** A camera on one soft arc through three others: it is at the first one for k = 0, at the middle one for 0.5 and at the last one for 1. */
export function arc(first: Camera, middle: Camera, last: Camera, k: number): Camera {
  // The curve is a parabola: two straight ways, mixed with the same k. Their common end lies outside of the curve.
  const through = (a: number, m: number, b: number) => {
    const bend = 2 * m - (a + b) / 2;
    return mix(mix(a, bend, k), mix(bend, b, k), k);
  };
  const all = (a: Vec, m: Vec, b: Vec): Vec => a.map((x, i) => through(x, m[i], b[i]));
  return {
    eye: all(first.eye, middle.eye, last.eye),
    target: all(first.target, middle.target, last.target),
    fov: through(first.fov, middle.fov, last.fov),
    shift: all(first.shift ?? [0, 0], middle.shift ?? [0, 0], last.shift ?? [0, 0]),
  };
}
