import { LIGHT, type Surface } from '../builder.ts';
import { TAU, add, cross, mul, norm, type Vec } from '../math.ts';
import { CONCRETE, MATERIAL, PLASTIC, STEEL, WHITE } from './materials.ts';
import { NORTH, ROOF } from './plan.ts';
import type { Scene } from './scene.ts';

/** Water tanks on the stair room, a solar water heater and two dishes: every roof here has them. */
export function roofGear(scene: Scene) {
  const b = scene.solid;
  b.box(-1.4, ROOF, NORTH + 0.18, 2, 8.85, -5.9, WHITE, 'y-');
  b.box(-1.5, 8.85, NORTH + 0.1, 2.1, 8.97, -5.8, CONCRETE);
  b.box(-0.9, ROOF + 0.02, -5.9, -0.05, 8.3, -5.86, { colour: '#6f4438', light: LIGHT.few }, 'z-');

  const tank: [number, number][] = [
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
  for (const [x, z] of [
    [-0.62, -7.05],
    [1.05, -7.1],
  ])
    b.turned([x, 8.97, z], tank, 20, { ...PLASTIC, colour: '#c3cace' }, [10, 8]);

  for (let i = 0; i < 14; i++) {
    const x = 4.3 + i * 0.105;
    b.tube(
      [
        [x, ROOF + 0.3, -5.6],
        [x, ROOF + 1.2, -6.55],
      ],
      0.035,
      { colour: '#27313d', material: MATERIAL.metal },
      6,
    );
  }
  b.tube(
    [
      [4.1, ROOF + 1.35, -6.7],
      [5.9, ROOF + 1.35, -6.7],
    ],
    0.24,
    PLASTIC,
    14,
  );
  for (const x of [4.25, 5.75]) b.bar([x, ROOF, -6.7], [x, ROOF + 1.25, -6.7], 0.06, STEEL);
  b.bar([4.2, ROOF + 0.26, -5.55], [5.8, ROOF + 0.26, -5.55], 0.05, STEEL);

  dish(scene, [-1.3, 7.95, -1.02], 0.42, [0.3, 0.42, 1]);
  dish(scene, [-2.35, 7.82, -1.05], 0.34, [0.3, 0.42, 1]);
}

function dish(scene: Scene, centre: Vec, radius: number, towards: Vec) {
  const b = scene.solid;
  const n = norm(towards);
  const side = norm(cross([0, 1, 0], n));
  const up = cross(n, side);
  const at: Surface = (u, v) => {
    const a = u * TAU;
    const r = v * radius;
    const spoke = add(mul(side, Math.cos(a) * r), mul(up, Math.sin(a) * r));
    return [add(add(centre, spoke), mul(n, (r * r) / (radius * 3.2))), norm(add(n, mul(spoke, -0.6)))];
  };
  b.surface(20, 4, at, { colour: '#d3d2cc', probeAt: [add(centre, mul(n, 0.15)), n] });
  b.bar(add(centre, mul(up, -radius * 0.95)), add(centre, mul(n, radius * 1.1)), 0.025, STEEL);
  b.bar(add(centre, mul(n, -0.03)), [centre[0] - n[0] * 0.12, 6.9, centre[2] - 0.2], 0.05, {
    ...STEEL,
    colour: '#6d5547',
  });
}
