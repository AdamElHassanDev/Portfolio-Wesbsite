import { LIGHT, type Surface } from '../builder.ts';
import { add, mix, noise2, norm, smooth } from '../math.ts';
import { MATERIAL } from './materials.ts';
import { PLOT } from './plan.ts';
import type { Scene } from './scene.ts';

const inPlot = (x: number, z: number, margin = 0) =>
  x > PLOT.x0 + margin && x < PLOT.x1 - margin && z > PLOT.z0 + margin && z < PLOT.z1 - margin;

/** Height of the land. It falls to the west and north, towards the sea, in the steps of old farming terraces. */
export function ground(x: number, z: number) {
  if (inPlot(x, z)) return 0;
  const away = Math.hypot(Math.max(PLOT.x0 - x, x - PLOT.x1, 0), Math.max(PLOT.z0 - z, z - PLOT.z1, 0));
  const roadside = x > PLOT.x1 || z > PLOT.z1;
  const fall = -0.2 * Math.max(0, -(x * 0.86 + z * 0.12) - 13) - 0.055 * Math.max(0, -z - 30);
  const rise = 0.12 * Math.max(0, x - 22) * smooth(20, -30, z);
  const roll =
    (noise2(x * 0.021 + 5, z * 0.021) - 0.5) * 9 * smooth(12, 60, away) +
    (noise2(x * 0.07, z * 0.07 + 9) - 0.5) * 2 * smooth(6, 30, away);
  const h = fall + rise + roll - (roadside ? 2.35 * smooth(0, 0.6, away) : 0.2 * smooth(0, 3, away));
  const step = 1.7;
  const k = h / step;
  const terraced = (Math.floor(k) + smooth(0.8, 1, k - Math.floor(k))) * step;
  return mix(h, terraced, smooth(9, 20, away) * 0.85 * (x > PLOT.x1 ? 0.2 : 1));
}

export function isRoad(x: number, z: number) {
  const eastSide = x > PLOT.x1 + 1.4 && x < PLOT.x1 + 7.2 && z > -70 && z < PLOT.z1 + 8;
  const southSide = z > PLOT.z1 + 1.4 && z < PLOT.z1 + 7.2 && x < PLOT.x1 + 7.2 && x > -60;
  return eastSide || southSide;
}

const COLUMNS = 210;
const ROWS = 190;

/** Cells are small near the house and grow with distance. */
function spot(u: number, v: number): [number, number] {
  const bend = (t: number, centre: number, low: number, high: number) => {
    const s = (t - centre) / (t < centre ? centre : 1 - centre);
    return (s < 0 ? low : high) * Math.abs(s) ** 1.9;
  };
  return [-1 + bend(u, 0.6, -230, 120), 3 + bend(v, 0.68, -250, 62)];
}

const surface: Surface = (u, v) => {
  const [x, z] = spot(u, v);
  const e = 0.35 + Math.hypot(x, z) * 0.006;
  return [
    [x, ground(x, z) - 0.01, z],
    norm([ground(x - e, z) - ground(x + e, z), 2 * e, ground(x, z - e) - ground(x, z + e)]),
  ];
};

export function land(scene: Scene) {
  const b = scene.solid;
  b.face([PLOT.x0, 0, PLOT.z1], [PLOT.x1 - PLOT.x0, 0, 0], [0, 0, PLOT.z0 - PLOT.z1], {
    colour: '#7b7a5e',
    material: MATERIAL.ground,
    light: LIGHT.map,
    density: 0.55,
  });

  const chart = b.addChart(200, 180, (u, v) => [add(surface(u, v)[0], [0, 0.12, 0]), [0, 1, 0]]);
  const at: number[][] = [];
  for (let j = 0; j <= ROWS; j++) {
    at.push([]);
    for (let i = 0; i <= COLUMNS; i++) {
      const [u, v] = [i / COLUMNS, j / ROWS];
      const [p, n] = surface(u, v);
      const steep = 1 - n[1] > 0.28;
      const dry = noise2(p[0] * 0.05, p[2] * 0.05);
      const fade = mix(1, 0.86, smooth(40, 160, Math.hypot(p[0], p[2])));
      const grass = [mix(112, 146, dry) * fade, mix(113, 138, dry) * fade, mix(82, 104, dry) * fade];
      const road = isRoad(p[0], p[2]);
      const colour = road ? [104, 103, 100] : steep ? [168, 156, 132] : grass;
      const material = road ? MATERIAL.road : steep ? MATERIAL.stone : MATERIAL.ground;
      at[j].push(b.vertex(p, n, { colour, material }, chart, u, v));
    }
  }
  for (let j = 0; j < ROWS; j++)
    for (let i = 0; i < COLUMNS; i++) {
      const [x, z] = spot((i + 0.5) / COLUMNS, (j + 0.5) / ROWS);
      if (!inPlot(x, z, 1.5)) b.quad(at[j][i], at[j + 1][i], at[j + 1][i + 1], at[j][i + 1]);
    }
}
