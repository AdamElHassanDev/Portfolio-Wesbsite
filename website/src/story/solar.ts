// The sun writes the word. In the morning a long, crooked shadow lies over the terrace; towards noon it turns and
// gathers into the name of the service. Then the camera goes down to the panels, slowly past them, to the place where a
// drone filmed the real roof, and on around the corner of the house.
import { RAD, clamp, mix, smooth } from '../world/math.ts';
import type { Camera, Frame } from '../world/render/frame.ts';
import { arc } from './arc.ts';
import { blend, during, ease } from './blend.ts';
import { droneView } from './drone.ts';
import { fit } from './framing.ts';
import { afternoon, afterStart, beforeEnd, night } from './handover.ts';
import type { Clock, Place } from './place.ts';
import { shadowOf, thinLetters } from './shadowWord.ts';
import { track } from './track.ts';

/** The camera stands over the terrace. */
const ABOVE = 0.3;
/** The word can be read from here on, until the camera leaves. */
const WRITTEN = 0.36;
const LEAVE = 0.58;
/** The way of the camera from there: 0 is over the terrace, 0.5 close to the panels, where it is slow, and 1 the afternoon. */
const WAY = track([
  [LEAVE, 0],
  [0.64, 0.034],
  [0.7, 0.162],
  [0.76, 0.363],
  [0.82, 0.56],
  [0.88, 0.68],
  [0.94, 0.88],
  [1, 1],
]);
/** Now neither the terrace nor the edge of the roof is in the picture, on any screen: the letters go and the cables come. */
const CLOSE = 0.775;

/** The way of the sun. While the word can be read it moves just enough to show that this is a shadow. */
const HEIGHT = track([
  [0, -14],
  [0.03, -8.5],
  [0.06, -4.6],
  [0.1, 0.4],
  [0.14, 5.6],
  [0.2, 13],
  [WRITTEN, 32.3],
  [0.48, 33.7],
  [LEAVE, 33.4],
  [1, 32],
]);
const AZIMUTH = track([
  [0, 0],
  [0.05, 90],
  [0.09, 102],
  [0.14, 108],
  [0.2, 118],
  [WRITTEN, 173.5],
  [LEAVE, 184],
  [1, 206],
]);
/** The camera is framed for this sun the whole time, so the picture is calm while the shadow moves. */
const NOON = { height: 33, azimuth: 178 };

/** Half a sun wide: the lower the sun stands, the further a shadow falls and the softer its edge becomes. */
const penumbra = (height: number) => clamp(0.015 / Math.sin(Math.max(height, 1) * RAD), 0.025, 0.09);

/** The strings of lamps go out first, then the rooms, one after the other. */
const LAMPS_OUT = [0.096, 0.104, 0.09, 0.08];

/** From above and from the south, so that the letters stand upright and level. The lens is longer than the one of the drone. */
function above(place: Place, { pointer: [x, y] }: Clock, t: number): Camera {
  const fov = (2 * Math.atan(Math.tan((droneView(place).fov * RAD) / 2) / 1.35)) / RAD;
  const margin = mix(0.16, 0.08, during(0.2, LEAVE + 0.04, t));
  return fit({ points: shadowOf(place.language, NOON), from: [0.02 * x, 0.81 + 0.02 * y, 0.59], fov, margin }, place);
}

export function solar(t: number, place: Place, clock: Clock): Frame {
  if (t <= 0) return night(place, clock);
  if (t >= 1) return afternoon(place, clock);

  const before = night(place, clock, afterStart('solar', ABOVE, t));
  const sun = { height: HEIGHT(t), azimuth: AZIMUTH(t) };
  const terrace: Frame = {
    ...before,
    ...above(place, clock, t),
    stars: 0,
    lamps: before.lamps.map((power, i) => power * (1 - smooth(LAMPS_OUT[i], LAMPS_OUT[i] + 0.012, t))),
    shadow: { middle: [-0.4, 3.2, 2.5], reach: 11, blur: penumbra(sun.height) },
  };
  const word = t < CLOSE ? thinLetters(place.language) : undefined;
  if (t < LEAVE) {
    return { ...blend(before, terrace, ease(during(0, ABOVE, t))), sun, word, lamps: terrace.lamps };
  }

  const after = afternoon(place, clock, beforeEnd('solar', LEAVE, t));
  const roof: Frame = {
    ...terrace,
    ...droneView(place),
    shadow: { middle: [-1, 6, -2], reach: 19, blur: penumbra(sun.height) },
    cable: t < CLOSE ? undefined : after.cable,
  };
  const way = WAY(t);
  return {
    ...(way < 0.5 ? blend(terrace, roof, way * 2) : blend(roof, after, way * 2 - 1)),
    ...arc(terrace, roof, after, way),
    // At the end the sun moves on as fast as in the next chapter.
    sun: blend({ ...terrace, sun }, after, ease(during(LEAVE, 1, t))).sun,
    word,
  };
}
