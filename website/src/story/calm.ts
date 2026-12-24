import type { Frame } from '../world/render/frame.ts';
import type { Clock } from './place.ts';

/** A picture in which nothing special happens. Every chapter starts from it and changes what it needs. */
export const calm = (clock: Clock): Frame => ({
  eye: [25, 15, 33],
  target: [-8, 8.7, -6],
  fov: 33,
  time: clock.time,
  sun: { height: 30, azimuth: 150 },
  lamps: [0, 0, 0, 0],
  village: [0, 0],
  stars: 0,
  starTurn: 0.6 + clock.time * 0.0006,
  clouds: [0.45, 1],
  disc: [0, 0, 0, 0],
  dots: [],
  flares: [],
  shadow: { middle: [-0.4, 2, 1.5], reach: 23.5, blur: 0.05 },
  board: 0,
});
