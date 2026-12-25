// Things around the house that move a little when somebody touches them, and then stand where they stood: the chairs at
// the table, the pots with plants, and the dishes on the roof.
import {
  TAU,
  UNCHANGED,
  add,
  clamp,
  lerp,
  mix,
  mul,
  multiply,
  placed,
  smooth,
  type Matrix,
  type Vec,
} from '../world/math.ts';
import type { Frame } from '../world/render/frame.ts';
import { MOST } from '../world/render/shaders/moved.ts';
import { TERRACE, UPPER_SOUTH } from '../world/scene/plan.ts';
import { DISHES } from '../world/scene/roofGear.ts';
import { CHAIRS, POTS, TABLE } from '../world/scene/terrace.ts';
import type { Aim, Box } from './aim.ts';
import type { Answer, Found, Say, Trick } from './trick.ts';
import { turned } from './turned.ts';

/** So much of its whole way a thing goes when only the mouse has come over it. */
const NUDGE = 0.2;

/** A movement in the measures of the thing itself, so many seconds after it was touched. Nothing when it is over. */
type Way = (seconds: number) => Matrix | null;

interface Thing {
  /** The room in which it stands alone: the middle, the way it is turned, and half of its size. */
  middle: Vec;
  turn: number;
  half: Vec;
  /** From how many pixels on one sees that it moves. */
  least: number;
  way: Way;
  noise: Answer;
}

/** Straight lines between points in time, begun and ended softly. */
const softly = (points: [second: number, value: number][]) => (seconds: number) => {
  const next = points.findIndex(([second]) => second > seconds);
  if (next < 1) return points[next < 0 ? points.length - 1 : 0][1];
  const [[from, a], [to, b]] = [points[next - 1], points[next]];
  return mix(a, b, smooth(from, to, seconds));
};

// --- A chair: somebody gets up, and pulls it back to the table. Its feet scrape over the tiles. ---

const OUT = 0.4;
const chairAt = softly([
  [0, 0],
  [0.5, 1],
  [1.25, 1],
  [2.1, 0],
]);
/** Feet that scrape stop and slip a few times on the way. */
const scrape = (way: number) => way + Math.sin(way * TAU * 4) / (TAU * 4.6);
const slide =
  (side: number): Way =>
  (seconds) => {
    if (seconds > 2.1) return null;
    const way = scrape(chairAt(seconds));
    return placed([0, 0, -OUT * way], side * 0.2 * way, 1);
  };

// --- A pot: it rocks around on the edge of its foot, quicker and quicker, until it stands. ---

const wobble =
  (radius: number, foot: Vec): Way =>
  (seconds) => {
    if (seconds > 2.4) return null;
    const lean = 0.2 * smooth(0, 0.12, seconds) * Math.exp(-1.5 * seconds) * smooth(2.4, 1.6, seconds);
    const angle = 2 + 7 * seconds + 2.2 * seconds ** 2;
    const [x, z] = [Math.cos(angle), Math.sin(angle)];
    return turned([z, 0, -x], lean, add(foot, [x * radius, 0, z * radius]));
  };

// --- A dish: it looks for another satellite, and is content with its own. ---

const dishAt = softly([
  [0, 0],
  [1, -0.75],
  [1.4, -0.75],
  [2.7, 0.5],
  [3.1, 0.5],
  [3.8, 0],
]);
const search =
  (pole: Vec): Way =>
  (seconds) =>
    seconds > 3.8 ? null : turned([0, 1, 0], dishAt(seconds), pole);

const chairs = CHAIRS.map(({ at, angle }, i): Thing => ({
  middle: add(at, [0, 0.465, 0]),
  turn: angle,
  half: [0.28, 0.48, 0.34],
  least: 20,
  way: slide(i % 2 ? 1 : -1),
  noise: 'chair',
}));

/** Pots on the floor that touch no other one. */
const ALONE = [0, 1, 3, 4, 5];
const pots = ALONE.map((i): Thing => {
  const [x, y, z, size] = POTS[i];
  // Those at the wall do not take it along.
  const from = Math.max(z - 0.45 * size, UPPER_SOUTH + 0.01);
  const middle = [x, y + 0.65 * size, (from + z + 0.45 * size) / 2];
  return {
    middle,
    turn: 0,
    half: [0.43 * size, 0.651 * size, z + 0.45 * size - middle[2]],
    least: 20,
    way: wobble(0.13 * size, [0, -0.65 * size, z - middle[2]]),
    noise: 'pot',
  };
});

