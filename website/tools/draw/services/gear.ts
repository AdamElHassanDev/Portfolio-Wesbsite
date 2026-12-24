// What we install, drawn with the strong line. Everything is a little larger than in life, so it can be read on a phone.
import { RAD, TAU, type Vec } from '../../../src/world/math.ts';
import { rounded, type Model, type Point } from '../model.ts';
import { seen } from './eye.ts';
import { loop } from './things.ts';

const STRONG = { weight: 'outline', rank: 2 } as const;
const FINE = { weight: 'detail', rank: 1 } as const;

const rectangle = (x0: number, y0: number, x1: number, y1: number): Point[] => [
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
  m.plate(rounded(x - w / 2, y, w, h, 0.09), z, z + deep, { ...STRONG, round: true });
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
  m.plate(rounded(x - w / 2, y + 0.06, w, h - 0.06, 0.05), z, z + deep, { ...STRONG, round: true });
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
  m.plate(rounded(x - w / 2, y, w, h, 0.02), z, z + deep, STRONG);
  for (const row of [0.12, 0.45]) {
    m.line(loop(rectangle(x - 0.33, y + row, x + 0.33, y + row + 0.22), front), FINE);
    for (let i = 1; i < 6; i++) {
      const at = x - 0.33 + i * 0.11;
      m.line(
        [
          [at, y + row, front],
          [at, y + row + 0.22, front],
        ],
        { ...FINE, rank: 0 },
      );
    }
  }
}

/** A lamp that hangs from the ceiling, from its point there. Gives the place on the paper where its cable ends. */
export function lamp(m: Model, [x, y, z]: Vec, drop: number): Point {
  const low = y - drop;
  const bell: Point[] = [
    [0.31, 0],
    [0.28, 0.1],
    [0.18, 0.18],
    [0.05, 0.24],
  ];
  m.turned([x, low, z], bell, { ...STRONG, crease: 60, round: true });
  // A few short strokes say that it is on.
  for (const a of [-50, -25, 0, 25, 50]) {
    const [s, c] = [Math.sin(a * RAD), Math.cos(a * RAD)];
    m.line(
      [
        [x + s * 0.42, low - 0.04 - c * 0.12, z],
        [x + s * 0.62, low - 0.04 - c * 0.32, z],
      ],
      FINE,
    );
  }
  return seen([x, low + 0.24, z]);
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

/** A round water tank with two ribs, from the middle of its foot. */
export function tank(m: Model, at: Vec, strong: boolean) {
  const profile: Point[] = [
    [0.52, 0],
    [0.55, 0.06],
    [0.55, 1.0],
    [0.46, 1.16],
    [0.2, 1.24],
    [0.2, 1.32],
  ];
  m.turned(at, profile, strong ? STRONG : {});
  for (const y of [0.35, 0.68]) m.line(half(at, 0.555, y), { ...FINE, round: true });
}

/** The front half of a circle around an upright axis. */
const half = ([x, y, z]: Vec, r: number, h: number): Vec[] =>
  Array.from({ length: 25 }, (_, i): Vec => {
    const a = (i / 24) * Math.PI;
    return [x + Math.cos(a) * r, y + h, z + Math.sin(a) * r];
  });

/** A pump on its pressure tank. Gives the place where the pipe to the roof begins, and where the cable ends on the paper. */
export function pump(m: Model, [x, y, z]: Vec): { outlet: Vec; motor: Point } {
  // A drum that lies along x, a little rounded at its ends.
  const drum = (x0: number, x1: number, middle: number, r: number) => {
    const ring = (at: number, k: number) =>
      Array.from({ length: 28 }, (_, i): Vec => {
        const a = (i / 28) * TAU;
        return [at, middle + Math.cos(a) * r * k, z + Math.sin(a) * r * k];
      });
    const rings = [ring(x0, 0.78), ring(x0 + 0.06, 1), ring(x1 - 0.06, 1), ring(x1, 0.78)];
    const sides = rings.slice(1).flatMap((next, k) =>
      next.map((_, i) => {
        const j = (i + 1) % next.length;
        return [rings[k][i], rings[k][j], next[j], next[i]];
      }),
    );
    m.solid([[...rings[0]].reverse(), rings[rings.length - 1], ...sides], { ...STRONG, crease: 40, round: true });
  };
  drum(x - 0.56, x + 0.46, y + 0.4, 0.29);
  for (const foot of [-0.34, 0.24]) m.box(x + foot - 0.05, y, z - 0.2, x + foot + 0.05, y + 0.14, z + 0.2);
  m.box(x - 0.3, y + 0.66, z - 0.1, x + 0.16, y + 0.8, z + 0.1);
  drum(x - 0.44, x + 0.1, y + 0.97, 0.18);
  drum(x + 0.12, x + 0.34, y + 0.97, 0.25);
  // Cooling ribs of the motor.
  for (const rib of [-0.3, -0.21, -0.12, -0.03])
    m.line(
      [
        [x + rib, y + 0.86, z + 0.18],
        [x + rib, y + 1.1, z + 0.18],
      ],
      FINE,
    );
  return { outlet: [x + 0.23, y + 1.21, z], motor: seen([x + 0.34, y + 0.97, z]) };
}
