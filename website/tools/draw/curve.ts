// Lays smooth curves through many points: P. J. Schneider, "An algorithm for automatically fitting digitized curves".
import type { Point } from './model.ts';

/** Start, two handles and end. */
export type Curve = [Point, Point, Point, Point];

/** A step between two points that is longer than this and than its neighbours is a straight side, in units. */
const STRAIGHT = 9;

const minus = (a: Point, b: Point): Point => [a[0] - b[0], a[1] - b[1]];
const plus = (a: Point, b: Point, k = 1): Point => [a[0] + b[0] * k, a[1] + b[1] * k];
const dot = (a: Point, b: Point) => a[0] * b[0] + a[1] * b[1];
const size = (a: Point) => Math.hypot(a[0], a[1]);
const unit = (a: Point): Point => {
  const l = size(a) || 1;
  return [a[0] / l, a[1] / l];
};

/** Curves never leave the points by more than `slack`. The straight sides of a round shape stay straight lines. */
export function curves(points: Point[], slack: number): (Curve | Point[])[] {
  // Without points that say nothing new, straight sides are one step each.
  const line = simple(points, slack / 4).filter((p, i, all) => !i || size(minus(p, all[i - 1])) > 1e-3);
  if (line.length < 2) return [];
  const sides = line.slice(1).map((p, i) => minus(p, line[i]));
  const straight = sides.map((side, i) => {
    const beside = [sides[i - 1], sides[i + 1]].filter((s) => s !== undefined).map(size);
    return size(side) > STRAIGHT && beside.length > 0 && size(side) > 2.5 * Math.max(...beside);
  });
  const out: (Curve | Point[])[] = [];
  let from = 0;
  const bend = (to: number) => {
    if (to === from) return;
    const [before, after] = [sides[from - 1], sides[to]];
    out.push(...smooth(line.slice(from, to + 1), slack, before && unit(before), after && unit([-after[0], -after[1]])));
  };
  straight.forEach((is, i) => {
    if (!is) return;
    bend(i);
    out.push([line[i], line[i + 1]]);
    from = i + 1;
  });
  bend(line.length - 1);
  return out;
}

/** One bend. Where nothing else is given, its ends point where the line goes; a closed line has no corner there. */
function smooth(points: Point[], slack: number, before?: Point, after?: Point): Curve[] {
  const line = close(points);
  const [first, second, last, previous] = [line[0], line[1], line[line.length - 1], line[line.length - 2]];
  const closed = !before && !after && size(minus(first, last)) < 1e-3 && line.length > 3;
  const start = before ?? unit(minus(second, closed ? previous : first));
  const end = after ?? unit(minus(previous, closed ? second : last));
  return fit(line, start, end, slack);
}

/** The same line with a point at least every few units, so that a curve cannot leave it between two points. */
function close(points: Point[]): Point[] {
  return points.flatMap((p, i) => {
    if (!i) return [p];
    const step = minus(p, points[i - 1]);
    const long = size(step);
    if (long < 1e-3) return [];
    const count = Math.ceil(long / 8);
    return Array.from({ length: count }, (_, k) => plus(points[i - 1], step, (k + 1) / count));
  });
}

function fit(line: Point[], start: Point, end: Point, slack: number): Curve[] {
  const [first, last] = [line[0], line[line.length - 1]];
  if (line.length === 2) {
    const reach = size(minus(last, first)) / 3;
    return [[first, plus(first, start, reach), plus(last, end, reach), last]];
  }
  let share = shares(line);
  let curve = best(line, share, start, end);
  let worst = farthest(line, share, curve);
  for (let i = 0; i < 6 && worst.off > slack && worst.off < slack * 6; i++) {
    share = share.map((t, k) => closer(curve, line[k], t));
    curve = best(line, share, start, end);
    worst = farthest(line, share, curve);
  }
  if (worst.off <= slack) return [curve];
  const k = worst.at;
  const across = unit(minus(line[k - 1], line[k + 1]));
  return [
    ...fit(line.slice(0, k + 1), start, across, slack),
    ...fit(line.slice(k), [-across[0], -across[1]], end, slack),
  ];
}

