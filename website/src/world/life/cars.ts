// Two cars for the road: the family car of the scene in another colour, and the pickup of somebody who mounts solar panels.
import { dot, mix, multiply, type Matrix, type Vec } from '../math.ts';
import { paint, type Model } from '../render/bodies.ts';
import { Shapes, type Shape } from '../render/shapes.ts';
import { joint } from './figure.ts';

/** Distances of the axles from the middle, radius of the wheels and half of the distance between left and right ones. */
const [AXLES, RADIUS, TRACK] = [[-1.27, 1.33], 0.315, 0.74];
const WHEELS = AXLES.flatMap((x) => [-1, 1].map((side): Vec => [x, RADIUS, side * TRACK]));

/** A piece of the large mesh that stands still, around its own origin. */
export type Lent = Shape;

const METAL = 6;
/** Colours of the lent car, by which its parts are known. */
const [COAT, PANE] = [0x66727a, 0x1c2226];

/** The family car with the paint `coat`. Its wheels turn. */
function family({ position, normal, colour, index }: Lent, coat: string): Shape {
  const kinds = normal.slice();
  const colours = colour.slice();
  const wanted = Number.parseInt(coat.slice(1), 16);
  for (let i = 0; i < position.length / 3; i++) {
    const [x, y, z] = position.subarray(i * 3, i * 3 + 3);
    const value = (colour[i * 4] << 16) | (colour[i * 4 + 1] << 8) | colour[i * 4 + 2];
    const wheel = WHEELS.findIndex(
      ([wx, wy, wz]) => wz * z > 0 && Math.abs(z) > 0.6 && Math.hypot(x - wx, y - wy) < RADIUS + 0.01,
    );
    const { kind, extra = 1 } = paint(
      '#000000',
      value === PANE ? 'glass' : normal[i * 4 + 3] === METAL ? 'gloss' : 'matt',
      wheel + 1,
    );
    kinds[i * 4 + 3] = kind;
    if (value === COAT) colours.set([wanted >> 16, (wanted >> 8) & 255, wanted & 255], i * 4);
    colours[i * 4 + 3] = extra * 255;
  }
  return { position, normal: kinds, colour: colours, index };
}

/** The lamps of a car in front of its glasses: two white ones at the nose, two red ones at the tail. */
const lamps = (nose: number, tail: number, high: [number, number], wide: number): Model => ({
  make: () => {
    const s = new Shapes();
    for (const side of [-1, 1]) {
      s.box(
        [nose, high[0], side * wide - 0.1],
        [nose + 0.02, high[0] + 0.1, side * wide + 0.1],
        paint('#fff1d6', 'lamp'),
        ['right'],
      );
      s.box(
        [tail - 0.02, high[1], side * wide - 0.08],
        [tail, high[1] + 0.1, side * wide + 0.08],
        paint('#d8180e', 'lamp', 0, 0.35),
        ['left'],
      );
    }
    return s.finish();
  },
  reach: 2.3,
});

