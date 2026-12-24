// Builds shapes and, at the same time, the map of where each surface keeps its light.
//
// Every surface owns a small rectangle (a "chart") in one shared light texture. Large surfaces get many
// texels, small parts share a single one. The light itself is calculated beforehand by tools/bake.
import { add, cross, dot, len, mix, mul, norm, sub, type Vec } from './math.ts';

/** How finely a surface stores its light: a full map, a few texels, or one. */
export const LIGHT = { map: 0, few: 1, one: 2 } as const;

/** Gives the point and the normal for a place on a surface, both from 0 to 1. */
export type Surface = (u: number, v: number) => [Vec, Vec];

export interface Style {
  colour?: string | number[];
  material?: number;
  /** A number the shader reads, for example the lamp group of a lamp. */
  extra?: number;
  light?: number;
  density?: number;
  chart?: number;
  /** Moves the point where a small part measures its light, so it is not measured inside the part itself. */
  probe?: Vec;
  probeAt?: [Vec, Vec];
  lightAt?: Surface;
}

export interface Chart {
  width: number;
  height: number;
  at: Surface;
  x: number;
  y: number;
}

export interface SolidArrays {
  position: Float32Array<ArrayBuffer>;
  normal: Int8Array<ArrayBuffer>;
  colour: Uint8Array<ArrayBuffer>;
  light: Float32Array<ArrayBuffer>;
  index: Uint32Array<ArrayBuffer>;
}

/** A hole in a face, in metres along its two edges: from u, from v, to u, to v. */
export type Hole = [number, number, number, number];

const channels = (c: string | number[]) =>
  typeof c === 'string' ? [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)) : c;

export class Builder {
  readonly charts: Chart[] = [];
  width = 0;
  height = 0;
  /** Rows at the top of the light texture that hold the small charts and must be stored exactly. */
  exactRows = 0;

  private readonly position: number[] = [];
  private readonly normal: number[] = [];
  private readonly colour: number[] = [];
  private readonly material: number[] = [];
  private readonly extra: number[] = [];
  private readonly chart: number[] = [];
  private readonly index: number[] = [];
  private frame: { turn: (n: Vec) => Vec; origin: Vec } | null = null;
  private readonly density: number;

  constructor(texelsPerMetre: number) {
    this.density = texelsPerMetre;
  }

  /** Everything built inside `draw` is moved to `origin` and turned by `angle` around the upright axis. */
  within(origin: Vec, angle: number, draw: () => void) {
    const before = this.frame;
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    this.frame = { turn: (n) => [n[0] * c + n[2] * s, n[1], -n[0] * s + n[2] * c], origin };
    draw();
    this.frame = before;
  }

  /** width and height in texels; at(u, v) gives the point and normal that a texel stands for. */
  addChart(width: number, height: number, at: Surface) {
    const f = this.frame;
    const moved: Surface = f
      ? (u, v) => {
          const [p, n] = at(u, v);
          return [add(f.turn(p), f.origin), f.turn(n)];
        }
      : at;
    this.charts.push({ width, height, at: moved, x: 0, y: 0 });
    return this.charts.length - 1;
  }

  vertex(p: Vec, n: Vec, style: Style, chart: number, u: number, v: number) {
    const c = channels(style.colour ?? '#ffffff');
    if (this.frame) {
      p = add(this.frame.turn(p), this.frame.origin);
      n = this.frame.turn(n);
    }
    this.position.push(p[0], p[1], p[2]);
    this.normal.push(n[0], n[1], n[2]);
    this.colour.push(c[0], c[1], c[2]);
    this.material.push(style.material ?? 0);
    this.extra.push(style.extra ?? 0);
    this.chart.push(chart, u, v);
    return this.position.length / 3 - 1;
  }

  triangle(a: number, b: number, c: number) {
    this.index.push(a, b, c);
  }

  quad(a: number, b: number, c: number, d: number) {
    this.index.push(a, b, c, a, c, d);
  }

  /** One texel for a whole part. A zero normal tells the bake to gather light from every side. */
  single(point: Vec, normal: Vec = [0, 0, 0]) {
    return this.addChart(1, 1, () => [point, normal]);
  }

