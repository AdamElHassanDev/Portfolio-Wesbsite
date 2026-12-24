import type { Style } from '../../builder.ts';
import { clamp, cross, mix, norm, sub, type Vec } from '../../math.ts';
import { MATERIAL } from '../materials.ts';
import { outline, through } from './outline.ts';

/** Goes along an outline: an angle for every number from 0 to 1. */
export type Way = (u: number) => number;
export const stretch =
  (from: number, to: number): Way =>
  (u) =>
    mix(from, to, u);

export const TRIM: Style = { colour: '#1f2122' };
export const DARK: Style = { colour: '#101112' };
export const GLASS: Style = { colour: '#1c2226', material: MATERIAL.metal };

export const BODY = outline(0, 0.88, [2.08, 7, 4], [2.1, 6, 2.6]);
/** The upper and the lower edge of the body along the car. */
export const belt = through([
  [-2.15, 1],
  [-1.7, 1],
  [-0.6, 0.98],
  [0.7, 0.945],
  [1.2, 0.915],
  [1.6, 0.86],
  [1.9, 0.785],
  [2.15, 0.7],
]);
export const sill = through([
  [-2.15, 0.3],
  [-1.8, 0.25],
  [-1.6, 0.2],
  [1.68, 0.2],
  [1.85, 0.22],
  [2.15, 0.26],
]);

/** How far the skin stays behind the outline at every height: along the sides, at the nose and at the tail. */
const SIDE = through([
  [0.18, 0.075],
  [0.3, 0.03],
  [0.44, 0.006],
  [0.6, 0],
  [0.74, 0.01],
  [0.88, 0.035],
  [1.02, 0.07],
]);
const NOSE = through([
  [0.18, 0.14],
  [0.28, 0.05],
  [0.4, 0],
  [0.5, 0.004],
  [0.58, 0.03],
  [0.72, 0.09],
  [0.84, 0.16],
]);
const TAIL = through([
  [0.2, 0.12],
  [0.32, 0.035],
  [0.44, 0],
  [0.54, 0.008],
  [0.6, 0.045],
  [0.8, 0.055],
  [0.94, 0.085],
  [1.02, 0.12],
]);
/** Sheet metal bends over the upper edge in this radius. */
const BEND = 0.045;

/** A place on the body by its angle and height, or so far outside of it. */
export function place(angle: number, y: number, out = 0): Vec {
  const [x, z] = BODY.at(angle);
  const [nx, nz] = BODY.outwards(angle);
  const bent = clamp(1 - (belt(x) - y) / BEND);
  const behind = mix(nx > 0 ? NOSE(y) : TAIL(y), SIDE(y), nz * nz) + BEND * (1 - Math.sqrt(1 - bent * bent)) - out;
  return [x - nx * behind, y, z - nz * behind];
}

/** The same with the direction in which the skin looks there. */
export function skin(angle: number, y: number, out = 0): [Vec, Vec] {
  const e = 1e-3;
  const along = sub(place(angle + e, y), place(angle - e, y));
  const up = sub(place(angle, y + e), place(angle, y - e));
  return [place(angle, y, out), norm(cross(along, up))];
}
