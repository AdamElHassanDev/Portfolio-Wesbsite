// Water from a deep well: the sun lifts it into a tank on the hill, and from there it runs down by itself.
import type { Vec } from '../../../src/world/math.ts';
import { Model, rounded, type Point } from '../model.ts';
import { seen } from '../services/eye.ts';
import { inverter, panels, rectangle, slope } from '../services/gear.ts';
import { standing } from '../services/people.ts';
import type { Section } from '../services/section.ts';
import { loop, pot, ring, upright } from '../services/things.ts';

const STRONG = { weight: 'outline', rank: 3 } as const;
const FINE = { weight: 'detail', rank: 3 } as const;

/** Where things stand from west to east, and how high the hill is. */
interface Places {
  left: number;
  right: number;
  panels: [x: number, count: number];
  drive: number;
  well: number;
  slope: [foot: number, top: number];
  hill: number;
  tank: [west: number, east: number];
  /** Where the hill ends with a wall. */
  edge: number;
  /** The ground behind the hill. */
  low: number;
  house?: [west: number, east: number];
}
export const WIDE: Places = {
  left: -7.3,
  right: 15.4,
  panels: [-7, 4],
  drive: -1.2,
  well: 0.75,
  slope: [1.9, 6.2],
  hill: 4.4,
  tank: [6.8, 9.7],
  edge: 10.4,
  low: 0,
  house: [11.7, 15],
};
export const SMALL: Places = {
  left: -4.9,
  right: 5.5,
  panels: [-4.85, 2],
  drive: -1.5,
  well: 0.1,
  slope: [1, 2.2],
  hill: 4.4,
  tank: [2.45, 4.2],
  edge: 4.55,
  low: 0,
};

const [BOTTOM, WATER, SENSOR] = [-4.9, -2.15, -2.95];
/** The pump hangs in the well, its motor below. */
const PUMP = { low: -4.65, middle: -4, high: -3.4, half: 0.24 };
/** The inner half of the pipe in the ground, and its wall. */
const [HALF, WALL] = [0.52, 0.12];
const LAND = 0.12;
const DEEP = 2.2;

/** The surface of the land as a line that has the same strength on a slope. */
function land(points: Point[]): Point[] {
  const down = points.map(([x, y], i): Point => {
    const [a, b] = [points[Math.max(0, i - 1)], points[i + 1] ?? points[i]];
    const [into, out] = [Math.atan2(y - a[1], x - a[0]), Math.atan2(b[1] - y, b[0] - x)];
    const [first, last] = [i ? into : out, b === points[i] ? into : out];
    const [middle, half] = [(first + last) / 2, (last - first) / 2];
    const far = LAND / Math.cos(half);
    return [x + Math.sin(middle) * far, y - Math.cos(middle) * far];
  });
  return [...down, ...[...points].reverse()];
}

function cuts({ left, right, well, slope: [foot, top], hill, tank, edge, low, house }: Places): Point[][] {
  const [inner, outer] = [HALF, HALF + WALL];
  // The well is deeper than the paper: its wall is broken off in the middle.
  const wall = (x0: number, x1: number): Point[][] => [
    [
      [x0, 0.25],
      [x1, 0.25],
      [x1, -1.18],
      [x0, -1.3],
    ],
    [
      [x0, -1.5],
      [x1, -1.38],
      [x1, BOTTOM],
      [x0, BOTTOM],
    ],
  ];
  const [west, east] = tank;
  return [
    land([
      [left - 1, 0],
      [well - outer, 0],
    ]),
    land([
      [well + outer, 0],
      [foot, 0],
      [top, hill],
      [edge, hill],
    ]),
    rectangle(edge - 0.2, low - LAND, edge, hill),
    rectangle(edge, low - LAND, right + 1, low),
    ...wall(well - outer, well - inner),
    ...wall(well + inner, well + outer),
    rectangle(well - outer, BOTTOM - WALL, well + outer, BOTTOM),
    rectangle(well - outer - 0.08, 0.25, well + outer + 0.08, 0.34),
    rectangle(west, hill, east, hill + 0.2),
    rectangle(west, hill, west + 0.18, hill + DEEP),
    rectangle(east - 0.18, hill, east, hill + DEEP),
    rectangle(west, hill + DEEP, east, hill + DEEP + 0.16),
    ...(house ? rooms(house, low) : []),
  ];
}

