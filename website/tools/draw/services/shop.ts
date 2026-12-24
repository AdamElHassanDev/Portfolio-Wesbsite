// A shop on the ground floor, its store room, and the phone of a customer who stands in the street: that is you.
import { RAD, TAU, type Vec } from '../../../src/world/math.ts';
import { rounded, type Model, type Point } from '../model.ts';
import { behind, seen } from './eye.ts';
import { device, rectangle } from './gear.ts';
import { open, soft } from './people.ts';
import type { Layer } from './plate.ts';
import { loop, upright } from './things.ts';

const STRONG = { weight: 'outline', rank: 2 } as const;
const FINE = { weight: 'detail', rank: 1 } as const;

/** A counter with a screen that faces us. Gives the upper edge of the screen, where the line arrives. */
export function counter(m: Model, [x, y, z]: Vec): Point {
  m.box(x - 1.15, y, z - 0.35, x + 1.15, y + 0.95, z + 0.35, FINE);
  m.box(x - 1.22, y + 0.95, z - 0.42, x + 1.22, y + 1.02, z + 0.42, FINE);
  for (const dx of [-0.38, 0.38]) m.line(upright(x + dx, y + 0.06, y + 0.95, z + 0.36));
  const [sx, sy, front] = [x - 0.35, y + 1.16, z + 0.12];
  m.line(
    [
      [sx - 0.22, y + 1.03, front],
      [sx + 0.22, y + 1.03, front],
    ],
    STRONG,
  );
  m.line(upright(sx, y + 1.03, sy, front), STRONG);
  device(m, rounded(sx - 0.55, sy, 1.1, 0.76, 0.05), front - 0.06, front);
  for (const row of [0.14, 0.32, 0.5]) {
    m.line(loop(rectangle(sx - 0.44, sy + row, sx - 0.32, sy + row + 0.12), front + 0.005), FINE);
    m.line(
      [
        [sx - 0.22, sy + row + 0.06, front + 0.005],
        [sx + 0.42 - row * 0.3, sy + row + 0.06, front + 0.005],
      ],
      FINE,
    );
  }
  return seen([sx, sy + 0.76, front - 0.03]);
}

/** Shelves along a wall with goods in fine lines. */
export function goods(m: Model, x0: number, x1: number, y: number, z: number) {
  const deep = 0.3;
  for (const shelf of [0.72, 1.25]) {
    m.box(x0, y + shelf, z, x1, y + shelf + 0.05, z + deep);
    let x = x0 + 0.12;
    for (let i = 0; x < x1 - 0.3; i++) {
      const [w, h] = [
        [0.12, 0.3],
        [0.12, 0.3],
        [0.12, 0.3],
        [0.3, 0.22],
        [0.22, 0.34],
      ][(i + Math.round(shelf * 4)) % 5];
      m.box(x, y + shelf + 0.05, z + 0.06, x + w, y + shelf + 0.05 + h, z + 0.24, { rank: -1 });
      x += w + (w < 0.2 ? 0.06 : 0.12);
    }
  }
}

/** A rack with boxes. Gives the upper edge of the one that was ordered. */
export function rack(m: Model, x0: number, x1: number, y: number, z: number): Point {
  const [deep, front] = [0.55, z + 0.55];
  const boards = [0.1, 0.64, 1.18];
  for (const board of boards) m.box(x0, y + board, z, x1, y + board + 0.05, front);
  for (const x of [x0, x1 - 0.05]) m.box(x, y, front - 0.05, x + 0.05, y + 1.23, front);
  const box = (x: number, board: number, w: number, h: number) => {
    const [foot, face] = [y + boards[board] + 0.05, z + deep - 0.08];
    m.box(x, foot, z + 0.06, x + w, foot + h, face);
    m.line(upright(x + w / 2, foot + h * 0.7, foot + h, face + 0.01));
  };
  const wide = x1 - x0;
  box(x0 + 0.14, 0, 0.66, 0.38);
  box(x0 + 0.92, 0, wide - 1.1, 0.42);
  box(x0 + 0.14, 1, 0.42, 0.34);
  box(x0 + 0.7, 1, wide - 0.88, 0.4);
  const ordered = { left: x0 + 0.76, foot: y + 1.23, face: z + deep - 0.08 };
  device(m, rectangle(ordered.left, ordered.foot, ordered.left + 0.78, ordered.foot + 0.6), z + 0.06, ordered.face);
  m.line(upright(ordered.left + 0.39, ordered.foot + 0.4, ordered.foot + 0.6, ordered.face + 0.01));
  return seen([ordered.left + 0.39, ordered.foot + 0.6, ordered.face]);
}

