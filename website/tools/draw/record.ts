// Remembers every shape as it was asked for. A cable can then be drawn as one line, not as the edges of a thin tube.
import { Builder, type Hole, type Style, type Surface } from '../../src/world/builder.ts';
import { add, dot, len, mul, sub, type Vec } from '../../src/world/math.ts';

export interface Shape {
  /** 'loose' shapes were put together from single triangles. */
  kind: 'box' | 'face' | 'bar' | 'tube' | 'disc' | 'turned' | 'surface' | 'loose';
  /** The part of the scene it belongs to, for example 'terrace'. */
  part: string;
  /** The scene builds some things in one place and then moves them, a chair or a house. Their shapes share a number. */
  thing?: number;
  style: Style;
  /** Three numbers of points for each triangle. */
  triangles: number[];
  /** The middle line of long thin shapes, and their thickness. */
  path?: Vec[];
  thick?: number;
  /** A corner of a box and its three edges, the shortest first. */
  box?: { corner: Vec; edges: Vec[] };
  /** The corners of a wall that has openings. */
  wall?: Vec[];
  /** Foot, radius and height of its rings, and the number of its sides, if it is turned around an upright axis. */
  turned?: { centre: Vec; profile: [number, number][]; sides: number };
  /** Bends under this angle, in degrees, only make the shape look round. */
  crease: number;
}

type Known = Omit<Shape, 'part' | 'thing' | 'triangles'>;

export class Recorder extends Builder {
  readonly shapes: Shape[] = [];
  part = '';
  private open: Shape | null = null;
  private loose: Shape | null = null;
  private last: Style = {};
  private moved = (p: Vec) => p;
  private things = 0;
  private thing: number | undefined;
  /** The number of the next corner. */
  private next = 0;

  /** All corner points in the scene, by number. */
  points(): Vec[] {
    const { position } = this.arrays();
    return Array.from({ length: position.length / 3 }, (_, i) => [...position.subarray(i * 3, i * 3 + 3)]);
  }

  override within(origin: Vec, angle: number, draw: () => void) {
    const before = this.moved;
    const [c, s] = [Math.cos(angle), Math.sin(angle)];
    this.moved = (p) => add([p[0] * c + p[2] * s, p[1], -p[0] * s + p[2] * c], origin);
    this.thing = this.things++;
    super.within(origin, angle, draw);
    this.moved = before;
    this.thing = undefined;
  }

  /** The mirror image of every shape is a shape of its own. */
  override twice(draw: () => void) {
    const [first, start] = [this.shapes.length, this.next];
    super.twice(() => {
      draw();
      // From here on the builder copies one triangle after the other, without saying to which shape it belongs.
      this.open = this.blank({ kind: 'loose', style: {}, crease: 0 });
    });
    this.open = this.loose = null;

    const middle = this.moved([0, 0, 0]);
    const across = sub(this.moved([0, 0, 1]), middle);
    const mirrored = (p: Vec) => sub(p, mul(across, 2 * dot(sub(p, middle), across)));
    const corners = this.next - start;
    this.next += corners;
    // In a mirror a triangle turns the other way round.
    const swapped = [0, 1, -1];
    for (const shape of this.shapes.slice(first))
      this.shapes.push({
        ...shape,
        path: shape.path?.map(mirrored),
        box: undefined,
        turned: shape.turned && { ...shape.turned, centre: mirrored(shape.turned.centre) },
        triangles: shape.triangles.map((_, i, all) => all[i + swapped[i % 3]] + corners),
      });
  }

  private blank = (known: Known): Shape => ({ ...known, part: this.part, thing: this.thing, triangles: [] });

  /** Shapes are made of simpler ones; only the one that was asked for is remembered. */
  private remember(known: Known, build: () => void) {
    if (this.open) return build();
    this.loose = null;
    this.open = this.blank(known);
    this.shapes.push(this.open);
    build();
    this.open = null;
  }

