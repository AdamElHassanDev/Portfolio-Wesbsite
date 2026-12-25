import { random } from '../math.ts';
import { roadside } from './terrain.ts';
import { HOMES } from './homes.ts';
import { PLOT, SOUTH, WEST } from './plan.ts';
import type { Scene } from './scene.ts';
import { cypress } from './plants/cypress.ts';
import { grass } from './plants/grass.ts';
import { olive } from './plants/olive.ts';
import { pine } from './plants/pine.ts';
import { bougainvillea, citrus } from './plants/shrubs.ts';

/** Trees stand where they frame the house: never in front of the west wall, and never where a word is written. */
export function plants(scene: Scene) {
  const fine = true;
  const pines = [
    { x: -15.5, z: -14.5, tall: 11, spread: 5.2, seed: 1 },
    { x: -24, z: -7, tall: 9.5, spread: 4.4, seed: 2 },
    { x: 22.6, z: -19.6, tall: 12.6, spread: 5.4, seed: 3 },
    { x: 23, z: -29, tall: 12, spread: 5, seed: 4 },
  ];
  for (const tree of pines) pine(scene, { ...tree, fine });

  for (const [x, z, tall, seed] of [
    [9.9, -7.6, 6.2, 1],
    [11.2, -6.9, 7.4, 2],
    [12.4, -6.1, 5.6, 3],
  ])
    cypress(scene, { x, z, tall, seed, fine });
  for (const [x, z, tall, seed] of [
    [-25, -31, 8, 4],
    [-23.6, -30, 7, 5],
    [28, -33, 8, 6],
  ])
    cypress(scene, { x, z, tall, seed });

  const olives = [
    [-16.6, 10.6, 3.1],
    [-19, 15.2, 3.3],
    [9.4, -21, 3],
    [4.2, -27, 3.4],
    [-6.5, -23, 3.2],
    [22.5, -14, 3.4],
    [22, -5.5, 3],
    [12, -34, 3.6],
    [1, -39, 3.4],
    [28.6, -15.4, 3.2],
  ].map(([x, z, tall], i) => ({ x, z, tall, seed: Math.round(x * 31 + z * 7), fine: i < 7 }));
  for (const tree of olives) olive(scene, tree);

  citrus(scene, { x: 11.3, z: 8, tall: 2.7, fruit: '#c7772c', seed: 1 });
  citrus(scene, { x: 11.4, z: 2.6, tall: 2.4, fruit: '#c9a03a', seed: 2 });
  citrus(scene, { x: 11.2, z: -3.5, tall: 2.6, fruit: '#c7772c', seed: 3 });
  bougainvillea(scene, [WEST + 0.5, 0, SOUTH + 0.08], 4.25, 4.4, 5);

  slopes(scene);
  grass(scene, [...pines, ...olives]);
}

/** Olives, some cypresses and pines on the slopes below, never beside the road or inside a house. */
function slopes(scene: Scene) {
  const r = random(21);
  for (let i = 0; i < 62; i++) {
    const a = r() * Math.PI * 1.25 + Math.PI * 0.6;
    const d = r.between(24, 130);
    const [x, z] = [Math.cos(a) * d - 6, -Math.sin(a) * d * 0.9 - 6];
    const besidePlot = x > PLOT.x0 - 2 && x < PLOT.x1 + 8 && z > PLOT.z0 - 2 && z < PLOT.z1 + 8;
    const free = roadside(x, z);
    if ((x > -4 && z > 12) || besidePlot || free < 0 || HOMES.some((h) => Math.hypot(h.x - x, h.z - z) < 10)) continue;
    const kind = r();
    if (kind > 0.82) cypress(scene, { x, z, tall: r.between(5, 8), seed: i });
    else if (kind > 0.73) pine(scene, { x, z, tall: r.between(8, 12), spread: r.between(3, 4.4), seed: i });
    else {
      const tall = r.between(2.6, 4);
      // An olive tree is wide and low: too close to the road it would hang into it.
      if (free > 1.2) olive(scene, { x, z, tall, seed: i });
    }
  }
}
