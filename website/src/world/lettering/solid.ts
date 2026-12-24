// Turns flat outlines into solid letters: a face, a narrow bevel and sides.
import { TAU } from '../math.ts';
import type { Word } from './alphabet.ts';

type Point = [number, number];
type Ring = Point[];

/** One hundred units of the drawing are one metre. */
const SCALE = 0.01;

export interface Solid {
  position: Float32Array<ArrayBuffer>;
  /** Normal, and in the fourth number which letter it belongs to. */
  normal: Int8Array<ArrayBuffer>;
  index: Uint32Array<ArrayBuffer>;
}

const turn = (a: Point, b: Point, c: Point) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
const same = (a: Point, b: Point) => a[0] === b[0] && a[1] === b[1];
const area = (ring: Ring) =>
  ring.reduce((sum, a, i) => sum + a[0] * ring[(i + 1) % ring.length][1] - ring[(i + 1) % ring.length][0] * a[1], 0);

function inside(p: Point, ring: Ring) {
  let odd = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [a, b] = [ring[i], ring[j]];
    if (a[1] > p[1] !== b[1] > p[1] && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]) odd = !odd;
  }
  return odd;
}

/** SVG outline to closed rings of points. Curves are cut into short straight pieces. */
function rings(path: string, dx: number, dy: number, detail: number) {
  const tokens = path.match(/[MLCZ]|-?\d+(\.\d+)?/g) ?? [];
  const out: Ring[] = [];
  let [x, y, command, i] = [0, 0, '', 0];
  const push = (px: number, py: number) => {
    [x, y] = [px, py];
    out[out.length - 1].push([(px + dx) * SCALE, -(py + dy) * SCALE]);
  };
  while (i < tokens.length) {
    if (/[MLCZ]/.test(tokens[i])) command = tokens[i++];
    if (command === 'Z') continue;
    const n = (k: number) => Number(tokens[i + k]);
    if (command === 'C') {
      const p = [x, y, n(0), n(1), n(2), n(3), n(4), n(5)];
      i += 6;
      const steps = Math.max(2, Math.round((Math.hypot(p[6] - p[0], p[7] - p[1]) / 60 + 2) * detail));
      for (let k = 1; k <= steps; k++) {
        const t = k / steps;
        const s = 1 - t;
        const at = (q: number) =>
          s * s * s * p[q] + 3 * s * s * t * p[q + 2] + 3 * s * t * t * p[q + 4] + t * t * t * p[q + 6];
        push(at(0), at(1));
      }
      [x, y] = [p[6], p[7]];
    } else {
      if (command === 'M') out.push([]);
      push(n(0), n(1));
      i += 2;
      if (command === 'M') command = 'L';
    }
  }
  for (const ring of out)
    if (Math.hypot(ring[0][0] - ring[ring.length - 1][0], ring[0][1] - ring[ring.length - 1][1]) < 1e-4) ring.pop();
  return out.filter((ring) => ring.length > 2);
}

/** Sorts rings into shapes: an outside, running one way, and its holes, running the other. */
function shapes(all: Ring[]) {
  const around = all.map((ring) => all.filter((other) => other !== ring && inside(ring[0], other)));
  const outsides = all.filter((_, i) => around[i].length % 2 === 0);
  return outsides.map((ring) => {
    const holes = all.filter((_, i) => around[i].length % 2 === 1 && around[i].includes(ring));
    return [
      area(ring) > 0 ? ring : [...ring].reverse(),
      ...holes.map((hole) => (area(hole) < 0 ? hole : [...hole].reverse())),
    ];
  });
}

