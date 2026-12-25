// What lives around the house. It is a script of its own, which comes when the first picture is there, and adds to every
// picture what moves by itself: all of it follows the seconds of the clock, so the same second shows the same picture.
import { CAT, DOG } from '../../world/life/beast.ts';
import { HENS } from '../../world/life/hen.ts';
import { PIGEONS } from '../../world/life/pigeon.ts';
import { WASHING } from '../../world/life/washing.ts';
import { len, mul, smooth, sub } from '../../world/math.ts';
import { isWanted, prepare, type Model } from '../../world/render/bodies.ts';
import type { Frame } from '../../world/render/frame.ts';
import { breathe } from '../../world/render/gl.ts';
import type { Renderer } from '../../world/render/renderer.ts';
import type { Clock, Place } from '../place.ts';
import { RESIDENTS, balconies } from './balconies.ts';
import { createCat } from './cat.ts';
import { dog } from './dog.ts';
import { flock } from './flock.ts';
import { hens } from './hens.ts';
import { laundry } from './laundry.ts';
import type { Life, Now } from './now.ts';
import { PEOPLE, people } from './people.ts';
import { street } from './street.ts';
import { createTraffic } from './traffic.ts';

/** Adds life to the picture of a moment `t` of a chapter. */
export type Inhabit = (frame: Frame, chapter: Now['chapter'], t: number, place: Place, clock: Clock) => Frame;

/** Seconds in which life appears in a picture that is already there. */
const ARRIVING = 1.2;

/** Makes everything ready. Until then the pictures stay as they are. `born` says at which second it begins to appear. */
export async function settle(renderer: Renderer, born: () => number): Promise<Inhabit> {
  await breathe();
  const { models, traffic, all: cars } = createTraffic(renderer.parts.car);
  // The cat looks through the whole scene for the wall it walks on. A slow device that never shows it is spared that.
  const cat = renderer.rank > 1 ? createCat(renderer.parts.solid) : () => ({ bodies: [] });
  /** Who lives here: their shapes, whose rank says on which devices they are seen, and what they do. */
  const all: [Model[], ...((now: Now) => Life)[]][] = [
    [PIGEONS, flock],
    [[CAT.model], cat],
    [[DOG.model], dog],
    [HENS, hens],
    [[WASHING], laundry],
    [PEOPLE, people],
    [models, traffic],
    // At night, on the balconies of the apartment block and in the street below them.
    [RESIDENTS, balconies, (now) => street(cars, now)],
  ];
  await prepare(
    renderer,
    all.flatMap(([shapes]) => shapes),
  );
  const start = born();
  return (frame, chapter, t, place, { time, lively = 1 }) => {
    const here = time < start + ARRIVING ? smooth(start, start + ARRIVING, time) : 1;
    if (here <= 0) return frame;
    const now: Now = { chapter, t, frame, place, time, lively };
    const present = all.filter(([[shape]]) => isWanted(renderer, shape));
    const life = present.flatMap(([, ...ways]) => ways.map((way) => way(now)));
    const bodies = life.flatMap(({ bodies }) => bodies);
    if (here < 1) for (const body of bodies) body.seen = here * (body.seen ?? 1);
    return {
      ...frame,
      bodies: [...(frame.bodies ?? []), ...bodies],
      glints: [
        ...(frame.glints ?? []),
        ...life.flatMap(({ glints = [] }) => glints.map((one) => ({ ...one, colour: mul(one.colour, here) }))),
      ],
      beams: [
        ...(frame.beams ?? []),
        ...life.flatMap(({ beams = [] }) => beams.map((one) => ({ ...one, power: one.power * here }))),
      ]
        .sort((a, b) => len(sub(a.at, frame.eye)) - len(sub(b.at, frame.eye)))
        .slice(0, 2),
    };
  };
}
