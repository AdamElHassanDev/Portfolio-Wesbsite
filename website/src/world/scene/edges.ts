// Old walls of field stones, where the garden and the western fields end above lower ground.
import type { Style } from '../builder.ts';
import { add, mix, type Vec } from '../math.ts';
import { MATERIAL } from './materials.ts';
import { ACROSS } from './net.ts';
import { PLOT } from './plan.ts';
import type { Scene } from './scene.ts';
import { capStones, stoneWall } from './stones.ts';
import { slope, southBend, terrace } from './terrain.ts';

const beside = (x: number, z: number, below: boolean) => terrace(...slope(x, z, below));

/** The line between the fields and the road to the west. */
const line = (x: number) => PLOT.z1 + southBend(x);

/** The garden ends above the fields in the west and in the north. */
export function gardenWalls(scene: Scene) {
  const { x0, x1, z0, z1 } = PLOT;
  const z = (share: number) => mix(z0, z1, share);
  stoneWall(scene, {
    from: [x0, 0, z0],
    to: [x0, 0, z1],
    low: (s) => beside(x0 - 0.3, z(s), false),
    high: () => 0.34,
    seed: 21,
  });
  scene.solid.box(x0, -0.1, z0, x0 + 0.4, 0.34, z1, { colour: '#a89d87', material: MATERIAL.stone }, 'x-y-');
  capStones(scene, { way: (s) => [x0 + 0.18, 0.34, z(s)], length: z1 - z0, deep: 0.5, seed: 22 });
  stoneWall(scene, {
    from: [x1, 0, z0],
    to: [x0, 0, z0],
    low: (s) => beside(mix(x1, x0, s), z0 - 0.3, false),
    high: () => 0,
    seed: 23,
    size: [0.36, 0.6],
  });
}

/** Where the fields end at the road to the west. This wall follows the ground on both sides. */
export function roadWall(scene: Scene) {
  const { x0 } = PLOT;
  const steps = ACROSS.filter((x) => x <= x0);
  const near = steps.filter((x) => x > -52);
  const x = (share: number) => mix(near[0], x0, share);
  const road = (s: number) => beside(x(s), line(x(s)) + 0.2, true);
  const top = (s: number) => Math.max(beside(x(s), line(x(s)) - 0.1, false), road(s));
  stoneWall(scene, {
    from: [near[0], 0, line(near[0])],
    to: [x0, 0, line(x0)],
    // A little behind the wall of the garden, which it meets in the same line.
    way: (s) => [x(s), line(x(s)) - 0.01],
    low: road,
    high: (s) => top(s) + 0.05,
    seed: 24,
  });
  // The flat stones on top also cover the joint between the wall and the field behind it.
  capStones(scene, { way: (s) => [x(s), top(s), line(x(s)) - 0.14], length: x0 - near[0], deep: 0.5, seed: 25 });
  // Far away it is only a plain face, and where the road lies higher than the field it looks the other way.
  const b = scene.solid;
  const style: Style = { colour: '#a89d87', material: MATERIAL.stone };
  for (let i = 1; i < steps.length; i++) {
    const [p, q] = [steps[i - 1], steps[i]];
    const heights = (px: number) => [beside(px, line(px), true), beside(px, line(px), false)];
    const [street, grass] = heights((p + q) / 2);
    const side = grass > street ? 1 : -1;
    if (side > 0 && p >= near[0]) continue;
    const at = (px: number, top: boolean): Vec => {
      const y = top ? Math.max(...heights(px)) + 0.05 : Math.min(...heights(px)) - 0.1;
      return [px, y, line(px)];
    };
    const n: Vec = [0, 0, side];
    const chart = b.single(add(at(p, false), [0, 0.4, 0.4 * side]), n);
    const [k, l, m, o] = [at(p, false), at(q, false), at(q, true), at(p, true)].map((c) =>
      b.vertex(c, n, style, chart, 0, 0),
    );
    if (side > 0) b.quad(k, l, m, o);
    else b.quad(o, m, l, k);
  }
}
