// The front of the apartment block: its lit windows are the letters of a word.
import { add, type Vec } from '../../../src/world/math.ts';
import type { Frame } from '../../../src/world/render/frame.ts';
import { CELL, FLATS } from '../../../src/world/render/storey.ts';
import type { Model, Point } from '../model.ts';

/** Brightness from which a window belongs to a letter, and not to somebody who is still awake. */
const LIT = 128;
/** Between two balconies the building comes forward: windows 3 and 4 of eight. */
const BAY = [3, 5];

/** Floors and bays are drawn on the dark wall only, so the letters stay white, like light. */
export function front(model: Model, { columns, rows, at, light }: NonNullable<Frame['block']>) {
  const place = ([x, y]: Point): Vec => add(at, [(x - columns / 2) * CELL[0], y * CELL[1], 0.1]);
  const lit = (x: number, y: number) => x >= 0 && y >= 0 && x < columns && y < rows && light[y * columns + x] > LIT;
  const [wide, high] = [(columns / 2) * CELL[0], rows * CELL[1]];
  model.box(at[0] - wide, at[1] - 0.2, at[2] - 10, at[0] + wide, at[1] + high, at[2]);

  for (const loop of outlines(lit, columns, rows))
    model.line([...loop, loop[0]].map(place), { weight: 'outline', rank: 3 });
  for (let y = 1; y < rows; y++)
    for (const [a, b] of stretches(columns, (x) => !lit(x, y) && !lit(x, y - 1)))
      model.line([place([a, y]), place([b, y])], { set: 'floors' });
  for (let x = 1; x < columns; x++)
    if (BAY.includes(x % FLATS))
      for (const [a, b] of stretches(rows, (y) => !lit(x, y) && !lit(x - 1, y)))
        model.line([place([x, a]), place([x, b])], { rank: 1 });
}

/** The longest rows of neighbours for which something is true, as first and behind the last. */
function stretches(count: number, is: (i: number) => boolean): Point[] {
  const out: Point[] = [];
  for (let i = 0, from = 0; i <= count; i++) {
    if (i < count && is(i)) continue;
    if (i > from) out.push([from, i]);
    from = i + 1;
  }
  return out;
}

/** The outlines of all lit areas: closed lines along the edges of the windows, from corner to corner. */
function outlines(lit: (x: number, y: number) => boolean, columns: number, rows: number): Point[][] {
  const next = new Map<string, Point[]>();
  const edge = (from: Point, to: Point) => next.set(`${from}`, [...(next.get(`${from}`) ?? []), to]);
  for (let y = 0; y < rows; y++)
    for (let x = 0; x < columns; x++) {
      if (!lit(x, y)) continue;
      if (!lit(x, y - 1)) edge([x, y], [x + 1, y]);
      if (!lit(x + 1, y)) edge([x + 1, y], [x + 1, y + 1]);
      if (!lit(x, y + 1)) edge([x + 1, y + 1], [x, y + 1]);
      if (!lit(x - 1, y)) edge([x, y + 1], [x, y]);
    }
  const loops: Point[][] = [];
  for (const [key, ways] of next)
    while (ways.length) {
      const loop: Point[] = [key.split(',').map(Number) as Point];
      let here = ways.pop();
      while (here && `${here}` !== key) {
        loop.push(here);
        here = next.get(`${here}`)?.pop();
      }
      loops.push(loop.filter((p, i) => bends(loop[(i || loop.length) - 1], p, loop[(i + 1) % loop.length])));
    }
  return loops;
}

const bends = (a: Point, b: Point, c: Point) => (b[0] - a[0]) * (c[1] - b[1]) !== (b[1] - a[1]) * (c[0] - b[0]);
