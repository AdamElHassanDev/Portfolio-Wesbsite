// Fields, terraces and roads around the garden, down to the neighbours and up to the next hill.
import type { Style } from '../builder.ts';
import { mix, norm } from '../math.ts';
import { gardenWalls, roadWall } from './edges.ts';
import { ASPHALT, MATERIAL } from './materials.ts';
import { ACROSS, DOWN, bent, divide, net, type Corner } from './net.ts';
import { PLOT } from './plan.ts';
import type { Scene } from './scene.ts';
import { field } from './soil.ts';
import { terraces } from './terraces.ts';
import { ground, inPlot, isRoad, terrace } from './terrain.ts';

export { ground, isRoad };

/**
 * The garden has its own light. Places under it or inside its walls take the light half a metre in front of the walls,
 * or their darkness would creep out over the land beside them.
 */
function inFront([x, z]: [number, number]): [number, number] {
  const [x0, x1, z0, z1] = [PLOT.x0 - 0.5, PLOT.x1 + 0.5, PLOT.z0 - 0.5, PLOT.z1 + 0.5];
  const least = Math.min(x - x0, x1 - x, z - z0, z1 - z);
  if (least < 0) return [x, z];
  if (least === x - x0) return [x0, z];
  if (least === x1 - x) return [x1, z];
  return [x, least === z - z0 ? z0 : z1];
}

export function land(scene: Scene) {
  const b = scene.solid;
  const chart = b.addChart(200, 180, (u, v) => {
    const on = (list: number[], t: number) => {
      const i = Math.min(list.length - 2, Math.floor(t * (list.length - 1)));
      return mix(list[i], list[i + 1], t * (list.length - 1) - i);
    };
    const [x, z] = inFront(bent(on(ACROSS, u), on(DOWN, v)));
    return [
      [x, ground(x, z) + 0.12, z],
      [0, 1, 0],
    ];
  });

  const draw = (c: Corner, level: number, road = false) => {
    const flat = 1 - 0.8 * c.strength;
    const n = norm([-c.east * flat, 1, -c.south * flat]);
    const style: Style = road ? ASPHALT : { colour: field(c.x, c.z, level, c.strength), material: MATERIAL.ground };
    return b.vertex([c.x, terrace(c.y, c.strength, level), c.z], n, style, chart, c.u, c.v);
  };

  const corner = net();
  const cuts: [Corner, Corner][] = [];
  for (let j = 0; j < DOWN.length - 1; j++)
    for (let i = 0; i < ACROSS.length - 1; i++) {
      const [mx, mz] = [(ACROSS[i] + ACROSS[i + 1]) / 2, (DOWN[j] + DOWN[j + 1]) / 2];
      if (inPlot(mx, mz)) continue;
      const below = (mx > PLOT.x1 && mz > PLOT.z0) || mz > PLOT.z1;
      const road = isRoad(...bent(mx, mz));
      const shared = (c: Corner) => (road ? (c.road ??= draw(c, c.level, true)) : (c.field ??= draw(c, c.level)));
      const on = (c: Corner, level: number) => (c.level === level ? shared(c) : draw(c, level));
      const [p, q, r, s] = [
        corner(i, j, below),
        corner(i, j + 1, below),
        corner(i + 1, j + 1, below),
        corner(i + 1, j, below),
      ];
      for (const three of [
        [p, q, r],
        [p, r, s],
      ]) {
        const [low, high] = [
          Math.min(three[0].level, three[1].level, three[2].level),
          Math.max(three[0].level, three[1].level, three[2].level),
        ];
        if (low === high || road || three.every((c) => c.strength === 0)) {
          b.triangle(shared(three[0]), shared(three[1]), shared(three[2]));
          continue;
        }
        let rest = three;
        for (let level = low; level <= high; level++) {
          const [piece, above, cut] = divide(rest, level + 1);
          if (piece.length > 2) {
            const at = piece.map((c) => on(c, level));
            for (let k = 1; k < at.length - 1; k++) b.triangle(at[0], at[k], at[k + 1]);
          }
          if (cut && level < high) cuts.push(cut);
          rest = above;
        }
      }
    }
  terraces(scene, cuts, chart);
  gardenWalls(scene);
  roadWall(scene);
}
