import { LIGHT, type Style } from '../builder.ts';
import { add, mix, mul, type Vec } from '../math.ts';
import { PLASTIC, STEEL, WOOD } from './materials.ts';
import { EAST, PLOT } from './plan.ts';
import type { Scene } from './scene.ts';
import { eastBend, ground } from './terrain.ts';

/** Where the line leaves the pole and where it reaches the house: the signal travels along it. */
const x = PLOT.x1 + 0.9;
const foot: Vec = [x, ground(x, 9) - 0.2, 9.4];
const head: Vec = add(foot, [0, 9.2, 0]);
export const LINE = { from: add(head, [0, -0.45, -0.6]), to: [EAST, 6, 1.2], sag: 0.5 };

export const hanging = (from: Vec, to: Vec, sag: number, t: number): Vec =>
  add(add(mul(from, 1 - t), mul(to, t)), [0, -4 * sag * t * (1 - t), 0]);

/** Wire in black rubber. It does not shine, so that from above it is no string of bright dots on the road. */
const RUBBER: Style = { colour: '#1f2123', light: LIGHT.one };
const TIMBER: Style = { ...WOOD, colour: '#75675a' };
/** The four wires of the street, one below the other: metres under the top of the pole. */
const WIRES = [0.35, 0.62, 0.89, 1.16];

/** The poles beside the road, the wires between them, and the line to the house. */
export function street(scene: Scene) {
  const others = [-34, -78, 50].map((z): Vec => {
    const west = 14.05 + eastBend(z);
    return [west, ground(west, z) + 8.7, z];
  });
  pole(scene, foot, head);
  for (const top of others) pole(scene, add(top, [0, -8.9, 0]), top);
  const [near, far, south] = others;
  span(scene, head, near);
  span(scene, near, far);
  span(scene, head, south);

  // One arm carries the line to the house.
  const b = scene.solid;
  b.bar(add(head, [0, -0.5, 0]), add(LINE.from, [0, -0.05, -0.04]), 0.05, STEEL);
  b.bar(add(head, [0, -0.95, 0]), add(LINE.from, [0, -0.06, 0.16]), 0.035, STEEL);
  insulator(scene, add(LINE.from, [0, -0.03, 0]));
  wire(scene, LINE.from, LINE.to, LINE.sag);
  const end = add(LINE.to, [0.09, 0.01, 0.03]);
  insulator(scene, add(end, [0, -0.03, 0]));
  b.bar(add(end, [-0.09, -0.06, 0]), add(end, [0.03, -0.06, 0]), 0.03, { ...STEEL, probe: [0.1, 0, 0.1] });
}

function pole(scene: Scene, from: Vec, to: Vec) {
  const b = scene.solid;
  b.limb([from, to], [0.15, 0.095], { ...TIMBER, probe: [0.4, 0, 0.4] }, 9);
  b.disc(to, [0, 1, 0], 0.095, TIMBER, 9);
  b.bar(add(to, [0.11, -0.25, 0]), add(to, [0.11, -1.26, 0]), 0.035, STEEL);
  for (const down of WIRES) insulator(scene, add(to, [0.16, -down - 0.03, 0]));
}

/** A small spool of porcelain. */
function insulator(scene: Scene, at: Vec) {
  const spool: [number, number][] = [
    [0, -0.02],
    [0.045, -0.015],
    [0.025, 0.03],
    [0.045, 0.075],
    [0, 0.08],
  ];
  scene.solid.turned(at, spool, 7, { ...PLASTIC, colour: '#c9c1b2', probeAt: [add(at, [0.12, 0, 0]), [0, 0, 0]] });
}

function span(scene: Scene, a: Vec, b: Vec) {
  WIRES.forEach((down, i) => {
    const at = (p: Vec) => add(p, [0.2, -down, 0]);
    wire(scene, at(a), at(b), mix(1.4, 1.7, i / 3));
  });
}

function wire(scene: Scene, from: Vec, to: Vec, sag: number) {
  const steps = 12;
  scene.solid.tube(
    Array.from({ length: steps + 1 }, (_, i) => hanging(from, to, sag, i / steps)),
    0.012,
    RUBBER,
    3,
  );
}
