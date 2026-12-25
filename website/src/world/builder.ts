// Builds shapes and, at the same time, the map of where each surface keeps its light.
//
// Every surface owns a small rectangle (a "chart") in one shared light texture. Large surfaces get many
// texels, small parts share a single one. The light itself is calculated beforehand by tools/bake.
import { add, clamp, cross, dot, len, mix, mul, norm, sub, type Vec } from './math.ts';
import type { Shape } from './render/shapes.ts';

/** How finely a surface stores its light: a full map, a few texels, or one. */
export const LIGHT = { map: 0, few: 1, one: 2 } as const;

/** Gives the point and the normal for a place on a surface, both from 0 to 1. */
export type Surface = (u: number, v: number) => [Vec, Vec];

/** A surface that only knows its places. Where it looks follows from the places around, at an edge from those just inside it, so a tip has a direction too. */
export const curved =
  (place: (u: number, v: number) => Vec): Surface =>
  (u, v) => {
    const e = 1e-3;
    const [s, t] = [clamp(u, e, 1 - e), clamp(v, e, 1 - e)];
    const along = sub(place(s + e, t), place(s - e, t));
    const up = sub(place(s, t + e), place(s, t - e));
    return [place(u, v), norm(cross(along, up))];
  };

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

/** The set has 150,000 corners but only some dozens of written colours, so each is read once. */
const known = new Map<string, number[]>();
function channels(c: string | number[]) {
  if (typeof c !== 'string') return c;
  let found = known.get(c);
  if (!found) known.set(c, (found = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16))));
  return found;
}

/** There is room for so many corners at first. */
const ROOM = 1 << 18;

type Numbers = Float32Array<ArrayBuffer> | Int8Array<ArrayBuffer> | Uint8Array<ArrayBuffer> | Uint32Array<ArrayBuffer>;

/** The same numbers with twice the room. */
function doubled<A extends Numbers>(full: A): A {
  const wide = new (full.constructor as new (length: number) => A)(full.length * 2);
  wide.set(full);
  return wide;
}

/** The place itself if it lies inside the corners, or else the nearest one on their edge. `size` is the length of the two axes. */
function nearest([s, t]: [number, number], corners: [number, number][], [w, h]: [number, number]): [number, number] {
  let inside = false;
  let best: [number, number] = [s, t];
  let distance = Infinity;
  corners.forEach(([s1, t1], i) => {
    const [s0, t0] = corners.at(i - 1)!;
    if (t0 > t !== t1 > t && s < s0 + ((t - t0) / (t1 - t0)) * (s1 - s0)) inside = !inside;
    const [dx, dy] = [(s1 - s0) * w, (t1 - t0) * h];
    const k = Math.min(1, Math.max(0, ((s - s0) * w * dx + (t - t0) * h * dy) / (dx * dx + dy * dy)));
    const [x, y] = [mix(s0, s1, k), mix(t0, t1, k)];
    const d = Math.hypot((x - s) * w, (y - t) * h);
    if (d < distance) [best, distance] = [[x, y], d];
  });
  return inside ? [s, t] : best;
}

export class Builder {
  readonly charts: Chart[] = [];
  width = 0;
  height = 0;
  /** Rows at the top of the light texture that hold the small charts and must be stored exactly. */
  exactRows = 0;

  private corners = 0;
  private position = new Float32Array(ROOM * 3);
  /** The fourth number is the material. */
  private normal = new Int8Array(ROOM * 4);
  /** The fourth number is the extra one. */
  private colour = new Uint8Array(ROOM * 4);
  /** The chart and the place on it. */
  private place = new Float32Array(ROOM * 3);
  private indices = 0;
  private index = new Uint32Array(ROOM * 3);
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

