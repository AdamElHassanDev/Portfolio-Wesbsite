// The apartment block whose windows write words. Only its outside exists; the rooms are drawn by the shader.
import { mix, type Vec } from '../math.ts';

/** Width and height of one window with the wall around it, in metres. */
export const CELL = [2.5, 3];

export interface BlockShape {
  position: Float32Array<ArrayBuffer>;
  normal: Float32Array<ArrayBuffer>;
  cell: Float32Array<ArrayBuffer>;
  index: Uint32Array<ArrayBuffer>;
  size: [number, number];
}

/** What a surface is: the front with its windows, plain wall, or the edge of a floor. */
const FRONT = 0;
const WALL = 1;
const EDGE = 2;

/** Wide screens get a long block, tall screens a tower. The front stands at z = 0 and faces south. */
export function createBlock(columns: number, rows: number): BlockShape {
  const position: number[] = [];
  const normal: number[] = [];
  const cell: number[] = [];
  const index: number[] = [];
  const w = columns * CELL[0];
  const h = rows * CELL[1];

  const quad = (o: Vec, u: Vec, v: Vec, n: Vec, kind: number, cells = [1, 1]) => {
    const k = position.length / 3;
    for (const [a, b] of [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ]) {
      position.push(o[0] + u[0] * a + v[0] * b, o[1] + u[1] * a + v[1] * b, o[2] + u[2] * a + v[2] * b);
      normal.push(...n);
      cell.push(cells[0] * a, cells[1] * b, kind);
    }
    index.push(k, k + 1, k + 2, k, k + 2, k + 3);
  };
  const box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, kind = WALL) => {
    const [dx, dy, dz] = [x1 - x0, y1 - y0, z1 - z0];
    quad([x0, y0, z1], [dx, 0, 0], [0, dy, 0], [0, 0, 1], kind);
    quad([x1, y0, z1], [0, 0, -dz], [0, dy, 0], [1, 0, 0], kind);
    quad([x0, y0, z0], [0, 0, dz], [0, dy, 0], [-1, 0, 0], kind);
    quad([x0, y1, z1], [dx, 0, 0], [0, 0, -dz], [0, 1, 0], kind);
  };

  quad([-w / 2, 0, 0], [w, 0, 0], [0, h, 0], [0, 0, 1], FRONT, [columns, rows]);
  const [side, deep, top] = [1.6, 15, h + 1.4];
  box(-w / 2 - side, -24, -deep, -w / 2, top, 0.25);
  box(w / 2, -24, -deep, w / 2 + side, top, 0.25);
  box(-w / 2, h, -deep, w / 2, top, 0.25);
  box(-w / 2, -24, -deep, w / 2, 0, 0.1);
  for (let r = 0; r <= rows; r++) box(-w / 2, r * CELL[1] - 0.13, -0.2, w / 2, r * CELL[1] + 0.13, 0.42, EDGE);

  // On the roof: two stair rooms, water tanks and antennas.
  for (const x of [-0.31, 0.24]) box(x * w - 3.5, top, -deep + 2, x * w + 3.5, top + 3.4, -deep + 8);
  for (let i = 0; i < 9; i++) {
    const x = mix(-w * 0.42, w * 0.42, i / 8) + Math.sin(i * 7) * 2;
    box(x - 0.9, top, -5, x + 0.9, top + 1.7 + (i % 3) * 0.3, -3.4);
    if (i % 3 === 1) box(x + 2.4, top, -4.3, x + 2.5, top + 4.6, -4.2);
  }
  return {
    position: new Float32Array(position),
    normal: new Float32Array(normal),
    cell: new Float32Array(cell),
    index: new Uint32Array(index),
    size: [w, h],
  };
}
