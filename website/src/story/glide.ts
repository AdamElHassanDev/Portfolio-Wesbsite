// The way of the camera in the opening: from high over the gardens down to the house with its panels.
import { RAD, add, clamp, compass, cross, len, mul, norm, sub, type Vec } from '../world/math.ts';
import type { Camera } from '../world/render/frame.ts';

/** Where it begins, in metres: so far behind the place where it ends, to its right, and above it. */
export type Way = [back: number, right: number, up: number];

export interface Path {
  /** Where it ends. */
  camera: Camera;
  way: Way;
  /** Always at the same place of the screen: everything else grows and moves around it. */
  corner: Vec;
}

/** Seconds of the whole way. The day begins earlier, and takes over from a camera that still moves. */
const LENGTH = 14;

/** It gets going within this second, while the scene takes the place of the still picture. */
const START = 0.4;

/** Heading and pitch of a direction, in degrees. */
const angles = ([x, y, z]: Vec) => [Math.atan2(x, -z) / RAD, Math.asin(y) / RAD];

/** How much of the way is left: 1 in the first picture. Soon it is at its highest speed, and slower with every second. */
export function wayLeft(second: number): number {
  const since = second - START * (1 - Math.exp(-second / START));
  return (1 - clamp(since / LENGTH)) ** 2;
}

export function glide({ camera, way, corner }: Path, second: number): Camera {
  const { eye, target, fov } = camera;
  const left = wayLeft(second);
  const ahead = norm(sub(target, eye));
  const right = norm(cross(ahead, [0, 1, 0]));
  const back = cross(right, [0, 1, 0]);
  // It comes down a little sooner than forwards, because the day begins with a climb.
  const aside = add(mul(back, way[0] * left), mul(right, way[1] * left));
  const from = add(eye, add(aside, [0, way[2] * left ** 1.5, 0]));
  const [then, now] = [eye, from].map((at) => angles(norm(sub(corner, at))));
  const [heading, pitch] = angles(ahead).map((angle, i) => angle + now[i] - then[i]);
  return { eye: from, target: add(from, mul(compass(heading, pitch), len(sub(target, eye)))), fov };
}