/** How far along the line every point is, from 0 to 1. */
function shares(line: Point[]) {
  const reach = [0];
  for (let i = 1; i < line.length; i++) reach.push(reach[i - 1] + size(minus(line[i], line[i - 1])));
  return reach.map((r) => r / reach[reach.length - 1]);
}

function best(line: Point[], share: number[], start: Point, end: Point): Curve {
  const [first, last] = [line[0], line[line.length - 1]];
  const c = [0, 0, 0];
  const x = [0, 0];
  line.forEach((p, i) => {
    const t = share[i];
    const s = 1 - t;
    const [b0, b1, b2, b3] = [s * s * s, 3 * s * s * t, 3 * s * t * t, t * t * t];
    const [a, b]: Point[] = [
      [start[0] * b1, start[1] * b1],
      [end[0] * b2, end[1] * b2],
    ];
    c[0] += dot(a, a);
    c[1] += dot(a, b);
    c[2] += dot(b, b);
    const rest: Point = [
      p[0] - first[0] * (b0 + b1) - last[0] * (b2 + b3),
      p[1] - first[1] * (b0 + b1) - last[1] * (b2 + b3),
    ];
    x[0] += dot(a, rest);
    x[1] += dot(b, rest);
  });
  const all = c[0] * c[2] - c[1] * c[1];
  const long = size(minus(last, first));
  let [p, q] = all ? [(x[0] * c[2] - x[1] * c[1]) / all, (c[0] * x[1] - c[1] * x[0]) / all] : [0, 0];
  // Handles that run backwards or too far would make a loop.
  if (Math.min(p, q) < long * 1e-3 || Math.max(p, q) > long) p = q = long / 3;
  return [first, plus(first, start, p), plus(last, end, q), last];
}

function at([a, b, c, d]: Curve, t: number): Point {
  const s = 1 - t;
  const [b0, b1, b2, b3] = [s * s * s, 3 * s * s * t, 3 * s * t * t, t * t * t];
  return [a[0] * b0 + b[0] * b1 + c[0] * b2 + d[0] * b3, a[1] * b0 + b[1] * b1 + c[1] * b2 + d[1] * b3];
}

/** One step of Newton's method towards the place on the curve that is nearest to a point. */
function closer(curve: Curve, point: Point, t: number) {
  const s = 1 - t;
  const [p, q, r] = [minus(curve[1], curve[0]), minus(curve[2], curve[1]), minus(curve[3], curve[2])];
  const speed: Point = [0, 1].map((k) => 3 * (p[k] * s * s + 2 * q[k] * s * t + r[k] * t * t)) as Point;
  const bend: Point = [0, 1].map((k) => 6 * ((q[k] - p[k]) * s + (r[k] - q[k]) * t)) as Point;
  const off = minus(at(curve, t), point);
  const slope = dot(speed, speed) + dot(off, bend);
  return slope ? Math.min(1, Math.max(0, t - dot(off, speed) / slope)) : t;
}

function farthest(line: Point[], share: number[], curve: Curve) {
  let worst = { off: 0, at: line.length >> 1 };
  for (let i = 1; i < line.length - 1; i++) {
    const off = size(minus(at(curve, share[i]), line[i]));
    if (off > worst.off) worst = { off, at: i };
  }
  return worst;
}

/** How far a point lies from the straight way between two others. */
function beside(p: Point, a: Point, b: Point) {
  const [x, y] = [b[0] - a[0], b[1] - a[1]];
  const along = ((p[0] - a[0]) * x + (p[1] - a[1]) * y) / (x * x + y * y || 1);
  const at = Math.min(1, Math.max(0, along));
  return Math.hypot(a[0] + x * at - p[0], a[1] + y * at - p[1]);
}

/** Leaves out points that move the line by less than `slack`. */
export function simple(points: Point[], slack: number): Point[] {
  if (points.length < 3) return points;
  const [a, b] = [points[0], points[points.length - 1]];
  let [far, at] = [0, 0];
  for (let i = 1; i < points.length - 1; i++) {
    const off = beside(points[i], a, b);
    if (off > far) [far, at] = [off, i];
  }
  if (far <= slack) return [a, b];
  return [...simple(points.slice(0, at + 1), slack).slice(0, -1), ...simple(points.slice(at), slack)];
}
