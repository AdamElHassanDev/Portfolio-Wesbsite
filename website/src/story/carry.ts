// Carries the red dot with its glow from where one chapter leaves it to where the next one needs it.
import { add, len, lerp, mix, mul, sub, type Vec } from '../world/math.ts';
import type { Dot, Flare } from '../world/render/frame.ts';

export interface Light {
  dot: Dot;
  flare: Flare;
}

/** How high the way rises, as a share of its length. */
const RISE = 0.05;

const placeOf = ({ matrix }: Dot): Vec => matrix.slice(12, 15);
const sizeOf = ({ matrix }: Dot) => Math.hypot(matrix[0], matrix[1], matrix[2]);

/**
 * The light on its way: k = 0 is the start, seen from `before`, and k = 1 the goal. It rises at once and glides down at
 * the end. However far it flies from the camera at `eye`, its size in the picture only changes slowly.
 */
export function carry(from: Light, before: Vec, to: Light, eye: Vec, k: number): Light {
  const [a, b] = [placeOf(from.dot), placeOf(to.dot)];
  const [small, large] = [sizeOf(from.dot), sizeOf(to.dot)];
  const at = add(lerp(a, b, k), [0, RISE * len(sub(b, a)) * Math.sin(Math.PI * Math.cbrt(k)), 0]);
  const size = len(sub(at, eye)) * mix(small / len(sub(a, before)), large / len(sub(b, eye)), k);
  const axes = from.dot.matrix.slice(0, 12).map((v, i) => size * mix(v / small, to.dot.matrix[i] / large, k));
  const ahead = lerp(mul(sub(from.flare.at, a), 1 / small), mul(sub(to.flare.at, b), 1 / large), k);
  return {
    dot: {
      ...to.dot,
      matrix: [...axes, ...at, 1],
      colour: lerp(from.dot.colour, to.dot.colour, k),
      paint: mix(from.dot.paint, to.dot.paint, k),
    },
    flare: {
      ...to.flare,
      at: add(at, mul(ahead, size)),
      reach: size * mix(from.flare.reach / small, to.flare.reach / large, k),
      colour: lerp(from.flare.colour, to.flare.colour, k),
    },
  };
}
