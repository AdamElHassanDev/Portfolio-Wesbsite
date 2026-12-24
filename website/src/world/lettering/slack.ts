// The work: three cables hang as a mess, and one after another they are pulled down and laid straight.
// It is calculated once and kept as a row of moments, so scrolling can play it in both directions.
import { TAU, clamp, mix, random, smooth, type Vec } from '../math.ts';
import { Ropes, type Wall } from './ropes.ts';
import { thrown, type Hang, type Pin } from './tangle.ts';

/** One cable before and after. Distances are metres along the cable. */
export interface Loose {
  /** Where the nodes lie in the end, evenly spaced along the cable. */
  goal: Vec[];
  /** Metres of cable from node to node. */
  step: number;
  hangs: Hang[];
  /** Up to here and from here on the cable never moves. */
  fixed: [number, number];
  /** When its work begins and ends, as shares of the whole work. */
  time: [number, number];
}

/** x, y and z of every node, cable after cable, moment after moment. */
export type Moments = Float32Array<ArrayBuffer>;
export const MOMENTS = 96;

/** Metres of cable that are laid after a share of the whole work. */
export function laid({ goal, step, fixed, time }: Loose, work: number) {
  const x = clamp((work - time[0]) / (time[1] - time[0]));
  return mix(fixed[0], (goal.length - 1) * step - fixed[1], mix(x, smooth(0, 1, x), 0.6));
}

/** Steps in a second, seconds the work would take without a visitor, and seconds in which the mess comes to rest. */
const RATE = 140;
const WORK = 10;
const REST = 2;
/** Rubber cable keeps the shape in which it was stored: bends up to about this much, in radians per metre. */
const CURL = 1.5;
/** Metres of cable in the smallest loop that may still hang on a nail. */
const SMALL = 1.6;
/** The cable leans towards its line over this many metres in front of the place where it is laid. */
const AHEAD = 0.5;
/** So many nodes in front of that place bend most, and are worked out more carefully. */
const BUSY = 18;

interface Chain {
  cable: Loose;
  /** Number of its first node among all nodes, and the last one that can move. */
  start: number;
  last: number;
  /** The last node that is laid. */
  hand: number;
  pins: Pin[];
}

export function calculate(cables: Loose[], wall: Wall, radius: number, seed: number): Moments {
  const r = random(seed);
  const each = cables[0].goal.length;
  const count = cables.length * each;
  const ropes = new Ropes(count, each, wall, radius, 1 / RATE);
  const chains = cables.map((cable, c): Chain => {
    const { goal, step, fixed, hangs } = cable;
    const hand = Math.ceil(fixed[0] / step);
    const last = Math.floor(each - 1 - fixed[1] / step);
    const onNail = (y: number, z: number, slot: number) => [wall.face(y, z) - radius * (1.2 + 2.1 * slot), y, z];
    const { nodes, pins } = thrown(goal[hand], goal[last], hangs, last - hand, step, onNail, r);
    const [p, q, s] = [r() * TAU, r() * TAU, r() * TAU];
    goal.forEach((end, i) => {
      const n = c * each + i;
      const m = i * step;
      const loose = i > hand && i < last;
      [ropes.x[n], ropes.y[n], ropes.z[n]] = loose ? nodes[i - hand] : end;
      ropes.free[n] = loose ? 1 : 0;
      ropes.curl[n] =
        CURL * (0.6 * Math.sin(m * 0.7 + p) + 0.45 * Math.sin(m * 1.9 + q) + 0.35 * Math.sin(m * 3.7 + s));
    });
    for (const { node } of pins) ropes.free[c * each + hand + node] = 0;
    return { cable, start: c * each, last, hand, pins: pins.map((pin) => ({ ...pin, node: hand + pin.node })) };
  });

  ropes.awake.fill(1);
  for (let s = 0; s < REST * RATE; s++) {
    for (const { cable, start, last } of chains) {
      ropes.fall(start, start + last, 5);
      for (const way of [1, -1]) ropes.hold(start, start + last + 1, cable.step, way);
    }
    if (s % 2 === 0) ropes.stack();
    ropes.land(0, count - 1);
  }
  ropes.rest();

  const moments = new Float32Array(MOMENTS * count * 3);
  const steps = Math.round((WORK * RATE) / (MOMENTS - 1));
  for (let moment = 0; moment < MOMENTS; moment++) {
    for (let s = 1; moment && s <= steps; s++)
      work(ropes, chains, (moment - 1 + s / steps) / (MOMENTS - 1), s % 3 === 0);
    for (let i = 0, k = moment * count * 3; i < count; i++) {
      moments[k++] = ropes.x[i];
      moments[k++] = ropes.y[i];
      moments[k++] = ropes.z[i];
    }
  }
  return moments;
}

/** One small step of the work on all cables. */
function work(ropes: Ropes, chains: Chain[], share: number, stack: boolean) {
  const { x, y, z, free, awake } = ropes;
  awake.fill(0);
  for (const chain of chains) {
    const { cable, start, last, pins } = chain;
    const { goal, step } = cable;
    const front = laid(cable, share) / step;
    if (front <= chain.hand && share <= cable.time[0]) {
      ropes.yield(start + chain.hand, start + last);
      continue;
    }
    while (chain.hand < last && chain.hand + 1 <= front) {
      const i = ++chain.hand;
      [x[start + i], y[start + i], z[start + i]] = goal[i];
      free[start + i] = 0;
    }
    const from = start + chain.hand;
    // A nail lets go as soon as the cable in front of it is tight, and before a loop on it becomes too small.
    while (pins.length) {
      const b = start + pins[0].node;
      const away = Math.hypot(x[b] - x[from], y[b] - y[from], z[b] - z[from]);
      if (b > from && (b - from) * step > away * 1.03 + (pins[0].loop ? SMALL : 0.1)) break;
      if (b > from) free[b] = 1;
      pins.shift();
    }
    const to = start + (pins[0]?.node ?? last);
    awake.fill(1, Math.max(start, from - 12), to);
    ropes.fall(from, to, 1.4);
    // One more than can move, so that the cable leaves the nail or the board in the direction in which it is held there.
    for (const way of [1, -1]) ropes.hold(from - 1, to + 1, step, way);
    for (const way of [1, -1, 1, -1]) ropes.hold(from - 1, Math.min(from + BUSY, to), step, way);
    for (let i = chain.hand + 1; i <= last && i < front + AHEAD / step; i++) {
      const n = start + i;
      const grip = 0.08 * (1 - ((i - front) * step) / AHEAD) ** 2 * free[n];
      x[n] += (goal[i][0] - x[n]) * grip;
      y[n] += (goal[i][1] - y[n]) * grip;
      z[n] += (goal[i][2] - z[n]) * grip;
    }
    ropes.yield(to, start + last);
  }
  if (stack) ropes.stack();
  for (const { start, hand, pins, last } of chains) ropes.land(start + hand, start + (pins[0]?.node ?? last));
}
