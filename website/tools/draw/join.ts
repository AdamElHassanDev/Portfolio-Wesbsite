// Turns many pieces into few long strokes: ends that nearly touch are closed, straight runs become one line.
import { simple } from './curve.ts';
import type { Point, Solid, Weight } from './model.ts';
import type { Piece } from './pen.ts';

/** One movement of the pen: straight and round parts in a row. */
export interface Stroke {
  weight: Weight;
  /** The highest rank and the largest sizes of its pieces. */
  rank: number;
  size: number;
  whole: number;
  loose?: number;
  set?: string;
  /** The shapes whose edges it draws. */
  solids: Solid[];
  parts: Part[];
}

interface Part {
  points: Point[];
  round: boolean;
}

interface End {
  piece: number;
  /** 0 is the beginning of the piece, 1 its end. */
  side: 0 | 1;
}

const distance = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);

export const lengthOf = ({ parts }: Stroke) =>
  parts.reduce((sum, { points }) => sum + points.reduce((s, p, i) => (i ? s + distance(p, points[i - 1]) : s), 0), 0);

/** Ends closer to each other than this, in pixels, are meant to meet. */
const REACH = 2;
/** Shapes up to this size, in pixels, are drawn completely or not at all, so their lines are not mixed with others. */
export const SMALL = 100;

export function join(pieces: Piece[], pixel: number): Stroke[] {
  const reach = REACH * pixel;
  const list = pieces.map((p) => ({ ...p, points: p.points.map((q): Point => [...q]) }));
  const corners = meet(list, reach);
  rest(list, corners, reach);
  return chain(list, corners, pixel);
}

const tip = (p: Piece, side: 0 | 1) => p.points[side ? p.points.length - 1 : 0];

/** The direction in which a piece runs out of its end. */
function outward(p: Piece, side: 0 | 1): Point {
  const [a, b] = side ? p.points.slice(-2) : [p.points[1], p.points[0]];
  const long = distance(a, b) || 1;
  return [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
}

/** Ends that lie close together move to one common point: where their lines cross, or else their middle. */
function meet(list: Piece[], reach: number): End[][] {
  const ends: End[] = list.flatMap((_, piece): End[] => [
    { piece, side: 0 },
    { piece, side: 1 },
  ]);
  const cells = new Map<string, End[]>();
  const corners: End[][] = [];
  const cell = (p: Point) => p.map((x) => Math.floor(x / reach));
  for (const end of ends) {
    const p = tip(list[end.piece], end.side);
    const [cx, cy] = cell(p);
    let home: End[] | undefined;
    for (let i = -1; i <= 1 && !home; i++)
      for (let j = -1; j <= 1 && !home; j++)
        for (const other of cells.get(`${cx + i},${cy + j}`) ?? [])
          if (other.piece !== end.piece && distance(tip(list[other.piece], other.side), p) < reach) {
            home = corners.find((c) => c.includes(other));
            break;
          }
    if (home && !home.some((e) => e.piece === end.piece)) home.push(end);
    else corners.push([end]);
    const key = `${cx},${cy}`;
    cells.set(key, [...(cells.get(key) ?? []), end]);
  }
  for (const corner of corners) {
    if (corner.length < 2) continue;
    const spots = corner.map((e) => tip(list[e.piece], e.side));
    const middle: Point = [0, 1].map((k) => spots.reduce((sum, p) => sum + p[k], 0) / spots.length) as Point;
    const place = crossing(list, corner) ?? middle;
    const at = distance(place, middle) < reach * 1.5 ? place : middle;
    for (const e of corner) list[e.piece].points[e.side ? list[e.piece].points.length - 1 : 0] = [...at];
  }
  return corners;
}

/** Where the two straightest lines of a corner cross. */
function crossing(list: Piece[], corner: End[]): Point | null {
  const straight = corner.filter((e) => !list[e.piece].round);
  for (const [i, a] of straight.entries())
    for (const b of straight.slice(i + 1)) {
      const [p, q] = [tip(list[a.piece], a.side), tip(list[b.piece], b.side)];
      const [u, v] = [outward(list[a.piece], a.side), outward(list[b.piece], b.side)];
      const turn = u[0] * v[1] - u[1] * v[0];
      if (Math.abs(turn) < 0.25) continue;
      const t = ((q[0] - p[0]) * v[1] - (q[1] - p[1]) * v[0]) / turn;
      return [p[0] + u[0] * t, p[1] + u[1] * t];
    }
  return null;
}

/** An end that stops just before or behind another line is moved onto it. */
function rest(list: Piece[], corners: End[][], reach: number) {
  const grid = new Map<string, [number, number][]>();
  const size = reach * 4;
  list.forEach((piece, i) => {
    for (let k = 1; k < piece.points.length; k++) {
      const [a, b] = [piece.points[k - 1], piece.points[k]];
      const count = Math.ceil(distance(a, b) / size) + 1;
      const seen = new Set<string>();
      for (let s = 0; s <= count; s++) {
        const key = [0, 1].map((c) => Math.floor((a[c] + ((b[c] - a[c]) * s) / count) / size)).join();
        if (!seen.has(key)) grid.set(key, [...(grid.get(key) ?? []), [i, k]]);
        seen.add(key);
      }
    }
  });
  for (const corner of corners) {
    if (corner.length > 1) continue;
    const [{ piece, side }] = corner;
    const p = tip(list[piece], side);
    const u = outward(list[piece], side);
    let best = { t: Infinity };
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++)
        for (const [other, k] of grid.get(`${Math.floor(p[0] / size) + i},${Math.floor(p[1] / size) + j}`) ?? []) {
          if (other === piece) continue;
          const [a, b] = [list[other].points[k - 1], list[other].points[k]];
          const long = distance(a, b);
          if (long < 1e-6) continue;
          const v: Point = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
          const turn = u[0] * v[1] - u[1] * v[0];
          if (Math.abs(turn) < 0.2) continue;
          const t = ((a[0] - p[0]) * v[1] - (a[1] - p[1]) * v[0]) / turn;
          const s = ((a[0] - p[0]) * u[1] - (a[1] - p[1]) * u[0]) / turn;
          if (s < -reach || s > long + reach || Math.abs(t) > reach * 1.6 || Math.abs(t) >= Math.abs(best.t)) continue;
          best = { t };
        }
    if (best.t === Infinity) continue;
    list[piece].points[side ? list[piece].points.length - 1 : 0] = [p[0] + u[0] * best.t, p[1] + u[1] * best.t];
  }
}

