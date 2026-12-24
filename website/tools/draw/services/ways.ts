// Cables and pipes on the paper: they bend softly, and we know which part of them lies inside a wall that was cut.
import type { Point } from '../model.ts';
import type { Move } from '../svg.ts';

/** A cable on the paper. Its corners are round; one that hangs freely has a single corner, which bends all of it. */
export interface Way {
  points: Point[];
  hangs?: boolean;
}

/** A straight piece, or a bend with its handle in the middle. */
type Bit = Point[];

export interface Run {
  from: Point;
  moves: Move[];
}

const RADIUS = 14;

export function bits({ points, hangs }: Way): Bit[] {
  const radius = hangs ? Infinity : RADIUS;
  const out: Bit[] = [];
  let here = points[0];
  for (let i = 1; i < points.length - 1; i++) {
    const [a, b, c] = [points[i - 1], points[i], points[i + 1]];
    // Two corners share the line between them; at the ends a bend may take all of it.
    const towards = (p: Point, last: boolean): Point => {
      const long = Math.hypot(p[0] - b[0], p[1] - b[1]);
      const k = Math.min(radius, last ? long : long / 2) / long;
      return [b[0] + (p[0] - b[0]) * k, b[1] + (p[1] - b[1]) * k];
    };
    const [start, end] = [towards(a, i === 1), towards(c, i === points.length - 2)];
    out.push([here, start], [start, b, end]);
    here = end;
  }
  return [...out, [here, points[points.length - 1]]];
}

const mix = (a: Point, b: Point, t: number): Point => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

/** The two parts of a piece before and after a place on it. */
function halves(bit: Bit, t: number): [Bit, Bit] {
  if (bit.length === 2) {
    const m = mix(bit[0], bit[1], t);
    return [
      [bit[0], m],
      [m, bit[1]],
    ];
  }
  const [a, b] = [mix(bit[0], bit[1], t), mix(bit[1], bit[2], t)];
  const m = mix(a, b, t);
  return [
    [bit[0], a, m],
    [m, b, bit[2]],
  ];
}

const at = (bit: Bit, t: number) => halves(bit, t)[1][0];

function within([x, y]: Point, shape: Point[]) {
  let inside = false;
  shape.forEach((a, i) => {
    const b = shape[(i + 1) % shape.length];
    if (a[1] > y !== b[1] > y && x < a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1])) inside = !inside;
  });
  return inside;
}

/** Cuts a way wherever it enters or leaves one of the shapes. */
export function split(way: Way, shapes: Point[][]) {
  const runs: { inside: boolean; bits: Bit[] }[] = [];
  const hidden = (p: Point) => shapes.some((shape) => within(p, shape));
  const add = (bit: Bit, inside: boolean) => {
    const last = runs[runs.length - 1];
    if (last?.inside === inside) last.bits.push(bit);
    else runs.push({ inside, bits: [bit] });
  };
  const steps = 200;
  for (const bit of bits(way)) {
    let [rest, from] = [bit, 0];
    let state = hidden(at(bit, 0.5 / steps));
    for (let k = 1; k < steps; k++) {
      const next = hidden(at(bit, (k + 0.5) / steps));
      if (next === state) continue;
      const [before, after] = halves(rest, (k / steps - from) / (1 - from));
      add(before, state);
      [rest, from, state] = [after, k / steps, next];
    }
    add(rest, state);
  }
  const written = (inside: boolean) => runs.filter((r) => r.inside === inside).map((r) => run(r.bits));
  return { open: written(false), hidden: written(true) };
}

const run = (list: Bit[]): Run => ({
  from: list[0][0],
  moves: list.map(([, ...points]): Move => ({ letter: points.length > 1 ? 'q' : 'l', points })),
});
