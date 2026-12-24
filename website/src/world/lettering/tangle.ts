// The mess before the work: how each cable was thrown over old nails in the wall, with its slack left hanging in loops.
import { TAU, clamp, len, mix, sub, type Random, type Vec } from '../math.ts';

/** A nail, how many loops of cable hang on it, how big they are, and how deep the cable sags on its way to the next nail. */
export type Hang = [z: number, y: number, loops: number, size: number, sag: number];

/** One line for each of the three cables: from the roof to the board, or in Arabic from the board to the end of the word. */
export const MESS: Record<'roof' | 'board', Hang[][]> = {
  roof: [
    [
      [-5.2, 5.6, 0, 0, 1.3],
      [-3.5, 4.7, 2, 0.75, 2.6],
      [1.1, 5.2, 1, 0.45, 1.7],
      [4.7, 3.6, 2, 0.5, 1.9],
      [8, 3.3, 0, 0, 0.5],
    ],
    [
      [-3.9, 5, 1, 1, 0.8],
      [-1.5, 3.6, 2, 0.4, 1.9],
      [1.3, 5, 2, 0.65, 2.4],
      [5.1, 3.4, 1, 0.9, 0.9],
      [7.2, 2.6, 2, 0.35, 0.4],
    ],
    [
      [-6.3, 4.4, 1, 0.6, 1],
      [-3.3, 4.4, 0, 0, 3],
      [0.2, 3.3, 3, 0.38, 1.1],
      [2.9, 4.3, 1, 1.1, 1],
      [4.4, 3.8, 0, 0, 2.2],
      [8.3, 2.9, 1, 0.5, 0.5],
    ],
  ],
  board: [
    [
      [7.6, 3.7, 1, 0.6, 0.8],
      [5.1, 3.6, 0, 0, 1.6],
      [2.2, 4.6, 1, 0.8, 1.2],
    ],
    [
      [6.4, 3.5, 2, 0.45, 1.4],
      [2.4, 4.9, 1, 0.5, 1.6],
    ],
    [
      [7.2, 3.3, 0, 0, 1.4],
      [4.4, 3.8, 1, 0.9, 0.8],
      [1.8, 4.3, 1, 0.4, 0.9],
    ],
  ],
};

/** The point of the cable that hangs on a nail. In front of it there may be a loop on the same nail. */
export interface Pin {
  node: number;
  loop: boolean;
}

/** The line through all nails. All loops and sags are `much` times as big as planned. */
function path(
  start: Vec,
  end: Vec,
  hangs: Hang[],
  much: number,
  wild: number[],
  onNail: (y: number, z: number, slot: number) => Vec,
) {
  const line = [start];
  const pins: { index: number; loop: boolean }[] = [];
  const drape = (to: Vec, sag: number) => {
    const from = line[line.length - 1];
    for (let i = 1; i <= 14; i++) {
      const t = i / 14;
      const deep = 4 * sag * much * t * (1 - t);
      line.push([mix(from[0], to[0], t) - deep * 0.06, mix(from[1], to[1], t) - deep, mix(from[2], to[2], t)]);
    }
  };
  let sag = 0.3;
  let k = 0;
  for (const [z, y, loops, size, next] of hangs) {
    drape(onNail(y, z, 0), sag);
    pins.push({ index: line.length - 1, loop: false });
    for (let l = 0; l < loops; l++, k++) {
      const round = size * much * (1 + 0.35 * wild[k]);
      const way = wild[k + 1] > -0.4 ? 1 : -1;
      const lean = 0.2 * wild[k + 2];
      for (let i = 1; i <= 18; i++) {
        const a = (i / 18) * TAU;
        const down = (1 - Math.cos(a)) * round;
        const [x] = onNail(y, z, l + i / 18);
        line.push([x, y - down * 1.15, z + way * Math.sin(a) * round * 0.8 + lean * down]);
      }
      pins.push({ index: line.length - 1, loop: true });
    }
    sag = next;
  }
  drape(end, sag);
  const used = [0];
  for (let i = 1; i < line.length; i++) used.push(used[i - 1] + len(sub(line[i], line[i - 1])));
  return { line, pins, used, long: used[used.length - 1] };
}

/** `count` + 1 points `step` metres apart from `start` to `end`. Loops and sags grow until the cable is used up. */
export function thrown(
  start: Vec,
  end: Vec,
  hangs: Hang[],
  count: number,
  step: number,
  onNail: (y: number, z: number, slot: number) => Vec,
  r: Random,
) {
  const wild = Array.from({ length: 16 }, () => r.between(-1, 1));
  let [low, high] = [0, 4];
  for (let i = 0; i < 20; i++) {
    const much = (low + high) / 2;
    if (path(start, end, hangs, much, wild, onNail).long > count * step) high = much;
    else low = much;
  }
  const { line, pins, used, long } = path(start, end, hangs, low, wild, onNail);
  let j = 0;
  const nodes = Array.from({ length: count + 1 }, (_, i): Vec => {
    const d = (i / count) * long;
    while (j < used.length - 2 && used[j + 1] < d) j++;
    const k = clamp((d - used[j]) / (used[j + 1] - used[j]));
    return [0, 1, 2].map((c) => mix(line[j][c], line[j + 1][c], k));
  });
  return {
    nodes,
    pins: pins.map(({ index, loop }): Pin => ({ node: Math.round((used[index] / long) * count), loop })),
  };
}
