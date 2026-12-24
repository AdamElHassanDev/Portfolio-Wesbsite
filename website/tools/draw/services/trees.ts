// What grows behind the house, drawn directly on the paper: the umbrella pine and the cypress that stand on every hill
// here. Places are metres on the paper.
import { RAD, TAU, random } from '../../../src/world/math.ts';
import { leafy } from '../foliage.ts';
import type { Point } from '../model.ts';
import type { Flat } from '../paper.ts';
import type { View } from '../view.ts';
import { behind } from './eye.ts';

/** The paper at a distance behind the cut. */
function paper(view: View, z: number) {
  const spot = (p: Point) => view.spot(behind(p, z)) ?? [0, 0, 0];
  return { at: (p: Point): Point => [spot(p)[0], spot(p)[1]], near: spot([0, 0])[2] };
}

const oval = ([x, y]: Point, wide: number, high: number): Point[] =>
  Array.from({ length: 120 }, (_, i): Point => {
    const a = (i / 120) * TAU;
    // Flatter below than above.
    return [x - Math.cos(a) * wide, y + Math.sin(a) * high * (Math.sin(a) > 0 ? 1 : 0.35)];
  });

/** A bare trunk that opens into a flat, wide crown. */
export function pine(view: View, [x, foot]: Point, top: number, wide: number): Flat[] {
  const { at, near } = paper(view, -11);
  const under = top - wide * 0.2;
  const fork = under - wide * 0.16;
  const crown = leafy(oval([x, under], wide / 2, top - under).map(at), 21, 3);
  const inner = [-0.27, 0.02, 0.24].map((dx, i) =>
    leafy(
      oval([x + dx * wide, under + (top - under) * (0.22 + 0.16 * (i % 2))], wide * 0.09, wide * 0.05).map(at),
      17,
      i,
    ),
  );
  const lean = 0.12;
  const trunk: Point[][] = [
    [
      [x - 0.13 + lean, foot],
      [x - 0.1 + lean * 0.6, (foot + fork) / 2],
      [x - 0.09, fork],
      [x - wide * 0.24, under + 0.1],
    ],
    [
      [x + 0.13 + lean, foot],
      [x + 0.1 + lean * 0.6, (foot + fork) / 2],
      [x + 0.08, fork],
      [x + wide * 0.22, under + 0.1],
    ],
    [
      [x - 0.02, fork + 0.12],
      [x - 0.05, under + 0.1],
    ],
  ];
  return [
    ...(crown ? [{ ...crown, near }] : []),
    ...inner.flatMap((leaves) => (leaves ? [{ shape: [], near, arcs: leaves.arcs.slice(1, 5) }] : [])),
    {
      shape: [...trunk[0].slice(0, 3), ...trunk[1].slice(0, 3).reverse()].map(at),
      near: near * 0.99,
      strokes: trunk.map((line) => line.map(at)),
      round: true,
    },
  ];
}

/** A slim flame, at a depth behind the cut. */
export function cypress(view: View, [x, foot]: Point, high: number, depth: number, seed: number): Flat {
  const { at, near } = paper(view, -depth);
  const r = random(seed);
  const wide = high * 0.1;
  const side = (s: 1 | -1): Point[] =>
    Array.from({ length: 13 }, (_, i): Point => {
      const t = i / 12;
      const swell = Math.sin(Math.min(1, t * 1.9 + 0.32) * 90 * RAD) * Math.sqrt(1 - t ** 1.7);
      return [x + s * wide * swell * r.between(0.94, 1.06) + 0.05 * t, foot + high * t];
    });
  const [left, right] = [side(-1), side(1)];
  const inner = [-0.35, 0.1, 0.45].map((s, i): Point[] =>
    [0, 0.5, 1].map((t): Point => [
      x + s * wide * (1 - t * 0.55),
      foot + high * (0.14 + 0.13 * i + t * r.between(0.24, 0.34)),
    ]),
  );
  return {
    shape: [...left, ...right.reverse()].map(at),
    near,
    strokes: [left, right.slice(0, 13), ...inner].map((line) => line.map(at)),
    round: true,
  };
}
