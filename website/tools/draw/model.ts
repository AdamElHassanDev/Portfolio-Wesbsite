// What a drawing is made from: solid shapes, which hide what is behind them, and lines that lie in space.
import { TAU, add, mul, norm, cross, type Vec } from '../../src/world/math.ts';

export type Point = [x: number, y: number];
export type Weight = 'outline' | 'detail';

export interface Look {
  /** For the lines around the shape; those inside it are always fine. Without it, the depth behind a line decides. */
  weight?: Weight;
  /**
   * 0 is normal. Lower ones give way to others and are left out first. From 2 on nothing is left out for being small,
   * from 3 on not even for running close to another line.
   */
  rank?: number;
  /** Follows a round shape, so it is drawn as a curve. */
  round?: boolean;
  /** How far the curve may stray from the line, in pixels: hills and roads need no exact lines. */
  loose?: number;
  /** Lines inside the shape are only hinted at: the share that is drawn, in patches, while the rest stays open. */
  hint?: number;
  /** Lines of the same set belong together: when there is little room, all of them are drawn or none. */
  set?: string;
}

export interface Solid extends Look {
  /** Flat faces with any number of corners. */
  faces: Vec[][];
  /** Two faces that meet at more than this angle, in degrees, have a line between them. */
  crease?: number;
  /** A silent shape hides things and has no lines of its own. */
  silent?: boolean;
}

export interface Line extends Look {
  points: Vec[];
  /** The edge of a silent shape: it shows only where the picture changes beside it. */
  edge?: boolean;
}

export class Model {
  readonly solids: Solid[] = [];
  readonly lines: Line[] = [];
  private readonly usual: Look;

  /** `usual` is the look of everything that asks for nothing else. */
  constructor(usual: Look = {}) {
    this.usual = usual;
  }

  solid(faces: Vec[][], look: Omit<Solid, 'faces'> = {}) {
    this.solids.push({ faces, ...this.usual, ...look });
  }

  line(points: Vec[], look: Omit<Line, 'points'> = {}) {
    this.lines.push({ points, ...this.usual, ...look });
  }

  box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, look: Omit<Solid, 'faces'> = {}) {
    const p = (x: number, y: number, z: number): Vec => [x, y, z];
    this.solid(
      [
        [p(x0, y0, z1), p(x1, y0, z1), p(x1, y1, z1), p(x0, y1, z1)],
        [p(x1, y0, z0), p(x0, y0, z0), p(x0, y1, z0), p(x1, y1, z0)],
        [p(x1, y0, z1), p(x1, y0, z0), p(x1, y1, z0), p(x1, y1, z1)],
        [p(x0, y0, z0), p(x0, y0, z1), p(x0, y1, z1), p(x0, y1, z0)],
        [p(x0, y1, z1), p(x1, y1, z1), p(x1, y1, z0), p(x0, y1, z0)],
        [p(x0, y0, z0), p(x1, y0, z0), p(x1, y0, z1), p(x0, y0, z1)],
      ],
      look,
    );
  }

  /** A flat outline facing south that is given a thickness from z0 to z1. */
  plate(outline: Point[], z0: number, z1: number, look: Omit<Solid, 'faces'> = {}) {
    const at = (z: number) => outline.map(([x, y]): Vec => [x, y, z]);
    const [back, front] = [at(z0), at(z1)];
    const sides = outline.map((_, i) => {
      const k = (i + 1) % outline.length;
      return [back[i], back[k], front[k], front[i]];
    });
    this.solid([front, [...back].reverse(), ...sides], { crease: 40, ...look });
  }

  /** A turned shape around an upright axis; the profile is a list of radius and height. */
  turned([x, y, z]: Vec, profile: Point[], look: Omit<Solid, 'faces'> = {}, sides = 28) {
    const ring = ([r, h]: Point) =>
      Array.from({ length: sides }, (_, i): Vec => {
        const a = (i / sides) * TAU;
        return [x + Math.cos(a) * r, y + h, z + Math.sin(a) * r];
      });
    const rings = profile.map(ring);
    const faces: Vec[][] = [rings[0], [...rings[rings.length - 1]].reverse()];
    for (let j = 1; j < rings.length; j++)
      for (let i = 0; i < sides; i++) {
        const k = (i + 1) % sides;
        faces.push([rings[j - 1][k], rings[j - 1][i], rings[j][i], rings[j][k]]);
      }
    this.solid(faces, { crease: 35, round: true, ...look });
  }

  /** A square bar between two points. */
  bar(a: Vec, b: Vec, thick: number, look: Omit<Solid, 'faces'> = {}) {
    const ahead = norm(b.map((v, k) => v - a[k]));
    const side = mul(norm(cross(ahead, Math.abs(ahead[1]) > 0.9 ? [0, 0, 1] : [0, 1, 0])), thick / 2);
    const up = mul(norm(cross(side, ahead)), thick / 2);
    const ring = (p: Vec) => [
      add(add(p, side), up),
      add(add(p, side), mul(up, -1)),
      add(add(p, mul(side, -1)), mul(up, -1)),
      add(add(p, mul(side, -1)), up),
    ];
    const [p, q] = [ring(a), ring(b)];
    this.solid([p, [...q].reverse(), ...p.map((_, i) => [p[i], q[i], q[(i + 1) % 4], p[(i + 1) % 4]])], look);
  }
}

/** The outline of a rectangle with round corners, from its lower left corner. */
export function rounded(x: number, y: number, width: number, height: number, radius: number, steps = 6): Point[] {
  const r = Math.min(radius, width / 2, height / 2);
  const corners: [number, number, number][] = [
    [x + width - r, y + r, -0.25],
    [x + width - r, y + height - r, 0],
    [x + r, y + height - r, 0.25],
    [x + r, y + r, 0.5],
  ];
  return corners.flatMap(([cx, cy, turn]) =>
    Array.from({ length: steps + 1 }, (_, i): Point => {
      const a = (turn + (i / steps) * 0.25) * TAU;
      return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
    }),
  );
}
