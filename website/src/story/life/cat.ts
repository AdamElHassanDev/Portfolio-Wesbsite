// The cat sleeps on the wall of the terrace, right below the word of the sun. When the sun is up it stretches, walks along
// the wall with its shadow at the feet of the letters, jumps down, and goes on sleeping under the table.
import { CAT, CROUCH, LEAP, LIE, SLEEP, STAND, STRETCH, between, type Stance } from '../../world/life/beast.ts';
import { standing } from '../../world/life/stand.ts';
import { clamp, lerp, mix, placed, smooth, type Vec } from '../../world/math.ts';
import type { Shape } from '../../world/render/shapes.ts';
import { SOUTH, TERRACE } from '../../world/scene/plan.ts';
import { act, type Step } from './act.ts';
import { since, type Life, type Now } from './now.ts';

export interface Deed extends Step {
  stance: Stance;
  /** Seconds in which it takes this stance. */
  in?: number;
}

/** The first round begins with the clock, so whoever sees the day for the first time sees the cat wake up. */
export const ROUND = 118;
/** Where it walks on the wall, a little inside of its outer edge. */
const EDGE = SOUTH - 0.1;

/** What it does in one round. The height of the wall is measured on the scene itself. */
export function deeds(scene: Pick<Shape, 'position' | 'index'>): Deed[] {
  const high = standing(scene, 4.2, EDGE, TERRACE + 1.5);
  const wall = (x: number): Vec => [x, high, EDGE];
  const floor = (x: number, z: number): Vec => [x, TERRACE, z];
  const [bed, end, shade, jump] = [wall(4.9), wall(2.4), floor(4.45, 4.8), floor(5.4, 10.1)];
  return [
    { at: 0, place: bed, stance: SLEEP },
    { at: 15.3, place: bed, stance: LIE, in: 0.5 },
    { at: 16.3, place: bed, stance: STAND, in: 0.5 },
    { at: 16.8, place: bed, stance: STRETCH, in: 0.7 },
    { at: 18.1, place: bed, stance: STAND, in: 0.6 },
    { at: 18.7, place: bed, stance: STAND },
    { at: 21.4, place: end, stance: CROUCH, in: 0.3 },
    { at: 21.8, place: end, stance: LEAP, in: 0.15 },
    { at: 22.3, place: floor(2.1, 9.5), stance: CROUCH, in: 0.12 },
    { at: 22.6, place: floor(2.1, 9.5), stance: STAND, in: 0.3 },
    { at: 28.4, place: shade, stance: LIE, in: 0.9 },
    { at: 34, place: shade, stance: SLEEP, in: 1.5 },
    { at: 92, place: shade, stance: STAND, in: 0.7 },
    { at: 93, place: shade, stance: STRETCH, in: 0.7 },
    { at: 94.4, place: shade, stance: STAND, in: 0.6 },
    { at: 100.5, place: jump, stance: CROUCH, in: 0.3 },
    { at: 100.9, place: jump, stance: LEAP, in: 0.15 },
    { at: 101.35, place: wall(5.4), stance: CROUCH, in: 0.12 },
    { at: 101.7, place: wall(5.4), stance: STAND, in: 0.3 },
    { at: 102.4, place: bed, stance: LIE, in: 0.9 },
    { at: 105, place: bed, stance: SLEEP, in: 1.5 },
  ];
}

export function createCat(scene: Pick<Shape, 'position' | 'index'>) {
  const list = deeds(scene);
  const going = act(list, ROUND);
  return ({ frame, time, lively }: Now): Life => {
    const now = since(time, 0, ROUND);
    const here = going(now);
    const { angle, metres, walks, step, next, share } = here;
    const before = list[(list.indexOf(step) + list.length - 1) % list.length];
    let { place } = here;
    let stance = between(before.stance, step.stance, smooth(0, step.in ?? 0.3, now - step.at));
    if (step.stance === LEAP) {
      // It takes off, flies and lands: the way of a thrown ball between the two heights. When everything comes to rest it
      // lands at once.
      const over = mix(1, share, lively);
      place = lerp(step.place, next.place, over);
      place[1] += 4 * over * (1 - over) * 0.32;
      stance = between(stance, CROUCH, smooth(0.75, 1, over));
    } else stance = CAT.walk(stance, metres, clamp(walks) * lively);
    const breath = Math.sin(time * 1.9) * 0.008;
    stance = stance.map((x, i) => (i < 2 ? x + breath : x));
    stance[12] += 0.7 * smooth(0.5, 1, walks);
    stance[14] += walks > 0 ? 0.25 * Math.sin(time * 2.1) : 0.12 * Math.sin(time * 0.9);
    return {
      bodies: [{ model: CAT.model, joints: CAT.pose(placed(place, angle, 1.1), stance), casts: frame.sun.height > 0 }],
    };
  };
}
