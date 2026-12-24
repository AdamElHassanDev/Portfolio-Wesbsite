// A dog comes down the road along the garden wall, stops at a lamp because it smells of something, looks after a car, and
// trots on.
import { DOG, STAND, TROT, between, type Stance } from '../../world/life/beast.ts';
import { mix, placed, smooth, type Vec } from '../../world/math.ts';
import { eastBend, ground, southBend } from '../../world/scene/terrain.ts';
import { act, type Step } from './act.ts';
import { since, type Life, type Now } from './now.ts';

const on = (x: number, z: number): Vec => [x, ground(x, z), z];
/** Along the edge of the two roads, beside the wall. */
const down = (z: number) => on(15.15 + eastBend(z), z);
const west = (x: number) => on(x, 19.65 + southBend(x));

interface Stop extends Step {
  does?: 'sniffs' | 'looks';
}

/** It sets off after so many seconds of the clock, out of sight, and comes again after the round. */
const [FIRST, ROUND] = [27.5, 150];
const STEPS: Stop[] = [
  { at: 0, place: down(-60) },
  { at: 9, place: down(-40) },
  { at: 16.5, place: down(-23.5) },
  { at: 20.6, place: down(-14.6), does: 'sniffs' },
  { at: 22.4, place: down(-14.6), does: 'looks' },
  { at: 25, place: down(-14.6) },
  { at: 29.8, place: down(-4) },
  { at: 34, place: down(5.4), does: 'sniffs' },
  { at: 35.8, place: down(5.4) },
  { at: 40.8, place: down(16) },
  { at: 43, place: west(12) },
  { at: 56.6, place: west(-18) },
  { at: 74.6, place: west(-58) },
];
const going = act(STEPS, ROUND);
const LONG = STEPS.at(-1)!.at;
/** With the nose on the ground and one paw in the air. */
const SNIFF: Stance = [0.98, 0.78, 0.25, 0, 0.1, 0.25, 0, 0, 0, 0, -1.05, 0, 0.9, 0.5, 0];

export function dog({ time, lively }: Now): Life {
  const now = since(time, FIRST, ROUND);
  if (now > LONG) return { bodies: [] };
  const { place, angle, metres, walks, step, since: stood } = going(now);
  const nose = step.does === 'sniffs' ? smooth(0.1, 0.5, stood) * smooth(1.8, 1.4, stood) : 0;
  const stance = DOG.walk(between(STAND, SNIFF, nose), metres, walks * lively, TROT);
  // It hears the car behind it, and its head goes along.
  if (step.does === 'looks')
    stance[11] += mix(1.4, 0.4, smooth(1.3, 2.1, stood)) * smooth(0, 0.35, stood) * smooth(2.6, 2.2, stood);
  // The tail stands up and wags, most of all when something smells good.
  stance[12] += 0.8;
  stance[13] += 0.45;
  stance[14] += 0.4 * (1 + nose) * Math.sin(time * 9) * lively;
  return { bodies: [{ model: DOG.model, joints: DOG.pose(placed(place, angle, 1.1), stance) }] };
}
