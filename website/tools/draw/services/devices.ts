// What the network connects: router, Wi-Fi points, television, computer and camera. A little larger than in life.
import { RAD, type Vec } from '../../../src/world/math.ts';
import { rounded, type Model, type Point } from '../model.ts';
import { seen } from './eye.ts';
import { device } from './gear.ts';
import type { Layer } from './section.ts';
import { loop, upright } from './things.ts';

const STRONG = { weight: 'outline', rank: 2 } as const;
const FINE = { weight: 'detail', rank: 1 } as const;

/** A black box on the wall with its antennas up. From the middle of its lower edge. */
export function router(m: Model, [x, y, z]: Vec): Layer[] {
  const [w, h, deep] = [0.92, 0.32, 0.14];
  for (const [dx, lean] of [
    [-0.36, -0.12],
    [-0.12, -0.04],
    [0.12, 0.04],
    [0.36, 0.12],
  ])
    m.line(
      [
        [x + dx, y + h, z + 0.07],
        [x + dx + lean, y + h + 0.44, z + 0.07],
      ],
      STRONG,
    );
  device(m, rounded(x - w / 2, y, w, h, 0.06), z, z + deep);
  const front = ([u, v]: Point) => seen([x + u, y + v, z + deep]);
  return [
    { shape: rounded(-w / 2, 0, w, h, 0.06).map(front), ink: true },
    ...[-0.27, -0.13, 0.01].map((dx) => ({ shape: rounded(dx, 0.13, 0.07, 0.07, 0.01, 1).map(front) })),
  ];
}

/** A flat black dome under the ceiling, and the place where its cable ends. */
export function dome([x, y, z]: Vec): { end: Point; layer: Layer } {
  const shape = Array.from({ length: 17 }, (_, i): Point => {
    const a = (i / 16) * Math.PI;
    return seen([x + Math.cos(a) * 0.42, y - Math.sin(a) ** 0.6 * 0.2, z]);
  });
  return { end: seen([x, y - 0.02, z]), layer: { shape, ink: true } };
}

/** The same with its signal as three quiet arcs. */
export function wifiPoint(m: Model, [x, y, z]: Vec) {
  for (const r of [0.38, 0.66, 0.94])
    m.line(
      Array.from({ length: 21 }, (_, i): Vec => {
        const a = (-52 + (i / 20) * 104) * RAD;
        return [x + Math.sin(a) * r, y - 0.2 - Math.cos(a) * r, z];
      }),
      { ...FINE, round: true },
    );
  return dome([x, y, z]);
}

/** Stands on a low sideboard in front of the wall. From the middle of the floor below it. */
export function television(m: Model, [x, y, z]: Vec): Point {
  m.box(x - 0.95, y + 0.1, z, x + 0.95, y + 0.48, z + 0.42);
  for (const dx of [-0.32, 0.32]) m.line(upright(x + dx, y + 0.1, y + 0.48, z + 0.43));
  m.line(
    [
      [x - 0.25, y + 0.49, z + 0.25],
      [x + 0.25, y + 0.49, z + 0.25],
    ],
    STRONG,
  );
  device(m, rounded(x - 0.8, y + 0.56, 1.6, 0.92, 0.05), z + 0.18, z + 0.25);
  m.line(loop(rounded(x - 0.74, y + 0.62, 1.48, 0.8, 0.02), z + 0.255), FINE);
  return seen([x - 0.3, y + 1.48, z + 0.22]);
}

/** A desk with a computer. The person in front of it looks to the west. */
export function desk(m: Model, [x, y, z]: Vec): Point {
  m.box(x - 0.62, y + 0.7, z - 0.36, x + 0.62, y + 0.75, z + 0.36, FINE);
  for (const dx of [-0.58, 0.58]) for (const dz of [-0.32, 0.32]) m.line(upright(x + dx, y, y + 0.7, z + dz));
  // The screen is turned a little, so that both the person and we can see it.
  const at = (u: number, v: number): Vec => [x - 0.42 + u * 0.55, y + 0.87 + v, z + 0.12 - u * 0.5];
  const screen = [at(0, 0), at(1, 0), at(1, 0.52), at(0, 0.52)];
  m.solid([screen], STRONG);
  const inner = (u: number, v: number): Vec => {
    const p = at(0.07 + u * 0.86, 0.04 + v * 0.44);
    return [p[0], p[1], p[2] + 0.01];
  };
  m.line([inner(0, 0), inner(1, 0), inner(1, 1), inner(0, 1), inner(0, 0)], FINE);
  m.line([at(0.5, 0), [at(0.5, 0)[0], y + 0.75, at(0.5, 0)[2]]], STRONG);
  return seen([x - 0.58, y + 0.72, z - 0.2]);
}

/** Looks down from the outer wall to the west. */
export function camera(m: Model, [x, y, z]: Vec) {
  const [c, s] = [Math.cos(17 * RAD), Math.sin(17 * RAD)];
  const turn = ([u, v]: Point): Point => [x - 0.14 - u * c - v * s, y - u * s + v * c];
  const body = rounded(0, -0.1, 0.52, 0.2, 0.05).map(turn);
  m.plate(body, z - 0.1, z + 0.1, { ...STRONG, round: true });
  m.plate([turn([-0.03, 0.12]), turn([0.62, 0.12]), turn([0.62, 0.15]), turn([-0.03, 0.15])], z - 0.12, z + 0.12, {
    ...STRONG,
    rank: 1,
  });
  m.line(
    [
      [x, y + 0.02, z],
      [x - 0.2, y + 0.02, z],
    ],
    STRONG,
  );
}
