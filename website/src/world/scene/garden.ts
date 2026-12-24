import { LIGHT } from '../builder.ts';
import { add, clamp, cross, len, mix, mul, norm, random, sub, type Vec } from '../math.ts';
import { CONCRETE, IRON, MATERIAL, PAVING, STONE } from './materials.ts';
import { EAST, PLOT, SOUTH } from './plan.ts';
import { GROUP, type Scene } from './scene.ts';

/** Paving around the house, the stone wall along the road, its fence and the lamps on the posts. */
export function garden(scene: Scene) {
  const b = scene.solid;
  const { x0, x1, z0, z1 } = PLOT;
  b.box(-9.4, 0, SOUTH, 9, 0.05, 14.4, PAVING, 'y-');
  b.box(EAST, 0, -9, 9, 0.05, SOUTH, PAVING, 'y-');

  stoneWall(scene, [x0, -2.4, z1], [x1, -2.4, z1], 3.15, 11);
  stoneWall(scene, [x1, -2.4, z1], [x1, -2.4, z0], 3.15, 12);
  const cap = { ...CONCRETE, colour: '#b3ab98', light: LIGHT.few };
  b.box(x0, 0.7, z1 - 0.42, x1, 0.82, z1 + 0.03, cap, 'y-');
  b.box(x1 - 0.42, 0.7, z0, x1 + 0.03, 0.82, z1 - 0.42, cap, 'y-');
  const inner = { ...STONE, light: LIGHT.map, density: 0.5 };
  b.box(x0, 0, z1 - 0.42, x1, 0.7, z1 - 0.4, inner, 'y-y+');
  b.box(x1 - 0.42, 0, z0, x1 - 0.4, 0.7, z1 - 0.42, inner, 'y-y+');
  fence(scene, [x0 + 0.2, 0.82, z1 - 0.2], [x1 - 0.2, 0.82, z1 - 0.2]);
  fence(scene, [x1 - 0.2, 0.82, z1 - 0.2], [x1 - 0.2, 0.82, z0]);

  for (const [x, z] of [
    [x1 - 0.2, z1 - 0.2],
    [x1 - 0.2, 6.2],
    [x1 - 0.2, -4.5],
    [1.2, z1 - 0.2],
    [-8, z1 - 0.2],
  ]) {
    b.box(x - 0.3, 0.7, z - 0.3, x + 0.3, 2.1, z + 0.3, { ...STONE, light: LIGHT.few }, 'y-');
    b.box(x - 0.37, 2.1, z - 0.37, x + 0.37, 2.2, z + 0.37, { ...cap, light: LIGHT.few });
    const globe: [number, number][] = [
      [0.03, 0],
      [0.13, 0.08],
      [0.16, 0.17],
      [0.13, 0.27],
      [0.03, 0.33],
    ];
    b.turned([x, 2.24, z], globe, 12, {
      colour: '#fff0d6',
      material: MATERIAL.lamp,
      extra: GROUP.garden,
      light: LIGHT.one,
    });
    scene.light(GROUP.garden, [x, 2.4, z], 7, 0.17, 1);
  }
}

/** Field stones in uneven courses, each a slightly rounded block with its own colour. */
function stoneWall(scene: Scene, from: Vec, to: Vec, tall: number, seed: number) {
  const b = scene.solid;
  const r = random(seed);
  const run = sub(to, from);
  const length = len(run);
  const dir = mul(run, 1 / length);
  const out = norm(cross(dir, [0, 1, 0]));
  const at = (s: number, y: number, deep: number) => add(add(add(from, mul(dir, s)), [0, y, 0]), mul(out, deep));
  const chart = b.addChart(Math.ceil(length * 5), Math.ceil(tall * 6), (u, v) => [at(u * length, v * tall, 0.13), out]);
  const cells = 3;

  let y = 0;
  while (y < tall) {
    const h = Math.min(tall - y, r.between(0.24, 0.42));
    let end = -r.between(0, 0.4);
    while (end < length) {
      const a = Math.max(0, end);
      end += r.between(0.3, 0.86);
      const c = Math.min(length, end);
      if (c - a < 0.05) continue;
      const tone = r.between(0.78, 1.02);
      const warm = r.between(-6, 8);
      const colour = [203 * tone + warm, 190 * tone, 163 * tone - warm].map((k) => clamp(k, 0, 255));
      const bulge = r.between(0.05, 0.12);
      const tilt = [r.between(-0.12, 0.12), r.between(-0.12, 0.12)];
      const corners: number[][] = [];
      for (let j = 0; j <= cells; j++) {
        corners.push([]);
        for (let i = 0; i <= cells; i++) {
          const [u, v] = [i / cells, j / cells];
          const middle = Math.min(u, 1 - u, v, 1 - v) > 0;
          const [px, py] = [mix(a + 0.012, c - 0.012, u), mix(y + 0.012, y + h - 0.012, v)];
          const round = middle ? 0.12 : 0.75;
          const n = norm(
            add(add(out, mul(dir, round * (u - 0.5) * 2 + tilt[0])), [0, round * (v - 0.5) * 2 + tilt[1], 0]),
          );
          const p = at(px, py, middle ? bulge + r.between(-0.012, 0.012) : 0.01);
          corners[j].push(b.vertex(p, n, { colour, material: MATERIAL.stone }, chart, px / length, py / tall));
        }
      }
      for (let j = 0; j < cells; j++)
        for (let i = 0; i < cells; i++)
          b.quad(corners[j][i], corners[j][i + 1], corners[j + 1][i + 1], corners[j + 1][i]);
    }
    y += h;
  }
  b.face(add(from, mul(out, 0.004)), run, [0, tall, 0], { colour: '#6f6656', material: MATERIAL.stone, chart });
}

function fence(scene: Scene, from: Vec, to: Vec) {
  const b = scene.solid;
  const run = sub(to, from);
  const length = len(run);
  for (const y of [0.12, 0.95]) b.bar(add(from, [0, y, 0]), add(to, [0, y, 0]), 0.035, IRON);
  let chart = 0;
  const step = 0.15;
  for (let i = 0; 0.1 + i * step < length; i++) {
    const p = add(from, mul(run, (0.1 + i * step) / length));
    if (i % 20 === 0) chart = b.single(add(p, [0, 1.25, 0]));
    b.bar(p, add(p, [0, 1.12 + (i % 2) * 0.06, 0]), 0.018, { ...IRON, chart });
  }
}