  private get current() {
    if (this.open) return this.open;
    if (!this.loose) {
      this.loose = this.blank({ kind: 'loose', style: this.last, crease: 25 });
      this.shapes.push(this.loose);
    }
    return this.loose;
  }

  override vertex(p: Vec, n: Vec, style: Style, chart: number, u: number, v: number) {
    if (!this.open && style.colour !== this.last.colour) this.loose = null;
    this.last = style;
    const corner = super.vertex(p, n, style, chart, u, v);
    this.next = corner + 1;
    return corner;
  }

  override triangle(a: number, b: number, c: number) {
    this.current.triangles.push(a, b, c);
    super.triangle(a, b, c);
  }

  override box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, style: Style, skip = '') {
    const edges: Vec[] = [
      [x1 - x0, 0, 0],
      [0, y1 - y0, 0],
      [0, 0, z1 - z0],
    ];
    this.remember(this.boxed([x0, y0, z0], edges, style), () => super.box(x0, y0, z0, x1, y1, z1, style, skip));
  }

  override block(corner: Vec, u: Vec, v: Vec, w: Vec, style: Style) {
    this.remember(this.boxed(corner, [u, v, w], style), () => super.block(corner, u, v, w, style));
  }

  private boxed(corner: Vec, sides: Vec[], style: Style): Known {
    const [thin, thick, long] = [...sides].sort((a, b) => len(a) - len(b));
    const start = add(corner, mul(add(thin, thick), 0.5));
    const path = [start, add(start, long)].map((p) => this.moved(p));
    const from = this.moved(corner);
    const edges = [thin, thick, long].map((side) => sub(this.moved(add(corner, side)), from));
    return { kind: 'box', style, path, thick: len(thick), box: { corner: from, edges }, crease: 25 };
  }

  override face(origin: Vec, u: Vec, v: Vec, style: Style, holes: Hole[] = []) {
    const corners = [origin, add(origin, u), add(add(origin, u), v), add(origin, v)];
    const wall = holes.length ? corners.map((p) => this.moved(p)) : undefined;
    this.remember({ kind: 'face', style, wall, crease: 25 }, () => super.face(origin, u, v, style, holes));
  }

  override plate(origin: Vec, u: Vec, v: Vec, corners: [number, number][], style: Style) {
    this.remember({ kind: 'face', style, crease: 25 }, () => super.plate(origin, u, v, corners, style));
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

  override disc(centre: Vec, normal: Vec, radius: number, style: Style, sides = 14) {
    this.remember({ kind: 'disc', style, crease: 25 }, () => super.disc(centre, normal, radius, style, sides));
  }

  override drum(a: Vec, b: Vec, radius: number, style: Style, sides = 14) {
    const line = { path: [a, b].map((p) => this.moved(p)), thick: radius * 2, crease: 360 / sides + 5 };
    this.remember({ kind: 'disc', style, ...line }, () => super.drum(a, b, radius, style, sides));
  }

  override tube(points: Vec[], radius: number, style: Style, sides = 5) {
    const line = { path: points.map((p) => this.moved(p)), thick: radius * 2, crease: 360 / sides + 5 };
    this.remember({ kind: 'tube', style, ...line }, () => super.tube(points, radius, style, sides));
  }

  override limb(points: Vec[], radii: number[], style: Style, sides = 5) {
    const thick = (radii.reduce((sum, r) => sum + r, 0) / radii.length) * 2;
    const line = { path: points.map((p) => this.moved(p)), thick, crease: 360 / sides + 5 };
    this.remember({ kind: 'tube', style, ...line }, () => super.limb(points, radii, style, sides));
  }

  override bar(a: Vec, b: Vec, thickness: number, style: Style) {
    const line = { path: [a, b].map((p) => this.moved(p)), thick: thickness, crease: 25 };
    this.remember({ kind: 'bar', style, ...line }, () => super.bar(a, b, thickness, style));
  }
}
