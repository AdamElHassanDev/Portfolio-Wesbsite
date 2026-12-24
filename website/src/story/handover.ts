// The pictures where one chapter ends and the next begins. A chapter starts at t = 0 with the picture before it
// and reaches the picture after it at t = 1, so the day runs without a cut although every chapter stands alone.
// The camera does not stop there: both chapters move it through the picture in the same direction and equally fast.
import { RAD, add, mul, type Vec } from '../world/math.ts';
import type { Camera, Frame } from '../world/render/frame.ts';
import { LIVE, lampsOfWord } from './afterglow.ts';
import { asleep } from './apartments.ts';
import { during } from './blend.ts';
import { calm } from './calm.ts';
import { fit } from './framing.ts';
import { PACE } from './pace.ts';
import type { Clock, Place } from './place.ts';
import { routerLight } from './router.ts';

/** Corners of the house with its roof. */
const HOUSE: Vec[] = [-8, 7.2].flatMap((x) => [0, 10].flatMap((y) => [-8, 11].map((z) => [x, y, z])));

/** Seconds between two points of the pace, for the whole progress of a chapter. */
const steep = ([[t0, s0], [t1, s1]]: number[][]) => (s1 - s0) / (t1 - t0);

/*
 * How many seconds the camera is away from the picture of a border. Further away they grow more slowly: together with
 * ease(), which mixes that picture with the next one, this gives the plain curve through both of them.
 */

/** After the start of a chapter, which has left the picture behind at `until`. */
export const afterStart = (chapter: keyof typeof PACE, until: number, t: number) =>
  (t * steep(PACE[chapter].slice(0, 2))) / (1 + 2 * during(0, until, t));

/** Before the end of a chapter, which goes to the picture from `from` on. The seconds are negative. */
export const beforeEnd = (chapter: keyof typeof PACE, from: number, t: number) =>
  ((t - 1) * steep(PACE[chapter].slice(-2))) / (3 - 2 * during(from, 1, t));

/** The lens for which the part of the screen without text covers so many degrees. So every screen stands equally far away. */
export function lens({ free }: Place, degrees: number) {
  const share = (free[3] - free[1]) / 2;
  return (2 * Math.atan(Math.tan((degrees * RAD) / 2) / share)) / RAD;
}

/** Moves a camera on. Eye and target have their own speed, in metres a second. */
const pass = (camera: Camera, eye: Vec, target: Vec, seconds: number): Camera => ({
  ...camera,
  eye: add(camera.eye, mul(eye, seconds)),
  target: add(camera.target, mul(target, seconds)),
});

/** The picture of a border so many seconds after it. Before the border they are negative. */
type Handover = (place: Place, clock: Clock, since?: number) => Frame;

/** The darkest hour, from high above. Only the lamps of the house and the stars are left. */
export const night: Handover = (place, clock, since = 0) => {
  const camera = fit({ points: HOUSE, from: [0.42, 0.78, 0.9], fov: lens(place, 34), margin: 0 }, place);
  return {
    ...calm(clock),
    ...pass(camera, [-1.2, 0.2, -1.8], [0, -0.4, 0], since),
    sun: { height: -14, azimuth: 360 },
    lamps: [0.36, 0.36, 0.3, 0.6],
    stars: 1,
  };
};

/** Early afternoon over the south-west corner, on the way from the roof to the west wall. */
export const afternoon: Handover = (place, clock, since = 0) => {
  const camera = fit({ points: HOUSE, from: [-0.8, 0.62, 0.75], fov: lens(place, 42), margin: 0 }, place);
  return {
    ...calm(clock),
    ...pass(camera, [-5, -7, -4], [-3, -1, 0], since),
    sun: { height: 32 - 0.6 * since, azimuth: 206 + 1.8 * since },
    cable: { pull: 0, current: [0, 0, 0, 0] },
  };
};

/** Just after sunset, rising from the west wall. */
export const dusk: Handover = (place, clock, since = 0) => {
  const still = fit({ points: HOUSE, from: [-0.62, 0.95, 0.8], fov: lens(place, 34), margin: 0 }, place);
  const camera = pass(still, [2.6, 2.8, 1.8], [0, 0, 0], since);
  return {
    ...calm(clock),
    ...camera,
    ...lampsOfWord(camera.eye, place),
    sun: { height: -4.2 - 0.25 * since, azimuth: 298 },
    lamps: [0.36, 0.36, 0.3, 0.6],
    village: [0.4, 1],
    cable: LIVE,
    board: 1,
  };
};

/** Night has come. The whole house was in the picture 1.2 s ago, now the camera flies over the roof to the north, where the apartment block stands. */
export const late: Handover = (place, clock, since = 0) => {
  const whole = fit({ points: HOUSE, from: [-0.1, 0.85, 0.8], fov: lens(place, 44), margin: 0 }, place);
  const camera = pass(whole, [2, -1.8, -6], [2, 0, -9.5], since + 1.2);
  return {
    ...calm(clock),
    ...camera,
    ...routerLight(camera, place),
    sun: { height: -9, azimuth: 300 },
    lamps: [0.36, 0.36, 0.3, 0.6],
    village: [0.55, 1],
    stars: 0.8,
    // The land below has hardly any lamps. On a phone in daylight nothing else would be left of it.
    exposure: 1.6,
    cable: LIVE,
    board: 1,
    block: asleep(place, clock),
  };
};