const ROOM = { floor: 0.14, ceiling: 2.75, roof: 2.95, rail: 3.35 };

const rooms = ([west, east]: [number, number], low: number): Point[][] => [
  rectangle(west, low - LAND, east, low + ROOM.floor),
  rectangle(west, low, west + 0.18, low + ROOM.rail),
  rectangle(east - 0.18, low, east, low + ROOM.rail),
  rectangle(west, low + ROOM.ceiling, east, low + ROOM.roof),
];

/** A line on the paper, with a shape behind it that hides what is farther away. */
function flat(m: Model, outline: Point[], look: typeof STRONG | typeof FINE, z = 0.02) {
  m.plate(outline, z - 0.01, z, { silent: true });
  m.line(loop(outline, z + 0.002), { ...look, round: true });
}

function submersible(m: Model, x: number) {
  const { low, middle, high, half } = PUMP;
  flat(m, rounded(x - half, low, half * 2, high - low, 0.1), STRONG);
  for (const y of [middle, middle + 0.14])
    m.line(
      [
        [x - half, y, 0.03],
        [x + half, y, 0.03],
      ],
      FINE,
    );
}

/** The surface of water and a few strokes below it. */
function water(m: Model, x0: number, x1: number, y: number, strokes: [from: number, to: number, down: number][]) {
  const at = (t: number, down = 0): Vec => [x0 + (x1 - x0) * t, y - down, -0.02];
  m.line([at(0), at(1)], FINE);
  for (const [from, to, down] of strokes) m.line([at(from, down), at(to, down)], FINE);
}

/** The house of the site with one room below and the room under tiles on its roof. */
function house(m: Model, [west, east]: [number, number], low: number) {
  const back = -2.4;
  const [floor, ceiling, roof, rail] = [ROOM.floor, ROOM.ceiling, ROOM.roof, ROOM.rail].map((y) => low + y);
  m.box(west, low, back - 0.2, west + 0.18, rail, 0);
  m.box(east - 0.18, low, back - 0.2, east, rail, 0);
  m.box(west, low, back - 0.2, east, rail, back);
  // They end at the wall that faces us, so the corner between them is drawn too.
  m.box(west, low, back, east - 0.18, floor, 0);
  m.box(west, ceiling, back, east - 0.18, roof, 0);
  // The sink under the tap, and somebody in front of it.
  m.box(west + 0.18, floor, -1.2, west + 0.72, floor + 0.84, -0.5);
  standing(m, [west + 1.3, floor, -0.85], -1);

  const [x0, x1, z] = [west + 0.7, east - 0.35, -1.5];
  const eaves = roof + 1.75;
  m.box(x0, roof, -4, x1, eaves, z);
  m.line(ring(x0 + 0.3, roof, x0 + 1, roof + 1.5, z + 0.01));
  const at = (t: number, lift: number): Vec[] =>
    [x0 - 0.25, x1 + 0.25].map((x) => [x, eaves + 0.95 * t + lift, z + 0.4 - 2.6 * t]);
  const [[a, b], [c, d], [e, f], [g, h]] = [at(0, 0), at(1, 0), at(0, 0.12), at(1, 0.12)];
  m.solid([
    [e, f, h, g],
    [a, b, f, e],
    [b, a, c, d],
    [a, e, g, c],
    [b, d, h, f],
  ]);
  // Rows of tiles, drawn here and there.
  for (const [t, from, to] of [
    [0.14, 0.06, 0.62],
    [0.28, 0.1, 0.5],
    [0.42, 0.1, 0.56],
    [0.56, 0.14, 0.4],
    [0.72, 0.2, 0.34],
  ]) {
    const [p, q] = at(t, 0.15);
    m.line([from, to].map((s): Vec => [p[0] + (q[0] - p[0]) * s, p[1], p[2]]));
  }
}

