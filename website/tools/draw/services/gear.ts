// What we install, drawn with the strong line. Everything is a little larger than in life, so it can be read on a phone.
import { RAD, type Vec } from '../../../src/world/math.ts';
import { rounded, type Look, type Model, type Point } from '../model.ts';
import { seen } from './eye.ts';
import { loop, upright } from './things.ts';

const STRONG = { weight: 'outline', rank: 2 } as const;
const FINE = { weight: 'detail', rank: 1 } as const;

/** Something flat that hangs on a wall or stands there: its front has the strong line, its depth the fine one. */
export function device(m: Model, outline: Point[], z0: number, z1: number) {
  m.plate(outline, z0, z1, { ...FINE, round: true });
  m.line(loop(outline, z1 + 0.002), { ...STRONG, round: true });
}

export const rectangle = (x0: number, y0: number, x1: number, y1: number): Point[] => [
  [x0, y0],
  [x1, y0],
  [x1, y1],
  [x0, y1],
];

/** Places on a sloping surface: metres to the right, metres up along it, and above it. */
export function slope([x, y, z]: Vec, degrees: number) {
  const [c, s] = [Math.cos(degrees * RAD), Math.sin(degrees * RAD)];
  return (right: number, along: number, lift = 0): Vec => [
    x + right,
    y + s * along + c * lift,
    z - c * along + s * lift,
  ];
}

/** A row of solar panels on a steel frame, from its lower left corner. */
export function panels(m: Model, corner: Vec, count: number, foot: number, strong: boolean) {
  const [width, length, tilt] = [1.02, 2.1, 22];
  const at = slope(corner, tilt);
  const look = strong ? STRONG : { weight: 'detail' as const };
  for (let i = 0; i < count; i++) {
    const x = i * width;
    const face = (lift: number) => [
      at(x, 0, lift),
      at(x + width, 0, lift),
      at(x + width, length, lift),
      at(x, length, lift),
    ];
    const [top, low] = [face(0.05), face(0)];
    m.solid(
      [top, [...low].reverse(), ...top.map((_, k) => [low[k], low[(k + 1) % 4], top[(k + 1) % 4], top[k]])],
      look,
    );
    if (i) m.line([at(x, 0, 0.055), at(x, length, 0.055)], look);
    if (!strong) continue;
    for (const s of [1 / 3, 2 / 3]) m.line([at(x + width * s, 0, 0.055), at(x + width * s, length, 0.055)], FINE);
    for (const t of [1 / 6, 2 / 6, 3 / 6, 4 / 6, 5 / 6])
      m.line([at(x, length * t, 0.055), at(x + width, length * t, 0.055)], FINE);
  }
  for (const x of [0.25, count * width - 0.25])
    for (const along of [0.15, length - 0.15]) {
      const head = at(x, along);
      m.line([[head[0], foot, head[2]], head], look);
    }
}

/** The box that turns the power of the sun into the power of the house. From the middle of its lower edge. */
export function inverter(m: Model, [x, y, z]: Vec) {
  const [w, h, deep] = [0.68, 0.86, 0.24];
  const front = z + deep + 0.004;
  device(m, rounded(x - w / 2, y, w, h, 0.09), z, z + deep);
  m.line(loop(rounded(x - 0.17, y + h * 0.6, 0.34, 0.2, 0.03), front), { ...FINE, round: true });
  const seam = Array.from({ length: 9 }, (_, i): Vec => {
    const t = i / 8;
    return [x - w / 2 + w * t, y + h * 0.42 - Math.sin(t * Math.PI) * 0.09, front];
  });
  m.line(seam, { ...FINE, round: true, rank: 0 });
}

/** Stands on the floor on small feet. From the middle of its lower edge. */
export function battery(m: Model, [x, y, z]: Vec) {
  const [w, h, deep] = [0.72, 0.98, 0.34];
  const front = z + deep + 0.004;
  device(m, rounded(x - w / 2, y + 0.06, w, h - 0.06, 0.05), z, z + deep);
  for (const side of [-0.24, 0.24])
    m.box(x + side - 0.05, y, z + 0.05, x + side + 0.05, y + 0.06, z + deep - 0.05, FINE);
  m.line(
    [
      [x - w / 2, y + h - 0.16, front],
      [x + w / 2, y + h - 0.16, front],
    ],
    FINE,
  );
  m.line(loop(rounded(x - 0.14, y + h - 0.36, 0.28, 0.1, 0.05), front), { ...FINE, round: true });
}

