// The outlines of letters as lines from corner to corner. They come from the same drawings as the letters of the scene.
import type { Vec } from '../../../src/world/math.ts';
import type { Model, Point } from '../model.ts';

/** An outline and how far it is moved to the right and down. */
export type Letter = [path: string, right: number, down: number];

interface Side {
  points: Point[];
  round: boolean;
}

/** A closed line around a letter or around a hole in it. */
type Ring = Side[];

/** One hundred units of an outline are one metre. */
const SCALE = 0.01;
/** Straight pieces that stand for one curve of an outline. */
const PIECES = 12;
/** Two sides whose directions differ by less than this (as a cosine) go on without a corner. */
const SMOOTH = 0.94;

const numbers = (text: string) => (text.match(/-?\d+(\.\d+)?/g) ?? []).map(Number);
const last = <T>(list: T[]) => list[list.length - 1];

function curve(p: Point[]): Point[] {
  return Array.from({ length: PIECES + 1 }, (_, i) => {
    const t = i / PIECES;
    const s = 1 - t;
    const share = [s * s * s, 3 * s * s * t, 3 * s * t * t, t * t * t];
    return [0, 1].map((k) => p.reduce((sum, q, j) => sum + q[k] * share[j], 0)) as Point;
  });
}

/** Reads the commands that the outlines of the letters use: M, L, C and Z. */
function rings(path: string, right = 0, down = 0): Ring[] {
  const pairs = (text: string) => {
    const n = numbers(text);
    return Array.from({ length: n.length / 2 }, (_, i): Point => [
      (n[i * 2] + right) * SCALE,
      -(n[i * 2 + 1] + down) * SCALE,
    ]);
  };
  return path
    .split('M')
    .slice(1)
    .map((text) => {
      const [first, ...commands] = text.split(/(?=[LCZ])/);
      const [start] = pairs(first);
      const sides: Ring = [];
      let here = start;
      const go = (points: Point[], round: boolean) => {
        sides.push({ points, round });
        here = last(points);
      };
      for (const command of commands) {
        const points = pairs(command);
        const step = command[0] === 'C' ? 3 : 1;
        for (let i = 0; i < points.length; i += step)
          if (step === 3) go(curve([here, ...points.slice(i, i + 3)]), true);
          else go([here, points[i]], false);
      }
      if (Math.hypot(here[0] - start[0], here[1] - start[1]) > 0.5 * SCALE) go([here, start], false);
      return joined(sides.filter(({ points }) => Math.hypot(...way(points[0], last(points))) > 1e-6));
    });
}

const way = (a: Point, b: Point): Point => [b[0] - a[0], b[1] - a[1]];

function goesOn(a: Side, b: Side) {
  const [p, q] = [way(a.points[a.points.length - 2], last(a.points)), way(b.points[0], b.points[1])];
  return (p[0] * q[0] + p[1] * q[1]) / Math.hypot(...p) / Math.hypot(...q) > SMOOTH;
}

/** Sides that go on into each other become one, also across the point where the outline happens to begin. */
function joined(sides: Side[]): Ring {
  const corner = sides.findIndex((side, i) => !goesOn(sides[(i || sides.length) - 1], side));
  const out: Ring = [];
  for (const side of [...sides.slice(Math.max(corner, 0)), ...sides.slice(0, Math.max(corner, 0))]) {
    const before = last(out);
    if (before && goesOn(before, side)) {
      before.points.push(...side.points.slice(1));
      before.round ||= side.round;
    } else out.push({ ...side, points: [...side.points] });
  }
  return out;
}

/** All rings as one line, for an even-odd filling: it runs to each ring and back the same way, so holes stay open. */
function filled(all: Ring[]): Point[] {
  const lines = all.map((ring) => ring.flatMap(({ points }) => points));
  return lines.flatMap((line) => [...line, lines[0][0]]);
}

function covers(shape: Point[], [x, y]: Point) {
  let odd = false;
  shape.forEach((a, i) => {
    const b = shape[(i + 1) % shape.length];
    if (a[1] > y !== b[1] > y && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) odd = !odd;
  });
  return odd;
}

/** So finely an outline is looked at, and so far beside it, in metres. */
const [FINE, BESIDE] = [0.03, 0.02];

/** The outline of a whole word. Letters that are joined, as in Arabic, overlap: what lies inside the word is left out. */
function around(letters: Ring[][]): Side[] {
  const shapes = letters.map(filled);
  const covered = (p: Point) => shapes.some((shape) => covers(shape, p));
  return letters.flat(2).flatMap(({ points, round }) => {
    const out: Side[] = [];
    let part: Point[] = [];
    const close = () => {
      if (part.length > 1) out.push({ points: part, round });
      part = [];
    };
    for (let i = 1; i < points.length; i++) {
      const [a, b] = [points[i - 1], points[i]];
      const [dx, dy] = way(a, b);
      const long = Math.hypot(dx, dy);
      if (long < 1e-9) continue;
      const [sideX, sideY] = [(-dy / long) * BESIDE, (dx / long) * BESIDE];
      const at = (t: number): Point => [a[0] + dx * t, a[1] + dy * t];
      const free = (t: number) => {
        const [x, y] = at(t);
        return !covered([x + sideX, y + sideY]) || !covered([x - sideX, y - sideY]);
      };
      const count = Math.ceil(long / FINE);
      let was = free(0.5 / count);
      if (was && !part.length) part = [a];
      if (!was) close();
      for (let k = 1; k < count; k++) {
        const is = free((k + 0.5) / count);
        if (is === was) continue;
        const cut = at(k / count);
        if (was) part.push(cut);
        if (was) close();
        else part = [cut];
        was = is;
      }
      if (was) part.push(b);
    }
    close();
    return out;
  });
}

/** Writes a word: `place` says where a point of it stands. Letters are exact and strong, and hide what is behind them. */
export function letters(model: Model, list: Letter[], place: (p: Point) => Vec) {
  const all = list.map(([path, right, down]) => rings(path, right, down));
  for (const letter of all) model.solid([filled(letter).map(place)], { silent: true });
  for (const { points, round } of around(all)) model.line(points.map(place), { round, weight: 'outline', rank: 3 });
}
