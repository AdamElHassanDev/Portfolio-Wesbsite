// The coast and the hills far away. The sky shader makes them (render/shaders/air.ts); these are the same four lines.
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

function ridge(angle: number, k: number, s: number) {
  const [x, y] = [angle * k + s, s * 0.37];
  return read(x, y) * 0.6 + read(x * 2.7 + 0.2, y * 2.7 + 0.2) * 0.27 + read(x * 7.3 + 0.6, y * 7.3 + 0.6) * 0.13;
}

/** How high the top of one line of hills stands in a direction, 0 being the farthest line. */
function top(angle: number, line: number) {
  const north = smooth(-0.2, 1.1, Math.cos(angle + 1.05));
  const east = smooth(-0.15, 0.85, Math.cos(angle));
  const height = ridge(angle, 0.42 + 0.23 * line, 1.7 * line + 0.31);
  if (!line) return mix(-0.013 + (height - 0.52) * 0.055 * north, 0.11 + (height - 0.5) * 0.12, east);
  return mix(-0.045 - 0.035 * line, 0.085 - 0.04 * line, east) + (height - 0.5) * (0.05 + 0.03 * east);
}

/** Lines of hills as shapes on the sheet, the farthest first. */
export function hills(view: View): Flat[] {
  const { width, height } = view.sheet;
  return [0, 1, 2].flatMap((line): Flat[] => {
    const points: Point[] = [];
    for (let degrees = 0; degrees <= 360; degrees += 1.5) {
      const angle = degrees * RAD;
      // The pen does not follow every small bump.
      const up = [-2, -1, 0, 1, 2].reduce((sum, d) => sum + top(angle + d * RAD, line) / 5, 0);
      const flat = Math.sqrt(1 - up * up);
      const direction: Vec = [Math.cos(angle) * flat, up, Math.sin(angle) * flat];
      const spot = view.spot(direction.map((d, k) => view.eye[k] + d * 1e5));
      if (spot && spot[0] > -width * 0.2 && spot[0] < width * 1.2) points.push([spot[0], spot[1]]);
    }
    if (points.length < 2) return [];
    points.sort((a, b) => a[0] - b[0]);
    const shape: Point[] = [...points, [width * 1.2, height * 2], [-width * 0.2, height * 2]];
    return [{ shape, near: 1 / (9000 - line * 1000), strokes: [points], round: true, rank: 1 }];
  });
}
