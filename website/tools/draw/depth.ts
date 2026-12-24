// A fine picture of which surface is seen at every place of the sheet. It decides which lines are hidden.
import type { Vec } from '../../src/world/math.ts';
import { normalOf } from './edges.ts';
import type { Point } from './model.ts';
import type { Sheet, Spot, View } from './view.ts';

/** Small squares along one unit of the drawing. */
const FINE = 2;

export class DepthPicture {
  readonly width: number;
  readonly height: number;
  private readonly columns: number;
  private readonly rows: number;
  private readonly surface: Int32Array;
  private readonly nearest: Float32Array;
  /** Nearness is a flat function of the place on the sheet: near = a · x + b · y + c. */
  private readonly planes: number[] = [];
  private readonly normals: Vec[] = [];
  private readonly owners: number[] = [];

  constructor({ width, height }: Sheet) {
    this.width = width;
    this.height = height;
    this.columns = Math.ceil(width * FINE);
    this.rows = Math.ceil(height * FINE);
    this.surface = new Int32Array(this.columns * this.rows).fill(-1);
    this.nearest = new Float32Array(this.columns * this.rows);
  }

  /** Adds a flat face of the scene. `owner` is the number of the shape it belongs to. */
  add(view: View, corners: Vec[], owner: number) {
    const spots = view.polygon(corners);
    const plane = flat(spots);
    if (!plane) return;
    this.planes.push(...plane);
    this.owners.push(owner);
    this.fill(spots, this.normals.push(normalOf(corners)) - 1);
  }

  /** Adds a shape that was drawn directly on the sheet, for example the crown of a tree. */
  addFlat(corners: Point[], near: number) {
    this.planes.push(0, 0, near);
    this.owners.push(-1);
    this.fill(corners, this.normals.push([0, 0, 0]) - 1);
  }

  /** Fills a polygon row by row, wherever nothing nearer is there already. */
  private fill(corners: readonly (readonly number[])[], id: number) {
    const [a, b, c] = [this.planes[id * 3], this.planes[id * 3 + 1], this.planes[id * 3 + 2]];
    const ys = corners.map((p) => p[1] * FINE);
    const top = Math.max(0, Math.ceil(Math.min(...ys) - 0.5));
    const bottom = Math.min(this.rows - 1, Math.floor(Math.max(...ys) - 0.5));
    for (let row = top; row <= bottom; row++) {
      const y = row + 0.5;
      const cuts: number[] = [];
      corners.forEach((p, i) => {
        const q = corners[(i + 1) % corners.length];
        const [y0, y1] = [ys[i], ys[(i + 1) % corners.length]];
        if (y0 <= y !== y1 <= y) cuts.push(FINE * (p[0] + ((q[0] - p[0]) * (y - y0)) / (y1 - y0)));
      });
      cuts.sort((m, n) => m - n);
      for (let k = 0; k + 1 < cuts.length; k += 2) {
        const from = Math.max(0, Math.ceil(cuts[k] - 0.5));
        const to = Math.min(this.columns - 1, Math.floor(cuts[k + 1] - 0.5));
        for (let column = from, i = row * this.columns + from; column <= to; column++, i++) {
          const near = (a * (column + 0.5) + b * y) / FINE + c;
          if (near <= this.nearest[i]) continue;
          this.nearest[i] = near;
          this.surface[i] = id;
        }
      }
    }
  }

  /** The number of the surface seen at a place, or -1 for the sky. */
  at(x: number, y: number) {
    const [column, row] = [Math.floor(x * FINE), Math.floor(y * FINE)];
    if (column < 0 || row < 0 || column >= this.columns || row >= this.rows) return -1;
    return this.surface[row * this.columns + column];
  }

  /** Distance of a surface at a place, even a little beside its edge. The sky is endlessly far. */
  distance(id: number, x: number, y: number) {
    if (id < 0) return Infinity;
    const near = this.planes[id * 3] * x + this.planes[id * 3 + 1] * y + this.planes[id * 3 + 2];
    return near > 0 ? 1 / near : Infinity;
  }

  normal(id: number) {
    return this.normals[id];
  }

  owner(id: number) {
    return id < 0 ? -1 : this.owners[id];
  }
}

/** How nearness changes over a flat shape, taken from its three corners that lie farthest apart. */
function flat(spots: Spot[]): [number, number, number] | null {
  let best = { area: 1e-9, plane: null as [number, number, number] | null };
  const [p] = spots;
  for (let i = 2; i < spots.length; i++) {
    const [q, r] = [spots[i - 1], spots[i]];
    const [x1, y1, n1] = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
    const [x2, y2, n2] = [r[0] - p[0], r[1] - p[1], r[2] - p[2]];
    const area = x1 * y2 - x2 * y1;
    if (Math.abs(area) <= best.area) continue;
    const a = (n1 * y2 - n2 * y1) / area;
    const b = (n2 * x1 - n1 * x2) / area;
    best = { area: Math.abs(area), plane: [a, b, p[2] - a * p[0] - b * p[1]] };
  }
  return best.plane;
}