  /** Draws a shape and copies its mirror image to the other side of the upright plane z = 0, for example of a car. */
  twice(draw: () => void) {
    const [first, start, begin] = [this.corners, this.indices, this.charts.length];
    draw();
    const [corners, indices, charts] = [this.corners - first, this.indices - start, this.charts.length - begin];
    const middle = this.frame?.origin ?? [0, 0, 0];
    const across = this.frame?.turn([0, 0, 1]) ?? [0, 0, 1];
    const other = (v: Vec) => add(v, mul(across, -2 * dot(v, across)));
    const opposite = (p: Vec) => add(other(sub(p, middle)), middle);
    for (const { width, height, at } of this.charts.slice(begin)) {
      const there: Surface = (u, v) => {
        const [p, n] = at(u, v);
        return [opposite(p), other(n)];
      };
      this.charts.push({ width, height, at: there, x: 0, y: 0 });
    }
    while ((this.corners + corners) * 3 > this.position.length) this.widen();
    const { position, normal, colour, place } = this;
    colour.copyWithin(this.corners * 4, first * 4, this.corners * 4);
    place.copyWithin(this.corners * 3, first * 3, this.corners * 3);
    normal.copyWithin(this.corners * 4, first * 4, this.corners * 4);
    for (let i = first; i < first + corners; i++) {
      const to = i + corners;
      position.set(opposite([...position.subarray(i * 3, i * 3 + 3)]), to * 3);
      normal.set(other([...normal.subarray(i * 4, i * 4 + 3)]).map(Math.round), to * 4);
      if (place[to * 3] >= begin) place[to * 3] += charts;
    }
    this.corners += corners;
    // In a mirror a triangle turns the other way round.
    for (let i = start; i < start + indices; i += 3) {
      const [a, b, c] = this.index.subarray(i, i + 3);
      this.triangle(a + corners, c + corners, b + corners);
    }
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

  /** Gives every corner that `draw` adds its extra number, by its place. */
  mark(draw: () => void, extra: (x: number, y: number, z: number) => number) {
    const first = this.corners;
    draw();
    const { position, colour } = this;
    for (let i = first; i < this.corners; i++)
      colour[i * 4 + 3] = extra(position[i * 3], position[i * 3 + 1], position[i * 3 + 2]);
  }

  /** Draws a shape, and returns a copy of it that stands around `origin`. */
  copied(draw: () => void, origin: Vec): Shape {
    const [first, start] = [this.corners, this.indices];
    draw();
    const [from, to] = [first * 4, this.corners * 4];
    return {
      position: this.position.slice(first * 3, this.corners * 3).map((x, i) => x - origin[i % 3]),
      normal: this.normal.slice(from, to),
      colour: this.colour.slice(from, to),
      index: this.index.slice(start, this.indices).map((i) => i - first),
    };
  }

  private widen() {
    this.position = doubled(this.position);
    this.normal = doubled(this.normal);
    this.colour = doubled(this.colour);
    this.place = doubled(this.place);
  }

  vertex(p: Vec, n: Vec, style: Style, chart: number, u: number, v: number) {
    const c = channels(style.colour ?? '#ffffff');
    if (this.frame) {
      p = add(this.frame.turn(p), this.frame.origin);
      n = this.frame.turn(n);
    }
    if (this.corners * 3 === this.position.length) this.widen();
    // Written out number by number: this runs for every corner of the set, and loops and lists would take twice as long.
    const { position, normal, colour, place } = this;
    const [three, four] = [this.corners * 3, this.corners * 4];
    position[three] = p[0];
    position[three + 1] = p[1];
    position[three + 2] = p[2];
    normal[four] = Math.round(n[0] * 127);
    normal[four + 1] = Math.round(n[1] * 127);
    normal[four + 2] = Math.round(n[2] * 127);
    normal[four + 3] = style.material ?? 0;
    colour[four] = c[0];
    colour[four + 1] = c[1];
    colour[four + 2] = c[2];
    colour[four + 3] = style.extra ?? 0;
    place[three] = chart;
    place[three + 1] = u;
    place[three + 2] = v;
    return this.corners++;
  }

  triangle(a: number, b: number, c: number) {
    if (this.indices === this.index.length) this.index = doubled(this.index);
    this.index[this.indices++] = a;
    this.index[this.indices++] = b;
    this.index[this.indices++] = c;
  }

  quad(a: number, b: number, c: number, d: number) {
    this.triangle(a, b, c);
    this.triangle(a, c, d);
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
    const on = (s: number, t: number) => add(add(origin, mul(u, s)), mul(v, t));
    // Beside the piece the light of its nearest edge goes on, so nothing from behind the edge shines in.
    const size: [number, number] = [len(u), len(v)];
    const at: Surface = (s, t) => [on(...nearest([s, t], corners, size)), n];
    const texels = (length: number) => Math.max(2, Math.ceil(length * this.density * (style.density ?? 1)) + 1);
    const chart = style.chart ?? this.addChart(texels(size[0]), texels(size[1]), at);
    const points = corners.map(([s, t]) => this.vertex(on(s, t), n, style, chart, s, t));
    for (let i = 1; i < points.length - 1; i++) this.triangle(points[0], points[i], points[i + 1]);
  }

  private faceChart(origin: Vec, u: Vec, v: Vec, n: Vec, style: Style) {
    // Light is measured up to a centimetre from the edge: on the edge itself the next wall could be in the way.
    const inside = (length: number) => Math.min(0.015, 0.01 / length);
    const [iu, iv] = [inside(len(u)), inside(len(v))];
    const at: Surface = (a, b) => [add(add(origin, mul(u, mix(iu, 1 - iu, a))), mul(v, mix(iv, 1 - iv, b))), n];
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
    const first = this.corners;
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
    const half = (points.length - 1) / 2;
    const middle = mul(add(points[Math.floor(half)], points[Math.ceil(half)]), 0.5);
    const chart = style.chart ?? this.single(add(middle, style.probe ?? [0, radii[Math.floor(half)] + 0.03, 0]));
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
      for (let k = 0; k < sides; k++) this.quad(rings[i][k], rings[i + 1][k], rings[i + 1][k + 1], rings[i][k + 1]);
  }

  /** A square bar between two points, for railings and thin steel. Its ends stay open. */
  bar(a: Vec, b: Vec, thickness: number, style: Style) {
    const ahead = norm(sub(b, a));
    const side = norm(cross(ahead, Math.abs(ahead[1]) > 0.9 ? [0, 0, 1] : [0, 1, 0]));
    const up = cross(side, ahead);
    const t = thickness / 2;
    const probe = style.probe ?? mul(side, t + 0.04);
    const s = { ...style, chart: style.chart ?? this.single(add(mul(add(a, b), 0.5), probe)) };
    const sides = [side, up, mul(side, -1), mul(up, -1)];
    sides.forEach((x, i) => {
      const y = sides[(i + 1) % 4];
      this.face(add(add(a, mul(x, t)), mul(y, t)), mul(y, -thickness), sub(b, a), s);
    });
  }

  /** A closed block that may lean: a corner and three edges, where u × v points along w. */
  block(corner: Vec, u: Vec, v: Vec, w: Vec, style: Style) {
    const s: Style = { light: LIGHT.few, ...style };
    if (s.light === LIGHT.one && s.chart === undefined) {
      const middle = add(corner, mul(add(add(u, v), w), 0.5));
      s.chart = this.single(add(middle, style.probe ?? mul(w, 0.5 + 0.04 / len(w))));
    }
    for (const [from, p, q] of [
      [add(corner, w), u, v],
      [corner, v, u],
      [corner, u, w],
      [add(corner, v), w, u],
      [corner, w, v],
      [add(corner, u), v, w],
    ])
      this.face(from, p, q, s);
  }

  /** A flat round plate that looks along its normal. */
  disc(centre: Vec, normal: Vec, radius: number, style: Style, sides = 14) {
    const n = norm(normal);
    const right = norm(cross(Math.abs(n[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], n));
    const up = cross(n, right);
    const chart = style.chart ?? this.single(add(centre, style.probe ?? mul(n, 0.04)), style.probe ? [0, 0, 0] : n);
    const middle = this.vertex(centre, n, style, chart, 0, 0);
    const rim = Array.from({ length: sides + 1 }, (_, k) => {
      const a = (k / sides) * Math.PI * 2;
      const out = add(mul(right, Math.cos(a) * radius), mul(up, Math.sin(a) * radius));
      return this.vertex(add(centre, out), n, style, chart, 0, 0);
    });
    for (let k = 0; k < sides; k++) this.triangle(middle, rim[k], rim[k + 1]);
  }

  /** A closed round body between two points. */
  drum(a: Vec, b: Vec, radius: number, style: Style, sides = 14) {
    const ahead = sub(b, a);
    this.tube([a, b], radius, { ...style, probe: style.probe ?? [0, radius + 0.04, 0] }, sides);
    this.disc(a, mul(ahead, -1), radius, style, sides);
    this.disc(b, ahead, radius, style, sides);
  }

  /** A turned shape around an upright axis; profile is a list of [radius, height]. Sharp bends in it stay sharp. */
  turned(centre: Vec, profile: [number, number][], sides: number, style: Style, size?: [number, number]) {
    const rows = profile.length - 1;
    /** How far the skin between two points of the profile looks outwards, and up. */
    const slopes = Array.from({ length: rows }, (_, i) =>
      norm([profile[i + 1][1] - profile[i][1], profile[i][0] - profile[i + 1][0], 0]),
    );
    const place = (u: number, [r, y]: [number, number], slope: Vec): [Vec, Vec] => {
      const a = -u * Math.PI * 2;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      return [add(centre, [c * r, y, s * r]), [c * slope[0], slope[1], s * slope[0]]];
    };
    const at: Surface = (u, v) => {
      const k = Math.min(v * rows, rows - 1e-6);
      const i = Math.floor(k);
      const [p, q] = [profile[i], profile[i + 1]];
      return place(u, [mix(p[0], q[0], k - i), mix(p[1], q[1], k - i)], slopes[i]);
    };
    const chart =
      style.chart ?? (size ? this.addChart(size[0], size[1], at) : this.single(...(style.probeAt ?? at(0.5, 0.5))));
    const ring = (i: number, slope: Vec) =>
      Array.from({ length: sides + 1 }, (_, k) =>
        this.vertex(...place(k / sides, profile[i], slope), style, chart, k / sides, i / rows),
      );
    let from = ring(0, slopes[0]);
    slopes.forEach((slope, i) => {
      const next = slopes[i + 1];
      const soft = next && dot(slope, next) > 0.7;
      const to = ring(i + 1, soft ? norm(add(slope, next)) : slope);
      for (let k = 0; k < sides; k++) this.quad(from[k], from[k + 1], to[k + 1], to[k]);
      from = soft || !next ? to : ring(i + 1, next);
    });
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
    const light = new Float32Array(this.corners * 2);
    for (let i = 0; i < this.corners; i++) {
      const at = i * 3;
      const [x, y] = this.lightPosition(this.place[at], this.place[at + 1], this.place[at + 2]);
      light[i * 2] = x;
      light[i * 2 + 1] = y;
    }
    return {
      position: this.position.slice(0, this.corners * 3),
      normal: this.normal.slice(0, this.corners * 4),
      colour: this.colour.slice(0, this.corners * 4),
      light,
      index: this.index.slice(0, this.indices),
    };
  }
}