/** An old pickup with a ladder and two solar panels on its bed. */
function pickup() {
  const s = new Shapes();
  const coat = paint('#b9b4a4', 'gloss', 0, 0.5);
  const dark = paint('#1b1c1d');
  const pane = paint('#1c2226', 'glass');
  const steel = paint('#8b8f90', 'gloss', 0, 0.6);
  const HALF = 0.8;
  /** Both sides and what lies between them, along an outline that is seen from the right. */
  const shell = (outline: [number, number][], half: number, surface = coat) => {
    s.slab([...outline].reverse(), -half, half, () => surface);
    s.polygon(outline.map(([x, y]) => [x, y, -half]).reverse(), surface);
  };
  // Bonnet and sills, then the wings with their round arches in dark.
  shell(
    [
      [0.62, 0.95],
      [1.5, 0.92],
      [2.02, 0.86],
      [2.08, 0.72],
      [2.08, 0.36],
      [-0.5, 0.34],
      [-0.5, 0.95],
    ],
    HALF,
  );
  shell(
    [
      [-0.5, 0.62],
      [-0.5, 0.42],
      [-2.1, 0.42],
      [-2.1, 0.62],
    ],
    HALF,
  );
  // The bed: a floor, two sides and the flap at the tail.
  s.box([-2.1, 0.62, -HALF + 0.05], [-0.5, 0.65, HALF - 0.05], paint('#5d5f5e'), ['top']);
  for (const side of [-1, 1]) {
    const [inner, outer] = [side * (HALF - 0.06), side * HALF];
    s.box([-2.1, 0.62, Math.min(inner, outer)], [-0.5, 0.98, Math.max(inner, outer)], coat, [
      'front',
      'back',
      'top',
      'left',
    ]);
  }
  s.box([-2.12, 0.6, -HALF], [-2.05, 0.98, HALF], coat, ['left', 'right', 'top', 'front', 'back']);
  // The cabin becomes narrower towards the roof.
  const foot = { x: [-0.5, 0.72], y: 0.93, z: 0.76 };
  const roof = { x: [-0.4, 0.3], y: 1.5, z: 0.64 };
  const at = (end: number, side: number, up: number): Vec => [
    mix(foot.x[end], roof.x[end], up),
    mix(foot.y, roof.y, up),
    side * mix(foot.z, roof.z, up),
  ];
  const wall = (corners: Vec[], surface = coat) => s.polygon(corners, surface);
  wall([at(1, 1, 0), at(1, -1, 0), at(1, -1, 1), at(1, 1, 1)]);
  wall([at(0, -1, 0), at(0, 1, 0), at(0, 1, 1), at(0, -1, 1)]);
  wall([at(0, 1, 0), at(1, 1, 0), at(1, 1, 1), at(0, 1, 1)]);
  wall([at(1, -1, 0), at(0, -1, 0), at(0, -1, 1), at(1, -1, 1)]);
  wall([at(0, 1, 1), at(1, 1, 1), at(1, -1, 1), at(0, -1, 1)]);
  const out = (p: Vec, by: Vec): Vec => p.map((v, k) => v + by[k]);
  const glass = (corners: Vec[], by: Vec) => {
    const middle = [0, 1, 2].map((k) => corners.reduce((sum, c) => sum + c[k], 0) / corners.length);
    wall(
      corners.map((c) =>
        out(
          c.map((v, k) => middle[k] + (v - middle[k]) * 0.84),
          by,
        ),
      ),
      pane,
    );
  };
  glass([at(1, 1, 0.08), at(1, -1, 0.08), at(1, -1, 1), at(1, 1, 1)], [0.012, 0.008, 0]);
  glass([at(0, -1, 0.2), at(0, 1, 0.2), at(0, 1, 1), at(0, -1, 1)], [-0.012, 0, 0]);
  glass([at(0, 1, 0.1), at(1, 1, 0.1), at(1, 1, 1), at(0, 1, 1)], [0, 0, 0.012]);
  glass([at(1, -1, 0.1), at(0, -1, 0.1), at(0, -1, 1), at(1, -1, 1)], [0, 0, -0.012]);
  // Bumpers, grille, and the dark under the car.
  s.box([2.05, 0.36, -HALF], [2.16, 0.5, HALF], steel, ['right', 'top', 'front', 'back']);
  s.box([-2.2, 0.42, -HALF], [-2.1, 0.52, HALF], steel, ['left', 'top', 'front', 'back']);
  s.box([2.08, 0.6, -0.45], [2.09, 0.78, 0.45], dark, ['right']);
  s.box([-2, 0.3, -HALF + 0.12], [2, 0.42, HALF - 0.12], dark, ['front', 'back', 'left', 'right', 'bottom']);
  // Mirrors, and the frame that carries the ladder.
  for (const side of [-1, 1])
    s.box([0.5, 1, side * 0.86 - 0.07], [0.56, 1.14, side * 0.86 + 0.07], dark, [
      'front',
      'back',
      'left',
      'right',
      'top',
    ]);
  for (const x of [-1.95, -0.62]) {
    for (const side of [-1, 1]) s.tube([x, 0.95, side * 0.72], [x, 1.56, side * 0.72], 0.02, 5, steel);
    s.tube([x, 1.56, -0.74], [x, 1.56, 0.74], 0.02, 5, steel);
  }
  const rung = paint('#b98f3a');
  for (const z of [0.3, 0.62])
    s.box([-2.35, 1.57, z - 0.02], [0.55, 1.63, z + 0.02], rung, ['front', 'back', 'left', 'right', 'top']);
  for (let x = -2.2; x < 0.5; x += 0.3) s.box([x, 1.585, 0.32], [x + 0.03, 1.615, 0.6], rung, ['left', 'right', 'top']);
  // Two panels lie on the bed, one on the other.
  for (const [y, x] of [
    [0.99, -2.02],
    [1.03, -1.98],
  ]) {
    s.box([x, y, -0.66], [x + 1.4, y + 0.03, 0.4], paint('#c9cccc', 'gloss', 0, 0.4), [
      'front',
      'back',
      'left',
      'right',
      'top',
    ]);
    s.box([x + 0.03, y + 0.032, -0.63], [x + 1.37, y + 0.033, 0.37], paint('#10182c', 'gloss', 0, 0.9), ['top']);
  }
  WHEELS.forEach(([x, y, z], i) => {
    const out = Math.sign(z);
    // The arch above the wheel, a dark half of a circle on the side of the body.
    const arch: Vec[] = Array.from({ length: 9 }, (_, k) => {
      const a = (k / 8) * Math.PI;
      return [x + Math.cos(a) * 0.38, y + Math.sin(a) * 0.36, out * (HALF + 0.004)];
    });
    s.polygon(out > 0 ? arch : arch.reverse(), dark);
    s.tube([x, y, z - out * 0.1], [x, y, z + out * 0.09], RADIUS, 16, paint('#1a1b1c', 'matt', i + 1));
    s.tube([x, y, z], [x, y, z + out * 0.1], 0.17, 10, paint('#8b8f90', 'gloss', i + 1, 0.4));
    s.tube([x + 0.09, y, z], [x + 0.09, y, z + out * 0.11], 0.03, 5, paint('#2a2b2c', 'matt', i + 1));
  });
  return s.finish();
}

