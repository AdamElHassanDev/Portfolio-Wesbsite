// Dusk over the hills: the sun becomes the red dot of our sign, the power of the village fails, and this house stays bright.
import { PLATES } from '../world/lettering/sign.ts';
import {
  RAD,
  add,
  cross,
  lerp,
  lookAt,
  mix,
  mul,
  multiply,
  norm,
  perspective,
  smooth,
  sub,
  transform,
  type Matrix,
  type Vec,
} from '../world/math.ts';
import type { Camera, Frame } from '../world/render/frame.ts';
import { blend, during, ease } from './blend.ts';
import { calm } from './calm.ts';
import { EVENING, evening } from './evening.ts';
import { flight, pebble } from './flight.ts';
import { glide } from './glide.ts';
import { beforeEnd, night } from './handover.ts';
import { hillside } from './hillside.ts';
import type { Clock, Place } from './place.ts';

function film(second: number, place: Place, clock: Clock, leaves: boolean): Frame {
  const setting = hillside(place, clock.intro, leaves);
  const { sign, sunset } = setting;
  const camera = glide(setting, clock.intro);
  const lights = evening(second, PLATES[place.language === 'ar' ? 'arabic' : 'latin']);
  const sun = flight(second, { ...setting, camera });
  return {
    ...calm(clock),
    ...leaning(camera, clock),
    ...closer(camera, setting.corner, place, clock),
    sun: { height: lights.sun, azimuth: sunset.azimuth },
    lamps: lights.lamps,
    village: lights.village,
    stars: lights.stars,
    exposure: lights.exposure,
    clouds: [0.56, 0.7],
    disc: [1.9, 0.92, 0.36, sun.shine],
    // The last light comes in flat, so shadows are long: the whole neighbourhood has to be in the picture of the shadows.
    shadow: { middle: [-6, 4, -14], reach: 62, blur: 0.3 },
    sign: { matrix: sign.matrix, front: sign.front, lit: lights.lit },
    dots: [
      sun.dot,
      ...sign.dots
        .slice(1)
        .map((at) => pebble(at, sign.size, sign.angle, { colour: [0, 0, 0], paint: 1, horizon: -2 })),
    ],
    flares: [sun.glow, ...lights.doors],
  };
}

/** The camera leans a little after the mouse. */
function leaning({ eye, target, fov }: Camera, { pointer }: Clock): Camera {
  const right = norm(cross(sub(target, eye), [0, 1, 0]));
  return { eye: add(add(eye, mul(right, pointer[0] * 0.8)), [0, -pointer[1] * 0.4, 0]), target, fov };
}

/** Seconds until the camera has its own lens again. */
const RELAX = 10;

/**
 * While the scene was loading, the still picture has come closer around the middle of the screen, at the height of the
 * foot of the sign. The film goes on from there, and gives it back so slowly that its own way hides it.
 */
function closer(
  camera: Camera,
  corner: Vec,
  { width, height }: Place,
  { intro, nearer = 1 }: Clock,
): Pick<Frame, 'fov' | 'shift'> {
  const size = mix(nearer, 1, ease(intro / RELAX));
  const view = multiply(perspective(camera.fov * RAD, width / height, 0.1, 1000), lookAt(camera.eye, camera.target));
  const fov = (2 * Math.atan(Math.tan((camera.fov * RAD) / 2) / size)) / RAD;
  return { fov, shift: [0, (size - 1) * transform(view, corner)[1]] };
}

/** Scrolling lifts the camera, and on tall screens the picture slides up with it. The camera comes closer and makes room for the text when the sign has nearly left over the upper edge: so the name is never cut off at the side. */
function lifted(from: Frame, to: Frame, t: number): Pick<Frame, 'eye' | 'target' | 'fov' | 'shift'> {
  const [up, on, slide] = [ease(t), ease(during(0.35, 1, t)), ease(t / 0.7)];
  const [x, y] = to.shift ?? [0, 0];
  const [, still] = from.shift ?? [0, 0];
  return {
    eye: [mix(from.eye[0], to.eye[0], on), mix(from.eye[1], to.eye[1], up), mix(from.eye[2], to.eye[2], on)],
    target: lerp(from.target, to.target, up),
    fov: mix(from.fov, to.fov, on),
    shift: [x * on, y * slide + still * (1 - up)],
  };
}

/** From here on nobody sees the sign any more, and the part of the screen without text may change. */
export const LEAVES = 0.4;

export function opening(t: number, place: Place, clock: Clock): Frame {
  if (t >= 1) return night(place, clock);
  const last = night(place, clock, beforeEnd('open', 0, t));
  const intro = Math.min(clock.intro, EVENING.end);
  // Who scrolls early sees the rest of the film on the way.
  const first = film(intro + (EVENING.end - intro) * ease(t / 0.35), place, clock, t > LEAVES);
  const frame = { ...blend(first, { ...last, village: [0, 0, 0] }, ease(t)), ...lifted(first, last, t) };
  return { ...frame, ...leaving(first, frame, place) };
}

/** What stands on the hill goes with the sign, not with the time of day. When nobody sees the letters any more, their light on the land fades. */
function leaving({ sign, dots, flares }: Frame, camera: Camera, place: Place): Partial<Frame> {
  if (!sign) return {};
  const above = lowestLetter(sign.matrix, camera, place);
  const light = smooth(1.9, 1.1, above);
  return { sign: { ...sign, lit: sign.lit.map((v) => v * light) }, dots: above < 1.4 ? dots : [], flares };
}

/** Height of the lower end of the writing on the screen: over 1 it has left the picture. */
function lowestLetter(matrix: Matrix, camera: Camera, { width, height, language }: Place) {
  const plate = PLATES[language === 'ar' ? 'arabic' : 'latin'];
  const view = multiply(perspective(camera.fov * RAD, width / height, 0.1, 1000), lookAt(camera.eye, camera.target));
  const [left, right] = [0, plate.width].map((x) => transform(multiply(view, matrix), [x, plate.low, 0])[1]);
  return Math.min(left, right) - (camera.shift?.[1] ?? 0);
}
