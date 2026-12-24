// The shape of the land: a hill that falls to the west and north, towards the sea, cut into the terraces of old farms.
import { mix, noise2, smooth } from '../math.ts';
import { HOMES } from './homes.ts';
import { PLOT } from './plan.ts';

/** Height from one terrace to the next, and the share of the slope that is left inside a terrace. */
export const STEP = 1.7;
const LEFT = 0.2;

/** The garden stands on its own wall, so much higher than the fields around it. */
const RIM = 1.25;

const ROAD = 2.9;

/** How far the hill has been moved to the side at some places, with a soft line between them. */
const bend = (points: [number, number][]) => (at: number) => {
  const next = points.findIndex(([place]) => place > at);
  if (next === 0) return points[0][1];
  if (next < 0) return points[points.length - 1][1];
  const [[a, from], [b, to]] = [points[next - 1], points[next]];
  return mix(from, to, smooth(a, b, at));
};

/** One road climbs past the house to the north, the other leads down to the west. Both wind around the neighbours. */
export const eastBend = bend([
  [-200, 17],
  [-140, 14],
  [-92, -3],
  [-55, 8],
  [-24, 0],
]);
export const southBend = bend([
  [-200, -30],
  [-120, -15],
  [-60, 3],
  [-26, 0],
]);
/** How far a place is from the middle of either road. */
const toEastRoad = (x: number, turn: number) => Math.abs(x - 17.7 - turn);
const toSouthRoad = (z: number, turn: number) => Math.abs(z - 22.3 - turn);

/** Metres from the edge of the nearer road, below zero on it. */
export const roadside = (x: number, z: number) =>
  Math.min(
    z < 22.3 + ROAD ? toEastRoad(x, eastBend(z)) : Infinity,
    x < 17.7 + ROAD ? toSouthRoad(z, southBend(x)) : Infinity,
  ) - ROAD;

export const isRoad = (x: number, z: number) => roadside(x, z) < 0;

/** The land on the other side of the garden walls: both roads and what lies beyond them. */
const isBelow = (x: number, z: number) => (x > PLOT.x1 && z > PLOT.z0) || z > PLOT.z1 + southBend(x);

export const inPlot = (x: number, z: number) => x > PLOT.x0 && x < PLOT.x1 && z > PLOT.z0 && z < PLOT.z1;

const outside = (x: number, z: number) =>
  Math.hypot(Math.max(PLOT.x0 - x, x - PLOT.x1, 0), Math.max(PLOT.z0 - z, z - PLOT.z1, 0));

/** The hill before anybody worked on it. */
function hill(x: number, z: number) {
  const away = outside(x, z);
  const fall = -0.2 * Math.max(0, -(x * 0.86 + z * 0.12) - 13) - 0.055 * Math.max(0, -z - 30);
  const rise = 0.12 * Math.max(0, x - 22) * smooth(20, -30, z);
  const roll =
    (noise2(x * 0.021 + 5, z * 0.021) - 0.5) * 9 * smooth(12, 60, away) +
    (noise2(x * 0.07, z * 0.07 + 9) - 0.5) * 2 * smooth(6, 30, away);
  return fall + rise + roll;
}

/** The roads were cut into the hill, deepest beside the garden. */
const eastCut = (z: number) => 0.25 + 2.1 * Math.max(smooth(-16, 8, z), smooth(-60, -140, z));
const southCut = (x: number) => 0.3 + 2.05 * smooth(-50, -16, x);

/** Every neighbour dug the ground level with its lowest corner before building. */
const PADS = HOMES.map((h) => {
  const [w, d] = [h.wide / 2, h.deep / 2];
  const sides = [hill(h.x - w, h.z), hill(h.x + w, h.z), hill(h.x, h.z - d), hill(h.x, h.z + d)];
  return { x: h.x, z: h.z, y: Math.min(...sides) - (h.x > PLOT.x1 ? 1.8 : 0.9), reach: Math.hypot(w, d) };
});

function pad(x: number, z: number, y: number): [number, number] {
  for (const p of PADS) {
    // Most places are far from every house, which is told without the root.
    const square = (x - p.x) ** 2 + (z - p.z) ** 2;
    if (square >= (p.reach + 7) ** 2) continue;
    const far = Math.sqrt(square) - p.reach;
    return [mix(y, p.y, smooth(6, 0.5, far)), smooth(1.5, 7, far)];
  }
  return [y, 1];
}

/** Height of the land without its terraces, and how strongly it is terraced: 0 not at all, 1 fully. */
export function slope(x: number, z: number, below = isBelow(x, z)): [number, number] {
  const away = outside(x, z);
  const [eastTurn, southTurn] = [eastBend(z), southBend(x)];
  const [east, south] = [toEastRoad(x, eastTurn), toSouthRoad(z, southTurn)];
  // The land below the garden walls begins right at them.
  const at = 0.01;
  const beyond = Math.max(smooth(-8, 0, x - 17.7 - eastTurn), x + at > PLOT.x1 ? smooth(-17, -13, z) : 0);
  let y = hill(x, z) - Math.max(beyond * eastCut(z), below && z + at > PLOT.z1 + southTurn ? southCut(x) : 0);
  // Towards the road in the east the fields rise again, so that they meet it without a step.
  if (!below) y -= RIM * smooth(14, 2.5, away) * smooth(PLOT.x1, PLOT.x1 - 3, x);
  const [level, free] = pad(x, z, y);
  y = level;
  if (z < 26 && east < 7) y = mix(y, hill(17.7 + eastTurn, z) - eastCut(z), smooth(7, 3.1, east));
  if (below && x < 21 && south < 7) y = mix(y, hill(x, 22.3 + southTurn) - southCut(x), smooth(7, 3.1, south));
  const strength = smooth(9, 18, away) * smooth(135, 95, away) * free * smooth(3.4, 7, Math.min(east, south));
  // A step lower than three centimetres is no step.
  return [y, strength < 0.02 ? 0 : strength];
}

/** The same height on the terrace with the number `level`. */
export const terrace = (y: number, strength: number, level = Math.floor(y / STEP)) =>
  mix(y, (level + LEFT * (y / STEP - level)) * STEP, strength);

/** Height of the ground, with its terraces. */
export const ground = (x: number, z: number) => (inPlot(x, z) ? 0 : terrace(...slope(x, z)));
