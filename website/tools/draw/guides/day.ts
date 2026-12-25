// What can feed a house, each on its own: the panels, the battery, the line in the street and the generator.
import type { Vec } from '../../../src/world/math.ts';
import { Model, rounded, type Point } from '../model.ts';
import { battery, device, panels, rectangle } from '../services/gear.ts';
import type { Section } from '../services/section.ts';
import { loop } from '../services/things.ts';

const STRONG = { weight: 'outline', rank: 3 } as const;
const FINE = { weight: 'detail', rank: 3 } as const;

/** The top of a pole in the street with three wires. */
function pole(m: Model) {
  const flat = (outline: Point[], look: typeof STRONG | typeof FINE, z: number) => {
    m.plate(outline, z - 0.01, z, { silent: true });
    m.line(loop(outline, z + 0.002), { ...look, round: true });
  };
  flat(rectangle(-0.07, -0.2, 0.07, 1.16), STRONG, 0.1);
  flat(rectangle(-0.56, 0.8, 0.56, 0.9), STRONG, 0.12);
  for (const [x, y] of [
    [-0.45, 0.9],
    [0, 1.16],
    [0.45, 0.9],
  ]) {
    flat(rounded(x - 0.06, y, 0.12, 0.15, 0.05), FINE, 0.12);
    for (const side of [-1, 1])
      m.line(
        Array.from({ length: 9 }, (_, i): Vec => {
          const t = i / 8;
          return [x + side * t * 2, y + 0.1 - 0.2 * t * (2 - t), 0];
        }),
        { ...FINE, round: true },
      );
  }
}

/** On skids, with slits for the air and a pipe for the exhaust. */
function generator(m: Model) {
  const front = 0.31;
  const line = (points: Point[], look: typeof STRONG | typeof FINE, z = front) =>
    m.line(
      points.map(([x, y]) => [x, y, z]),
      { ...look, round: true },
    );
  device(m, rounded(0, 0.14, 1.5, 0.82, 0.07), 0, 0.3);
  for (const x of [0.22, 1.28]) line(rectangle(x - 0.12, 0, x + 0.12, 0.14), STRONG);
  for (const x of [0.2, 0.34, 0.48, 0.62])
    line(
      [
        [x, 0.34],
        [x, 0.76],
      ],
      FINE,
    );
  m.line(loop(rounded(0.92, 0.46, 0.36, 0.3, 0.03), front), { ...FINE, round: true });
  line(
    [
      [0.34, 1],
      [0.34, 1.22],
      [0.5, 1.34],
    ],
    STRONG,
    0.15,
  );
}

/** Something that stands alone, and the part of the paper that belongs to it. */
export const thing = (left: number, right: number, bottom: number, draw: (m: Model) => void): Section => {
  const model = new Model({ weight: 'detail' });
  draw(model);
  return { model, frame: { left, right, bottom }, cuts: [], ways: [] };
};

/** All of them stand on the lower edge. */
export const SOURCES = {
  sun: thing(-0.1, 2.7, 0, (m) => panels(m, [0, 0.45, 0], 2, 0, true)),
  battery: thing(-0.36, 1.44, -0.1, (m) => battery(m, [0.5, 0, 0])),
  state: thing(-0.95, 0.95, -0.1, pole),
  generator: thing(-0.16, 1.84, -0.08, generator),
};
