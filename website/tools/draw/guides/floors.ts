// The house of the site with one more floor, cut open. It stands twice in one figure: with nothing but a router, and with
// a cable from there to a Wi-Fi point on each floor above.
import { RAD, type Vec } from '../../../src/world/math.ts';
import { Model, rounded, type Point } from '../model.ts';
import { dome, router } from '../services/devices.ts';
import { behind, seen } from '../services/eye.ts';
import { rectangle, tank } from '../services/gear.ts';
import { standing } from '../services/people.ts';
import type { Layer, Section } from '../services/section.ts';
import { ring, upright } from '../services/things.ts';
import type { Way } from '../services/ways.ts';

const [WEST, EAST, BACK] = [-3.1, 3.1, -2.8];
/** The wall between the terrace and the room on the upper floor. */
const MIDDLE = -0.4;
const WALL = 0.2;
/** What one walks on, and the ceiling above it. */
const FLOORS = [0.12, 2.86, 5.6];
const CEILINGS = [2.64, 5.38, 8.12];
const TOP = FLOORS[2];
const [ROOF, RAIL, TERRACE] = [8.34, 8.8, TOP + 0.86];

const ROUTER = { x: 0.95, y: 1.1 };
/** From one ring of a signal to the next. */
const STEP = 0.85;

function cuts(): Point[][] {
  return [
    rectangle(WEST - 9, -0.08, WEST, 0.02),
    rectangle(EAST, -0.08, EAST + 9, 0.02),
    rectangle(WEST, -0.12, EAST, FLOORS[0]),
    rectangle(WEST, FLOORS[0], WEST + WALL, TERRACE),
    rectangle(EAST - WALL, FLOORS[0], EAST, RAIL),
    rectangle(WEST, CEILINGS[0], EAST, FLOORS[1]),
    rectangle(WEST, CEILINGS[1], EAST, TOP),
    rectangle(MIDDLE - 0.1, TOP, MIDDLE + 0.1, RAIL),
    rectangle(MIDDLE, CEILINGS[2], EAST, ROOF),
    // A column that waits for the next floor, as on every roof here.
    rectangle(EAST - 0.28, RAIL, EAST, RAIL + 0.42),
  ];
}

function house() {
  const m = new Model({ weight: 'detail' });
  m.box(WEST, 0, BACK - WALL, WEST + WALL, TERRACE, 0);
  m.box(EAST - WALL, 0, BACK - WALL, EAST, RAIL, 0);
  m.box(WEST, 0, BACK - WALL, EAST - WALL, TOP, BACK);
  m.box(MIDDLE, TOP, BACK - WALL, EAST - WALL, RAIL, BACK);
  // They end at the wall that faces us, so the corner between them is drawn too.
  m.box(WEST + WALL, 0, BACK, EAST - WALL, FLOORS[0], 0);
  m.box(WEST + WALL, CEILINGS[0], BACK, EAST - WALL, FLOORS[1], 0);
  m.box(WEST + WALL, CEILINGS[1], BACK, EAST - WALL, TOP, 0);
  m.box(MIDDLE + 0.1, CEILINGS[2], BACK, EAST - WALL, ROOF, 0);
  m.box(MIDDLE - 0.1, TOP, BACK - WALL, MIDDLE + 0.1, RAIL, 0);
  for (const [i, x] of [WEST + WALL, WEST + WALL, MIDDLE + 0.1].entries())
    m.line(upright(x, FLOORS[i], CEILINGS[i], BACK + 0.01));
  for (const [dx, lean] of [
    [0.05, -0.03],
    [0.14, 0.02],
    [0.23, 0.05],
  ])
    m.line([
      [EAST - 0.28 + dx, RAIL + 0.42, 0],
      [EAST - 0.28 + dx + lean, RAIL + 0.86, 0],
    ]);
  tiled(m);
  tank(m, [1.2, ROOF, -1.7], false);
  return m;
}

/** The room behind the terrace, under its roof of clay tiles. */
function tiled(m: Model) {
  const [x0, x1, z] = [WEST + 0.3, MIDDLE - 0.1, -1.9];
  const eaves = TOP + 1.9;
  m.box(x0, TOP, -5, x1, eaves + 0.05, z);
  for (const [a, b] of [
    [x0 + 0.2, x0 + 1.1],
    [x0 + 1.3, x0 + 2.1],
  ]) {
    m.line(ring(a, TOP, b, TOP + 1.75, z + 0.01));
    m.line(upright((a + b) / 2, TOP, TOP + 1.75, z + 0.01));
  }
  const at = (t: number, lift: number): Vec[] =>
    [x0 - 0.35, x1].map((x) => [x, eaves + 1.15 * t + lift, z + 0.5 - 3.1 * t]);
  const [[a, b], [c, d], [e, f], [g, h]] = [at(0, 0), at(1, 0), at(0, 0.13), at(1, 0.13)];
  m.solid([
    [e, f, h, g],
    [a, b, f, e],
    [b, a, c, d],
    [a, e, g, c],
  ]);
  // Rows of tiles, drawn here and there.
  for (let k = 1; k < 14; k++) m.line(at(k / 14, 0.14), { hint: 0.32, rank: -1 });
}

