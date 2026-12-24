import { TAU, mix, noise2, norm, random, type Vec } from '../../math.ts';
import { ground, isRoad } from '../land.ts';
import { PLOT } from '../plan.ts';
import { SPRITE, type Scene } from '../scene.ts';
import { across, between, leaf, tones } from './foliage.ts';

const FRESH = tones('#59653a', '#87935a');
const DRY = tones('#857a55', '#b3a67c');

/** Winter grass: green tufts after the first rain between the dry stalks of the summer, in drifts, never in rows. */
export function grass(scene: Scene) {
  const r = random(33);
  const charts = new Map<string, number>();
  const chartAt = (x: number, z: number) => {
    const key = `${Math.round(x / 2.5)},${Math.round(z / 2.5)}`;
    const chart = charts.get(key) ?? scene.solid.single([x, ground(x, z) + 0.25, z], [0, 1, 0]);
    charts.set(key, chart);
    return chart;
  };
  for (let tuft = 0; tuft < 1500; tuft++) {
    const a = r() * TAU;
    const d = 9 + r() ** 1.5 * 44;
    const [cx, cz] = [Math.cos(a) * d, Math.sin(a) * d - 2];
    if (noise2(cx * 0.22 + 3, cz * 0.22) < 0.4) continue;
    const dry = noise2(cx * 0.09, cz * 0.09 + 7) + r.between(-0.2, 0.2) > 0.5;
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
        { sprite: SPRITE.grass, wide: half * 1.25, tall: half, sway: 0.2 },
        {
          at: [x, ground(x, z) + half * 0.92, z] satisfies Vec,
          grow,
          side: across(grow, r() * TAU),
          normal: [0, 1, 0],
          colour: between(dry ? DRY : FRESH, r(), r.between(0.92, 1.08)),
          chart: chartAt(x, z),
        },
      );
    }
  }
}

function grows(x: number, z: number) {
  const paved = x > -9.8 && x < 9.4 && z > -9.4 && z < 14.8;
  const wall = Math.abs(x - PLOT.x1) < 0.9 || Math.abs(z - PLOT.z1) < 0.9;
  return !paved && !wall && !isRoad(x, z);
}
