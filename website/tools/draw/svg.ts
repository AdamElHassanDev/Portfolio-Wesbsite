// Writes a picture as an SVG file, as short as possible: whole numbers, steps instead of places, no word twice.
import { lerp } from '../../src/world/math.ts';
import { curves } from './curve.ts';
import type { Stroke } from './join.ts';
import type { Point, Weight } from './model.ts';
import type { Picture } from './paper.ts';
import type { Arc } from './pen.ts';
import type { Sheet } from './view.ts';

export interface Move {
  /** A line, a curve with two handles, or an arc with one. */
  letter: 'l' | 'c' | 'q';
  points: Point[];
}

interface Trace {
  start: Point;
  moves: Move[];
}

const whole = (p: Point): Point => [Math.round(p[0]), Math.round(p[1])];

/** Moves between whole numbers. Rounding happens on places, so errors never add up. */
function trace(from: Point, moves: Move[]): Trace {
  const start = whole(from);
  let here = start;
  const real = moves.flatMap(({ letter, points }): Move[] => {
    const rounded = points.map(whole);
    const stays = rounded.every((p) => p[0] === here[0] && p[1] === here[1]);
    here = rounded[rounded.length - 1];
    return stays ? [] : [{ letter, points: rounded }];
  });
  return { start, moves: real };
}

/** How far a curve may stray from its line, in pixels. */
const SLACK = 0.6;

function ofStroke({ parts, loose = SLACK }: Stroke, pixel: number): Trace {
  const moves = parts.flatMap(({ points, round }): Move[] =>
    round && points.length > 2
      ? curves(points, loose * pixel).map(([, ...next]): Move => ({
          letter: next.length > 1 ? 'c' : 'l',
          points: next,
        }))
      : points.slice(1).map((p) => ({ letter: 'l', points: [p] })),
  );
  return trace(parts[0].points[0], moves);
}

const ofLeaves = (row: Arc[]) =>
  trace(
    row[0][0],
    row.map(([, a, b]): Move => ({ letter: 'q', points: [a, b] })),
  );

const endOf = (t: Trace) => t.moves[t.moves.length - 1].points.at(-1) ?? t.start;

function turned(t: Trace): Trace {
  const places = [t.start, ...t.moves.map((m) => m.points[m.points.length - 1])];
  const moves = t.moves.map((m, i): Move => ({
    letter: m.letter,
    points: [...m.points.slice(0, -1).reverse(), places[i]],
  }));
  return { start: endOf(t), moves: moves.reverse() };
}

/** The next stroke always starts near the end of the last one: small steps are short to write. */
function sorted(traces: Trace[]) {
  const left = new Set(traces);
  const out: Trace[] = [];
  let here: Point = [0, 0];
  while (left.size) {
    let best = { off: Infinity, trace: traces[0], back: false };
    for (const t of left)
      for (const back of [false, true]) {
        const p = back ? endOf(t) : t.start;
        const off = Math.abs(p[0] - here[0]) + Math.abs(p[1] - here[1]);
        if (off < best.off) best = { off, trace: t, back };
      }
    left.delete(best.trace);
    const next = best.back ? turned(best.trace) : best.trace;
    out.push(next);
    here = endOf(next);
  }
  return out;
}

/** The value of the d attribute. */
function pathData(traces: Trace[]) {
  let text = '';
  let [letter, here]: [string, Point] = ['', [0, 0]];
  const write = (command: string, numbers: number[]) => {
    // After a move, plain pairs of numbers already mean lines.
    const same = command === letter || (command === 'l' && letter === 'm');
    numbers.forEach((n, i) => {
      if (i === 0 && !same) text += command;
      else if (n >= 0) text += ' ';
      text += n;
    });
    letter = command;
  };
  for (const { start, moves } of sorted(traces)) {
    write('m', [start[0] - here[0], start[1] - here[1]]);
    here = start;
    for (const { letter: kind, points } of moves) {
      const steps = points.flatMap((p) => [p[0] - here[0], p[1] - here[1]]);
      if (kind === 'l' && steps[1] === 0) write('h', [steps[0]]);
      else if (kind === 'l' && steps[0] === 0) write('v', [steps[1]]);
      else write(kind, steps);
      here = points[points.length - 1];
    }
  }
  return text;
}

function traces(strokes: Stroke[], weight: Weight, { pixel }: Sheet, crowns: Picture['crowns'] = []) {
  const lines = strokes.filter((s) => s.weight === weight).map((s) => ofStroke(s, pixel));
  return [...lines, ...crowns.flatMap((c) => c.rows).map(ofLeaves)].filter((t) => t.moves.length);
}

/** All strokes of one weight, and leaves, which are always fine. */
export const strokePath = (...drawn: Parameters<typeof traces>) => pathData(traces(...drawn));

/** Straight steps by which a bend is measured. */
const STEPS = 6;

function lengthOf({ start, moves }: Trace) {
  let [long, here] = [0, start];
  for (const { points } of moves) {
    let bend = [here, ...points];
    const from = bend;
    for (let i = 1; i <= STEPS; i++) {
      // De Casteljau: the same for lines, arcs and curves.
      bend = from;
      while (bend.length > 1) bend = bend.slice(1).map((p, k): Point => lerp(bend[k], p, i / STEPS) as Point);
      long += Math.hypot(bend[0][0] - here[0], bend[0][1] - here[1]);
      [here] = bend;
    }
  }
  return long;
}

/** The same, ready to be drawn in by the page: a dash of 1 is as long as the longest line of the path. */
export function growingPath(...drawn: Parameters<typeof traces>) {
  const all = traces(...drawn);
  const long = all.map(lengthOf);
  const share = long.reduce((sum, l) => sum + l, 0) / Math.max(...long);
  return all.length ? `pathLength="${share.toFixed(2)}" d="${pathData(all)}"` : '';
}

/** Lines that were made by hand. One that is shorter than a whole number is none. */
export const flatPath = (lines: { from: Point; moves: Move[] }[]) =>
  pathData(lines.map(({ from, moves }) => trace(from, moves)).filter((t) => t.moves.length));
