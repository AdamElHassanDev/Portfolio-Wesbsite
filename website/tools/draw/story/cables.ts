// The word made of three cables on the west wall.
import { add, norm, sub, type Vec } from '../../../src/world/math.ts';
import { route } from '../../../src/world/lettering/cableRoute.ts';
import type { Model } from '../model.ts';

/** Seen from the side the word cannot be read. This is the least share of its width one has to see. */
const READABLE = 0.25;

/** One line for each cable. Where two of them cross, the upper one hides the lower one, and the wall hides both inside it. */
export function cables(model: Model, eye: Vec, word: string) {
  const { lanes, radius, corners } = route(word);
  const middle = corners.reduce(add).map((x) => x / corners.length);
  if (-norm(sub(eye, middle))[0] < READABLE) return;
  for (const { points } of lanes) {
    const front = points.map(([x, y, z]): Vec => [x - radius, y, z]);
    const sides = front.map((p, i): [Vec, Vec] => {
      const [, up, along] = norm(sub(front[Math.min(i + 1, front.length - 1)], front[Math.max(i - 1, 0)]));
      const [dy, dz] = [along * radius, -up * radius];
      return [
        [p[0], p[1] + dy, p[2] + dz],
        [p[0], p[1] - dy, p[2] - dz],
      ];
    });
    const strip = sides.slice(1).map(([a, b], i) => [sides[i][0], a, b, sides[i][1]]);
    model.solid(strip, { silent: true });
    model.line(front, { round: true, weight: 'outline', rank: 3 });
  }
}
