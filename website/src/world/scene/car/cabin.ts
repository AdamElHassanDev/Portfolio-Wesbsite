import { curved, type Builder, type Style, type Surface } from '../../builder.ts';
import { mix, norm, type Vec } from '../../math.ts';
import { list, rise } from './body.ts';
import { outline, through } from './outline.ts';
import { GLASS, TRIM, belt, stretch, type Way } from './skin.ts';

/** The cabin where it stands on the body, and where its walls end under the roof. */
const FOOT = outline(-0.42, 0.765, [1.495, 8, 5], [1.5, 5, 2.4]);
const TOP = outline(-0.72, 0.585, [0.86, 6, 4], [0.9, 5, 2.6]);
const RIM = 1.4;
const CROWN = 0.055;

/** On the way from the foot (0) to the roof (1): how far the wall has come in, and how high it has come. */
const LEAN = through([
  [0, 0],
  [0.5, 0.44],
  [0.85, 0.78],
  [0.95, 0.91],
  [1, 1],
]);
const RISE = through([
  [0, 0],
  [0.5, 0.52],
  [0.85, 0.9],
  [0.95, 0.985],
  [1, 1],
]);

const beside =
  (o: typeof FOOT, from: number, to: number): Way =>
  (u) =>
    o.beside(mix(from, to, u));

/** Panes and pillars from the middle of the tail to the middle of the nose, at the foot and at the roof. */
const STRIPS: [columns: number, kind: 'pane' | 'paint' | 'trim', foot: Way, top: Way][] = [
  [4, 'pane', stretch(0, FOOT.behind(0.585)), stretch(0, TOP.behind(0.455))],
  [3, 'paint', stretch(FOOT.behind(0.585), FOOT.beside(-1.66)), stretch(TOP.behind(0.455), TOP.beside(-1.44))],
  [2, 'pane', beside(FOOT, -1.66, -1.25), beside(TOP, -1.44, -1.18)],
  [1, 'trim', beside(FOOT, -1.25, -1.17), beside(TOP, -1.18, -1.1)],
  [3, 'pane', beside(FOOT, -1.17, -0.42), beside(TOP, -1.1, -0.48)],
  [1, 'trim', beside(FOOT, -0.42, -0.32), beside(TOP, -0.48, -0.38)],
  [4, 'pane', beside(FOOT, -0.32, 0.62), beside(TOP, -0.38, 0)],
  [2, 'paint', stretch(FOOT.beside(0.62), FOOT.ahead(0.655)), stretch(TOP.beside(0), TOP.ahead(0.455))],
  [5, 'pane', stretch(FOOT.ahead(0.655), Math.PI), stretch(TOP.ahead(0.455), Math.PI)],
];

/** The right half of the walls: dark rubber around the foot, and the panes between their pillars. */
export function windows(b: Builder, paint: Style) {
  const styles = { pane: GLASS, paint, trim: TRIM };
  for (const [columns, kind, foot, top] of STRIPS) {
    const band = (rows: number, low: number, high: number, style: Style, size: [number, number]) =>
      b.surface(
        columns,
        rows,
        curved((u, v) => wall(foot(u), top(u), mix(low, high, v))),
        style,
        size,
      );
    band(1, 0, 0.07, TRIM, [2, 1]);
    band(4, 0.07, 0.9, styles[kind], [2, 2]);
    band(2, 0.9, 1, paint, [2, 1]);
  }
}

function wall(foot: number, top: number, up: number): Vec {
  const [x0, z0] = FOOT.at(foot);
  const [x1, z1] = TOP.at(top);
  // The windscreen stands on the bonnet, which is higher in its middle.
  const low = belt(x0) + (x0 > 0.5 ? rise(x0) * (1 - (z0 / 0.765) ** 4) : 0);
  return [mix(x0, x1, LEAN(up)), mix(low, RIM, RISE(up)), mix(z0, z1, LEAN(up))];
}

/** The roof in lines from one side to the other, which begin and end where the walls end. */
export function roof(b: Builder, paint: Style) {
  const ends = STRIPS.flatMap(([columns, , , top], i) =>
    Array.from({ length: columns + (i === STRIPS.length - 1 ? 1 : 0) }, (_, k) => top(k / columns)),
  );
  const way = list(ends);
  const at: Surface = (u, v) => {
    const [x, half] = TOP.at(way(v));
    const across = u * 2 - 1;
    // The lines have more corners near the edge, where the roof is round.
    const z = half * Math.sign(across) * (1 - (1 - Math.abs(across)) ** 1.6);
    const [reach, dx, dz] = TOP.reach(x, z);
    return [[x, RIM + CROWN * (1 - reach), z], norm([CROWN * dx, 1, CROWN * dz])];
  };
  b.surface(8, ends.length - 1, at, paint, [4, 5]);
}
