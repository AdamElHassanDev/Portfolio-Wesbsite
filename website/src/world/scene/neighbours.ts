import { LIGHT, type Style } from '../builder.ts';
import { add, cross, mul, norm, random, sub, type Vec } from '../math.ts';
import { ground } from './land.ts';
import { CONCRETE, MATERIAL, PLASTIC, ROOF } from './materials.ts';
import type { Scene } from './scene.ts';

interface Home {
  x: number;
  z: number;
  angle: number;
  wide: number;
  deep: number;
  floors: number;
  roof: 'red' | 'flat';
}

const home = (
  x: number,
  z: number,
  angle: number,
  wide: number,
  deep: number,
  floors: number,
  roof: 'red' | 'flat',
): Home => ({ x, z, angle, wide, deep, floors, roof });

export const HOMES: Home[] = [
  home(-33, -19, 0.2, 12, 10, 2, 'red'),
  home(-46, 8, -0.15, 13, 10, 2, 'flat'),
  home(-62, -26, 0.35, 12, 11, 3, 'flat'),
  home(-30, -52, 0.1, 13, 10, 2, 'red'),
  home(-84, 2, 0, 14, 10, 3, 'red'),
  home(-70, -66, 0.4, 13, 11, 2, 'red'),
  home(-104, -34, 0.2, 14, 12, 3, 'flat'),
  home(-48, -92, 0.3, 13, 10, 3, 'red'),
  home(-118, -84, 0.5, 14, 12, 2, 'red'),
  home(-90, -122, 0.2, 13, 10, 3, 'flat'),
  home(-136, -20, 0.1, 13, 11, 2, 'red'),
  home(-150, -110, 0.3, 14, 12, 3, 'red'),
  home(-128, -150, 0.6, 14, 11, 2, 'flat'),
  home(-8, -84, -0.1, 13, 11, 3, 'flat'),
  home(-20, -128, 0.2, 14, 11, 2, 'red'),
  home(-66, -168, 0.1, 13, 12, 3, 'red'),
  home(12, -52, -0.25, 12, 10, 2, 'red'),
  home(30, -92, -0.1, 14, 11, 3, 'red'),
  home(37, -40, -0.3, 13, 11, 2, 'red'),
  home(58, -74, -0.2, 14, 11, 3, 'flat'),
  home(16, -150, 0.1, 14, 11, 3, 'flat'),
  home(52, -130, 0, 14, 12, 2, 'red'),
  home(-190, -70, 0.3, 15, 12, 3, 'flat'),
  home(-176, -170, 0.2, 14, 12, 2, 'red'),
  home(66, -30, -0.4, 13, 11, 2, 'flat'),
  home(84, -104, -0.2, 15, 12, 3, 'red'),
];

export function neighbours(scene: Scene) {
  HOMES.forEach((h, i) => building(scene, h, 100 + i));
}

const FLOOR = 3.1;

function building(scene: Scene, h: Home, seed: number) {
  const b = scene.solid;
  const r = random(seed);
  const [W, D] = [h.wide / 2, h.deep / 2];
  const y = Math.min(ground(h.x - W, h.z), ground(h.x + W, h.z), ground(h.x, h.z - D), ground(h.x, h.z + D)) - 0.3;
  const tall = h.floors * FLOOR + 0.4;
  const walls: Style = {
    colour: r.pick(['#d3ccbd', '#d9d5ca', '#cbbca9', '#c5bfb2', '#d1c4b6']),
    material: MATERIAL.plaster,
    density: 0.13,
  };

  b.within([h.x, y, h.z], h.angle, () => {
    b.box(-W, 0, -D, W, tall, D, { ...walls, light: LIGHT.map }, 'y-');
    windows(scene, W, D, h.floors, r);
    if (r() > 0.35)
      for (let f = 1; f < h.floors; f++) {
        const base = f * FLOOR + 0.2;
        b.box(-W * 0.8, base, D, W * 0.8, base + 0.16, D + 1.3, { ...CONCRETE, light: LIGHT.one });
        b.box(-W * 0.8, base + 0.16, D + 1.22, W * 0.8, base + 1, D + 1.3, {
          ...CONCRETE,
          colour: '#b9b3a6',
          light: LIGHT.one,
          probe: [0, 0, 0.3],
        });
      }
    if (h.roof === 'red') hippedRoof(scene, W, D, tall, r.pick(['#944631', '#9b503a', '#8a422d']));
    else {
      const rim = { ...walls, light: LIGHT.one };
      for (const [x0, z0, x1, z1] of [
        [-W, D - 0.2, W, D],
        [-W, -D, W, -D + 0.2],
        [-W, -D, -W + 0.2, D],
        [W - 0.2, -D, W, D],
      ])
        b.box(x0, tall, z0, x1, tall + 0.6, z1, rim);
      b.box(-W * 0.5, tall, -D * 0.6, -W * 0.05, tall + 2.3, -D * 0.1, rim);
      b.turned(
        [W * 0.4, tall + 0.3, -D * 0.5],
        [
          [0.6, 0],
          [0.62, 1.2],
          [0.3, 1.45],
          [0, 1.47],
        ],
        10,
        { ...PLASTIC, light: LIGHT.one },
      );
    }
  });
}

function windows(scene: Scene, W: number, D: number, floors: number, r: ReturnType<typeof random>) {
  const sides: [(s: number, h: number) => Vec, Vec, number][] = [
    [(s, h) => [s, h, D + 0.02], [1, 0, 0], W],
    [(s, h) => [W + 0.02, h, -s], [0, 0, -1], D],
    [(s, h) => [-s, h, -D - 0.02], [-1, 0, 0], W],
  ];
  for (const [at, dir, half] of sides)
    for (let f = 0; f < floors; f++)
      for (let s = -half + 1.3; s < half - 1; s += r.between(2.4, 3.4)) {
        const width = r.between(0.9, 1.5);
        const style = {
          colour: '#39424b',
          material: MATERIAL.farWindow,
          extra: Math.floor(r() * 255),
          light: LIGHT.one,
        };
        scene.solid.face(at(s - width / 2, f * FLOOR + 1.35), mul(dir, width), [0, 1.35, 0], style);
      }
}

function hippedRoof(scene: Scene, W: number, D: number, tall: number, colour: string) {
  const b = scene.solid;
  const e = 0.55;
  const ridge = Math.max(0, W - D);
  const style: Style = { ...ROOF, colour, light: LIGHT.one };
  const eaves: Vec[] = [
    [-W - e, tall, D + e],
    [W + e, tall, D + e],
    [W + e, tall, -D - e],
    [-W - e, tall, -D - e],
  ];
  const top = tall + Math.min(W, D) * 0.62;
  const [west, east]: Vec[] = [
    [-ridge, top, 0],
    [ridge, top, 0],
  ];
  const plane = (points: Vec[]) => {
    const n = norm(cross(sub(points[1], points[0]), sub(points[points.length - 1], points[0])));
    const chart = b.single(add(mul(points.reduce(add), 1 / points.length), mul(n, 0.2)), n);
    const v = points.map((p) => b.vertex(p, n, style, chart, 0, 0));
    for (let i = 1; i < v.length - 1; i++) b.triangle(v[0], v[i], v[i + 1]);
  };
  plane([eaves[0], eaves[1], east, west]);
  plane([eaves[1], eaves[2], east]);
  plane([eaves[2], eaves[3], west, east]);
  plane([eaves[3], eaves[0], west]);
}