/** Two rows of breakers behind a door. From the middle of its lower edge. */
export function breakerBox(m: Model, [x, y, z]: Vec) {
  const [w, h, deep] = [0.86, 0.8, 0.14];
  const front = z + deep + 0.004;
  device(m, rounded(x - w / 2, y, w, h, 0.02), z, z + deep);
  for (const row of [0.12, 0.45]) {
    m.line(loop(rectangle(x - 0.33, y + row, x + 0.33, y + row + 0.22), front), FINE);
    for (let i = 1; i < 6; i++) {
      const at = x - 0.33 + i * 0.11;
      m.line(upright(at, y + row, y + row + 0.22, front), { ...FINE, rank: 2 });
    }
  }
}

/** A lamp that hangs from the ceiling, from its point there. Gives the place on the paper where its cable ends. */
export function lamp(m: Model, [x, y, z]: Vec, drop: number): Point {
  const low = y - drop;
  const bell: Point[] = [
    [0.36, 0],
    [0.3, 0.13],
    [0.17, 0.27],
    [0.06, 0.33],
  ];
  m.turned([x, low, z], bell, { ...STRONG, crease: 60, round: true });
  // A few short strokes say that it is on.
  for (const a of [-50, -25, 0, 25, 50]) {
    const [s, c] = [Math.sin(a * RAD), Math.cos(a * RAD)];
    m.line(
      [
        [x + s * 0.48, low - 0.06 - c * 0.12, z],
        [x + s * 0.7, low - 0.06 - c * 0.34, z],
      ],
      { ...FINE, rank: 2 },
    );
  }
  return seen([x, low + 0.33, z]);
}

export function socket(m: Model, [x, y, z]: Vec) {
  m.line(loop(rounded(x - 0.1, y - 0.1, 0.2, 0.2, 0.03), z + 0.01), { ...STRONG, round: true });
  for (const side of [-0.035, 0.035])
    m.line(
      [
        [x + side, y - 0.02, z + 0.012],
        [x + side, y + 0.02, z + 0.012],
      ],
      FINE,
    );
}

/** A round water tank with two ribs, from the middle of its foot. The one that matters has a lid. */
export function tank(m: Model, [x, y, z]: Vec, strong: boolean) {
  const look = strong ? STRONG : {};
  const body: Point[] = [
    [0.52, 0],
    [0.55, 0.06],
    [0.55, 1.0],
    [0.46, 1.16],
    [0.2, 1.24],
  ];
  const lid: Point[] = [
    [0.2, 0],
    [0.2, 0.08],
  ];
  m.turned([x, y, z], body, look);
  if (strong) m.turned([x, y + 1.24, z], lid, look);
  for (const h of [0.35, 0.68]) m.line(half([x, y, z], 0.555, h), { ...FINE, round: true });
}

/** The front half of a circle around an upright axis. */
const half = ([x, y, z]: Vec, r: number, h: number): Vec[] =>
  Array.from({ length: 25 }, (_, i): Vec => {
    const a = (i / 24) * Math.PI;
    return [x + Math.cos(a) * r, y + h, z + Math.sin(a) * r];
  });

/** A pump on its pressure tank. Gives the place where the pipe to the roof begins, and where the cable ends on the paper. */
export function pump(m: Model, [x, y, z]: Vec): { outlet: Vec; motor: Point } {
  // Seen exactly from the side, so it stays clear when it is small.
  const part = (outline: Point[], near = 0) =>
    device(
      m,
      outline.map(([u, v]) => [x + u, y + v]),
      z - 0.01,
      z + near,
    );
  const line = (points: Point[], look: Look) =>
    m.line(
      points.map(([u, v]) => [x + u, y + v, z + 0.02]),
      look,
    );
  for (const foot of [-0.4, 0.26])
    line(
      [
        [foot, 0.12],
        [foot, 0],
        [foot + 0.14, 0],
        [foot + 0.14, 0.12],
      ],
      STRONG,
    );
  part(rounded(-0.64, 0.12, 1.28, 0.5, 0.17), 0.01);
  // The ends of the tank are welded on.
  for (const [seam, bow] of [
    [-0.42, -0.04],
    [0.42, 0.04],
  ])
    line(
      [0, 0.25, 0.5, 0.75, 1].map((t) => [seam + bow * Math.sin(t * Math.PI), 0.13 + t * 0.48]),
      { ...FINE, round: true },
    );
  // The motor with its cooling ribs, and the housing with the outlet for the water.
  part(rounded(-0.06, 0.7, 0.62, 0.38, 0.05));
  for (const rib of [0.8, 0.89, 0.98])
    line(
      [
        [0.06, rib],
        [0.44, rib],
      ],
      FINE,
    );
  part(rounded(-0.34, 0.64, 0.28, 0.56, 0.05), 0.01);
  return { outlet: [x - 0.2, y + 1.2, z], motor: seen([x + 0.56, y + 0.89, z]) };
}
