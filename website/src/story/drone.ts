// The place from which a drone filmed the real roof. The drawing looks at the panels from there, through the same lens.
import { RAD, add, mul, type Vec } from '../world/math.ts';
import type { Camera } from '../world/render/frame.ts';
import type { Place } from './place.ts';

/** Where the drone stood and which way it looked, measured from the film. */
const EYE: Vec = [6.58, 12.94, 7.97];
const AHEAD: Vec = [-0.3627, -0.381, -0.8505];
/** Its picture had 1920 by 1080 pixels. The lens looked at the middle, and its focal length is measured in the same pixels. */
export const LENS = { x: 960, y: 540, focal: 1484 };
/** A part of the picture of the drone: left and upper edge, width and height, in its pixels. */
type Cut = [left: number, top: number, width: number, height: number];

/**
 * What the free part of the screen shows. Beside a column of text that is all of it, or only its middle where the free part
 * is narrower than TALL_BELOW. Above a text it is the middle: such a text comes and goes while the camera is here, so the
 * free part becomes higher and lower, and only its width chooses the lens. Otherwise the picture would jump.
 */
export const CUTS: Record<'wide' | 'tall', Cut> = { wide: [0, 0, 1920, 1080], tall: [700, 0, 864, 1080] };
export const TALL_BELOW = 19 / 16;

/** The view of the drone, as large as if its film covered the free part of the screen. */
export function droneView({ width, height, free }: Place): Camera {
  const [left, bottom, right, top] = free;
  const [w, h] = [((right - left) * width) / 2, ((top - bottom) * height) / 2];
  const isAbove = right - left > 1.99;
  const [x, y, cutWidth, cutHeight] = CUTS[isAbove || w / h < TALL_BELOW ? 'tall' : 'wide'];
  // Like object-fit: cover. The shift brings the middle of the lens to its place in the film.
  const scale = Math.max(w / cutWidth, isAbove ? 0 : h / cutHeight);
  return {
    eye: EYE,
    target: add(EYE, mul(AHEAD, 12)),
    fov: (2 * Math.atan(height / 2 / (LENS.focal * scale))) / RAD,
    shift: [
      -(left + right) / 2 - (2 * scale * (LENS.x - x - cutWidth / 2)) / width,
      -(bottom + top) / 2 + (2 * scale * (LENS.y - y - cutHeight / 2)) / height,
    ],
  };
}
