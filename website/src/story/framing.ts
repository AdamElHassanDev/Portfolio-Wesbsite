// Finds the camera for any screen: the subject of a chapter always fits into the part without text.
import { RAD, add, lookAt, mix, mul, multiply, norm, perspective, transform, type Vec } from '../world/math.ts';
import type { Camera } from '../world/render/frame.ts';
import type { Place } from './place.ts';

export interface View {
  /** The points that must be visible, for example the corners of a word. */
  points: Vec[];
  /** From the subject to the camera. */
  from: Vec;
  /** Height of the view in degrees. */
  fov: number;
  /** Share of the free part that stays empty around the subject. */
  margin?: number;
  /** The camera never comes closer than this, in metres. */
  nearest?: number;
}

/** Edges of all points on the screen: left, bottom, right, top. */
function edges(points: Vec[], camera: Camera, aspect: number) {
  const view = multiply(perspective(camera.fov * RAD, aspect, 0.1, 1000), lookAt(camera.eye, camera.target));
  const seen = points.map((p) => transform(view, p));
  const [x, y] = [seen.map((p) => p[0]), seen.map((p) => p[1])];
  return [Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y)];
}

/** Moves the camera back until every point fits, then shifts the picture so that they stand in the middle of the free part. */
export function fit({ points, from, fov, margin = 0.08, nearest = 2 }: View, place: Place): Camera {
  const aspect = place.width / place.height;
  const [left, bottom, right, top] = place.free;
  const middle = [0, 1, 2].map((k) =>
    mix(Math.min(...points.map((p) => p[k])), Math.max(...points.map((p) => p[k])), 0.5),
  );
  const direction = norm(from);
  const at = (distance: number): Camera => ({ eye: add(middle, mul(direction, distance)), target: middle, fov });

  let [near, far] = [nearest, 400];
  for (let i = 0; i < 28; i++) {
    const distance = (near + far) / 2;
    const [x0, y0, x1, y1] = edges(points, at(distance), aspect);
    const fits = x1 - x0 < (right - left) * (1 - margin) && y1 - y0 < (top - bottom) * (1 - margin);
    if (fits) far = distance;
    else near = distance;
  }
  const camera = at(far);
  const [x0, y0, x1, y1] = edges(points, camera, aspect);
  return { ...camera, shift: [(x0 + x1 - left - right) / 2, (y0 + y1 - bottom - top) / 2] };
}
