import { LIGHT, type Style } from '../builder.ts';
import { TAU, add, cross, mul, norm, type Vec } from '../math.ts';
import { curve } from './curve.ts';
import { CAP, CONCRETE, MATERIAL, PLASTIC, STEEL, WHITE } from './materials.ts';
import { INNER, NORTH, ROOF } from './plan.ts';
import type { Scene } from './scene.ts';

/** Water tanks on the stair room, a solar water heater and two dishes: every roof here has them. */
export function roofGear(scene: Scene) {
  stairRoom(scene);
  tanks(scene);
  heater(scene);
  mast(scene);
  dish(scene, [-1.3, 7.95, -1.02], 0.42, [0.3, 0.42, 1]);
  dish(scene, [-2.35, 7.82, -1.05], 0.34, [0.3, 0.42, 1]);
}

function stairRoom(scene: Scene) {
  const b = scene.solid;
  const front = -5.9;
  b.box(-1.4, ROOF, NORTH + 0.18, 2, 8.85, front, { ...WHITE, light: LIGHT.map }, 'y-');
  b.box(-1.5, 8.85, NORTH + 0.1, 2.1, 8.97, front + 0.1, CONCRETE);
  const iron: Style = { colour: '#6f4438', light: LIGHT.one, probe: [0, 0, 0.2] };
  const door = (x0: number, y0: number, x1: number, y1: number, deep: number) =>
    b.box(x0, ROOF + y0, front, x1, ROOF + y1, front + deep, iron, 'z-');
  door(-0.95, 0.02, 0, 2, 0.035);
  for (const y of [0.16, 1.06]) door(-0.82, y, -0.13, y + 0.78, 0.05);
  b.box(-0.2, ROOF + 1.02, front + 0.03, -0.08, ROOF + 1.05, front + 0.09, { ...STEEL, probe: [0, 0, 0.2] });
  b.box(-1.1, ROOF + 2.08, front, 0.15, ROOF + 2.15, front + 0.45, CAP, 'z-');
}

function tanks(scene: Scene) {
  const profile: [number, number][] = [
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
  const b = scene.solid;
  const places = [
    [-0.62, -7.05],
    [1.05, -7.1],
  ];
  for (const [x, z] of places) {
    b.turned([x, 8.97, z], profile, 20, { ...PLASTIC, colour: '#c3cace' }, [10, 8]);
    b.tube(
      [
        [x + 0.35, 9.1, z + 0.45],
        [x + 0.4, 9.1, z + 0.72],
        [x + 0.4, 9.02, z + 0.8],
        [x + 0.4, 9, z + 1.28],
        [x + 0.4, 8.9, z + 1.36],
        [x + 0.4, ROOF + 0.1, z + 1.36],
      ],
      0.018,
      { colour: '#9aa3a4', probe: [0, 0, 0.12] },
      5,
    );
  }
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
function dish(scene: Scene, centre: Vec, radius: number, towards: Vec) {
  const b = scene.solid;
  const n = norm(towards);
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
  const wall = INNER + 0.04;
  const pole: Vec = [centre[0] - n[0] * 0.1, 0, Math.max(centre[2] - 0.16, wall + 0.1)];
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
  b.bar([pole[0], 7.3, pole[2]], [pole[0], 7.3, wall], 0.035, rust);
  // The cable hangs down in a loop.
  const end: Vec = [centre[0] + 0.32, 7.36, wall];
  const loop = curve([foot, add(foot, [0.02, -0.5, -0.05]), add(end, [0, -0.5, 0.2]), end], 9);
  b.tube([focus, ...loop], 0.008, { colour: '#d8d6cf' }, 4);
}
