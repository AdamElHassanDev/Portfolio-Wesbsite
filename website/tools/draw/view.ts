// How things in space land on the sheet of paper.
import type { Matrix, Vec } from '../../src/world/math.ts';

/** A place on the sheet: x to the right, y down, and how near it is: 1 divided by its distance from the camera. */
export type Spot = [x: number, y: number, near: number];

/** Nothing closer than this is drawn, in metres. */
const CLOSEST = 0.4;

export interface Sheet {
  width: number;
  height: number;
  /** Units of the drawing that make one pixel at the size people usually see it. */
  pixel: number;
}

export class View {
  readonly sheet: Sheet;
  readonly eye: Vec;
  private readonly matrix: Matrix;

  constructor(matrix: Matrix, eye: Vec, sheet: Sheet) {
    this.matrix = matrix;
    this.eye = eye;
    this.sheet = sheet;
  }

  private flat(p: Vec): Vec {
    const m = this.matrix;
    const row = (i: number) => m[i] * p[0] + m[4 + i] * p[1] + m[8 + i] * p[2] + m[12 + i];
    return [row(0), row(1), row(3)];
  }

  private land([x, y, distance]: Vec): Spot {
    const { width, height } = this.sheet;
    return [((x / distance + 1) / 2) * width, ((1 - y / distance) / 2) * height, 1 / distance];
  }

  spot(p: Vec): Spot | null {
    const f = this.flat(p);
    return f[2] < CLOSEST ? null : this.land(f);
  }

  /** A flat shape without the part of it that lies behind the camera. */
  polygon(corners: Vec[]): Spot[] {
    const flat = corners.map((p) => this.flat(p));
    if (flat.every((p) => p[2] >= CLOSEST)) return flat.map((p) => this.land(p));
    const out: Spot[] = [];
    flat.forEach((a, i) => {
      const b = flat[(i + 1) % flat.length];
      if (a[2] >= CLOSEST) out.push(this.land(a));
      if (a[2] >= CLOSEST !== b[2] >= CLOSEST) out.push(this.land(crossing(a, b)));
    });
    return out;
  }

  segment(a: Vec, b: Vec): [Spot, Spot] | null {
    let [p, q] = [this.flat(a), this.flat(b)];
    if (p[2] < CLOSEST && q[2] < CLOSEST) return null;
    if (p[2] < CLOSEST) p = crossing(p, q);
    if (q[2] < CLOSEST) q = crossing(p, q);
    return [this.land(p), this.land(q)];
  }

  /** How large a shape looks on the sheet, from corner to corner. Parts outside the sheet do not count. */
  extent(points: Vec[]) {
    const { width, height } = this.sheet;
    let [left, right, top, bottom] = [Infinity, -Infinity, Infinity, -Infinity];
    for (const p of points) {
      const spot = this.spot(p);
      if (!spot) continue;
      const [x, y] = [Math.min(width, Math.max(0, spot[0])), Math.min(height, Math.max(0, spot[1]))];
      [left, right] = [Math.min(left, x), Math.max(right, x)];
      [top, bottom] = [Math.min(top, y), Math.max(bottom, y)];
    }
    return left > right ? 0 : Math.hypot(right - left, bottom - top);
  }

  /** How long one metre is on the sheet at a point of the scene. */
  scale(p: Vec) {
    const distance = Math.max(CLOSEST, this.flat(p)[2]);
    return (Math.hypot(this.matrix[1], this.matrix[5], this.matrix[9]) * this.sheet.height) / 2 / distance;
  }
}

function crossing(a: Vec, b: Vec): Vec {
  const t = (CLOSEST - a[2]) / (b[2] - a[2]);
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, CLOSEST];
}