export interface Car {
  body: Model;
  lamps: Model;
  /** Where the lamps are: at the nose, at the tail, and how high. */
  nose: number;
  tail: number;
}

const FRONT = { nose: 2.06, tail: -2.1 };

/** The cars that go along the road. The lent shape is that of the family car. */
export const cars = (lent: Lent): Car[] => [
  {
    body: { make: () => family(lent, '#a63a2c'), reach: 2.4, voice: 'car' },
    lamps: lamps(2.03, -2.05, [0.68, 0.79], 0.62),
    ...FRONT,
  },
  {
    body: { make: pickup, reach: 2.6, voice: 'car' },
    lamps: lamps(2.095, -2.125, [0.62, 0.66], 0.62),
    nose: 2.1,
    tail: -2.13,
  },
  {
    body: { make: () => family(lent, '#cfcabd'), reach: 2.4, voice: 'car' },
    lamps: lamps(2.03, -2.05, [0.68, 0.79], 0.62),
    ...FRONT,
  },
];

/** What stands in the way of the sun: layers of a car, one above the other, each as long and wide as the car is there. */
const LAYERS: [height: number, back: number, front: number, half: number][] = [
  [0.3, -2.1, 2.1, 0.78],
  [0.62, -2.1, 2.1, 0.8],
  [0.94, -2.05, 2, 0.78],
  [1.22, -1.4, 0.85, 0.7],
  [1.46, -1, 0.4, 0.62],
];

/**
 * The shadow of a car on the road. The shadow map does not reach that far. It has the colour of the road, and because it
 * looks away from the sun, only the light of the sky falls on it.
 */
export const SHADE: Model = {
  make: () => {
    const s = new Shapes();
    const road = paint('#62605c');
    for (const [y, back, front, half] of LAYERS) s.box([back, y, -half], [front, y, half], road, ['top']);
    return s.finish();
  },
  reach: 12,
};

/** Its joint: every layer of the car at `place` slides along the light until it lies on the road. */
export function fallen(place: Matrix, sun: Vec): Matrix {
  const [x, y, z] = [0, 4, 8].map((axis) => dot(place.slice(axis, axis + 3), sun));
  return multiply(place, [1, 0, 0, 0, -x / y, 0, -z / y, 0, 0, 0, 1, 0, 0, 0.04, 0, 1]);
}

/** All joints of a car that has come so many metres. The front wheels turn to the left by `steers`. */
export const rolling = (place: Matrix, metres: number, steers: number): Matrix[] => [
  place,
  ...WHEELS.map((hub, i) => joint(joint(place, hub, 0, i > 1 ? steers : 0), hub, -metres / RADIUS)),
];
