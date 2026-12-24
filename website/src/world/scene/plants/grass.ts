import { TAU, mix, mul, noise2, norm, random, type Vec } from '../../math.ts';
import { ground, inPlot, isRoad } from '../terrain.ts';
import { HOMES } from '../homes.ts';
import { PLOT } from '../plan.ts';
import { SPRITE, type Scene } from '../scene.ts';
import { soil } from '../soil.ts';
import { across, between, leaf, type Tones } from './foliage.ts';

/** Young blades are greener than the earth below them, old ones are the colour of straw. */
const FRESH: Vec = [0.94, 1.03, 0.78];
const DRY: Vec = [1.1, 1.05, 0.86];

/** Winter grass: green tufts after the first rain between the dry stalks of the summer, in drifts, never in rows. */
export function grass(scene: Scene, trees: { x: number; z: number }[]) {
  const r = random(33);
  const charts = new Map<string, number>();
  const chartAt = (x: number, z: number) => {
    const key = `${Math.round(x / 2.5)},${Math.round(z / 2.5)}`;
    const chart = charts.get(key) ?? scene.solid.single([x, ground(x, z) + 0.25, z], [0, 1, 0]);
    charts.set(key, chart);
    return chart;
  };
  const tuft = (cx: number, cz: number) => {
    const dry = noise2(cx * 0.09, cz * 0.09 + 7) + r.between(-0.2, 0.2) > 0.55;
    const kind = dry ? DRY : FRESH;
    const earth = soil(cx, cz).map((c, k) => c * kind[k]);
    const tones: Tones = { dark: mul(earth, 0.74), light: mul(earth, 1.18) };
    const tall = r.between(0.09, 0.17) * (dry ? 1.25 : 1);
    const blades = Math.round(r.between(2, 6));
    for (let i = 0; i < blades; i++) {
      const out = i / blades;
      const [x, z] = [cx + Math.cos(i * 2.4) * out * 0.55, cz + Math.sin(i * 2.4) * out * 0.55];
      if (!grows(x, z)) continue;
      const half = tall * mix(1.1, 0.6, out) * r.between(0.8, 1.2);
      const grow = norm([r.between(-0.25, 0.25), 1, r.between(-0.25, 0.25)]);
      leaf(
        scene,
        { sprite: SPRITE.grass, wide: half * 1.25, tall: half, sway: 0.2, bend: half * 0.9 },
        {
          at: [x, ground(x, z) + half * 0.92, z] satisfies Vec,
          grow,
          side: across(grow, r() * TAU),
          normal: [0, 1, 0],
          colour: between(tones, r(), r.between(0.92, 1.08)),
          chart: chartAt(x, z),
        },
      );
    }
  };
  for (let i = 0; i < 1500; i++) {
    const a = r() * TAU;
    const d = 9 + r() ** 1.5 * 44;
    const [x, z] = [Math.cos(a) * d, Math.sin(a) * d - 2];
    if (noise2(x * 0.22 + 3, z * 0.22) >= 0.4) tuft(x, z);
  }
  // Nobody mows around the foot of a tree.
  for (const { x, z } of trees)
    for (let a = r(); a < TAU; a += TAU / 5) tuft(x + Math.cos(a) * 0.55, z + Math.sin(a) * 0.55);
}

/** Never on the road, and in the garden only at the foot of the walls, where nobody mows. */
function grows(x: number, z: number) {
  if (isRoad(x, z) || HOMES.some((h) => Math.hypot(h.x - x, h.z - z) < Math.max(h.wide, h.deep) * 0.6)) return false;
  if (!inPlot(x, z)) return Math.abs(x - PLOT.x1) > 0.4 && Math.abs(z - PLOT.z1) > 0.4;
  return x < PLOT.x0 + 1 || x > PLOT.x1 - 1.2;
}
