// The place from which a drone filmed the real roof. The drawing is seen from there too, so the page can fade from one to the other.
import { RAD, add, mul, type Vec } from '../world/math.ts';
import type { Camera } from '../world/render/frame.ts';
import type { Place } from './place.ts';

/** Where the drone stood and which way it looked, measured from the film. */
const EYE: Vec = [6.58, 12.94, 7.97];
const AHEAD: Vec = [-0.3627, -0.381, -0.8505];
/** Its picture had 1920 by 1080 pixels. The lens looked at the middle, and its focal length is measured in the same pixels. */
export const LENS = { x: 960, y: 540, focal: 1484 };
/** Where the sun stood that day, measured from the shadows on the roof. */
export const FILM_SUN = { height: 30.5, azimuth: 189.5 };

/** What a film shows of the picture of the drone: left and upper edge, width and height, in its pixels. */
type Cut = [left: number, top: number, width: number, height: number];

/** The first moment of the two films. The page shows the tall one where the free part is narrower than TALL_BELOW. */
export const CUTS: Record<'wide' | 'tall', Cut> = { wide: [0, 0, 1920, 1080], tall: [700, 0, 864, 1080] };
export const TALL_BELOW = 19 / 16;

/** The view of the drone, exactly as large and in the same place as the film that covers the free part of the screen. */
export function droneView({ width, height, free }: Place): Camera {
  const [left, bottom, right, top] = free;
  const [w, h] = [((right - left) * width) / 2, ((top - bottom) * height) / 2];
  const [x, y, cutWidth, cutHeight] = CUTS[w / h < TALL_BELOW ? 'tall' : 'wide'];
  // Like object-fit: cover. The shift brings the middle of the lens to its place in the film.
  const scale = Math.max(w / cutWidth, h / cutHeight);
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
