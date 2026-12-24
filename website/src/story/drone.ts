// The place from which a drone filmed the real roof. The drawing is seen from there too, so the page can fade from one to the other.
import { RAD, add, mul, type Vec } from '../world/math.ts';
import type { Camera } from '../world/render/frame.ts';
import type { Place } from './place.ts';

/** Where the drone stood and which way it looked, measured from the film. */
const EYE: Vec = [6.58, 12.94, 7.97];
const AHEAD: Vec = [-0.3627, -0.381, -0.8505];
/** Where the sun stood that day, measured from the shadows on the roof. */
export const FILM_SUN = { height: 30.5, azimuth: 189.5 };

/** A film in pixels: its size and the focal length of the lens. */
interface Film {
  width: number;
  height: number;
  focal: number;
}

export const ROOF_FILM: Film = { width: 1920, height: 1080, focal: 1484 };

/** The view of the drone, exactly as large as the film that fills the free part of the screen (object-fit: cover). */
export function droneView({ width, height, free }: Place, film = ROOF_FILM): Camera {
  const [left, bottom, right, top] = free;
  const scale = Math.max(((right - left) * width) / 2 / film.width, ((top - bottom) * height) / 2 / film.height);
  return {
    eye: EYE,
    target: add(EYE, mul(AHEAD, 12)),
    fov: (2 * Math.atan(height / 2 / (film.focal * scale))) / RAD,
    shift: [-(left + right) / 2, -(bottom + top) / 2],
  };
}
