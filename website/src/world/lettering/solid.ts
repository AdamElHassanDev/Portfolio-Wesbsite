// Turns flat outlines into solid letters: a face, a narrow metal rim and sides.
import { TAU, add, cross, lerp, mul, norm, sub, type Vec } from '../math.ts';
import type { Word } from './alphabet.ts';

type Point = [number, number];
type Ring = Point[];

/** One hundred units of the drawing are one metre. */
const SCALE = 0.01;

export interface Solid {
  position: Float32Array<ArrayBuffer>;
  /** Normal, and in the fourth number which part it belongs to. */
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
      // As many pieces as it takes to stay within one unit of the drawing, so the letters are those of the logo.
      const bend = Math.max(
        ...[0, 2].map((q) => Math.hypot(p[q] - 2 * p[q + 2] + p[q + 4], p[q + 1] - 2 * p[q + 3] + p[q + 5])),
      );
      const steps = Math.max(2, Math.ceil(Math.sqrt(0.75 * bend) * detail));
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

/** What a vertex belongs to. Faces of letters count from 0, windows from 71 to 127; render/shaders/sign.ts uses the same numbers. */
export const PART = {
  edge: 32,
  steel: 64,
  ground: 65,
  needles: 66,
  leaves: 67,
  wood: 68,
  wall: 69,
  roof: 70,
  window: 71,
} as const;

export interface Profile {
  /** Thickness of the letter. */
  depth: number;
  /** Width of the metal rim around the face. */
  rim?: number;
  /** Fineness of the curves. */
  detail?: number;
}

/** Collects solid letters, and what holds them, into one mesh. */
export class Letters {
  /** Every letter as a lamp: its middle and the size of its face in square metres. */
  readonly lamps: [x: number, y: number, area: number][] = [];
  private readonly position: number[] = [];
  private readonly normal: number[] = [];
  private readonly index: number[] = [];

  vertex(p: Vec, n: Vec, part: number) {
    const l = Math.hypot(...n) / 127;
    this.position.push(...p);
    this.normal.push(n[0] / l, n[1] / l, n[2] / l, part);
    return this.position.length / 3 - 1;
  }

  triangle(a: number, b: number, c: number) {
    this.index.push(a, b, c);
  }

  quad(a: number, b: number, c: number, d: number) {
    this.index.push(a, b, c, a, c, d);
  }

  /** A small picture of leaves, seen from both sides. Instead of a normal it keeps its place in the picture and how much light reaches it (0 to 1). */
  card(centre: Vec, side: Vec, up: Vec, light: number, part: number) {
    const first = this.position.length / 3;
    for (const [u, v] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ]) {
      this.position.push(...add(add(centre, mul(side, u)), mul(up, v)));
      this.normal.push(u * 127, v * 127, light * 127, part);
    }
    this.quad(first, first + 1, first + 2, first + 3);
    this.quad(first + 3, first + 2, first + 1, first);
  }

  /** Adds an outline. Every separate piece of it becomes a letter of its own. */
  add(path: string, dx: number, dy: number, { depth, rim = 0, detail = 1 }: Profile) {
    for (const shape of shapes(rings(path, dx, dy, detail))) {
      const letter = this.lamps.length;
      const middle = (k: 0 | 1) => {
        const list = shape[0].map((p) => p[k]);
        return (Math.min(...list) + Math.max(...list)) / 2;
      };
      this.lamps.push([middle(0), middle(1), shape.reduce((sum, ring) => sum + area(ring), 0) / 2]);

      // The face is the outline itself. The rim lies on it, so a narrow corner can never change the shape of a letter.
      const faces = shape.flat().map((p) => this.vertex([...p, depth], [0, 0, 1], letter));
      for (const t of triangles(shape)) this.index.push(faces[t]);
      const edge = letter + PART.edge;
      const top = depth + rim * 0.4;
      for (const outline of shape.map(edges))
        outline.forEach((a, i) => {
          const b = outline[(i + 1) % outline.length];
          const at = (p: Point, z: number, n: Point, up: number) => this.vertex([...p, z], [...n, up], edge);
          this.quad(
            at(a.point, 0, a.after, 0),
            at(b.point, 0, b.before, 0),
            at(b.point, top, b.before, 0),
            at(a.point, top, a.after, 0),
          );
          if (!rim) return;
          const inner = ({ point: [x, y], shift }: typeof a): Point => [x - shift[0] * rim, y - shift[1] * rim];
          this.quad(
            at(a.point, top, a.after, 2),
            at(b.point, top, b.before, 2),
            at(inner(b), top, b.before, 5),
            at(inner(a), top, a.after, 5),
          );
        });
    }
  }

  /** A square bar between two points, cut into pieces so that light can change along it. */
  bar(from: Vec, to: Vec, thickness: number, pieces = 1, part: number = PART.steel) {
    const ahead = norm(sub(to, from));
    const side = norm(cross(ahead, Math.abs(ahead[1]) > 0.9 ? [0, 0, 1] : [0, 1, 0]));
    const up = cross(side, ahead);
    const t = thickness / 2;
    const sides = [side, up, mul(side, -1), mul(up, -1)];
    sides.forEach((n, i) => {
      const next = sides[(i + 1) % 4];
      const row = Array.from({ length: pieces + 1 }, (_, k) => {
        const p = add(lerp(from, to, k / pieces), mul(n, t));
        return [-t, t].map((s) => this.vertex(add(p, mul(next, s)), n, part));
      });
      for (let k = 0; k < pieces; k++) this.quad(row[k][1], row[k][0], row[k + 1][0], row[k + 1][1]);
    });
  }

  finish(): Solid {
    return {
      position: new Float32Array(this.position),
      normal: new Int8Array(this.normal),
      index: new Uint32Array(this.index),
    };
  }
}

/** A thin word in metres, standing on its writing line: the sun throws its shadow on the terrace. */
export function thinWord(word: Word, detail = 1.2): Solid & { width: number } {
  const letters = new Letters();
  for (const [path, shift] of word.outlines) letters.add(path, shift, 0, { depth: 0.12, detail });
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
