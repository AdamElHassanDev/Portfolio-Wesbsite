// Now and then a car comes along the road past the house. In the dark its lamps light the way.
import { compass, dot, mul, norm, placed, smooth, sub, transform, type Vec } from '../../world/math.ts';
import { SHADE, cars, fallen, rolling, type Car, type Lent } from '../../world/life/cars.ts';
import { drive } from '../../world/life/road.ts';
import { joint } from '../../world/life/figure.ts';
import type { Beam, Flare } from '../../world/render/frame.ts';
import type { Body } from '../../world/render/bodies.ts';
import { since, type Life, type Now } from './now.ts';

/**
 * Which car sets off when for the first time, in seconds of the clock, and which way it goes. In the first seconds the
 * words of the opening stand over the road, so nobody comes past until they leave.
 */
interface Trip {
  car: number;
  way: 1 | -1;
  at: number;
  /** On wide screens, where the words of the opening stay a little longer. */
  wide?: number;
}

const TRIPS: Trip[] = [
  { car: 0, way: 1, at: -6, wide: -5 },
  { car: 1, way: -1, at: 4 },
  { car: 2, way: 1, at: 22 },
  { car: 0, way: -1, at: 28 },
  { car: 1, way: -1, at: 44 },
  { car: 2, way: -1, at: 70 },
];
/** After so many seconds the same cars come again. */
const ROUND = 96;

export function createTraffic(lent: Lent) {
  const all: Car[] = cars(lent);
  const ways = { 1: drive(1), [-1]: drive(-1) } as Record<1 | -1, ReturnType<typeof drive>>;
  const models = [SHADE, ...all.flatMap(({ body, lamps }) => [body, lamps])];

  function traffic({ frame, place: { width, height: tall }, time }: Now): Life {
    const bodies: Body[] = [];
    const glints: Flare[] = [];
    const beams: Beam[] = [];
    const { azimuth, height } = frame.sun;
    const dark = smooth(3, -2.5, height);
    for (const { car, way, at, wide = at } of TRIPS) {
      const first = width > tall ? wide : at;
      const now = since(time, first, ROUND);
      if (time < first || now > ways[way].long) continue;
      const { place, angle, pitch, steers, metres } = ways[way].at(now);
      const body = joint(placed(place, angle, 1), [0, 0, 0], pitch);
      const { body: model, lamps, nose, tail } = all[car];
      bodies.push({ model, joints: rolling(body, metres, steers) }, { model: lamps, joints: [body], shine: dark });
      if (height > 5)
        bodies.push({ model: SHADE, joints: [fallen(body, compass(azimuth, height))], seen: smooth(5, 11, height) });
      if (dark <= 0) continue;
      const on = (p: Vec) => transform(body, p).slice(0, 3);
      const ahead = norm(sub(on([1, 0, 0]), on([0, 0, 0])));
      const seen = dot(norm(sub(frame.eye, place)), ahead);
      for (const side of [-0.62, 0.62]) {
        const white = dark * smooth(-0.1, 0.55, seen);
        const red = dark * smooth(0.1, -0.5, seen);
        if (white > 0)
          glints.push({
            at: on([nose + 0.1, 0.7, side]),
            reach: 1.5,
            colour: mul([1, 0.86, 0.62], 0.85 * white),
            horizon: -2,
          });
        if (red > 0)
          glints.push({
            at: on([tail - 0.1, 0.8, side]),
            reach: 0.7,
            colour: mul([1, 0.09, 0.03], 0.5 * red),
            horizon: -2,
          });
      }
      beams.push({ at: on([nose, 0.7, 0]), aim: norm(sub(on([1, -0.05, 0]), on([0, 0, 0]))), power: dark });
    }
    return { bodies, glints, beams };
  }
  return { models, traffic, all };
}