export function pump(places: Places): Section {
  const { left, right, panels: row, drive, well, slope: hillside, hill, tank, edge, low, house: home } = places;
  const m = new Model({ weight: 'detail' });

  const corner: Vec = [row[0], 0.55, -0.3];
  panels(m, corner, row[1], 0, true);
  m.box(drive - 0.44, 0, -0.42, drive + 0.44, 2.05, -0.3);
  inverter(m, [drive, 0.95, -0.3]);
  submersible(m, well);
  water(m, well - HALF, well + HALF, WATER, [
    [0.04, 0.24, 0.26],
    [0.66, 0.96, 0.26],
    [0, 0.2, 0.52],
  ]);
  const wire = well + 0.36;
  const sensor = rounded(wire - 0.075, SENSOR, 0.15, 0.36, 0.07);

  const [west, east] = tank;
  const level = hill + DEEP * 0.72;
  water(m, west + 0.18, east - 0.18, level, [
    [0.1, 0.34, 0.26],
    [0.5, 0.86, 0.26],
    [0.24, 0.6, 0.55],
    [0.74, 0.92, 0.55],
    [0.08, 0.3, 0.84],
    [0.46, 0.7, 0.84],
  ]);
  if (home) house(m, home, low);
  else pot(m, [edge + 0.45, low, 0], 1.25);

  // From the panels to the drive, and down to the pump.
  const box = (dx: number, y: number) => seen([drive + dx, y, -0.06]);
  const over = 0.6;
  const top: Point = [well - 0.16, PUMP.high];
  const plug = box(-0.34, 1.35);
  const [low0, high0] = [0.1, 1.9].map((along) => seen(slope(corner, 22)(row[1] * 1.02, along)));
  const share = (plug[1] - low0[1]) / (high0[1] - low0[1]);
  const side: Point = [low0[0] + (high0[0] - low0[0]) * share, plug[1]];
  // The line of the sensor goes the same way.
  m.line(
    [box(0.16, 0.95), [box(0.16, 0)[0], over + 0.16], [wire, over + 0.16], [wire, SENSOR + 0.3]].map(([x, y]): Vec => [
      x,
      y,
      0.05,
    ]),
    FINE,
  );

  const lift = 0.26;
  const [foot, head] = hillside;
  const steep = hill / (head - foot);
  /** Where the pipe lies on the hill: as high as this, or as far to the east. */
  const away = lift * Math.hypot(1, steep);
  const above = (y: number): Point => [foot + (y - away) / steep, y];
  const bend = west - 0.3;
  const flatTop = bend - above(hill + lift)[0] > 0.4;
  const crest = hill + DEEP + 0.62;
  const mouth = level + 0.42;
  const up: Point[] = [
    [well + 0.07, PUMP.high],
    [well + 0.07, over + 0.05],
    above(over + 0.05),
    ...(flatTop ? [above(hill + lift), [bend, hill + lift] as Point] : [[bend, (bend - foot) * steep + away] as Point]),
    [bend, crest],
    [west + 0.4, crest],
    [west + 0.4, mouth],
  ];
  const outlet = hill + 0.42;
  const fall = edge + (home ? 0.3 : 0.45);
  const tap: Point = home ? [home[0] + 0.5, low + 1.45] : [fall, low + 1.75];
  const down: Point[] = [
    [east - 0.22, outlet],
    [fall, outlet],
    ...(home ? [[fall, tap[1]] as Point, tap, [tap[0], tap[1] - 0.22] as Point] : [tap]),
  ];
  // Drops where water falls.
  for (const [x, y] of [[west + 0.4, mouth], ...(home ? [] : [tap])])
    for (const [dx, dy] of [
      [-0.06, 0.12],
      [0.06, 0.2],
    ])
      m.line(upright(x + dx, y - dy - 0.12, y - dy, 0.03), FINE);

  return {
    model: m,
    frame: { left, right, bottom: -5.1 },
    cuts: cuts(places),
    layers: [{ shape: sensor, ink: true }],
    ways: [{ points: [side, plug] }, { points: [box(-0.1, 0.95), [box(-0.1, 0)[0], over], [top[0], over], top] }],
    pipe: [{ points: up }, { points: down }],
  };
}
