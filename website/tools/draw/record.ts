// Remembers every shape as it was asked for. A cable can then be drawn as one line, not as the edges of a thin tube.
import { Builder, type Hole, type Style, type Surface } from '../../src/world/builder.ts';
import { add, type Vec } from '../../src/world/math.ts';

export interface Shape {
  /** 'loose' shapes were put together from single triangles. */
  kind: 'box' | 'face' | 'bar' | 'tube' | 'turned' | 'surface' | 'loose';
  /** The part of the scene it belongs to, for example 'terrace'. */
  part: string;
  /** The scene places it together with others as one thing, for example as a chair. */
  placed: boolean;
  style: Style;
  /** Three numbers of points for each triangle. */
  triangles: number[];
  /** The middle line of long thin shapes, and their thickness. */
  path?: Vec[];
  thick?: number;
  /** The corners of a wall that has openings. */
  wall?: Vec[];
  /** Foot, radius and height of its rings, and the number of its sides, if it is turned around an upright axis. */
  turned?: { centre: Vec; profile: [number, number][]; sides: number };
  /** Bends under this angle, in degrees, only make the shape look round. */
  crease: number;
}

export class Recorder extends Builder {
  readonly shapes: Shape[] = [];
  part = '';
  private open: Shape | null = null;
  private loose: Shape | null = null;
  private last: Style = {};
  private moved = (p: Vec) => p;
  private placed = false;

  /** All corner points in the scene, by number. */
  points(): Vec[] {
    const { position } = this.arrays();
    return Array.from({ length: position.length / 3 }, (_, i) => [...position.subarray(i * 3, i * 3 + 3)]);
  }

  override within(origin: Vec, angle: number, draw: () => void) {
    const before = this.moved;
    const [c, s] = [Math.cos(angle), Math.sin(angle)];
    this.moved = (p) => add([p[0] * c + p[2] * s, p[1], -p[0] * s + p[2] * c], origin);
    this.placed = true;
    super.within(origin, angle, draw);
    this.moved = before;
    this.placed = false;
  }

  /** Shapes are made of simpler ones; only the one that was asked for is remembered. */
  private remember(shape: Omit<Shape, 'part' | 'placed' | 'triangles'>, build: () => void) {
    if (this.open) return build();
    this.loose = null;
    this.open = { ...shape, part: this.part, placed: this.placed, triangles: [] };
    this.shapes.push(this.open);
    build();
    this.open = null;
  }

  private get current() {
    if (this.open) return this.open;
    if (!this.loose) {
      this.loose = {
        kind: 'loose',
        part: this.part,
        placed: this.placed,
        style: this.last,
        triangles: [],
        crease: 25,
      };
      this.shapes.push(this.loose);
    }
    return this.loose;
  }

  override vertex(p: Vec, n: Vec, style: Style, chart: number, u: number, v: number) {
    if (!this.open && style.colour !== this.last.colour) this.loose = null;
    this.last = style;
    return super.vertex(p, n, style, chart, u, v);
  }

  override triangle(a: number, b: number, c: number) {
    this.current.triangles.push(a, b, c);
    super.triangle(a, b, c);
  }

  override quad(a: number, b: number, c: number, d: number) {
    this.current.triangles.push(a, b, c, a, c, d);
    super.quad(a, b, c, d);
  }

  override box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, style: Style, skip = '') {
    const [a, b]: Vec[] = [
      [x0, y0, z0],
      [x1, y1, z1],
    ];
    const size = b.map((v, k) => v - a[k]);
    const longest = size.indexOf(Math.max(...size));
    const middle = a.map((v, k) => (v + b[k]) / 2);
    const path = [a, b].map((end) => this.moved(middle.map((v, k) => (k === longest ? end[k] : v))));
    const thick = [...size].sort((p, q) => p - q)[1];
    this.remember({ kind: 'box', style, path, thick, crease: 25 }, () =>
      super.box(x0, y0, z0, x1, y1, z1, style, skip),
    );
  }

  override face(origin: Vec, u: Vec, v: Vec, style: Style, holes: Hole[] = []) {
    const corners = [origin, add(origin, u), add(add(origin, u), v), add(origin, v)];
    const wall = holes.length ? corners.map((p) => this.moved(p)) : undefined;
    this.remember({ kind: 'face', style, wall, crease: 25 }, () => super.face(origin, u, v, style, holes));
  }

  override surface(columns: number, rows: number, at: Surface, style: Style, size?: [number, number]) {
    this.remember({ kind: 'surface', style, crease: 60 }, () => super.surface(columns, rows, at, style, size));
  }

  override turned(centre: Vec, profile: [number, number][], sides: number, style: Style, size?: [number, number]) {
    const turned = { centre: this.moved(centre), profile, sides };
    this.remember({ kind: 'turned', style, turned, crease: Math.max(35, 360 / sides + 5) }, () =>
      super.turned(centre, profile, sides, style, size),
    );
  }

  override tube(points: Vec[], radius: number, style: Style, sides = 5) {
    const line = { path: points.map((p) => this.moved(p)), thick: radius * 2, crease: 360 / sides + 5 };
    this.remember({ kind: 'tube', style, ...line }, () => super.tube(points, radius, style, sides));
  }

  override bar(a: Vec, b: Vec, thickness: number, style: Style) {
    const line = { path: [a, b].map((p) => this.moved(p)), thick: thickness, crease: 25 };
    this.remember({ kind: 'bar', style, ...line }, () => super.bar(a, b, thickness, style));
  }
}
