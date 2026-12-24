// The sun writes the word. In the morning a long, crooked shadow lies over the terrace; towards noon it turns and
// gathers into the name of the service. Then the camera flies to the panels, to the place where a drone filmed the real roof.
import { RAD, clamp, mix, smooth } from '../world/math.ts';
import type { Camera, Frame } from '../world/render/frame.ts';
import { blend, during, ease } from './blend.ts';
import { FILM_SUN, droneView } from './drone.ts';
import { FILMS } from './films.ts';
import { fit } from './framing.ts';
import { afternoon, night } from './handover.ts';
import type { Clock, Place } from './place.ts';
import { shadowOf, thinLetters } from './shadowWord.ts';
import { track } from './track.ts';

/** The camera stands over the terrace. */
const ABOVE = 0.3;
/** The word can be read from here on, until the camera leaves. */
const WRITTEN = 0.36;
const LEAVE = 0.58;
/** The camera stands where the drone stood, a little longer than the film needs to cover the drawing. */
const ARRIVE = 0.79;
const GO_ON = 0.86;

/** The way of the sun. While the word can be read it moves just enough to show that this is a shadow. */
const HEIGHT = track([
  [0, -14],
  [0.05, -7],
  [0.09, 1],
  [0.14, 6.5],
  [0.2, 13],
  [WRITTEN, 32.3],
  [0.48, 33.7],
  [LEAVE, 33.2],
  [ARRIVE, FILM_SUN.height],
]);
const AZIMUTH = track([
  [0, 0],
  [0.05, 90],
  [0.09, 102],
  [0.14, 108],
  [0.2, 118],
  [WRITTEN, 173.5],
  [LEAVE, 184],
  [ARRIVE, FILM_SUN.azimuth],
]);
/** The camera is framed for this sun the whole time, so the picture is calm while the shadow moves. */
const NOON = { height: 33, azimuth: 178 };

/** Half a sun wide: the lower the sun stands, the further a shadow falls and the softer its edge becomes. */
const penumbra = (height: number) => clamp(0.015 / Math.sin(Math.max(height, 1) * RAD), 0.025, 0.09);

/** The strings of lamps go out first, then the rooms, one after the other. */
const LAMPS_OUT = [0.088, 0.096, 0.082, 0.072];

/** From above and from the south, so that the letters stand upright and level. The lens is longer than the one of the drone. */
function above(place: Place, { pointer: [x, y] }: Clock, t: number): Camera {
  const fov = (2 * Math.atan(Math.tan((droneView(place).fov * RAD) / 2) / 1.35)) / RAD;
  const margin = mix(0.16, 0.08, during(0.2, LEAVE + 0.04, t));
  return fit({ points: shadowOf(place.language, NOON), from: [0.02 * x, 0.81 + 0.02 * y, 0.59], fov, margin }, place);
}

export function solar(t: number, place: Place, clock: Clock): Frame {
  if (t <= 0) return night(place, clock);
  if (t >= 1) return afternoon(place, clock);

  const before = night(place, clock);
  const sun = { height: HEIGHT(t), azimuth: AZIMUTH(t) };
  const terrace: Frame = {
    ...before,
    ...above(place, clock, t),
    stars: 0,
    shadow: { middle: [-0.4, 3.2, 2.5], reach: 11, blur: penumbra(sun.height) },
  };
  const roof: Frame = {
    ...terrace,
    ...droneView(place),
    shadow: { middle: [-1, 6, -2], reach: 19, blur: penumbra(FILM_SUN.height) },
  };
  const word = t < FILMS.solar.from + 0.02 ? thinLetters(place.language) : undefined;
  const lamps = before.lamps.map((power, i) => power * (1 - smooth(LAMPS_OUT[i], LAMPS_OUT[i] + 0.012, t)));

  if (t < WRITTEN) return { ...blend(before, terrace, ease(during(0, ABOVE, t))), sun, word, lamps };
  if (t < GO_ON) return { ...blend(terrace, roof, ease(during(LEAVE, ARRIVE, t))), sun, word, lamps };
  // The film hides most of this way, so nobody has to see a cut.
  return blend({ ...roof, sun, lamps }, afternoon(place, clock), ease(during(GO_ON, 1, t)));
}
