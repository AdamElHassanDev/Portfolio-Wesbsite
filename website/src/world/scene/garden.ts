import { LIGHT, curved, type Style } from '../builder.ts';
import { add, len, mix, mul, random, sub, type Vec } from '../math.ts';
import { ASPHALT, CONCRETE, IRON, MATERIAL, PAVING, STONE } from './materials.ts';
import { EAST, NORTH, PLOT, SOUTH, WEST } from './plan.ts';
import { GREENS, shrub } from './plants/shrubs.ts';
import { GROUP, type Scene } from './scene.ts';
import { lawn } from './soil.ts';
import { stoneWall } from './stones.ts';
import { slope, terrace } from './terrain.ts';

/** The drive comes in from the road where the road is almost as high as the garden, and ends under the roof for the car. */
export const DRIVE = { from: -12.6, to: -9.2, end: -9.6 };
const CAP = { ...CONCRETE, colour: '#b3ab98', light: LIGHT.few };

/** Grass and paving around the house, the walls along the roads, the fence and the lamps on its posts. */
export function garden(scene: Scene) {
  const b = scene.solid;
  const { x0, x1, z0, z1 } = PLOT;
  grassland(scene, x0, z0, WEST, z1);
  grassland(scene, WEST, z0, EAST, NORTH);
  grassland(scene, EAST, z0, x1, z1);
  grassland(scene, WEST, SOUTH, EAST, z1);
  b.box(-9.4, 0, SOUTH, 9, 0.05, 14.4, PAVING, 'y-z-');
  b.box(EAST, 0, NORTH - 1.2, 9, 0.05, SOUTH, PAVING, 'y-x-z+');
  b.box(-9.2, 0, NORTH - 1.2, WEST, 0.05, SOUTH, PAVING, 'y-x+z+');
  b.box(WEST, 0, NORTH - 1.2, EAST, 0.05, NORTH, PAVING, 'y-x-x+z+');
  const drive = { ...CONCRETE, light: LIGHT.map, density: 0.4 };
  b.box(DRIVE.end, 0, DRIVE.from, x1, 0.04, DRIVE.to, drive, 'y-x+');
  ramp(scene);

  roadWalls(scene);
  lamps(scene);

  const r = random(15);
  for (let x = -13.6; x < 12.6; x += r.between(0.62, 0.8))
    shrub(scene, r, {
      at: [x, 0, 17.05 + r.between(-0.06, 0.06)],
      radius: r.between(0.38, 0.46),
      high: r.between(0.5, 0.62),
      count: 20,
      tones: GREENS.rosemary,
      size: 0.15,
    });
}

/** The road goes up to the gate on a ramp that widens towards it. Earth lies against its two sides. */
function ramp(scene: Scene) {
  const [x0, x1] = [PLOT.x1, PLOT.x1 + 1.8];
  const [middle, half] = [(DRIVE.from + DRIVE.to) / 2, (DRIVE.to - DRIVE.from) / 2];
  const land = (x: number, z: number) => terrace(...slope(x, z, true));
  const place = (u: number, side: number, beside: number): Vec => {
    const [x, z] = [mix(x0, x1, u), middle + side * (half + 0.9 * u * u)];
    const top = mix(0.03, land(x1, z) + 0.02, u);
    const out = z + Math.sign(side) * beside * 0.9;
    return [x, mix(top, Math.min(top, land(x, out)) - 0.04, beside), mix(z, out, beside)];
  };
  const patch = (at: (u: number, v: number) => Vec, style: Style, size: [number, number]) =>
    scene.solid.surface(5, 4, curved(at), style, size);
  patch((u, v) => place(u, 1 - 2 * v, 0), ASPHALT, [8, 14]);
  const earth: Style = { colour: lawn(x1, middle), material: MATERIAL.ground };
  patch((u, v) => place(u, 1, 1 - v), earth, [8, 4]);
  patch((u, v) => place(u, -1, v), earth, [8, 4]);
  // Behind all of it the edge of the garden is closed.
  const [north, south] = [PLOT.z0, DRIVE.to + 0.1];
  scene.solid.face([x0 - 0.01, -0.6, south], [0, 0, north - south], [0, 0.6, 0], earth);
}

