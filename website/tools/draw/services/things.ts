// Furniture and small things that make a house a home. They are drawn with the fine line and never explain anything.
import { TAU, type Vec } from '../../../src/world/math.ts';
import { rounded, type Model, type Point } from '../model.ts';

/** A rectangle that faces south. */
export const ring = (x0: number, y0: number, x1: number, y1: number, z: number): Vec[] => [
  [x0, y0, z],
  [x1, y0, z],
  [x1, y1, z],
  [x0, y1, z],
  [x0, y0, z],
];

export const upright = (x: number, y0: number, y1: number, z: number): Vec[] => [
  [x, y0, z],
  [x, y1, z],
];

/** A closed line on a surface that faces south. */
export const loop = (points: Point[], z: number): Vec[] => [...points, points[0]].map(([x, y]) => [x, y, z]);

/** A plain chair that looks to the east (1) or to the west (-1). */
export function chair(m: Model, [x, y, z]: Vec, side: 1 | -1) {
  const [front, rear] = [x + side * 0.2, x - side * 0.2];
  m.box(Math.min(front, rear), y + 0.43, z - 0.2, Math.max(front, rear), y + 0.47, z + 0.2);
  m.box(rear - 0.02, y + 0.47, z - 0.2, rear + 0.02, y + 0.88, z + 0.2);
  for (const leg of [front, rear])
    for (const dz of [-0.18, 0.18]) m.line(upright(leg, y, y + 0.43, z + dz), { rank: dz < 0 ? -1 : 0 });
}

export function table(m: Model, [x, y, z]: Vec, radius: number) {
  m.turned(
    [x, y + 0.7, z],
    [
      [radius, 0],
      [radius, 0.04],
    ],
  );
  m.line(upright(x, y, y + 0.7, z));
  m.line([
    [x - radius * 0.4, y, z],
    [x + radius * 0.4, y, z],
  ]);
}

/** A clay pot with a few long leaves. */
export function pot(m: Model, [x, y, z]: Vec, size: number) {
  m.turned(
    [x, y, z],
    [
      [0.13 * size, 0],
      [0.2 * size, 0.34 * size],
      [0.2 * size, 0.4 * size],
    ],
  );
  for (const [lean, tall] of [
    [-0.32, 0.75],
    [-0.14, 1],
    [0.05, 0.85],
    [0.24, 1.02],
    [0.36, 0.66],
  ])
    m.line(
      Array.from({ length: 8 }, (_, i): Vec => {
        const t = i / 7;
        return [x + lean * size * t ** 1.6, y + (0.4 + tall * 0.62 * Math.sin(t * 1.75)) * size, z];
      }),
      { round: true },
    );
}

/** A kitchen along the back wall: sink, oven, fridge and, if nothing else hangs there, cupboards. */
export function kitchen(m: Model, x0: number, x1: number, y: number, z: number, cupboards = true) {
  const [top, deep] = [y + 0.92, 0.6];
  const cold = x1 - 0.72;
  m.box(cold, y, z, x1, y + 1.85, z + deep + 0.06);
  m.line([
    [cold, y + 1.2, z + deep + 0.07],
    [x1, y + 1.2, z + deep + 0.07],
  ]);
  for (const [a, b] of [
    [0.95, 1.12],
    [1.28, 1.5],
  ])
    m.line(upright(cold + 0.09, y + a, y + b, z + deep + 0.07));
  m.box(x0, y, z, cold - 0.05, top - 0.05, z + deep);
  m.box(x0, top - 0.05, z, cold - 0.03, top, z + deep + 0.03);
  const oven = cold - 0.75;
  for (let x = oven; x > x0 + 0.3; x -= 0.6) m.line(upright(x, y + 0.08, top - 0.05, z + deep + 0.01));
  m.line(ring(oven + 0.1, y + 0.14, cold - 0.15, y + 0.58, z + deep + 0.01));
  m.line([
    [oven + 0.12, y + 0.68, z + deep + 0.01],
    [cold - 0.17, y + 0.68, z + deep + 0.01],
  ]);
  if (cupboards) {
    m.box(x0, y + 1.42, z, cold - 0.9, y + 1.98, z + 0.34);
    m.line(upright((x0 + cold - 0.9) / 2, y + 1.42, y + 1.98, z + 0.35));
  }
  // The tap over the sink.
  m.line(
    [0, 0.25, 0.5, 0.75, 1].map((t): Vec => {
      const a = Math.PI * t;
      return [x0 + 0.95 - Math.cos(a) * 0.09, top + 0.2 + Math.sin(a) * 0.08, z + 0.3];
    }),
    { round: true },
  );
  m.line(upright(x0 + 0.86, top, top + 0.2, z + 0.3));
}

/** A string of small lamps between two points. */
export function festoon(m: Model, from: Vec, to: Vec, sag: number, lamps: number) {
  const at = (t: number): Vec => [
    from[0] + (to[0] - from[0]) * t,
    from[1] + (to[1] - from[1]) * t - 4 * sag * t * (1 - t),
    from[2] + (to[2] - from[2]) * t,
  ];
  m.line(
    Array.from({ length: 21 }, (_, i) => at(i / 20)),
    { round: true },
  );
  for (let i = 1; i <= lamps; i++) {
    const [x, y, z] = at(i / (lamps + 1));
    m.line(loop(rounded(x - 0.035, y - 0.1, 0.07, 0.085, 0.035, 3), z), { round: true, rank: -1 });
  }
}

/** Leans on the wall, its front wheel to the east. From the ground below the middle. */
export function bicycle(m: Model, [x, y, z]: Vec) {
  const wheel = (dx: number) =>
    m.line(
      Array.from({ length: 33 }, (_, i): Vec => {
        const a = (i / 32) * TAU;
        return [x + dx + Math.cos(a) * 0.34, y + 0.34 + Math.sin(a) * 0.34, z];
      }),
      { round: true },
    );
  wheel(-0.52);
  wheel(0.52);
  const at = (dx: number, dy: number): Vec => [x + dx, y + dy, z];
  const [rear, pedal, seat, head, front] = [
    at(-0.52, 0.34),
    at(-0.06, 0.3),
    at(-0.2, 0.78),
    at(0.36, 0.76),
    at(0.52, 0.34),
  ];
  m.line([pedal, rear, seat, pedal, head, at(-0.18, 0.72)]);
  m.line([front, at(0.33, 0.9), at(0.24, 0.96)]);
  m.line([seat, at(-0.23, 0.88)]);
  m.line([at(-0.34, 0.9), at(-0.1, 0.88)]);
}
