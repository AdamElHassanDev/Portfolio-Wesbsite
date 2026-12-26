// Finds the camera for any screen: the subject of a chapter always fits into the part without text.
import { RAD, add, larger, lookAt, mix, mul, norm, transform, type Vec } from '../world/math.ts';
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

/** The middle between the least and the greatest of some numbers. */
const centre = (list: number[]) => mix(Math.min(...list), Math.max(...list), 0.5);

/**
 * Moves the camera back until every point fits, then shifts the picture so that they stand in the middle of the free part.
 * On upright screens that part becomes higher and lower while the texts go and come. Where its height has decided how far
 * away the camera stands and its width does so next, one takes over from the other softly.
 */
export function fit({ points, from, fov, margin = 0.08, nearest = 2 }: View, place: Place): Camera {
  const [left, bottom, right, top] = place.free;
  const middle = [0, 1, 2].map((k) => centre(points.map((p) => p[k])));
  const direction = norm(from);
  // The camera only moves along the way it looks, so every point stays as far beside this way and above it as it is.
  const view = lookAt(add(middle, direction), middle);
  const seen = points.map((p) => transform(view, p));
  const tall = 1 / Math.tan((fov * RAD) / 2);
  const wide = (tall * place.height) / place.width;
  /** Edges of all points on the screen, from so many metres away: left, bottom, right, top. */
  const edges = (distance: number) => {
    let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
    for (const point of seen) {
      const depth = distance - 1 - point[2];
      const x = (point[0] * wide) / depth;
      const y = (point[1] * tall) / depth;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
    return [x0, y0, x1, y1];
  };

  /** From here on every point is in front of the camera. */
  const front = 1 + Math.max(...seen.map((point) => point[2]));
  /** The least distance from which the points fit between two edges: 0 stands for left and right, 1 for bottom and top. */
  const least = (side: 0 | 1, room: number) => {
    let [near, far] = [front, 400];
    for (let i = 0; i < 28; i++) {
      const distance = (near + far) / 2;
      const box = edges(distance);
      if (box[side + 2] - box[side] < room * (1 - margin)) far = distance;
      else near = distance;
    }
    return far;
  };
  const distance = larger(larger(least(0, right - left), least(1, top - bottom)), nearest);
  const [x0, y0, x1, y1] = edges(distance);
  return {
    eye: add(middle, mul(direction, distance)),
    target: middle,
    fov,
    shift: [(x0 + x1 - left - right) / 2, (y0 + y1 - bottom - top) / 2],
  };
}
