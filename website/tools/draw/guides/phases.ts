// What hangs on the wires of a house, each thing on a cord of its own: air conditioner, oven, kettle and lamp.
import { RAD, type Vec } from '../../../src/world/math.ts';
import { rounded, type Model, type Point } from '../model.ts';
import { device } from '../services/gear.ts';
import { loop, upright } from '../services/things.ts';
import { thing } from './day.ts';

const STRONG = { weight: 'outline', rank: 3 } as const;
const FINE = { weight: 'detail', rank: 3 } as const;
/** Where the wire is, and the upper edge of everything that hangs from it. */
const [WIRE, TOP] = [1.3, 1];

/** A fine line on the front of something. */
const on = (m: Model, z: number, points: Point[], round = false) =>
  m.line(
    points.map(([x, y]): Vec => [x, y, z]),
    { ...FINE, round },
  );

const closed = (points: Point[]) => [...points, points[0]];

/** The part of it that hangs in the room, and the cold air that falls out of it. */
function cooling(m: Model) {
  const front = 0.262;
  device(m, rounded(-0.6, 0.56, 1.2, TOP - 0.56, 0.09), 0, 0.26);
  on(m, front, [
    [-0.48, 0.68],
    [0.48, 0.68],
  ]);
  on(m, front, [
    [0.3, 0.87],
    [0.43, 0.87],
  ]);
  for (const x of [-0.32, 0, 0.32]) {
    const air = Array.from({ length: 9 }, (_, i): Point => {
      const t = i / 8;
      return [x + Math.sin(t * Math.PI * 2) * 0.035, 0.44 - t * 0.3];
    });
    on(m, front, air, true);
  }
}

function oven(m: Model) {
  const front = 0.402;
  device(m, rounded(-0.48, 0, 0.96, TOP, 0.04), 0, 0.4);
  on(m, front, [
    [-0.48, 0.75],
    [0.48, 0.75],
  ]);
  for (const x of [-0.3, -0.1, 0.1, 0.3]) on(m, front, closed(rounded(x - 0.045, 0.83, 0.09, 0.09, 0.045)), true);
  on(m, front, closed(rounded(-0.34, 0.13, 0.68, 0.38, 0.03)), true);
  m.line(
    [
      [-0.32, 0.63, front],
      [0.32, 0.63, front],
    ],
    STRONG,
  );
}

function kettle(m: Model) {
  const thick = (points: Point[]) =>
    m.line(
      points.map(([x, y]): Vec => [x, y, 0]),
      { ...STRONG, round: true },
    );
  thick(closed(rounded(-0.42, -0.02, 0.76, 0.1, 0.04)));
  thick([
    [-0.36, 0.09],
    [-0.27, 0.72],
    [-0.42, 0.84],
    [-0.2, 0.86],
    [0.16, 0.86],
    [0.28, 0.09],
  ]);
  thick([
    [-0.2, 0.86],
    [-0.17, 0.94],
    [-0.02, TOP],
    [0.12, 0.94],
    [0.16, 0.86],
  ]);
  thick([
    [0.18, 0.78],
    [0.44, 0.76],
    [0.52, 0.66],
    [0.5, 0.34],
    [0.42, 0.24],
    [0.27, 0.22],
  ]);
  on(m, 0, closed(rounded(-0.1, 0.26, 0.1, 0.38, 0.04)), true);
}

/** A few short strokes say that it is on. */
function lamp(m: Model) {
  const edge = Array.from({ length: 33 }, (_, i): Point => {
    const a = (i / 32) * Math.PI;
    return [Math.cos(a) * 0.42, 0.52 + Math.sin(a) ** 0.8 * (TOP - 0.52)];
  });
  const rim = Array.from({ length: 15 }, (_, i): Point => {
    const a = (1 + (i + 1) / 16) * Math.PI;
    return [Math.cos(a) * 0.42, 0.52 + Math.sin(a) * 0.07];
  });
  m.line(loop([...edge, ...rim], 0), { ...STRONG, round: true });
  for (const a of [-52, -26, 0, 26, 52]) {
    const [s, c] = [Math.sin(a * RAD), Math.cos(a * RAD)];
    on(m, 0, [
      [s * 0.54, 0.48 - c * 0.14],
      [s * 0.78, 0.48 - c * 0.38],
    ]);
  }
}

/** The cord ends at `x`, as high as the thing is there. */
const hanging = (draw: (m: Model) => void, x = 0, end = TOP, z = 0) =>
  thing(-0.8, 0.8, WIRE - 1.6, (m) => {
    draw(m);
    m.line(upright(x, end, WIRE, z), STRONG);
  });

export const LOADS = {
  cooling: hanging(cooling, 0, TOP, 0.13),
  oven: hanging(oven, 0, TOP, 0.2),
  kettle: hanging(kettle, -0.02),
  lamp: hanging(lamp),
};
