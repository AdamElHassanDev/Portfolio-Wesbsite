// Writes a picture as an SVG file, as short as possible: whole numbers, steps instead of places, no word twice.
import { curves } from './curve.ts';
import type { Stroke } from './join.ts';
import type { Point, Weight } from './model.ts';
import type { Picture } from './paper.ts';
import type { Arc } from './pen.ts';
import type { Sheet } from './view.ts';

interface Move {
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

function ofStroke({ parts }: Stroke, slack: number): Trace {
  const moves = parts.flatMap(({ points, round }): Move[] =>
    round && points.length > 2
      ? curves(points, slack).map(([, a, b, c]) => ({ letter: 'c', points: [a, b, c] }))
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

export function svg({ strokes, crowns }: Picture, { width, height, pixel }: Sheet, widths: Record<Weight, number>) {
  const path = (weight: Weight) => {
    const lines = strokes.filter((s) => s.weight === weight).map((s) => ofStroke(s, 0.6 * pixel));
    const all = weight === 'detail' ? [...lines, ...crowns.flatMap((c) => c.rows).map(ofLeaves)] : lines;
    const data = pathData(all.filter((t) => t.moves.length));
    return data && `<path stroke-width="${+(widths[weight] * pixel).toFixed(1)}" d="${data}"/>`;
  };
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">${path('detail')}${path('outline')}</svg>\n`;
}