/** The back walls of the three rooms, as they look on the paper: that is where the signal is drawn. */
const WALLS = FLOORS.map((low, i) => {
  const [left, foot] = seen([i === 2 ? MIDDLE + 0.1 : WEST + WALL, low, BACK]);
  return { left: left + 0.06, right: EAST - WALL - 0.06, foot: foot + 0.06, top: CEILINGS[i] - 0.06 };
});

/** Where somebody stands: across the paper, and the floor. */
type Place = [x: number, floor: number];
const PEOPLE: Place[] = [-1.66, -1.66, 0.62].map((x, i) => [x, FLOORS[i]]);
const DEEP = -1.3;

/** Lines behind somebody end a little before them. */
function beside([a, b]: Point) {
  return PEOPLE.every(([x, floor]) => {
    const [middle, foot] = seen([x + 0.05, floor, DEEP]);
    const from = Math.min(Math.max(b, foot + 0.2), foot + 1.45);
    return Math.hypot(a - middle, b - from) > 0.23;
  });
}

/** Rings around a place on the paper, as far as a wall lets them through, and without tiny ends. `turn` is the part of
    them that counts, in degrees and clockwise from the top. */
function rings(
  [x, y]: Point,
  { left, right, foot, top }: (typeof WALLS)[0],
  [from, to]: [number, number],
  turn: [number, number] = [0, 360],
) {
  const steps = 240;
  const [first, all] = [turn[0] * RAD, (turn[1] - turn[0]) * RAD];
  const out: Vec[][] = [];
  for (let r = from; r <= to; r += STEP) {
    let part: Vec[] = [];
    const close = () => {
      if ((part.length / steps) * r * all > 0.5) out.push(part);
      part = [];
    };
    for (let i = 0; i <= steps; i++) {
      const a = first + (i / steps) * all;
      const p: Point = [x + Math.sin(a) * r, y + Math.cos(a) * r];
      const clear = p[0] > left && p[0] < right && p[1] > foot && p[1] < top && beside(p);
      if (clear) part.push(behind(p, BACK + 0.1));
      else close();
    }
    close();
  }
  return out;
}

/** Somebody who looks at a phone. */
function reader(m: Model, [x, floor]: Place): Layer {
  standing(m, [x, floor, DEEP], 1);
  const [c, s] = [Math.cos(-24 * RAD), Math.sin(-24 * RAD)];
  const phone = rounded(-0.045, -0.02, 0.09, 0.2, 0.02, 2).map(([u, v]) =>
    seen([x + 0.215 + u * c - v * s, floor + 1.2 + u * s + v * c, DEEP + 0.1]),
  );
  return { shape: phone, ink: true };
}

/** With or without the cable and the points. */
export function floors(reaches: boolean): Section {
  const m = house();
  const people = PEOPLE.map((place) => reader(m, place));
  const layers = [...router(m, [ROUTER.x, ROUTER.y, BACK]), ...people];
  const middle = seen([ROUTER.x, ROUTER.y + 0.35, BACK + 0.1]);
  const signal = rings(middle, WALLS[0], [0.8, 4]);
  const ways: Way[] = [];
  if (reaches) {
    const [lower, upper] = [
      [0.4, 1, 1.25],
      [1.75, 2, 1],
    ].map(([x, i, nearest]) => {
      const { end, layer } = dome([x, CEILINGS[i], -0.3]);
      layers.push(layer);
      signal.push(...rings(end, WALLS[i], [nearest, 3]));
      return end;
    });
    // Each point has a cable of its own. One runs up in the west wall and the other one in the east wall.
    const inside = (low: number, high: number) => (low + high) / 2;
    const [first, second, roof] = [inside(CEILINGS[0], FLOORS[1]), inside(CEILINGS[1], TOP), inside(CEILINGS[2], ROOF)];
    const [west, east] = [WEST + WALL / 2, EAST - WALL / 2];
    const side = (dx: number) => seen([ROUTER.x + dx, ROUTER.y + 0.16, BACK + 0.1]);
    const [left, right] = [side(-0.46), side(0.46)];
    const bend = left[0] - 0.4;
    // The first corner lies inside the wall as a whole.
    const radius = 9;
    ways.push(
      {
        radius,
        points: [left, [bend, left[1]], [bend, first], [west, first], [west, second], [lower[0], second], lower],
      },
      { radius, points: [right, [east, right[1]], [east, roof], [upper[0], roof], upper] },
    );
  }
  for (const points of signal) m.line(points, { round: true, rank: 3 });
  return {
    model: m,
    cuts: cuts(),
    frame: { left: -4.45, right: 4.55, bottom: -0.3 },
    layers,
    ways,
    faint: reaches ? [] : rings(middle, WALLS[1], [1.65, 3], [-33, 33]),
  };
}