  /** A flat rectangle from a corner and two edges, facing u × v, with optional holes. */
  face(origin: Vec, u: Vec, v: Vec, style: Style, holes: Hole[] = []) {
    const lu = len(u);
    const lv = len(v);
    const n = norm(cross(u, v));
    const chart = style.chart ?? this.faceChart(origin, u, v, n, style);
    const cuts = (length: number, a: 0 | 1, b: 2 | 3) =>
      [...new Set([0, length, ...holes.flatMap((h) => [h[a], h[b]])])].sort((x, y) => x - y);
    const us = cuts(lu, 0, 2);
    const vs = cuts(lv, 1, 3);
    for (let j = 0; j < vs.length - 1; j++)
      for (let i = 0; i < us.length - 1; i++) {
        const [a, b, c, d] = [us[i], us[i + 1], vs[j], vs[j + 1]];
        const x = (a + b) / 2;
        const y = (c + d) / 2;
        if (holes.some((h) => x > h[0] && x < h[2] && y > h[1] && y < h[3])) continue;
        const corner = (s: number, t: number) =>
          this.vertex(add(add(origin, mul(u, s / lu)), mul(v, t / lv)), n, style, chart, s / lu, t / lv);
        this.quad(corner(a, c), corner(b, c), corner(b, d), corner(a, d));
      }
  }

  /** A flat piece with any number of corners, cut out of the rectangle u × v. Corners are shares of its two edges, in order. */
  plate(origin: Vec, u: Vec, v: Vec, corners: [number, number][], style: Style) {
    const n = norm(cross(u, v));
    const chart = style.chart ?? this.faceChart(origin, u, v, n, style);
    const at = corners.map(([s, t]) => this.vertex(add(add(origin, mul(u, s)), mul(v, t)), n, style, chart, s, t));
    for (let i = 1; i < at.length - 1; i++) this.triangle(at[0], at[i], at[i + 1]);
  }

  private faceChart(origin: Vec, u: Vec, v: Vec, n: Vec, style: Style) {
    const at: Surface = (a, b) => [add(add(origin, mul(u, mix(0.015, 0.985, a))), mul(v, mix(0.015, 0.985, b))), n];
    const mode = style.light ?? LIGHT.map;
    if (mode === LIGHT.one) return this.addChart(1, 1, () => at(0.5, 0.5));
    if (mode === LIGHT.few) {
      const texels = (length: number) => (length > 2 ? 4 : length > 0.5 ? 2 : 1);
      return this.addChart(texels(len(u)), texels(len(v)), at);
    }
    const texels = (length: number) =>
      Math.min(250, Math.max(2, Math.ceil(length * this.density * (style.density ?? 1)) + 1));
    return this.addChart(texels(len(u)), texels(len(v)), at);
  }

