// The sea and the hills far away. The sky shader makes them (render/shaders/air.ts); `ridge` and `crest` say the same here.
import { RAD, mix, smooth, type Vec } from '../../src/world/math.ts';
import { noisePicture } from '../../src/world/render/pictures.ts';
import type { Point } from './model.ts';
import type { Flat } from './paper.ts';
import type { View } from './view.ts';

const noise = noisePicture();

/** Reads the noise picture as the graphics card does: between the dots, and starting again at its edges. */
function read(x: number, y: number) {
  const { data, width, height } = noise;
  const at = (i: number, j: number) => {
    const [column, row] = [((i % width) + width) % width, ((j % height) + height) % height];
    return data[(row * width + column) * 4] / 255;
  };
  const [u, v] = [x * width - 0.5, y * height - 0.5];
  const [i, j] = [Math.floor(u), Math.floor(v)];
  return mix(mix(at(i, j), at(i + 1, j), u - i), mix(at(i, j + 1), at(i + 1, j + 1), u - i), v - j);
}

function ridge([x, z]: Point, k: number) {
  const [u, v] = [x * (0.62 + 0.34 * k) + 0.31 + 1.7 * k, z * (0.62 + 0.34 * k) + 0.13 * k];
  return read(u, v) * 0.6 + read(u * 2.7 + 0.2, v * 2.7 + 0.2) * 0.27 + read(u * 7.3 + 0.6, v * 7.3 + 0.6) * 0.13;
}

/** How high the top of a row of hills stands in a direction, 0 being the farthest row. */
function crest(side: Point, k: number) {
  const north = smooth(0.8, 0.97, side[0] * 0.4976 - side[1] * 0.8674);
  const east = smooth(-0.15, 0.85, side[0]);
  const h = ridge(side, k);
  if (!k) return mix(-0.055 + (h - 0.5) * 0.018 + (0.043 + (h - 0.48) * 0.03) * north, 0.11 + (h - 0.5) * 0.12, east);
  const plain = -0.05 - 0.032 * k + 0.025 * north * (2 - Math.min(k, 2));
  return mix(plain, 0.085 - 0.04 * k, east) + (h - 0.5) * (0.05 + 0.03 * east);
}

/** Where the sea ends. */
const SEA = -0.012;
const ROWS = 4;
/** Degrees between two points of a line, and how many of them to each side the pen looks at: it ignores every small bump. */
const [STEP, CALM] = [1.5, 2];

/** The sea and the rows of hills as shapes on the sheet, the farthest first. */
export function hills(view: View): Flat[] {
  const rows = Array.from({ length: ROWS }, (_, k) => (angle: number) => {
    let [sum, all] = [0, 0];
    for (let i = -CALM; i <= CALM; i++) {
      const [share, a] = [CALM + 1 - Math.abs(i), angle + i * STEP * RAD];
      sum += crest([Math.cos(a), Math.sin(a)], k) * share;
      all += share;
    }
    return sum / all;
  });
  return [() => SEA, ...rows].flatMap((top, i) => row(view, top, 1 / (9000 - i * 1000)));
}

function row(view: View, top: (angle: number) => number, near: number): Flat[] {
  const { width, height } = view.sheet;
  const points: Point[] = [];
  for (let degrees = 0; degrees <= 360; degrees += STEP) {
    const angle = degrees * RAD;
    const up = top(angle);
    const flat = Math.sqrt(1 - up * up);
    const direction: Vec = [Math.cos(angle) * flat, up, Math.sin(angle) * flat];
    const spot = view.spot(direction.map((d, k) => view.eye[k] + d * 1e5));
    if (spot && spot[0] > -width * 0.2 && spot[0] < width * 1.2) points.push([spot[0], spot[1]]);
  }
  if (points.length < 2) return [];
  points.sort((a, b) => a[0] - b[0]);
  const shape: Point[] = [...points, [width * 1.2, height * 2], [-width * 0.2, height * 2]];
  return [{ shape, near, strokes: [points], round: true, loose: 2, rank: 1 }];
}
