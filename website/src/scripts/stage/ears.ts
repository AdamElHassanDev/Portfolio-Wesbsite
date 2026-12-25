// What one hears of a picture: whatever has a voice in it, from its own side, and louder the nearer it is.
import { cross, dot, len, norm, sub } from '../../world/math.ts';
import type { Voice } from '../../world/render/bodies.ts';
import type { Frame } from '../../world/render/frame.ts';

/** From 0 to 1, and from -1, left, to 1, right. */
export type Heard = Partial<Record<Voice, { near: number; side: number }>>;

/** So many metres away it is half as loud as beside the ear. */
const CARRIES: Record<Voice, number> = { hen: 12, pigeon: 30, dog: 32, car: 24, cloth: 14 };

/** Of many with the same voice the nearest one counts. */
export function ears({ eye, target, bodies = [] }: Frame): Heard {
  const right = norm(cross(sub(target, eye), [0, 1, 0]));
  const heard: Heard = {};
  for (const { model, joints, seen = 1 } of bodies) {
    const { voice } = model;
    if (!voice) continue;
    const way = sub(joints[0].slice(12, 15), eye);
    const far = len(way);
    const near = seen / (1 + (far / CARRIES[voice]) ** 2);
    if (near > (heard[voice]?.near ?? 0)) heard[voice] = { near, side: (0.8 * dot(way, right)) / Math.max(far, 1) };
  }
  return heard;
}
