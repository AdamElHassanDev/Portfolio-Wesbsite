import { add, mul, type Vec } from '../math.ts';
import { ground } from './land.ts';
import { IRON, WOOD } from './materials.ts';
import { EAST, PLOT } from './plan.ts';
import type { Scene } from './scene.ts';

/** Where the line leaves the pole and where it reaches the house: the signal travels along it. */
const x = PLOT.x1 + 0.9;
const foot: Vec = [x, ground(x, 9) - 0.2, 9.4];
const head: Vec = add(foot, [0, 9.2, 0]);
export const LINE = { from: add(head, [0, -0.45, -0.6]), to: [EAST, 6, 1.2], sag: 0.5 };

export const hanging = (from: Vec, to: Vec, sag: number, t: number): Vec =>
  add(add(mul(from, 1 - t), mul(to, t)), [0, -4 * sag * t * (1 - t), 0]);

/** The wooden pole beside the road, its wires, and the line to the house. */
export function street(scene: Scene) {
  const b = scene.solid;
  const wood = { ...WOOD, colour: '#6a5c4f' };
  b.tube([foot, head], 0.11, { ...wood, probe: [0.4, 0, 0.4] }, 8);
  b.bar(add(head, [0, -0.5, -0.8]), add(head, [0, -0.5, 0.8]), 0.09, wood);
  const wire = (from: Vec, to: Vec, sag: number) =>
    b.tube(
      Array.from({ length: 15 }, (_, i) => hanging(from, to, sag, i / 14)),
      0.012,
      IRON,
      3,
    );
  wire(LINE.from, LINE.to, LINE.sag);
  for (const [z, sag] of [
    [-0.7, 1.5],
    [-0.2, 1.7],
    [0.3, 1.55],
    [0.7, 1.8],
  ]) {
    const start = add(head, [0, -0.42, z]);
    wire(start, [x + 1.5, ground(x + 1.5, -36) + 8.6, -36 + z], sag);
    wire(start, [x + 1, ground(x + 1, 40) + 9, 44 + z], sag);
  }
}