/** Whether one stroke may draw both. */
const together = (a: Piece, b: Piece, pixel: number) =>
  a.weight === b.weight && a.set === b.set && (a.solid === b.solid || Math.min(a.size, b.size) > SMALL * pixel);

/** Goes from piece to piece as long as there is one that continues, the straightest one first. */
function chain(list: Piece[], corners: End[][], pixel: number): Stroke[] {
  const home = new Map<string, End[]>();
  for (const corner of corners) for (const e of corner) home.set(`${e.piece},${e.side}`, corner);
  const next = new Map<string, End>();
  for (const corner of corners) {
    const pairs: { a: End; b: End; turn: number }[] = [];
    corner.forEach((a, i) =>
      corner.slice(i + 1).forEach((b) => {
        const [one, other] = [list[a.piece], list[b.piece]];
        if (!together(one, other, pixel)) return;
        const [u, v] = [outward(one, a.side), outward(other, b.side)];
        pairs.push({ a, b, turn: u[0] * v[0] + u[1] * v[1] });
      }),
    );
    for (const { a, b } of pairs.sort((x, y) => x.turn - y.turn)) {
      const [p, q] = [`${a.piece},${a.side}`, `${b.piece},${b.side}`];
      if (next.has(p) || next.has(q)) continue;
      next.set(p, b);
      next.set(q, a);
    }
  }

  const used = new Set<number>();
  const walk = (start: End): Omit<Stroke, 'weight'> => {
    // Goes backwards to the very beginning first.
    let at = start;
    for (let guard = 0; guard < list.length; guard++) {
      const before = next.get(`${at.piece},${at.side}`);
      if (!before || before.piece === start.piece) break;
      at = { piece: before.piece, side: before.side ? 0 : 1 };
    }
    const parts: Part[] = [];
    const solids: Solid[] = [];
    let [rank, size, whole] = [-Infinity, 0, 0];
    let loose: number | undefined;
    for (let here: End | undefined = at; here && !used.has(here.piece);) {
      const { points, round, solid, ...own } = list[here.piece];
      [rank, size, whole] = [Math.max(rank, own.rank), Math.max(size, own.size), Math.max(whole, own.whole)];
      loose ??= own.loose;
      if (solid) solids.push(solid);
      used.add(here.piece);
      parts.push({ points: here.side ? [...points].reverse() : points, round });
      here = next.get(`${here.piece},${here.side ? 0 : 1}`);
    }
    return { rank, size, whole, loose, set: list[start.piece].set, solids, parts: merge(parts, REACH * pixel) };
  };
  return list.flatMap((piece, i): Stroke[] =>
    used.has(i) ? [] : [{ weight: piece.weight, ...walk({ piece: i, side: 0 }) }],
  );
}

/** Neighbouring parts of the same kind become one, without points that lie on a straight line anyway. */
function merge(parts: Part[], reach: number): Part[] {
  const out: Part[] = [];
  for (const { points, round } of parts) {
    const last = out[out.length - 1];
    if (last && last.round === round && (!round || smoothly(last.points, points, reach)))
      last.points.push(...points.slice(1));
    else out.push({ points: [...points], round });
  }
  return out.map((p) => ({ ...p, points: p.round ? p.points : simple(p.points, reach * 0.4) }));
}

/** Whether one line goes on where the other one ends. Their very last steps may have been bent to make them meet. */
function smoothly(a: Point[], b: Point[], reach: number) {
  const way = (line: Point[]) => {
    const far = line.find((p) => distance(p, line[0]) > reach * 2) ?? line[line.length - 1];
    return [far[0] - line[0][0], far[1] - line[0][1]];
  };
  const [u, v] = [way([...a].reverse()), way(b)];
  return -(u[0] * v[0] + u[1] * v[1]) > 0.7 * Math.hypot(...u) * Math.hypot(...v);
}
