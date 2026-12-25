import { LIGHT, type Style } from '../builder.ts';
import { TAU, add, cross, mul, norm, type Vec } from '../math.ts';
import { curve } from './curve.ts';
import { CAP, CONCRETE, MATERIAL, PLASTIC, STEEL, WHITE } from './materials.ts';
import { INNER, NORTH, ROOF } from './plan.ts';
import type { Scene } from './scene.ts';

/** The room at the head of the stairs: its front and the top of its slab. */
const STAIRS = { front: -5.9, top: 8.97 };

/** Outlines from the foot to the lid: radius and height. */
const TANK: [number, number][] = [
  [0.6, 0],
  [0.62, 0.12],
  [0.59, 0.45],
  [0.62, 0.51],
  [0.59, 0.86],
  [0.62, 0.92],
  [0.58, 1.18],
  [0.3, 1.38],
  [0.2, 1.4],
  [0.19, 1.47],
  [0, 1.48],
];
const PRESSURE_TANK: [number, number][] = [
  [0.13, 0],
  [0.17, 0.06],
  [0.17, 0.4],
  [0.12, 0.49],
  [0.02, 0.52],
];

/** The satellite is in the south, as seen from here. Dishes stand on poles in front of the wall behind the clay roof. */
const SATELLITE = norm([0.3, 0.42, 1]);
const WALL = INNER + 0.04;
export const DISHES = [
  { centre: [-1.3, 7.95, -1.02], radius: 0.42 },
  { centre: [-2.35, 7.82, -1.05], radius: 0.34 },
].map((dish) => ({
  ...dish,
  pole: [dish.centre[0] - SATELLITE[0] * 0.1, 0, Math.max(dish.centre[2] - 0.16, WALL + 0.1)],
}));

/** Water tanks on the stair room, a solar water heater and two dishes: every roof here has them. */
export function roofGear(scene: Scene) {
  stairRoom(scene);
  water(scene);
  heater(scene);
  mast(scene);
  for (const each of DISHES) dish(scene, each);
}

function stairRoom(scene: Scene) {
  const b = scene.solid;
  const { front, top } = STAIRS;
  b.box(-1.4, ROOF, NORTH + 0.18, 2, top - 0.12, front, { ...WHITE, light: LIGHT.map }, 'y-');
  b.box(-1.5, top - 0.12, NORTH + 0.1, 2.1, top, front + 0.1, CONCRETE);
  const iron: Style = { colour: '#6f4438', light: LIGHT.one, probe: [0, 0, 0.2] };
  const door = (x0: number, y0: number, x1: number, y1: number, deep: number) =>
    b.box(x0, ROOF + y0, front, x1, ROOF + y1, front + deep, iron, 'z-');
  door(-0.95, 0.02, 0, 2, 0.035);
  for (const y of [0.16, 1.06]) door(-0.82, y, -0.13, y + 0.78, 0.05);
  b.box(-0.2, ROOF + 1.02, front + 0.03, -0.08, ROOF + 1.05, front + 0.09, { ...STEEL, probe: [0, 0, 0.2] });
  b.box(-1.1, ROOF + 2.08, front, 0.15, ROOF + 2.15, front + 0.45, CAP, 'z-');
}

/**
 * Two tanks on the stair room. Their pipes come down beside the door, and one goes on around the panels
 * to the small tank that keeps the water under pressure.
 */
function water(scene: Scene) {
  const b = scene.solid;
  const wall = STAIRS.front + 0.03;
  const pipe = (points: Vec[], probe: Vec) => b.tube(points, 0.018, { colour: '#a4abab', probe }, 5);
  [-0.62, 1.05].forEach((x, i) => {
    const [y, z] = [STAIRS.top, -7.08];
    b.turned([x, y, z], TANK, 20, { ...PLASTIC, colour: '#c3cace' }, [10, 8]);
    const [across, down] = [-6.02 - i * 0.1, 0.34 + i * 0.09];
    const over: Vec[] = [
      [x, y + 0.1, z + 0.58],
      [x, y + 0.02, z + 0.7],
      [x, y + 0.02, across],
      [down, y + 0.02, across],
      [down, y + 0.02, wall + 0.1],
    ];
    pipe(over, [0, 0.15, 0]);
    pipe([over[4], [down, y - 0.13, wall + 0.1], [down, y - 0.2, wall], [down, ROOF + 0.02, wall]], [0, 0, 0.15]);
  });
  const run: Vec[] = [
    [0.32, ROOF + 0.02, wall],
    [0.46, ROOF + 0.02, wall],
    [0.46, ROOF + 0.02, -5.2],
    [6.48, ROOF + 0.02, -5.2],
    [6.48, ROOF + 0.02, 0.95],
    [6.4, ROOF + 0.05, 1.16],
  ];
  pipe(run, [0, 0.15, 0]);
  b.turned([6.35, ROOF, 1.3], PRESSURE_TANK, 12, { ...PLASTIC, colour: '#b4beb8', light: LIGHT.one });
}

