import { LIGHT, type Style } from '../builder.ts';
import { add, type Vec } from '../math.ts';
import { CLAY, IRON, PLASTIC, STEEL } from './materials.ts';
import { EAST, SOUTH, TERRACE, WEST } from './plan.ts';
import { GREENS, shrub } from './plants/shrubs.ts';
import type { Scene } from './scene.ts';

export const TABLE: Vec = [4.85, TERRACE, 4.3];
/** Where the chairs stand around it, and how each is turned. */
export const CHAIRS = [
  [0.3, 1],
  [1.9, 1.02],
  [3.5, 1.05],
  [5, 1],
].map(([angle, distance]) => ({
  at: add(TABLE, [Math.sin(angle) * distance, 0, Math.cos(angle) * distance]),
  angle: angle + Math.PI,
}));

/** Table, chairs and pots: where the family sits in the evening. They leave the middle free, where the sun writes a word. */
export function terrace(scene: Scene) {
  scene.solid.within(TABLE, 0, () => table(scene));
  for (const { at, angle } of CHAIRS) scene.solid.within(at, angle, () => chair(scene));
  pots(scene);
}

/** A round table with the coffee on it. */
function table(scene: Scene) {
  const b = scene.solid;
  b.turned(
    [0, 0.7, 0],
    [
      [0.56, 0],
      [0.62, 0.012],
      [0.62, 0.035],
      [0.6, 0.042],
      [0, 0.042],
    ],
    28,
    { colour: '#d5d2c9' },
    [20, 6],
  );
  b.tube(
    [
      [0, 0.05, 0],
      [0, 0.71, 0],
    ],
    0.032,
    { ...IRON, probe: [0.2, 0, 0.2] },
    8,
  );
  for (const [x, z] of [
    [1, 1],
    [-1, 1],
    [1, -1],
    [-1, -1],
  ])
    b.bar([0, 0.12, 0], [x * 0.3, 0.015, z * 0.3], 0.03, IRON);

  const top = 0.742;
  const small = (x: number, z: number, profile: [number, number][], sides: number, style: Style) =>
    b.turned([x, top, z], profile, sides, {
      light: LIGHT.one,
      probeAt: [
        [x, top + 0.2, z],
        [0, 1, 0],
      ],
      ...style,
    });
  small(
    0.05,
    0.02,
    [
      [0.19, 0],
      [0.2, 0.018],
      [0.185, 0.012],
      [0, 0.012],
    ],
    18,
    { ...STEEL, colour: '#8d8069' },
  );
  small(
    0.02,
    0.05,
    [
      [0.045, 0.012],
      [0.05, 0.05],
      [0.034, 0.1],
      [0.04, 0.13],
      [0, 0.13],
    ],
    9,
    { colour: '#6d5b48' },
  );
  b.bar([0.055, top + 0.11, 0.05], [0.17, top + 0.14, 0.03], 0.012, { colour: '#4b3a2c' });
  const cup: [number, number][] = [
    [0.018, 0],
    [0.03, 0.045],
    [0.024, 0.045],
    [0.015, 0.01],
    [0, 0.01],
  ];
  for (const [x, z] of [
    [0.12, -0.05],
    [0.36, 0.2],
    [-0.4, -0.08],
    [-0.12, 0.42],
  ])
    small(x, z, cup, 8, { ...PLASTIC, colour: '#e2dfd6' });
}

/** Painted metal, with a cushion. The back is at −z. */
function chair(scene: Scene) {
  const b = scene.solid;
  const chart = b.single([0, 0.7, 0.1]);
  const paint: Style = { colour: '#dcdad2', chart };
  const bar = (from: Vec, to: Vec, thickness = 0.026) => b.bar(from, to, thickness, paint);
  b.box(-0.22, 0.41, -0.21, 0.22, 0.435, 0.22, paint);
  b.box(-0.2, 0.435, -0.19, 0.2, 0.485, 0.205, { colour: '#8b8d78', light: LIGHT.few }, 'y-');
  for (const side of [-1, 1]) {
    bar([side * 0.21, 0.42, 0.2], [side * 0.235, 0, 0.245]);
    bar([side * 0.21, 0.42, -0.2], [side * 0.235, 0, -0.27]);
    bar([side * 0.21, 0.42, -0.2], [side * 0.2, 0.89, -0.3]);
    bar([side * 0.23, 0.66, -0.25], [side * 0.245, 0.65, 0.17], 0.03);
    bar([side * 0.245, 0.65, 0.16], [side * 0.215, 0.42, 0.18]);
  }
  bar([-0.21, 0.89, -0.3], [0.21, 0.89, -0.3], 0.032);
  bar([-0.2, 0.56, -0.23], [0.2, 0.56, -0.23], 0.02);
  for (let i = -2; i <= 2; i++) bar([i * 0.068, 0.56, -0.23], [i * 0.068, 0.88, -0.298], 0.014);
}

/** x, y, z and size: some on the floor, some on the parapet. */
const RAIL = 4.13;
export const POTS = [
  [WEST + 0.55, TERRACE, 4.6, 1.2],
  [WEST + 0.55, TERRACE, 5.5, 0.8],
  [6.6, TERRACE, 6.7, 1.1],
  [6.6, TERRACE, 5.8, 0.8],
  [0.85, TERRACE, 2.5, 1],
  [2.75, TERRACE, 2.45, 0.8],
  [6.6, RAIL, SOUTH - 0.09, 0.62],
  [EAST - 0.09, RAIL, 6.6, 0.6],
  [EAST - 0.09, RAIL, 5.7, 0.55],
  [EAST - 0.09, RAIL, 4, 0.6],
  [EAST - 0.09, RAIL, 3.2, 0.5],
];

function pots(scene: Scene) {
  const profile: [number, number][] = [
    [0.13, 0],
    [0.185, 0.32],
    [0.215, 0.33],
    [0.22, 0.4],
    [0.19, 0.4],
    [0.17, 0.35],
    [0, 0.35],
  ];
  for (const [x, y, z, s] of POTS) {
    scene.solid.turned(
      [x, y, z],
      profile.map(([r, h]) => [r * s, h * s]),
      14,
      CLAY,
      [4, 4],
    );
    shrub(scene, scene.random, {
      at: [x, y + 0.36 * s, z],
      radius: 0.36 * s,
      high: 0.62 * s,
      count: 30,
      tones: scene.random.pick([GREENS.laurel, GREENS.geranium, GREENS.rosemary]),
      size: 0.1 * s + 0.02,
    });
  }
}