/** Cuts a shape with holes into triangles, by joining each hole to the outside and then clipping ears. */
function triangles(shape: Ring[]) {
  const points = shape.flat();
  let n = 0;
  const loops = shape.map((ring) => ring.map(() => n++));
  const crosses = (a: Point, b: Point, c: Point, d: Point) =>
    turn(a, b, c) * turn(a, b, d) < 0 && turn(c, d, a) * turn(c, d, b) < 0;
  let loop = loops[0];
  for (const hole of loops.slice(1)) {
    let best = { d: Infinity, i: 0, j: 0 };
    loop.forEach((from, i) =>
      hole.forEach((to, j) => {
        const [a, b] = [points[from], points[to]];
        const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        if (
          d >= best.d ||
          [loop, ...loops].some((r) => r.some((p, k) => crosses(a, b, points[p], points[r[(k + 1) % r.length]])))
        )
          return;
        best = { d, i, j };
      }),
    );
    loop = [...loop.slice(0, best.i + 1), ...hole.slice(best.j), ...hole.slice(0, best.j + 1), ...loop.slice(best.i)];
  }

  const out: number[] = [];
  const left = [...loop];
  const isEar = (ia: number, ib: number, ic: number) => {
    const [a, b, c] = [points[ia], points[ib], points[ic]];
    return !left.some((p) => {
      const q = points[p];
      if (p === ia || p === ib || p === ic || same(q, a) || same(q, b) || same(q, c)) return false;
      return turn(a, b, q) >= 0 && turn(b, c, q) >= 0 && turn(c, a, q) >= 0;
    });
  };
  for (let guard = left.length ** 2; left.length > 3 && guard > 0; guard--) {
    for (let i = 0; i < left.length; i++) {
      const [ia, ib, ic] = [left[(i + left.length - 1) % left.length], left[i], left[(i + 1) % left.length]];
      const bend = turn(points[ia], points[ib], points[ic]);
      if (Math.abs(bend) <= 1e-12) {
        left.splice(i, 1);
        break;
      }
      if (bend < 0 || !isEar(ia, ib, ic)) continue;
      out.push(ia, ib, ic);
      left.splice(i, 1);
      break;
    }
  }
  if (left.length === 3) out.push(...left);
  return out;
}

/** Points move along the average of the two edges beside them; sharp corners keep two separate normals. */
function edges(ring: Ring) {
  const n = ring.length;
  const normals = ring.map((a, i): Point => {
    const b = ring[(i + 1) % n];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l];
  });
  return ring.map((point, i) => {
    const [a, b] = [normals[(i + n - 1) % n], normals[i]];
    const m: Point = [a[0] + b[0], a[1] + b[1]];
    const l = Math.max(0.35, (m[0] ** 2 + m[1] ** 2) / 2);
    const s = Math.hypot(...m) || 1;
    const middle: Point = [m[0] / s, m[1] / s];
    const soft = a[0] * b[0] + a[1] * b[1] > 0.8;
    return { point, shift: [m[0] / l, m[1] / l], before: soft ? middle : a, after: soft ? middle : b };
  });
}

/** Collects solid letters into one mesh. */
export class Letters {
  /** Middle of every letter, in metres: the light on the sign spreads from the dot to them. */
  readonly centres: Point[] = [];
  private readonly position: number[] = [];
  private readonly normal: number[] = [];
  private readonly index: number[] = [];

  private vertex(x: number, y: number, z: number, nx: number, ny: number, nz: number, tag: number) {
    const l = Math.hypot(nx, ny, nz) / 127;
    this.position.push(x, y, z);
    this.normal.push(nx / l, ny / l, nz / l, tag);
    return this.position.length / 3 - 1;
  }

  private quad(a: number, b: number, c: number, d: number) {
    this.index.push(a, b, c, a, c, d);
  }