/** Cut grass on a net of small cells, so its colour can change from place to place. */
function grassland(scene: Scene, x0: number, z0: number, x1: number, z1: number) {
  const b = scene.solid;
  const cells = (length: number, size: number) => Math.max(1, Math.round(length / size));
  const [columns, rows] = [cells(x1 - x0, 0.7), cells(z1 - z0, 0.7)];
  const chart = b.addChart(cells(x1 - x0, 0.2) + 1, cells(z1 - z0, 0.2) + 1, (u, v) => [
    [mix(x0, x1, u), 0.01, mix(z0, z1, v)],
    [0, 1, 0],
  ]);
  const at = Array.from({ length: rows + 1 }, (_, j) =>
    Array.from({ length: columns + 1 }, (_, i) => {
      const [u, v] = [i / columns, j / rows];
      const [x, z] = [mix(x0, x1, u), mix(z0, z1, v)];
      return b.vertex([x, 0, z], [0, 1, 0], { colour: lawn(x, z), material: MATERIAL.ground }, chart, u, v);
    }),
  );
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < columns; i++) b.quad(at[j][i], at[j + 1][i], at[j + 1][i + 1], at[j][i + 1]);
}

/** The roads lie lower than the garden. Stone walls hold it, with a cap of concrete and an iron fence. */
function roadWalls(scene: Scene) {
  const b = scene.solid;
  const { x0, x1, z1 } = PLOT;
  const gate = DRIVE.to + 0.1;
  const verge = (x: number, z: number) => terrace(...slope(x, z, true));
  const top = () => 0.75;
  stoneWall(scene, {
    from: [x0, 0, z1],
    to: [x1, 0, z1],
    low: (s) => verge(mix(x0, x1, s), z1 + 0.3),
    high: top,
    seed: 11,
  });
  stoneWall(scene, {
    from: [x1, 0, z1],
    to: [x1, 0, gate],
    low: (s) => verge(x1 + 0.3, mix(z1, gate, s)),
    high: top,
    seed: 12,
  });
  b.box(x0, 0.7, z1 - 0.42, x1, 0.82, z1 + 0.03, CAP, 'y-');
  b.box(x1 - 0.42, 0.7, gate, x1 + 0.03, 0.82, z1 - 0.42, CAP, 'y-');
  const inner = { ...STONE, light: LIGHT.map, density: 0.5 };
  b.face([x1, 0, z1 - 0.42], [x0 - x1, 0, 0], [0, 0.7, 0], inner);
  b.face([x1 - 0.42, 0, gate], [0, 0, z1 - 0.42 - gate], [0, 0.7, 0], inner);
  fence(scene, [x0 + 0.2, 0.82, z1 - 0.2], [x1 - 0.2, 0.82, z1 - 0.2]);
  fence(scene, [x1 - 0.2, 0.82, z1 - 0.2], [x1 - 0.2, 0.82, gate]);
}

/** Posts of stone with a lamp on each. They stand on the wall a little behind its face, and on both sides of the gate. */
function lamps(scene: Scene) {
  const b = scene.solid;
  const [east, south] = [PLOT.x1 - 0.3, PLOT.z1 - 0.3];
  for (const [x, z] of [
    [east, south],
    [east, 6.2],
    [east, -4.5],
    [east, DRIVE.to + 0.3],
    [east, PLOT.z0 + 0.1],
    [1.2, south],
    [-8, south],
  ]) {
    b.box(x - 0.27, -0.6, z - 0.27, x + 0.27, 2.12, z + 0.27, { ...STONE, light: LIGHT.few }, 'y-');
    b.box(x - 0.33, 2.12, z - 0.33, x + 0.33, 2.2, z + 0.33, CAP, 'y+');
    // Right under the lamp the cap would be bleached: its light is measured a step beside it.
    const aside: Style = { ...CAP, light: LIGHT.one, probe: [0.8, 0.05, 0.8] };
    b.face([x - 0.33, 2.2, z + 0.33], [0.66, 0, 0], [0, 0, -0.66], aside);
    lantern(scene, [x, 2.2, z]);
  }
}

/** A globe in a small cup on an iron stem. */
function lantern(scene: Scene, foot: Vec) {
  const b = scene.solid;
  const stem: [number, number][] = [
    [0.1, 0],
    [0.1, 0.025],
    [0.035, 0.07],
    [0.028, 0.29],
    [0.09, 0.35],
    [0.09, 0.365],
  ];
  b.turned(foot, stem, 10, { ...IRON, probeAt: [add(foot, [0.2, 0.15, 0.2]), [0, 0, 0]] });
  const globe: [number, number][] = [
    [0.05, 0],
    [0.13, 0.07],
    [0.16, 0.17],
    [0.13, 0.27],
    [0.03, 0.33],
  ];
  const lamp: Style = { colour: '#fff0d6', material: MATERIAL.lamp, extra: GROUP.garden, light: LIGHT.one };
  b.turned(add(foot, [0, 0.34, 0]), globe, 12, lamp);
  scene.light(GROUP.garden, add(foot, [0, 0.51, 0]), 7, 0.17, 1);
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
