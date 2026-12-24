import { LIGHT, type Style } from '../builder.ts';
import { random, type Vec } from '../math.ts';
import { IRON, MATERIAL, WOOD } from './materials.ts';
import { INNER, TERRACE } from './plan.ts';
import { GROUP, type Scene } from './scene.ts';

const FEW = LIGHT.few;
const UP = TERRACE + 0.04;
const CLOTH: Style = { colour: '#8b8a7d', light: FEW };

/** What one sees through the windows in the evening: simple furniture under the lamps. */
export function rooms(scene: Scene) {
  living(scene);
  kitchen(scene);
  table(scene, [4.5, 0.02, 4.9], 2, 0.9);
  bedroom(scene);
  lamps(scene);
}

function living(scene: Scene) {
  const b = scene.solid;
  const back = INNER + 0.26;
  // Sofa: back and arms, the base between them, two seat cushions and two pillows.
  b.box(-7.3, UP, back, -4.8, UP + 0.82, back + 0.24, CLOTH, 'y-z-');
  for (const x of [-7.3, -5]) b.box(x, UP, back + 0.24, x + 0.2, UP + 0.58, back + 0.92, CLOTH, 'y-z-');
  b.box(-7.1, UP, back + 0.24, -5, UP + 0.3, back + 0.9, CLOTH, 'y-z-x-x+');
  for (const x of [-7.08, -6.04]) b.box(x, UP + 0.3, back + 0.24, x + 1.02, UP + 0.45, back + 0.93, CLOTH);
  for (const [x, colour] of [
    [-6.98, '#b7a78b'],
    [-5.52, '#7d4b3d'],
  ] as const)
    b.block([x, UP + 0.46, back + 0.4], [0.42, 0, 0], [0, 0.4, -0.13], [0, 0.04, 0.12], { colour, light: FEW });

  b.box(-7.2, UP, 0, -4.7, UP + 0.012, 1.7, { colour: '#7c6656', light: FEW }, 'y-');
  table(scene, [-6, UP, 0.75], 1.1, 0.6, 0.4);
  table(scene, [-2.95, UP, 0.75], 1.8, 0.85);
  for (const [x, z, angle] of [
    [-3.4, 0.02, 0],
    [-2.5, 0.04, 0.1],
    [-3.4, 1.5, Math.PI],
    [-2.5, 1.46, Math.PI - 0.15],
  ])
    b.within([x, UP, z], angle, () => seat(scene));

  // Pictures over the sofa, and a shelf with books in the corner.
  for (const [x, w, h, colour] of [
    [-6.6, 0.62, 0.8, '#6f5b48'],
    [-5.8, 0.5, 0.62, '#59626a'],
  ] as const) {
    b.box(x, UP + 1.15, back, x + w, UP + 1.15 + h, back + 0.03, { ...WOOD, light: FEW }, 'z-');
    b.face([x + 0.05, UP + 1.2, back + 0.032], [w - 0.1, 0, 0], [0, h - 0.1, 0], { colour, light: FEW });
  }
  shelf(scene, -1.7, -0.3, back);
}

function shelf(scene: Scene, x0: number, x1: number, back: number) {
  const b = scene.solid;
  const r = random(8);
  const wood: Style = { ...WOOD, light: FEW };
  for (const x of [x0, x1 - 0.03]) b.box(x, UP, back, x + 0.03, UP + 1.9, back + 0.3, wood);
  for (let board = 0; board < 5; board++) {
    const y = UP + 0.05 + board * 0.45;
    b.box(x0 + 0.03, y, back, x1 - 0.03, y + 0.03, back + 0.3, wood, 'x-x+z-');
    if (board === 4) continue;
    const chart = b.single([(x0 + x1) / 2, y + 0.3, back + 0.36], [0, 0, 1]);
    for (let x = x0 + 0.05; x < x1 - 0.2;) {
      const [wide, tall] = [r.between(0.05, 0.16), r.between(0.2, 0.33)];
      const colour = r.pick(['#6b4a3c', '#8a8372', '#4d5a5c', '#a08c69', '#5d5348']);
      b.box(x, y + 0.03, back + 0.05, x + wide, y + 0.03 + tall, back + 0.24, { colour, chart }, 'y-z-');
      x += wide + (r() < 0.2 ? r.between(0.1, 0.25) : 0.006);
    }
  }
}

