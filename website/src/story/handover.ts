// The pictures where one chapter ends and the next begins. A chapter starts at t = 0 with the picture before it
// and reaches the picture after it at t = 1, so the day runs without a cut although every chapter stands alone.
import type { Frame } from '../world/render/frame.ts';
import type { Vec } from '../world/math.ts';
import { LIVE, lampsOfWord } from './afterglow.ts';
import { calm } from './calm.ts';
import { fit } from './framing.ts';
import type { Clock, Place } from './place.ts';
import { routerLight } from './router.ts';

/** Corners of the house with its roof. */
const HOUSE: Vec[] = [-8, 7.2].flatMap((x) => [0, 10].flatMap((y) => [-8, 11].map((z) => [x, y, z])));

type Handover = (place: Place, clock: Clock) => Frame;

/** The darkest hour, from high above. Only the lamps of the house and the stars are left. */
export const night: Handover = (place, clock) => ({
  ...calm(clock),
  ...fit({ points: HOUSE, from: [0.42, 0.78, 0.9], fov: 34, margin: 0 }, place),
  sun: { height: -14, azimuth: 360 },
  lamps: [0.36, 0.36, 0.3, 0.6],
  stars: 1,
});

/** Early afternoon over the south-west corner, on the way from the terrace to the west wall. */
export const afternoon: Handover = (place, clock) => ({
  ...calm(clock),
  ...fit({ points: HOUSE, from: [-0.8, 0.62, 0.75], fov: 34, margin: 0 }, place),
  sun: { height: 34, azimuth: 208 },
  cable: { pull: 0, current: [0, 0, 0, 0] },
});

/** Just after sunset, rising from the west wall. */
export const dusk: Handover = (place, clock) => {
  const camera = fit({ points: HOUSE, from: [-0.62, 0.95, 0.8], fov: 34, margin: 0 }, place);
  return {
    ...calm(clock),
    ...camera,
    ...lampsOfWord(camera.eye, place),
    sun: { height: -3, azimuth: 298 },
    lamps: [0.36, 0.36, 0.3, 0.6],
    village: [0.4, 1],
    cable: LIVE,
    board: 1,
  };
};

/** Night has come. The camera leaves the house and looks north-east, where the apartment block stands. */
export const late: Handover = (place, clock) => {
  const camera = fit({ points: HOUSE, from: [-0.12, 0.7, 1], fov: 36, margin: 0 }, place);
  return {
    ...calm(clock),
    ...camera,
    ...routerLight(camera, place),
    sun: { height: -9, azimuth: 300 },
    lamps: [0.36, 0.36, 0.3, 0.6],
    village: [0.55, 1],
    stars: 0.8,
    cable: LIVE,
    board: 1,
  };
};
