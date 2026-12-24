// Collects simple shapes in one mesh, for the parts of the scene that are only built when a chapter needs them.
import { TAU, add, cross, mul, norm, sub, type Vec } from '../math.ts';

export interface Shape {
  position: Float32Array<ArrayBuffer>;
  /** Direction of the surface, then its kind. */
  normal: Int8Array<ArrayBuffer>;
  /** Red, green, blue, then one more number whose meaning depends on the kind. */
  colour: Uint8Array<ArrayBuffer>;
  index: Uint32Array<ArrayBuffer>;
}

export interface Paint {
  /** What the shader does with the surface. From 0 to 127. */
  kind: number;
  /** As in CSS: #rrggbb. */
  colour: string;
  /** Meaning depends on the kind; 1 if nothing is said. */
  extra?: number;
}

type Face = 'front' | 'back' | 'left' | 'right' | 'top' | 'bottom';

export class Shapes {
  private readonly position: number[] = [];
  private readonly normal: number[] = [];
  private readonly colour: number[] = [];
  private readonly index: number[] = [];

  /** A flat outline without dents. Seen from the front, its corners run against the clock. */
  polygon(corners: Vec[], paint: Paint, normals?: Vec[]) {
    const { position, normal, colour, index } = this;
    const first = position.length / 3;
    const flat = normals ? [] : norm(cross(sub(corners[1], corners[0]), sub(corners[2], corners[0])));
    const value = Number.parseInt(paint.colour.slice(1), 16);
    const extra = Math.round((paint.extra ?? 1) * 255);
    // Thousands of corners at once: written out, because this runs while somebody waits for a picture.
    for (let i = 0; i < corners.length; i++) {
      const [p, n] = [corners[i], normals ? normals[i] : flat];
      position.push(p[0], p[1], p[2]);
      normal.push(Math.round(n[0] * 127), Math.round(n[1] * 127), Math.round(n[2] * 127), paint.kind);
      colour.push(value >> 16, (value >> 8) & 255, value & 255, extra);
      if (i > 1) index.push(first, first + i - 1, first + i);
    }
  }

  /** The corner `o` and the two edges that start there. */
  quad(o: Vec, u: Vec, v: Vec, paint: Paint) {
    this.polygon([o, add(o, u), add(add(o, u), v), add(o, v)], paint);
  }

  box([x0, y0, z0]: Vec, [x1, y1, z1]: Vec, paint: Paint, faces: Face[] = ['front', 'left', 'right', 'top']) {
    const [x, y, z] = [x1 - x0, y1 - y0, z1 - z0];
    for (const face of faces)
      if (face === 'front') this.quad([x0, y0, z1], [x, 0, 0], [0, y, 0], paint);
      else if (face === 'back') this.quad([x1, y0, z0], [-x, 0, 0], [0, y, 0], paint);
      else if (face === 'left') this.quad([x0, y0, z0], [0, 0, z], [0, y, 0], paint);
      else if (face === 'right') this.quad([x1, y0, z1], [0, 0, -z], [0, y, 0], paint);
      else if (face === 'top') this.quad([x0, y1, z1], [x, 0, 0], [0, 0, -z], paint);
      else this.quad([x0, y0, z0], [x, 0, 0], [0, 0, z], paint);
  }

  /** A round body from one point to another, closed at the end. */
  tube(from: Vec, to: Vec, radius: number, sides: number, paint: Paint) {
    const along = norm(sub(to, from));
    const side = norm(cross(along, Math.abs(along[1]) > 0.9 ? [0, 0, 1] : [0, 1, 0]));
    const over = cross(side, along);
    const ring = Array.from({ length: sides + 1 }, (_, i) => {
      const a = (i / sides) * TAU;
      return add(mul(side, Math.cos(a)), mul(over, Math.sin(a)));
    });
    for (let i = 0; i < sides; i++) {
      const [a, b] = [ring[i + 1], ring[i]];
      const [ra, rb] = [mul(a, radius), mul(b, radius)];
      this.polygon([add(from, ra), add(from, rb), add(to, rb), add(to, ra)], paint, [a, b, b, a]);
    }
    this.polygon(
      ring
        .slice(1)
        .reverse()
        .map((r) => add(to, mul(r, radius))),
      paint,
    );
  }

  /** An outline in the plane of x and y, drawn out along z. */
  slab(outline: [x: number, y: number][], z0: number, z1: number, paint: (edge: number) => Paint) {
    outline.forEach(([x, y], i) => {
      const [nx, ny] = outline[(i + 1) % outline.length];
      this.polygon(
        [
          [x, y, z1],
          [x, y, z0],
          [nx, ny, z0],
          [nx, ny, z1],
        ],
        paint(i),
      );
    });
    this.polygon(
      outline.map(([x, y]) => [x, y, z1]),
      paint(-1),
    );
  }

  finish(): Shape {
    return {
      position: new Float32Array(this.position),
      normal: new Int8Array(this.normal),
      colour: new Uint8Array(this.colour),
      index: new Uint32Array(this.index),
    };
  }
}