/** A top on four legs; `at` is the middle of its place on the floor. */
function table(scene: Scene, [x, y, z]: Vec, wide: number, deep: number, high = 0.75) {
  const b = scene.solid;
  const [w, d] = [wide / 2, deep / 2];
  b.box(x - w, y + high - 0.04, z - d, x + w, y + high, z + d, { ...WOOD, light: FEW });
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      const [lx, lz] = [x + sx * (w - 0.06), z + sz * (d - 0.06)];
      b.bar([lx, y, lz], [lx, y + high - 0.04, lz], 0.06, WOOD);
    }
}

/** A plain chair that looks along +z. */
function seat(scene: Scene) {
  const b = scene.solid;
  const chart = b.single([0, 0.7, 0.05]);
  const wood: Style = { ...WOOD, colour: '#7d6049', chart };
  b.box(-0.2, 0.43, -0.2, 0.2, 0.46, 0.2, wood);
  b.box(-0.2, 0.66, -0.22, 0.2, 0.92, -0.2, wood);
  for (const x of [-0.18, 0.18]) {
    b.bar([x, 0, 0.18], [x, 0.43, 0.18], 0.035, wood);
    b.bar([x, 0, -0.2], [x, 0.92, -0.21], 0.035, wood);
  }
}

function kitchen(scene: Scene) {
  const b = scene.solid;
  const [x0, x1, back] = [-6.9, -1.5, 6.42];
  b.box(x0, 0.02, back, x1, 0.86, back + 0.6, { colour: '#cfc7b8', light: FEW }, 'y-y+');
  b.box(x0 - 0.02, 0.86, back, x1 + 0.02, 0.9, back + 0.63, { colour: '#6f6a62', light: FEW });
  for (let i = 0; i < 6; i++) {
    const x = x0 + i * 0.75;
    b.box(x + 0.01, 1.5, back, x + 0.74, 2.25, back + 0.33, { ...WOOD, colour: '#947658', light: FEW });
  }
}

function bedroom(scene: Scene) {
  const b = scene.solid;
  b.box(4.6, UP, -2.6, 6.9, UP + 0.28, -0.7, { ...WOOD, light: FEW });
  b.box(4.62, UP + 0.28, -2.56, 6.88, UP + 0.52, -0.74, { colour: '#b9b2a3', light: FEW });
  b.box(0.7, UP, -3.4, 1.25, UP + 2.2, -1.6, { ...WOOD, light: FEW });
}

function lamps(scene: Scene) {
  const b = scene.solid;
  const profile: [number, number][] = [
    [0.001, -0.13],
    [0.1, -0.09],
    [0.14, 0],
    [0.1, 0.09],
    [0.03, 0.14],
  ];
  const pendant = (at: Vec, group: number, power: number, glow: number) => {
    const shade: Style = { colour: '#fff0d6', material: MATERIAL.lamp, extra: group, light: LIGHT.one };
    b.turned(at, profile, 14, shade);
    b.bar([at[0], at[1] + 0.12, at[2]], [at[0], at[1] + 0.8, at[2]], 0.012, IRON);
    scene.light(group, at, power, 0.17, glow);
  };
  pendant([-2.95, 4.65, 0.75], GROUP.living, 26, 1.1);
  pendant([-6, 4.7, 0.9], GROUP.living, 20, 1.1);
  pendant([4.3, 5.3, -0.6], GROUP.upstairs, 26, 1);
  pendant([4.6, 5.3, -5.4], GROUP.upstairs, 16, 1);
  pendant([-4.2, 2.35, 8.7], GROUP.ground, 22, 0.9);
  pendant([4.3, 2.35, 8.9], GROUP.ground, 22, 0.9);
  pendant([5, 2.35, 2.4], GROUP.ground, 16, 0.9);
}
