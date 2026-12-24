// The house of the story, smaller and cut open along its south side, so that one can look into the rooms.
// Metres: x points east, y up, z south. The cut lies at z = 0. All of it is drawn with the fine line.
import type { Vec } from '../../../src/world/math.ts';
import { Model, type Point } from '../model.ts';
import { chair, pot, ring, table, upright } from './things.ts';

/** Outer edges, the wall between terrace and upper room, the back wall of the rooms, and all heights. */
export const HOME = {
  west: -3.4,
  middle: 0,
  east: 6,
  back: -2.8,
  ground: 0.12,
  ceiling: 2.9,
  upper: 3.12,
  upperCeiling: 5.85,
  roof: 6.07,
  rail: 6.55,
} as const;

const { west, middle, back, ground, ceiling, upper, upperCeiling, roof, rail } = HOME;
const WALL = 0.2;
const TERRACE_RAIL = upper + 0.86;
/** The door of a shop is open and this high. */
const DOOR = 2.25;

export interface Options {
  east?: number;
  /** Where the wall between the two rooms downstairs stands. */
  inner?: number;
  /** Downstairs is a shop with its door to the west; the upper floor keeps its south wall. */
  shop?: boolean;
}

/** What the saw went through: the ground, walls, floors and the roof. */
export function cuts({ east = HOME.east, inner = middle, shop = false }: Options = {}): Point[][] {
  const [low, thick] = [-0.12, 0.1];
  const land: Point[][] = [
    // West of the house the land falls towards the sea.
    [
      [west, 0.02],
      [west - 1, -0.03],
      [west - 4, -0.3],
      [west - 4, -0.3 - thick],
      [west - 1, -0.03 - thick],
      [west, low + 0.04],
    ],
    [
      [east, 0.02],
      [east + 9, 0.02],
      [east + 9, 0.02 - thick],
      [east, 0.02 - thick],
    ],
  ];
  const downstairs = [
    [west, low, east, ground],
    [west, shop ? DOOR : ground, west + WALL, ceiling],
    [inner - 0.08, ground, inner + 0.08, ceiling],
    [east - WALL, ground, east, ceiling],
    [west, ceiling, east, upper],
  ];
  const upstairs = [
    [west, upper, west + 0.15, TERRACE_RAIL],
    [middle - 0.1, upper, middle + 0.1, rail],
    [east - WALL, upper, east, rail],
    [middle, upperCeiling, east, roof],
    // A column that waits for the next floor, as on every roof here.
    [east - 0.28, rail, east, rail + 0.42],
  ];
  const walls = [...downstairs, ...(shop ? [] : upstairs)];
  return [
    ...land,
    ...walls.map(([x0, y0, x1, y1]): Point[] => [
      [x0, y0],
      [x1, y0],
      [x1, y1],
      [x0, y1],
    ]),
  ];
}

export function home({ east = HOME.east, inner = middle, shop = false }: Options = {}) {
  const m = new Model({ weight: 'detail' });
  m.box(west, shop ? DOOR : 0, back - WALL, west + WALL, shop ? upper : TERRACE_RAIL, 0);
  m.box(east - WALL, 0, back - WALL, east, rail, 0);
  m.box(west, 0, back, east - WALL, ground, 0);
  m.box(inner - 0.08, ground, back, inner + 0.08, ceiling, 0);
  m.box(west, 0, back - WALL, east - WALL, upper, back);
  m.box(west + WALL, ceiling, back - WALL, east - WALL, upper, 0);
  m.box(middle, upper, back - WALL, east - WALL, rail, back);
  m.box(middle, upperCeiling, back, east - WALL, roof, 0);
  if (shop) facade(m, east);
  else {
    m.box(middle - 0.1, upper, back - WALL, middle + 0.1, rail, 0);
    rebar(m, east);
  }
  livingRoom(m);
  terrace(m, !shop);
  garden(m);
  return m;
}

/** The upper floor from outside: the edge of the terrace, a door and a window. */
function facade(m: Model, east: number) {
  m.box(west, upper, -0.15, middle + 0.2, TERRACE_RAIL, 0);
  m.box(middle, upper, -0.6, east, rail, -0.4);
  const front = -0.39;
  m.line(ring(0.6, upper + 0.05, 1.45, upper + 2.1, front));
  m.line(upright(1.36, upper + 1, upper + 1.14, front));
  const [x0, x1] = [2.1, east - 0.8];
  m.line(ring(x0, upper + 0.9, x1, upper + 2.1, front));
  m.line(ring(x0 - 0.08, upper + 0.82, x1 + 0.08, upper + 0.9, front));
  m.line(upright((x0 + x1) / 2, upper + 0.9, upper + 2.1, front));
}

/** Iron that sticks out of the column on the roof. */
function rebar(m: Model, east: number) {
  for (const [dx, lean] of [
    [0.05, -0.03],
    [0.14, 0.02],
    [0.23, 0.05],
  ])
    m.line([
      [east - 0.28 + dx, rail + 0.42, 0],
      [east - 0.28 + dx + lean, rail + 0.86, 0],
    ]);
}

/** Behind the terrace, under the clay roof. */
function livingRoom(m: Model) {
  const [x0, x1, z] = [west + 0.25, middle - 0.1, -2.1];
  m.box(x0, upper, -5, x1, 5.1, z);
  for (const [a, b] of [
    [x0 + 0.22, x0 + 1.48],
    [x0 + 1.7, x0 + 2.96],
  ]) {
    m.line(ring(a, upper, b, 4.95, z + 0.01));
    m.line(ring(a + 0.07, upper + 0.07, b - 0.07, 4.88, z + 0.01), { rank: -1 });
    m.line(upright((a + b) / 2, upper, 4.95, z + 0.01));
  }
  const west0 = x0 - 0.35;
  const at = (t: number, lift: number): Vec[] => [west0, x1].map((x) => [x, 5 + 1.75 * t + lift, z + 0.5 - 4.6 * t]);
  const [[a, b], [c, d], [e, f], [g, h]] = [at(0, 0), at(1, 0), at(0, 0.13), at(1, 0.13)];
  m.solid([
    [e, f, h, g],
    [a, b, f, e],
    [b, a, c, d],
    [a, e, g, c],
  ]);
  // Rows of clay tiles, drawn here and there.
  for (let k = 1; k < 18; k++) m.line(at(k / 18, 0.14), { hint: 0.32, rank: -1 });
  m.turned(
    [-2.35, 5.6, -3.4],
    [
      [0.09, 0],
      [0.09, 1.35],
    ],
  );
  m.turned(
    [-2.35, 7, -3.4],
    [
      [0.17, 0],
      [0.02, 0.13],
    ],
  );
}

function terrace(m: Model, plants: boolean) {
  table(m, [-1.98, upper, -0.95], 0.42);
  chair(m, [-2.68, upper, -0.95], 1);
  chair(m, [-1.28, upper, -0.95], -1);
  if (plants) pot(m, [-0.42, upper, -1.7], 1);
}

/** The ground, and the wall along the end of the garden. */
function garden(m: Model) {
  m.solid(
    [
      [
        [-16, 0, 0],
        [16, 0, 0],
        [16, 0, -9],
        [-16, 0, -9],
      ],
    ],
    { silent: true },
  );
  m.box(-14, 0, -7.2, 14, 0.8, -6.9);
  m.box(-14, 0.8, -7.27, 14, 0.9, -6.83);
}