const dishes = DISHES.map(({ centre, radius, pole }): Thing => ({
  middle: centre,
  turn: 0,
  half: [radius * 1.35, radius * 1.05, radius * 1.35],
  least: 16,
  way: search(add(pole, mul(centre, -1))),
  noise: 'dish',
}));

export const THINGS = [...chairs, ...pots, ...dishes];

/** What a ball can roll against, and how wide it is down there. */
const ON_FLOOR: { at: Vec; girth: number; thing?: Thing }[] = [
  { at: TABLE, girth: 0.14 },
  ...chairs.map((thing) => ({ at: thing.middle, girth: 0.24, thing })),
  ...POTS.filter(([, y]) => y === TERRACE).map(([x, y, z, size], i) => ({
    at: [x, y, z],
    girth: 0.17 * size,
    thing: pots[ALONE.indexOf(i)],
  })),
];

const stretched = ([x, y, z]: Vec): Matrix => [x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1];
export const roomOf = ({ middle, turn, half }: Thing) =>
  multiply(stretched(half.map((v) => 1 / v)), multiply(placed([0, 0, 0], -turn, 1), placed(mul(middle, -1), 0, 1)));
const placeOf = ({ middle, turn, half }: Thing, movement: Matrix) =>
  multiply(placed(middle, turn, 1), multiply(movement, stretched(half)));
const boxOf = ({ middle, turn, half }: Thing): Box => {
  const [c, s] = [Math.abs(Math.cos(turn)), Math.abs(Math.sin(turn))];
  const reach = [half[0] * c + half[2] * s, half[1], half[0] * s + half[2] * c];
  return [add(middle, mul(reach, -1)), add(middle, reach)];
};

interface Move {
  /** Seconds. */
  since: number;
  /** How much of its whole way it goes. */
  share: number;
  /** Where it was when somebody touched it. */
  from: Matrix;
}

const poseOf = (thing: Thing, { since, share, from }: Move) => {
  const way = lerp(UNCHANGED, thing.way(since) ?? UNCHANGED, share);
  return lerp(way, from, clamp(1 - since / 0.15));
};

export class Things implements Trick {
  private readonly moving = new Map<Thing, Move>();
  private readonly say: Say;

  constructor(say: Say) {
    this.say = say;
  }

  find(aim: Aim): Found | null {
    const found = THINGS.flatMap((thing) => {
      const away = aim.to(boxOf(thing), thing.least);
      if (away === Infinity || aim.isHidden(thing.middle)) return [];
      const depth = aim.place(thing.middle)!.away;
      return [{ away, depth, thing, tap: () => this.touch(thing), lean: () => this.touch(thing, NUDGE) }];
    });
    return found.sort((a, b) => a.away - b.away || a.depth - b.depth)[0] ?? null;
  }

  /** Something round rolls against what stands on the floor. Tells which way it bounces back. */
  bump([x, , z]: Vec, radius: number): Vec | null {
    for (const { at, girth, thing } of ON_FLOOR) {
      const [dx, dz] = [x - at[0], z - at[2]];
      const away = Math.hypot(dx, dz);
      if (away > girth + radius) continue;
      if (thing) this.touch(thing);
      return [dx / away, 0, dz / away];
    }
    return null;
  }

  private touch(thing: Thing, share = 1) {
    const now = this.moving.get(thing);
    // Whoever is impatient does not make it jump, and the scene cannot move more things than these.
    if (now ? now.share >= share : this.moving.size >= MOST) return;
    this.moving.set(thing, { since: 0, share, from: now ? poseOf(thing, now) : UNCHANGED });
    this.say(thing.noise, 0, share);
  }

  advance(seconds: number) {
    for (const [thing, state] of this.moving) {
      // A small way takes less time.
      state.since += seconds / Math.sqrt(state.share);
      if (!thing.way(state.since)) this.moving.delete(thing);
    }
  }

  get isMoving() {
    return this.moving.size > 0;
  }

  dress(frame: Frame): Frame {
    if (!this.isMoving) return frame;
    const moved = [...this.moving].map(([thing, move]) => ({
      room: roomOf(thing),
      place: placeOf(thing, poseOf(thing, move)),
    }));
    return { ...frame, touched: { ...frame.touched, moved } };
  }
}
