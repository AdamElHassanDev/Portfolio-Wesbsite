import { LIGHT, type Style } from '../builder.ts';
import { add, mix, mul, type Vec } from '../math.ts';
import { CLAY, IRON, MATERIAL } from './materials.ts';
import { EAST, SOUTH, TERRACE, WEST } from './plan.ts';
import { GREENS, shrub } from './plants/shrubs.ts';
import { GROUP, type Scene } from './scene.ts';

/** Table, chairs, pots, and bulbs on strings: where the family sits in the evening. */
export function terrace(scene: Scene) {
  const b = scene.solid;
  const table: Vec = [4.6, TERRACE, 4.7];
  b.turned(
    add(table, [0, 0.71, 0]),
    [
      [0.62, 0],
      [0.62, 0.04],
      [0, 0.045],
    ],
    24,
    { colour: '#d9d7d0', light: LIGHT.few },
    [4, 2],
  );
  b.tube([table, add(table, [0, 0.72, 0])], 0.04, IRON, 8);
  for (const [angle, distance] of [
    [0.3, 1],
    [1.9, 1.02],
    [3.5, 1.05],
    [5, 1],
  ])
    b.within(
      [table[0] + Math.sin(angle) * distance, TERRACE, table[2] + Math.cos(angle) * distance],
      angle + Math.PI,
      () => chair(scene),
    );
  pots(scene);
  strings(scene);
}

function chair(scene: Scene) {
  const b = scene.solid;
  const white: Style = { colour: '#dcdcd6', light: LIGHT.one };
  b.box(-0.22, 0.4, -0.22, 0.22, 0.44, 0.22, white);
  b.box(-0.23, 0.44, -0.25, 0.23, 0.9, -0.21, white);
  for (const side of [-0.25, 0.25]) {
    b.box(side - 0.025, 0.6, -0.24, side + 0.025, 0.64, 0.2, white);
    b.box(side - 0.02, 0, 0.16, side + 0.02, 0.62, 0.2, white);
    b.box(side - 0.02, 0, -0.24, side + 0.02, 0.62, -0.2, white);
  }
}

function pots(scene: Scene) {
  const rail = 4.13;
  // x, y, z and size: some on the floor, some on the parapet.
  const places = [
    [WEST + 0.55, TERRACE, 4.6, 1.2],
    [WEST + 0.55, TERRACE, 5.5, 0.8],
    [6.6, TERRACE, 6.7, 1.1],
    [6.6, TERRACE, 5.8, 0.8],
    [0.85, TERRACE, 2.5, 1],
    [2.75, TERRACE, 2.45, 0.8],
    [6.6, rail, SOUTH - 0.09, 0.62],
    [EAST - 0.09, rail, 6.6, 0.6],
    [EAST - 0.09, rail, 5.7, 0.55],
    [EAST - 0.09, rail, 4, 0.6],
    [EAST - 0.09, rail, 3.2, 0.5],
  ];
  for (const [x, y, z, s] of places) {
    const profile: [number, number][] = [
      [0.13, 0],
      [0.19, 0.34],
      [0.21, 0.34],
      [0.21, 0.4],
      [0.15, 0.38],
    ];
    scene.solid.turned(
      [x, y, z],
      profile.map(([r, h]) => [r * s, h * s]),
      12,
      CLAY,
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

/** Bulbs on strings, from the wall to two posts. They hang the way a loose cable does. */
function strings(scene: Scene) {
  const b = scene.solid;
  const [west, east]: Vec[] = [
    [WEST + 0.3, 6.6, SOUTH - 0.3],
    [EAST - 0.3, 6.6, SOUTH - 0.3],
  ];
  for (const post of [west, east]) b.bar([post[0], TERRACE, post[2]], post, 0.05, IRON);
  const runs: [Vec, Vec, number, number][] = [
    [[3, 6.1, 2.2], east, 0.45, 8],
    [[0.42, 5.3, 4], east, 0.35, 7],
    [[-3.6, 5.3, 4], west, 0.4, 7],
    [[0.42, 5.3, 4], west, 0.7, 10],
    [[EAST - 0.12, 6.1, 2.2], east, 0.4, 8],
  ];
  for (const [from, to, sag, bulbs] of runs) {
    const at = (t: number): Vec => {
      const p = add(mul(from, 1 - t), mul(to, t));
      return [p[0], p[1] - 4 * sag * t * (1 - t), p[2]];
    };
    b.tube(
      Array.from({ length: 17 }, (_, i) => at(i / 16)),
      0.009,
      { ...IRON, probe: [0, -0.1, 0] },
      3,
    );
    for (let i = 1; i <= bulbs; i++) {
      const p = add(at(mix(0.1, 1, i / (bulbs + 1))), [0, -0.09, 0]);
      b.turned(
        add(p, [0, -0.045, 0]),
        [
          [0.001, 0],
          [0.036, 0.025],
          [0.036, 0.055],
          [0.014, 0.09],
        ],
        6,
        { colour: '#ffe9c4', material: MATERIAL.bulb, extra: GROUP.garden, light: LIGHT.one },
      );
      scene.light(GROUP.garden, p, 0.72, 0.05, 0.34);
    }
  }
}
