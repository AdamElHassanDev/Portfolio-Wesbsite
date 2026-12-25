// The lights of one evening: the sky darkens, windows light up, the power fails, and only one house stays bright.
import { clamp, mix, mul, smooth, type Vec } from '../world/math.ts';
import type { Plate } from '../world/lettering/sign.ts';
import type { Flare } from '../world/render/frame.ts';
import { ground } from '../world/scene/land.ts';
import { HOMES } from '../world/scene/neighbours.ts';
import { FLIGHT } from './flight.ts';

/** Seconds of the film. */
export const EVENING = { lamps: 5, cut: 6.7, end: 8.6 };

/** Brightness of the lamps in the house: living room, upstairs, ground floor, garden. */
const HOME = [0.36, 0.36, 0.3, 0.6];

/** A soft line through values at given seconds. */
const track = (points: [second: number, value: number][]) => (x: number) => {
  let i = 0;
  while (i < points.length - 2 && points[i + 1][0] < x) i++;
  const [[x0, y0], [x1, y1]] = [points[i], points[i + 1]];
  return mix(y0, y1, smooth(x0, x1, x));
};

const SUN = track([
  [0, 1.4],
  [2.6, -1.2],
  [5.2, -4.6],
  [8.6, -6],
]);
const HOMES_LIT = track([
  [1.4, 0],
  [5.8, 0.85],
]);

/** A lamp that starts: a flash, a moment of doubt, and then it burns. */
export const start = (x: number) =>
  x < 0 ? 0 : x < 0.05 ? 0.75 : x < 0.1 ? 0.12 : mix(0.8, 1, clamp((x - 0.1) / 0.35));

/** Strength of the neighbours while the power fails: down, up once more, gone. */
function failing(x: number) {
  if (x < 0) return 1;
  if (x < 0.07) return 0.25;
  if (x < 0.2) return 0.95;
  if (x < 0.27) return 0.3;
  return x < 0.33 ? 0.6 : 0;
}

/** A lamp beside the door of every neighbour who is close enough to be seen: where it hangs, and when it goes on. */
const DOORS = HOMES.filter((h) => Math.hypot(h.x, h.z) < 130).map((h, i) => {
  const [c, s] = [Math.cos(h.angle), Math.sin(h.angle)];
  const [x, z] = [h.wide * 0.22, h.deep / 2 + 0.5];
  const at: Vec = [h.x + x * c + z * s, 0, h.z - x * s + z * c];
  return { at: [at[0], ground(at[0], at[2]) + 2.9, at[2]], from: 1.9 + ((i * 7) % 11) * 0.27 };
});

const GOLD: Vec = [1.5, 0.92, 0.4];

/**
 * How many seconds after the dot has landed each letter gets its light. In the lower word, where it lands, the light runs
 * outwards from the dot. The upper word follows in one piece, because parts of the name can be words of their own.
 */
function lighting({ dots, letters }: Plate) {
  const [x, y] = dots[0];
  const lower = Math.min(...letters.map(([, line]) => line));
  const way = letters.map(([at, line]) => (line === lower ? Math.hypot(at - x, line - y) : Infinity));
  const first = Math.min(...way);
  return way.map((far) => (far < Infinity ? (far - first) * 0.034 : 0.4));
}

export function evening(second: number, plate: Plate) {
  const since = second - EVENING.cut;
  // The battery takes over: everything the house feeds blinks once.
  const blink = since > 0.35 && since < 0.43 ? 0.35 : 1;
  const grid = failing(since);
  const wait = lighting(plate);
  return {
    sun: SUN(second),
    lit: Array.from({ length: 16 }, (_, i) => (i < wait.length ? start(second - FLIGHT.lands - wait[i]) * blink : 0)),
    lamps: HOME.map((strength, i) => strength * start(second - EVENING.lamps - i * 0.22) * blink),
    village: [HOMES_LIT(second), 1.5 * grid, clamp((since - 0.02) / 0.3) * 1.2],
    doors: DOORS.filter((door) => second > door.from && grid > 0).map(({ at, from }): Flare => ({
      at,
      reach: 1.5,
      colour: mul(GOLD, grid * smooth(from, from + 0.3, second)),
      horizon: -2,
    })),
    // Without the lights of the village the land around is darker.
    exposure: 1 - 0.13 * smooth(0, 0.35, since),
    stars: 0.55 * smooth(0.3, 1.9, since),
  };
}