  /** Adds an outline. Every separate piece of it becomes a letter of its own. */
  add(path: string, dx: number, dy: number, depth: number, bevel: number, detail: number) {
    for (const shape of shapes(rings(path, dx, dy, detail))) {
      const tag = this.centres.length;
      const xs = shape[0].map((p) => p[0]);
      const ys = shape[0].map((p) => p[1]);
      this.centres.push([(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2]);

      const outlines = shape.map(edges);
      const inner = outlines.map((o) =>
        o.map(({ point, shift }): Point => [point[0] - shift[0] * bevel, point[1] - shift[1] * bevel]),
      );
      const face = inner.flat().map((p) => this.vertex(p[0], p[1], depth, 0, 0, 1, tag));
      for (const t of triangles(inner)) this.index.push(face[t]);
      outlines.forEach((o, r) =>
        o.forEach((a, i) => {
          const k = (i + 1) % o.length;
          const b = o[k];
          const at = (p: Point, z: number, n: Point, up: number) => this.vertex(p[0], p[1], z, n[0], n[1], up, tag);
          const low = depth - bevel;
          this.quad(
            at(a.point, 0, a.after, 0),
            at(b.point, 0, b.before, 0),
            at(b.point, low, b.before, 0),
            at(a.point, low, a.after, 0),
          );
          this.quad(
            at(a.point, low, a.after, 0.35),
            at(b.point, low, b.before, 0.35),
            at(inner[r][k], depth, b.before, 1.4),
            at(inner[r][i], depth, a.after, 1.4),
          );
        }),
      );
    }
  }

  /** A square bar of steel; it never lights up. */
  bar(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) {
    const c = [
      [x0, y0, z1],
      [x1, y0, z1],
      [x1, y1, z1],
      [x0, y1, z1],
      [x0, y0, z0],
      [x1, y0, z0],
      [x1, y1, z0],
      [x0, y1, z0],
    ];
    const sides = [
      [0, 1, 2, 3, 0, 0, 1],
      [5, 4, 7, 6, 0, 0, -1],
      [1, 5, 6, 2, 1, 0, 0],
      [4, 0, 3, 7, -1, 0, 0],
      [3, 2, 6, 7, 0, 1, 0],
      [4, 5, 1, 0, 0, -1, 0],
    ];
    for (const [p, q, r, s, nx, ny, nz] of sides) {
      const [a, b, d, e] = [p, q, r, s].map((k) => this.vertex(c[k][0], c[k][1], c[k][2], nx, ny, nz, STEEL));
      this.quad(a, b, d, e);
    }
  }

  /** A flat brace between two points. */
  brace(ax: number, ay: number, bx: number, by: number, z: number, half: number) {
    const l = Math.hypot(bx - ax, by - ay) / half;
    const [dx, dy] = [(by - ay) / l, -(bx - ax) / l];
    const [a, b, c, d] = [
      [ax - dx, ay - dy],
      [ax + dx, ay + dy],
      [bx + dx, by + dy],
      [bx - dx, by - dy],
    ].map(([x, y]) => this.vertex(x, y, z, 0, 0, 1, STEEL));
    this.quad(a, b, c, d);
  }

  finish(): Solid {
    return {
      position: new Float32Array(this.position),
      normal: new Int8Array(this.normal),
      index: new Uint32Array(this.index),
    };
  }
}

/** The tag of everything that is not a letter. */
const STEEL = 31;

/** A thin word in metres, standing on its writing line: the sun throws its shadow on the terrace. */
export function thinWord(word: Word, detail = 0.6): Solid & { width: number } {
  const letters = new Letters();
  for (const [path, shift] of word.outlines) letters.add(path, shift, 0, 0.12, 0.01, detail);
  return { ...letters.finish(), width: word.width * SCALE };
}

/** The red dot of the logo as a pebble: 224 wide, 140 high. */
export function pebble(columns = 40, rows = 14): Solid {
  const [halfWidth, r] = [1.12, 0.7];
  const position: number[] = [];
  const normal: number[] = [];
  const index: number[] = [];
  for (let j = 0; j <= rows; j++)
    for (let i = 0; i <= columns; i++) {
      const [a, b] = [(i / columns) * TAU, (j / rows) * Math.PI];
      const n = [Math.cos(a) * Math.sin(b), Math.sin(a) * Math.sin(b), Math.cos(b)];
      const side = Math.abs(n[0]) < 1e-6 ? 0 : Math.sign(n[0]);
      position.push(n[0] * r + side * (halfWidth - r), n[1] * r, n[2] * 0.62);
      normal.push(n[0] * 127, n[1] * 127, n[2] * 127, 0);
      if (i === columns || j === rows) continue;
      const k = j * (columns + 1) + i;
      index.push(k, k + columns + 1, k + columns + 2, k, k + columns + 2, k + 1);
    }
  return { position: new Float32Array(position), normal: new Int8Array(normal), index: new Uint32Array(index) };
}
