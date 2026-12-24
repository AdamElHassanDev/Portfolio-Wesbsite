import { random } from '../../math.ts';
import { isRoad } from '../land.ts';
import { HOMES } from '../neighbours.ts';
import { PLOT, SOUTH, WEST } from '../plan.ts';
import type { Scene } from '../scene.ts';
import { cypress } from './cypress.ts';
import { grass } from './grass.ts';
import { olive } from './olive.ts';
import { pine } from './pine.ts';
import { GREENS, bougainvillea, citrus, shrub } from './shrubs.ts';

/** Trees stand where they frame the house: never in front of the west wall, and never where a word is written. */
export function plants(scene: Scene) {
  const fine = true;
  pine(scene, { x: -15.5, z: -14.5, tall: 11, spread: 5.2, seed: 1, fine });
  pine(scene, { x: -24, z: -7, tall: 9.5, spread: 4.4, seed: 2, fine });
  pine(scene, { x: 16.4, z: -20, tall: 12.6, spread: 5.4, seed: 3, fine });
  pine(scene, { x: 23, z: -29, tall: 12, spread: 5, seed: 4, fine });

  for (const [x, z, tall, seed] of [
    [9.8, -11.2, 6.2, 1],
    [11.2, -10.4, 7.4, 2],
    [12.4, -9.4, 5.6, 3],
  ])
    cypress(scene, { x, z, tall, seed, fine });
  for (const [x, z, tall, seed] of [
    [-25, -31, 8, 4],
    [-23.6, -30, 7, 5],
    [28, -33, 8, 6],
  ])
    cypress(scene, { x, z, tall, seed });

  for (const [x, z, tall] of [
    [-16.6, 10.6, 3.1],
    [-13.2, -10.6, 2.8],
    [9.4, -21, 3],
    [4.2, -27, 3.4],
    [-6.5, -23, 3.2],
    [22.5, -14, 3.4],
    [22, -5.5, 3],
  ])
    olive(scene, { x, z, tall, seed: Math.round(x * 31 + z * 7), fine });
  for (const [x, z, tall] of [
    [12, -34, 3.6],
    [1, -39, 3.4],
    [25.5, -20.5, 3.2],
  ])
    olive(scene, { x, z, tall, seed: Math.round(x * 31 + z * 7) });

  citrus(scene, [11.3, 8, 2.7], '#c7772c', 1);
  citrus(scene, [11.4, 2.6, 2.4], '#c9a03a', 2);
  citrus(scene, [11.2, -3.5, 2.6], '#c7772c', 3);
  bougainvillea(scene, [WEST + 0.75, 0, SOUTH + 0.08], 4.2, 1.1, 5);

  slopes(scene);
  shrubs(scene);
  grass(scene);
}

/** Olives, some cypresses and pines on the slopes below, never on the road or inside a house. */
function slopes(scene: Scene) {
  const r = random(21);
  for (let i = 0; i < 62; i++) {
    const a = r() * Math.PI * 1.25 + Math.PI * 0.6;
    const d = r.between(24, 130);
    const [x, z] = [Math.cos(a) * d - 6, -Math.sin(a) * d * 0.9 - 6];
    const besidePlot = x > PLOT.x0 - 2 && x < PLOT.x1 + 8 && z > PLOT.z0 - 2 && z < PLOT.z1 + 8;
    if ((x > -4 && z > 12) || besidePlot || isRoad(x, z) || HOMES.some((h) => Math.hypot(h.x - x, h.z - z) < 10))
      continue;
    const kind = r();
    if (kind > 0.82) cypress(scene, { x, z, tall: r.between(5, 8), seed: i });
    else if (kind > 0.73) pine(scene, { x, z, tall: r.between(8, 12), spread: r.between(3, 4.4), seed: i });
    else olive(scene, { x, z, tall: r.between(2.6, 4), seed: i });
  }
}

function shrubs(scene: Scene) {
  const r = random(14);
  const kinds = [GREENS.laurel, GREENS.rosemary, GREENS.geranium];
  for (let i = 0; i < 12; i++)
    shrub(scene, r, {
      at: [r.between(-14.4, -10.4), 0, r.between(-11, 17)],
      radius: r.between(0.3, 0.6),
      high: r.between(0.4, 0.8),
      count: 40,
      tones: r.pick(kinds),
    });
}
