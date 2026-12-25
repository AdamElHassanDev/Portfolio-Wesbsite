// The outline of the hills between here and the coast, all the way round: for every direction the height of its four rows.
// The full sky calculates this for each pixel, see crest() in shaders/air.ts. The numbers have to be the same.
import { TAU, clamp, mix, smooth } from '../math.ts';
import type { Picture } from './pictures.ts';

export const RIDGES = { width: 4096, height: 1 };

/** The red numbers of the noise, `by` pixels together, as something that can be read between them. */
function reader({ data, width }: Picture, by: number) {
  const size = width / by;
  const red = new Float32Array(size * size);
  for (let y = 0; y < width; y++)
    for (let x = 0; x < width; x++) red[Math.floor(y / by) * size + Math.floor(x / by)] += data[(y * width + x) * 4];
  const all = 255 * by * by;
  return (x: number, y: number) => {
    const [u, v] = [x * size - 0.5, y * size - 0.5];
    const [i, j] = [Math.floor(u), Math.floor(v)];
    const at = (a: number, b: number) => red[(((b % size) + size) % size) * size + (((a % size) + size) % size)];
    return mix(mix(at(i, j), at(i + 1, j), u - i), mix(at(i, j + 1), at(i + 1, j + 1), u - i), v - j) / all;
  };
}

/** Four heights for each direction, for the graphics card. */
export function ridges(noise: Picture) {
  const [exact, soft, softer] = [1, 2, 8].map((by) => reader(noise, by));
  const out = new Float32Array(RIDGES.width * 4);
  for (let i = 0; i < RIDGES.width; i++) {
    const way = ((i + 0.5) / RIDGES.width) * TAU;
    const [x, z] = [Math.cos(way), Math.sin(way)];
    const north = smooth(0.8, 0.97, x * 0.4976 - z * 0.8674);
    const east = smooth(-0.15, 0.85, x);
    for (let k = 0; k < 4; k++) {
      const [px, pz] = [x * (0.62 + 0.34 * k) + 0.31 + 1.7 * k, z * (0.62 + 0.34 * k) + 0.13 * k];
      const h =
        exact(px, pz) * 0.6 +
        exact(px * 2.7 + 0.2, pz * 2.7 + 0.2) * 0.27 +
        soft(px * 7.3 + 0.6, pz * 7.3 + 0.6) * 0.13 +
        (softer(px * 31, pz * 31) - 0.5) * 0.05;
      out[i * 4 + k] = k
        ? mix(-0.05 - 0.032 * k + 0.025 * north * (2 - Math.min(k, 2)), 0.085 - 0.04 * k, east) +
          (h - 0.5) * (0.05 + 0.03 * east)
        : mix(-0.055 + (h - 0.5) * 0.018 + (0.043 + (h - 0.48) * 0.03) * north, 0.11 + (h - 0.5) * 0.12, clamp(east));
    }
  }
  return out;
}

const FIELDS = 128;
/** The highest hill in each of some fields all the way round, from the heights above. */
export const summits = (heights: Float32Array) =>
  Array.from({ length: FIELDS }, (_, i) =>
    Math.max(...heights.subarray((i * heights.length) / FIELDS, ((i + 1) * heights.length) / FIELDS)),
  );

/** The highest hill between two directions, in turns. */
export function highest(tops: number[], from: number, to: number) {
  let top = -1;
  for (let i = Math.floor(from * FIELDS); i <= Math.floor(to * FIELDS); i++)
    top = Math.max(top, tops[((i % FIELDS) + FIELDS) % FIELDS]);
  return top;
}
