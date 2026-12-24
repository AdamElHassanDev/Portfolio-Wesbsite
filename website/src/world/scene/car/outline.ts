// The car seen from above. Its body, its windows and its roof all begin as a rectangle with round corners.
import { clamp, mix, type Vec } from '../../math.ts';

/** One end of an outline: its length from the middle, and how square it is along the car and across it. */
type End = [length: number, along: number, across: number];

/** Many corners of the car share the same angle, and powers take time: every answer is calculated once. */
function remembered<T>(answer: (x: number) => T) {
  const known = new Map<number, T>();
  return (x: number) => {
    let found = known.get(x);
    if (found === undefined) known.set(x, (found = answer(x)));
    return found;
  };
}

const power = (x: number, k: number) => Math.sign(x) * Math.abs(x) ** k;

/** Places on an outline are angles: 0 is the middle of the tail, a quarter turn the right side, half a turn the nose. */
export function outline(middle: number, half: number, tail: End, nose: End) {
  const at = remembered((angle): [x: number, z: number] => {
    const back = Math.cos(angle);
    const [length, along, across] = back > 0 ? tail : nose;
    return [middle - length * power(back, 2 / along), half * power(Math.sin(angle), 2 / across)];
  });
  /** A number that is 0 in the middle and 1 on the edge, and how fast it grows along the car and across it. */
  const reach = (x: number, z: number): Vec => {
    const [length, along, across] = x < middle ? tail : nose;
    const [a, b] = [(x - middle) / length, z / half];
    return [
      Math.abs(a) ** along + Math.abs(b) ** across,
      (along * power(a, along - 1)) / length,
      (across * power(b, across - 1)) / half,
    ];
  };
  return {
    at,
    reach,
    /** The direction that looks straight away from the outline. */
    outwards: remembered((angle): [x: number, z: number] => {
      const [, x, z] = reach(...at(angle));
      const length = Math.sqrt(x * x + z * z);
      return [x / length, z / length];
    }),
    /** The place on the right side that is so far along the car. */
    beside: remembered((x) => {
      const [length, along] = x < middle ? tail : nose;
      const angle = Math.acos(clamp(Math.abs(x - middle) / length) ** (along / 2));
      return x < middle ? angle : Math.PI - angle;
    }),
    /** The places at the tail and at the nose that are so far to the right. */
    behind: (z: number) => Math.asin((z / half) ** (tail[2] / 2)),
    ahead: (z: number) => Math.PI - Math.asin((z / half) ** (nose[2] / 2)),
  };
}

/** A smooth line through points. */
export function through(points: [number, number][]) {
  const last = points.length - 1;
  const slopes = points.map((_, i) => {
    const [[x0, y0], [x1, y1]] = [points[Math.max(0, i - 1)], points[Math.min(last, i + 1)]];
    return (y1 - y0) / (x1 - x0);
  });
  return (x: number) => {
    let i = 0;
    while (i < last - 1 && points[i + 1][0] < x) i++;
    const [[x0, y0], [x1, y1]] = [points[i], points[i + 1]];
    const wide = x1 - x0;
    const t = clamp((x - x0) / wide);
    const [a, b] = [slopes[i] * wide, slopes[i + 1] * wide];
    return mix(y0, y1, t * t * (3 - 2 * t)) + t * (1 - t) * ((1 - t) * a - t * b);
  };
}
