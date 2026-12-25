// A dog comes down the road along the garden wall, stops at a lamp because it smells of something, looks after a car, and
// trots on.
import { DOG, STAND, TROT, between, type Stance } from '../../world/life/beast.ts';
import { len, mix, placed, smooth, sub, type Vec } from '../../world/math.ts';
import { eastBend, ground, southBend } from '../../world/scene/terrain.ts';
import { act, type Step } from './act.ts';
import { since, type Life, type Now } from './now.ts';

/** It sets off after so many seconds of the clock, out of sight, and comes again after the round. */
export const [FIRST, ROUND] = [26.8, 150];
/** Metres per second, and seconds in which it smells at something. */
const [SPEED, SNIFFS] = [2.2, 1.8];

interface Stop extends Step {
  sniffs?: boolean;
}

const on = (x: number, z: number): Vec => [x, ground(x, z), z];
/** Along the edge of the two roads, beside the wall. */
const down = (z: number) => on(15.2 + eastBend(z), z);
const west = (x: number) => on(x, 19.65 + southBend(x));

/** The places of its way, about every two metres, because the road bends and falls. It may stop at the last one. */
const along = (edge: (at: number) => Vec, from: number, to: number, stops = 0) => {
  const count = Math.ceil(Math.abs(to - from) / 2);
  return Array.from({ length: count }, (_, i) => ({
    place: edge(mix(from, to, (i + 1) / count)),
    stops: i + 1 < count ? 0 : stops,
  }));
};

function trot(way: ReturnType<typeof along>) {
  const steps: Stop[] = [];
  let at = 0;
  way.forEach(({ place, stops }, i) => {
    if (i) at += len(sub(place, way[i - 1].place)) / SPEED;
    steps.push({ at, place, passes: !stops, sniffs: !!stops });
    if (stops) steps.push({ at: (at += stops), place });
  });
  return steps;
}

export const STEPS = trot([
  ...along(down, -62, -14.6, 4.4),
  ...along(down, -14.6, 5.4, SNIFFS),
  ...along(down, 5.4, 14.8),
  { place: on(14.8, 17.2), stops: 0 },
  { place: on(13.8, 19), stops: 0 },
  ...along(west, 14, -58),
]);
export const LONG = STEPS.at(-1)!.at;
const going = act(STEPS, ROUND);

/** With the nose on the ground and one paw in the air. */
const SNIFF: Stance = [0.98, 0.78, 0.25, 0, 0.1, 0.25, 0, 0, 0, 0, -1.05, 0, 0.9, 0.5, 0];

export function dog({ time, lively }: Now): Life {
  const now = since(time, FIRST, ROUND);
  if (now > LONG) return { bodies: [] };
  const { place, angle, metres, walks, step, since: stood } = going(now);
  const nose = step.sniffs ? smooth(0.1, 0.5, stood) * smooth(SNIFFS, SNIFFS - 0.4, stood) : 0;
  const stance = DOG.walk(between(STAND, SNIFF, nose), metres, walks * lively, TROT);
  // It hears the car behind it, and its head goes along.
  if (step.sniffs && stood > SNIFFS) {
    const heard = stood - SNIFFS;
    stance[11] += mix(1.4, 0.4, smooth(1.3, 2.1, heard)) * smooth(0, 0.35, heard) * smooth(2.6, 2.2, heard);
  }
  // The tail stands up and wags, most of all when something smells good.
  stance[12] += 0.8;
  stance[13] += 0.45;
  stance[14] += 0.4 * (1 + nose) * Math.sin(time * 9) * lively;
  return { bodies: [{ model: DOG.model, joints: DOG.pose(placed(place, angle, 1.1), stance) }] };
}