/** Glass tubes that lean towards the sun, and the tank they warm. */
function heater(scene: Scene) {
  const b = scene.solid;
  const glass: Style = { colour: '#27313d', material: MATERIAL.metal };
  for (let i = 0; i < 14; i++) {
    const x = 4.3 + i * 0.105;
    b.tube(
      [
        [x, ROOF + 0.3, -5.6],
        [x, ROOF + 1.2, -6.55],
      ],
      0.035,
      glass,
      6,
    );
  }
  const axis = (x: number): Vec => [x, ROOF + 1.35, -6.7];
  b.drum(axis(4.1), axis(5.9), 0.24, PLASTIC, 16);
  for (const x of [4.25, 5.75]) {
    b.bar([x, ROOF, -6.7], [x, ROOF + 1.2, -6.7], 0.05, STEEL);
    b.bar([x, ROOF, -5.5], [x, ROOF + 1.12, -6.68], 0.04, STEEL);
  }
  b.bar([4.2, ROOF + 0.26, -5.55], [5.8, ROOF + 0.26, -5.55], 0.05, STEEL);
}

/** The mast for the internet line, with its flat aerial, beside the stair room. */
function mast(scene: Scene) {
  const b = scene.solid;
  b.tube(
    [
      [2.35, ROOF, -7.6],
      [2.35, 10.9, -7.6],
    ],
    0.022,
    STEEL,
    6,
  );
  b.box(2.24, 10.35, -7.57, 2.46, 10.75, -7.5, { ...PLASTIC, light: LIGHT.one, probe: [0, 0, 0.12] });
}

/** A bowl with a rim, its arm with the receiver, and a rusty pole bolted to the wall behind the clay roof. */
function dish(scene: Scene, { centre, radius, pole }: (typeof DISHES)[number]) {
  const b = scene.solid;
  const n = SATELLITE;
  const side = norm(cross([0, 1, 0], n));
  const up = cross(n, side);
  const place = (a: number, r: number, h: number) =>
    add(add(centre, add(mul(side, Math.cos(a) * r), mul(up, Math.sin(a) * r))), mul(n, h));
  const deep = (r: number) => (r * r) / (radius * 3.2);
  const paint: Style = { colour: '#d3d2cc' };
  const probe = (h: number, facing: Vec): [Vec, Vec] => [add(centre, mul(n, h)), facing];
  b.surface(
    28,
    4,
    (u, v) => {
      const [a, r] = [-u * TAU, v * radius];
      return [place(a, r, deep(r)), norm(add(n, mul(add(mul(side, Math.cos(a)), mul(up, Math.sin(a))), -0.6 * r)))];
    },
    { ...paint, probeAt: probe(0.15, n) },
  );
  b.surface(
    28,
    2,
    (u, v) => {
      const [a, r] = [u * TAU, v * radius];
      return [place(a, r, deep(r) - 0.012), mul(n, -1)];
    },
    { ...paint, colour: '#c6c5be', probeAt: probe(-0.12, [0, 0, 0]) },
  );
  const focus = add(centre, add(mul(n, radius * 1.15), mul(up, -radius * 0.16)));
  const foot = place(-Math.PI / 2, radius * 0.97, deep(radius));
  b.bar(foot, focus, 0.022, STEEL);
  b.drum(add(focus, mul(n, 0.05)), add(focus, mul(n, -0.05)), 0.034, PLASTIC, 8);

  const rust: Style = { ...STEEL, colour: '#6d5547' };
  b.bar(add(centre, mul(n, -0.02)), [pole[0], centre[1] - 0.03, pole[2]], 0.05, rust);
  b.tube(
    [
      [pole[0], 7.05, pole[2]],
      [pole[0], centre[1] + 0.05, pole[2]],
    ],
    0.026,
    rust,
    6,
  );
  b.bar([pole[0], 7.3, pole[2]], [pole[0], 7.3, WALL], 0.035, rust);
  // The cable hangs in a loop that does not touch the tiles.
  const end: Vec = [centre[0] + 0.32, 7.38, WALL];
  const loop = curve([foot, add(foot, [0.02, -0.26, 0]), add(end, [0, -0.16, 0.3]), end], 9);
  b.tube([focus, ...loop], 0.008, { colour: '#d8d6cf', probe: [0, 0.2, 0.3] }, 4);
}