const PHONE = { wide: 2.2, high: 4.5, tilt: 6 };

/** A phone in a hand, close to us. The place is the middle of its lower edge on the paper; the line leaves it at `level`. */
export function phone(m: Model, [x, y]: Point, level: number): { send: Point; layers: Layer[] } {
  const [c, s] = [Math.cos(PHONE.tilt * RAD), Math.sin(PHONE.tilt * RAD)];
  const { wide, high } = PHONE;
  const turn = ([u, v]: Point): Point => [x + u * c + v * s, y - u * s + v * c];
  const on = (points: Point[], z: number) => points.map((p) => behind(turn(p), z));
  const closed = (points: Point[]) => [...points, points[0]];
  const case_ = rounded(-wide / 2, 0, wide, high, 0.3);
  const skin = { weight: 'detail', rank: 3, round: true } as const;

  // Behind the phone: the palm and the wrist.
  const palm: Point[] = [
    [-0.75, 0.6],
    [-0.62, -0.3],
    [-0.5, -1],
    [-0.52, -2],
    [1.0, -2],
    [1.12, -1],
    [1.5, -0.25],
    [1.72, 0.45],
    [1.62, 1.2],
    [1.05, 1.9],
  ];
  const hand = soft(palm, 6);
  m.solid([on(hand, 0.5)], skin);
  m.plate(
    case_.map(turn).map((p) => behind(p, 1).slice(0, 2) as Point),
    0.9,
    1,
    { ...STRONG, round: true },
  );
  const front = 1.01;
  m.line(on(closed(rounded(-wide / 2 + 0.12, 0.12, wide - 0.24, high - 0.24, 0.2)), front), {
    ...FINE,
    rank: 2,
    round: true,
  });
  m.line(
    on(
      [
        [-0.25, high - 0.3],
        [0.25, high - 0.3],
      ],
      front,
    ),
    FINE,
  );
  // Three things in a list, and a button to order them.
  for (const [i, long] of [0.82, 0.55, 0.7].entries()) {
    const top = high - 0.75 - i * 0.82;
    m.line(on(closed(rounded(-0.7, top - 0.52, 0.52, 0.52, 0.05)), front), { ...FINE, round: true });
    m.line(
      on(
        [
          [-0.02, top - 0.14],
          [-0.02 + long, top - 0.14],
        ],
        front,
      ),
      FINE,
    );
    m.line(
      on(
        [
          [-0.02, top - 0.36],
          [-0.02 + long * 0.6, top - 0.36],
        ],
        front,
      ),
      FINE,
    );
  }
  // In front of it: the thumb on the button, and the tips of the fingers.
  const thumb = soft(
    [
      [1.7, -0.1],
      [1.78, 0.6],
      [1.62, 1.18],
      [1.25, 1.42],
      [0.85, 1.36],
      [0.5, 1.16],
      [0.35, 0.95],
      [0.47, 0.79],
      [0.8, 0.86],
      [1.06, 0.78],
      [1.16, 0.4],
    ],
    6,
  );
  m.solid([on(thumb, 1.1)], skin);
  const nail = [
    [0.68, 1.14],
    [0.5, 1.05],
    [0.45, 0.94],
    [0.52, 0.87],
    [0.7, 0.92],
  ] as Point[];
  m.line(on(open(nail), 1.11), { ...FINE, round: true });
  for (const [i, v] of [2.62, 2.08, 1.55, 1.06].entries()) {
    const [long, thick] = [0.36 - i * 0.012, 0.265 - i * 0.012];
    const tip = Array.from({ length: 32 }, (_, k): Point => {
      const a = (k / 32) * TAU;
      const [c1, s1] = [Math.cos(a), Math.sin(a)];
      const [u, w] = [Math.sign(c1) * Math.abs(c1) ** 0.8 * long, Math.sign(s1) * Math.abs(s1) ** 0.8 * thick];
      return [-wide / 2 - 0.1 + u, v + w + u * 0.22];
    });
    m.solid([on(tip, 1.1 + i * 0.01)], skin);
  }
  const button = rounded(-0.82, 0.42, 1.64, 0.52, 0.08);
  // The place on the right edge that lies at the height of the line.
  const sendAt = (level - y + (wide / 2) * s) / c;
  return {
    send: turn([wide / 2, sendAt]),
    layers: [
      { shape: hand.map(turn) },
      { shape: case_.map(turn) },
      { shape: button.map(turn), ink: true },
      { shape: thumb.map(turn) },
    ],
  };
}