  /** An upright box between two corners. `skip` leaves out faces nobody sees: any of x- x+ y- y+ z- z+. */
  box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, style: Style, skip = '') {
    const s: Style = { light: LIGHT.few, ...style };
    const [dx, dy, dz] = [x1 - x0, y1 - y0, z1 - z0];
    if (s.light === LIGHT.one && s.chart === undefined) {
      const away = style.probe ?? [0, dy / 2 + 0.04, 0];
      s.chart = this.single(add([(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], away));
    }
    if (!skip.includes('z+')) this.face([x0, y0, z1], [dx, 0, 0], [0, dy, 0], s);
    if (!skip.includes('z-')) this.face([x1, y0, z0], [-dx, 0, 0], [0, dy, 0], s);
    if (!skip.includes('x+')) this.face([x1, y0, z1], [0, 0, -dz], [0, dy, 0], s);
    if (!skip.includes('x-')) this.face([x0, y0, z0], [0, 0, dz], [0, dy, 0], s);
    if (!skip.includes('y+')) this.face([x0, y1, z1], [dx, 0, 0], [0, 0, -dz], s);
    if (!skip.includes('y-')) this.face([x0, y0, z0], [dx, 0, 0], [0, 0, dz], s);
  }

  /** A curved surface over a grid of columns × rows cells. `size` is its share of the light texture; without it, one texel. */
  surface(columns: number, rows: number, at: Surface, style: Style, size?: [number, number]) {
    const chart =
      style.chart ??
      (size ? this.addChart(size[0], size[1], style.lightAt ?? at) : this.single(...(style.probeAt ?? at(0.5, 0.5))));
    const first = this.position.length / 3;
    for (let j = 0; j <= rows; j++)
      for (let i = 0; i <= columns; i++) {
        const [p, n] = at(i / columns, j / rows);
        this.vertex(p, n, style, chart, i / columns, j / rows);
      }
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < columns; i++) {
        const a = first + j * (columns + 1) + i;
        this.quad(a, a + 1, a + columns + 2, a + columns + 1);
      }
  }

  /** A round bar or cable along a list of points. */
  tube(points: Vec[], radius: number, style: Style, sides = 5) {
    this.limb(
      points,
      points.map(() => radius),
      style,
      sides,
    );
  }

  /** The same with a radius for every point, for trunks and branches. */
  limb(points: Vec[], radii: number[], style: Style, sides = 5) {
    const half = points.length >> 1;
    const chart = style.chart ?? this.single(add(points[half], style.probe ?? [0, radii[half] + 0.03, 0]));
    let side: Vec = [0, 0, 0];
    const rings = points.map((p, i) => {
      const ahead = norm(sub(points[Math.min(i + 1, points.length - 1)], points[Math.max(i - 1, 0)]));
      // Every ring starts from the side of the ring before it, so the skin never twists in a bend.
      const before = i ? side : cross(ahead, Math.abs(ahead[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]);
      side = norm(sub(before, mul(ahead, dot(before, ahead))));
      const up = cross(side, ahead);
      return Array.from({ length: sides + 1 }, (_, k) => {
        const a = (k / sides) * Math.PI * 2;
        const n = add(mul(side, Math.cos(a)), mul(up, Math.sin(a)));
        return this.vertex(add(p, mul(n, radii[i])), n, style, chart, 0, 0);
      });
    });
    for (let i = 0; i < rings.length - 1; i++)
      for (let k = 0; k < sides; k++) this.quad(rings[i][k], rings[i][k + 1], rings[i + 1][k + 1], rings[i + 1][k]);
  }

  /** A square bar between two points, for steel frames and railings. */
  bar(a: Vec, b: Vec, thickness: number, style: Style) {
    const ahead = norm(sub(b, a));
    const side = norm(cross(ahead, Math.abs(ahead[1]) > 0.9 ? [0, 0, 1] : [0, 1, 0]));
    const up = cross(side, ahead);
    const t = thickness / 2;
    const s = { ...style, chart: style.chart ?? this.single(add(mul(add(a, b), 0.5), mul(side, t + 0.04))) };
    const sides = [side, up, mul(side, -1), mul(up, -1)];
    sides.forEach((x, i) => {
      const y = sides[(i + 1) % 4];
      this.face(add(add(a, mul(x, t)), mul(y, -t)), mul(y, thickness), sub(b, a), s);
    });
  }

  /** A turned shape around an upright axis; profile is a list of [radius, height]. */
  turned(centre: Vec, profile: [number, number][], sides: number, style: Style, size?: [number, number]) {
    const rows = profile.length - 1;
    const at: Surface = (u, v) => {
      const a = -u * Math.PI * 2;
      const k = Math.min(v * rows, rows - 1e-6);
      const i = Math.floor(k);
      const [r0, y0] = profile[i];
      const [r1, y1] = profile[i + 1];
      const r = mix(r0, r1, k - i);
      const slope = norm([y1 - y0, -(r1 - r0), 0]);
      return [
        [centre[0] + Math.cos(a) * r, centre[1] + mix(y0, y1, k - i), centre[2] + Math.sin(a) * r],
        norm([Math.cos(a) * slope[0], slope[1], Math.sin(a) * slope[0]]),
      ];
    };
    this.surface(sides, rows, at, style, size);
  }

  /** Places every chart in the light texture: small ones in rows that are stored exactly, large ones in the part that is compressed. */
  pack(width: number) {
    const order = [...this.charts].sort((a, b) => b.height - a.height || b.width - a.width);
    const place = (list: Chart[], gap: number, top: number) => {
      let [x, y, shelf] = [0, top, 0];
      for (const c of list) {
        if (x + c.width + gap > width) [x, y, shelf] = [0, y + shelf + gap, 0];
        [c.x, c.y] = [x, y];
        x += c.width + gap;
        shelf = Math.max(shelf, c.height);
      }
      return y + shelf + gap;
    };
    const small = (c: Chart) => c.width * c.height <= 16;
    this.exactRows = Math.ceil(place(order.filter(small), 0, 0) / 4) * 4;
    this.width = width;
    this.height = place(
      order.filter((c) => !small(c)),
      2,
      this.exactRows,
    );
    return this;
  }

  /** Light positions point at texel centres, so neighbours never bleed into each other. */
  lightPosition(chart: number, u: number, v: number): [number, number] {
    const c = this.charts[chart];
    return [c.x + 0.5 + u * (c.width - 1), c.y + 0.5 + v * (c.height - 1)];
  }

  /** The finished arrays for the graphics card. */
  arrays(): SolidArrays {
    const count = this.position.length / 3;
    const light = new Float32Array(count * 2);
    const normal = new Int8Array(count * 4);
    const colour = new Uint8Array(count * 4);
    for (let i = 0; i < count; i++) {
      light.set(this.lightPosition(this.chart[i * 3], this.chart[i * 3 + 1], this.chart[i * 3 + 2]), i * 2);
      for (let k = 0; k < 3; k++) {
        normal[i * 4 + k] = Math.round(this.normal[i * 3 + k] * 127);
        colour[i * 4 + k] = this.colour[i * 3 + k];
      }
      normal[i * 4 + 3] = this.material[i];
      colour[i * 4 + 3] = this.extra[i];
    }
    return { position: new Float32Array(this.position), normal, colour, light, index: new Uint32Array(this.index) };
  }
}
