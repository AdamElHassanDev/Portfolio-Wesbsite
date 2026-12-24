import { LIGHT, type Style } from '../builder.ts';
import { add, cross, mix, mul, norm, type Vec } from '../math.ts';
import { CAP, CONCRETE, CREAM, FLOOR, IRON, MATERIAL, ROOF as TILES, STEEL, WHITE, WOOD } from './materials.ts';
import { EAST, INNER, LIVING_SOUTH, NORTH, NOTCH, ROOF, SOUTH, TERRACE, UPPER_SOUTH, WEST } from './plan.ts';
import { GROUP, type Scene } from './scene.ts';
import { room, wall, type Opening } from './walls.ts';

export function house(scene: Scene) {
  groundFloor(scene);
  terraceFloor(scene);
  livingRoom(scene);
  clayRoof(scene);
  upperRooms(scene);
  flatRoof(scene);
  lampsInside(scene);
}

const grille = (from: number, to: number, panes = 2): Opening => ({
  from,
  to,
  low: 1,
  high: 2.35,
  kind: 'grille',
  panes,
});

function groundFloor(scene: Scene) {
  const b = scene.solid;
  const outside = WHITE;
  const door: Opening = { from: 0.5, to: 1.5, low: 0.02, high: 2.25, kind: 'door', panes: 1 };
  wall(scene, {
    axis: 'x',
    at: SOUTH,
    from: WEST,
    to: EAST,
    low: 0,
    high: TERRACE,
    out: 1,
    outside,
    open: [grille(-6.4, -4.6), grille(-2.9, -1.1), door, grille(3.2, 5.5, 3)],
  });
  wall(scene, {
    axis: 'z',
    at: EAST,
    from: NORTH,
    to: SOUTH,
    low: 0,
    high: TERRACE,
    out: 1,
    outside,
    open: [grille(7.4, 9.2), grille(1.2, 2.9), grille(-5.4, -3.8)],
  });
  wall(scene, {
    axis: 'z',
    at: WEST,
    from: NORTH,
    to: SOUTH,
    low: 0,
    high: TERRACE,
    out: -1,
    outside,
    innerFace: false,
  });
  wall(scene, { axis: 'x', at: NORTH, from: WEST, to: EAST, low: 0, high: ROOF, out: -1, outside, innerFace: false });

  room(scene, WEST + 0.22, 0.02, 6.4, -0.1, 3, SOUTH - 0.22);
  room(scene, 0.1, 0.02, 0.4, EAST - 0.22, 3, SOUTH - 0.22, '#94897a');
  const few = LIGHT.few;
  b.box(-6.9, 0.02, 6.5, -1.4, 0.92, 7.1, { colour: '#cfc7b8', light: few });
  b.box(-6.9, 1.55, 6.5, -2.4, 2.35, 6.85, { colour: '#a9563f', light: few });
  b.box(3.4, 0.02, 4.4, 5.6, 0.8, 5.4, { ...WOOD, light: few });
}

/** A low wall around a roof or terrace, with a stone cap on top. */
function parapet(
  scene: Scene,
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  base: number,
  tall: number,
  style: Style,
) {
  scene.solid.box(x0, base, z0, x1, base + tall, z1, { ...style, light: LIGHT.map }, 'y+y-');
  scene.solid.box(x0 - 0.05, base + tall, z0 - 0.05, x1 + 0.05, base + tall + 0.07, z1 + 0.05, CAP);
}

function terraceFloor(scene: Scene) {
  const b = scene.solid;
  b.face([WEST, TERRACE, SOUTH], [EAST - WEST, 0, 0], [0, 0, UPPER_SOUTH - SOUTH], { ...FLOOR, density: 1.15 });
  // The edge of the slab shows as a thin band around the house.
  b.box(WEST - 0.1, 3.02, SOUTH, EAST + 0.1, TERRACE, SOUTH + 0.1, CAP, 'z-');
  b.box(EAST, 3.02, UPPER_SOUTH, EAST + 0.1, TERRACE, SOUTH, CAP, 'z-');
  b.box(WEST - 0.1, 3.02, LIVING_SOUTH, WEST, TERRACE, SOUTH, CAP, 'z-');
  const rail = (x0: number, z0: number, x1: number, z1: number) => parapet(scene, x0, z0, x1, z1, TERRACE, 0.86, WHITE);
  rail(WEST, SOUTH - 0.18, EAST, SOUTH);
  rail(EAST - 0.18, UPPER_SOUTH, EAST, SOUTH - 0.18);
  rail(WEST, LIVING_SOUTH, WEST + 0.18, SOUTH - 0.18);
}

function livingRoom(scene: Scene) {
  const b = scene.solid;
  const few = LIGHT.few;
  const slide = (from: number, to: number): Opening => ({ from, to, low: 3.24, high: 5.25, kind: 'slide' });
  const small: Opening = { from: -1, to: 0, low: 4.05, high: 5.2, kind: 'window' };
  wall(scene, {
    axis: 'x',
    at: LIVING_SOUTH,
    from: WEST,
    to: NOTCH,
    low: TERRACE,
    high: 5.5,
    out: 1,
    outside: CREAM,
    open: [slide(-7.5, -4.8), slide(-4.2, -1.5), small],
  });
  wall(scene, {
    axis: 'z',
    at: NOTCH,
    from: UPPER_SOUTH,
    to: LIVING_SOUTH,
    low: TERRACE,
    high: 5.9,
    out: 1,
    outside: CREAM,
  });
  wall(scene, {
    axis: 'z',
    at: WEST,
    from: INNER,
    to: LIVING_SOUTH,
    low: TERRACE,
    high: 5.5,
    out: -1,
    outside: CREAM,
    innerFace: false,
  });
  b.face([WEST, 5.5, INNER], [0, 0, LIVING_SOUTH - INNER], [0, 1.7, 0], CREAM);

  room(scene, WEST + 0.22, 3.24, INNER + 0.22, NOTCH - 0.22, 5.42, LIVING_SOUTH - 0.22, '#9b8568');
  b.box(-7.4, 3.24, -1.3, -4.9, 3.68, -0.4, { colour: '#8f8a80', light: few });
  b.box(-7.4, 3.68, -1.3, -4.9, 4.1, -1.05, { colour: '#8f8a80', light: few });
  b.box(-3.7, 3.24, 0.4, -2.2, 3.98, 1.35, { ...WOOD, light: few });
  b.box(-4.3, 4.45, -1.37, -3, 5.15, -1.33, { colour: '#8e3b22', light: few });
  b.box(-2.4, 4.55, -1.37, -1.8, 5.05, -1.33, { colour: '#3b4148', light: few });
  for (const [x, width] of [
    [-7.45, 0.5],
    [-5.25, 0.4],
    [-4.2, 0.35],
    [-1.95, 0.45],
  ])
    curtain(scene, x, x + width, 3.3, 5.3, 3.02);
}

function curtain(scene: Scene, x0: number, x1: number, y0: number, y1: number, z: number) {
  const at = (u: number, v: number): [Vec, Vec] => [
    [mix(x0, x1, u), mix(y0, y1, v), z + Math.sin(u * 22) * 0.035],
    norm([-Math.cos(u * 22) * 0.6, 0, 1]),
  ];
  scene.solid.surface(16, 1, at, {
    colour: '#e9e2d4',
    probeAt: [
      [(x0 + x1) / 2, (y0 + y1) / 2, z - 0.12],
      [0, 0, 0],
    ],
  });
}

/** Clay tiles, falling 36 cm in every metre as measured on the real roof. Each course lies a little over the next. */
function clayRoof(scene: Scene) {
  const b = scene.solid;
  const [x0, x1] = [WEST - 0.3, NOTCH];
  const top: Vec = [x0, 7.35, -1.72];
  const low: Vec = [x0, 5.3, 3.96];
  const down = norm([0, low[1] - top[1], low[2] - top[2]]);
  const up = norm(cross(down, [1, 0, 0]));
  const at = (u: number, v: number, lift: number): Vec =>
    add([mix(x0, x1, u), mix(top[1], low[1], v), mix(top[2], low[2], v)], mul(up, lift));
  const chart = b.addChart(80, 54, (u, v) => [at(u, v, 0.09), up]);
  const style: Style = { ...TILES, extra: 1 };
  const courses = 18;
  for (let k = 0; k < courses; k++) {
    const v0 = k / courses;
    const v1 = (k + 1) / courses;
    const tilt = norm(add(up, mul(down, -0.12)));
    const corner = (u: number, v: number, lift: number, n: Vec) => b.vertex(at(u, v, lift), n, style, chart, u, v);
    b.quad(
      corner(0, v1, 0.055, tilt),
      corner(1, v1, 0.055, tilt),
      corner(1, v0, 0.01, tilt),
      corner(0, v0, 0.01, tilt),
    );
    b.quad(corner(0, v1, 0, down), corner(1, v1, 0, down), corner(1, v1, 0.055, down), corner(0, v1, 0.055, down));
  }
  const edge: Style = { colour: '#8f5144', light: LIGHT.few };
  b.box(x0, low[1] - 0.16, low[2] - 0.06, x1, low[1] + 0.03, low[2], edge);
  b.box(x0, low[1] - 0.2, LIVING_SOUTH, x1, low[1] - 0.13, low[2], { ...WOOD, light: LIGHT.few });
  for (const x of [x0 + 0.02, x1 - 0.03])
    b.bar([x, top[1] - 0.06, top[2]], [x, low[1] - 0.06, low[2]], 0.14, { colour: '#8f5144' });
  b.box(x0, top[1] - 0.1, top[2] - 0.1, x1, top[1] + 0.07, top[2] + 0.1, edge);

  // A stove pipe, the usual sight on a mountain house.
  const pipe: Vec = [-4.66, 6.2, 1.09];
  b.turned(
    pipe,
    [
      [0.125, 0],
      [0.125, 2.9],
    ],
    12,
    { ...STEEL, colour: '#8c9294' },
  );
  b.turned(
    [pipe[0], pipe[1] + 3, pipe[2]],
    [
      [0.22, 0],
      [0.02, 0.17],
    ],
    12,
    { ...STEEL, colour: '#6d7274' },
  );
}

function upperRooms(scene: Scene) {
  const b = scene.solid;
  const window = (from: number, to: number, panes = 2): Opening => ({
    from,
    to,
    low: 4.1,
    high: 5.45,
    kind: 'window',
    panes,
  });
  const door: Opening = { from: 1.1, to: 2, low: 3.24, high: 5.35, kind: 'door', panes: 1 };
  wall(scene, {
    axis: 'x',
    at: UPPER_SOUTH,
    from: NOTCH,
    to: EAST,
    low: TERRACE,
    high: ROOF,
    out: 1,
    outside: CREAM,
    open: [door, window(3.6, 5.9, 3)],
  });
  wall(scene, {
    axis: 'z',
    at: EAST,
    from: NORTH,
    to: UPPER_SOUTH,
    low: TERRACE,
    high: ROOF,
    out: 1,
    outside: CREAM,
    open: [window(-1.6, 0.4), window(-6.4, -4.8)],
  });
  wall(scene, {
    axis: 'z',
    at: WEST,
    from: NORTH,
    to: INNER,
    low: TERRACE,
    high: ROOF,
    out: -1,
    outside: CREAM,
    innerFace: false,
  });
  b.face([WEST, 5.5, INNER + 0.001], [NOTCH - WEST, 0, 0], [0, ROOF - 5.5, 0], CREAM);
  b.face([NOTCH - 0.001, 5.5, INNER], [0, 0, UPPER_SOUTH - INNER], [0, ROOF - 5.5, 0], WHITE);

  room(scene, NOTCH + 0.22, 3.24, -7.6, EAST - 0.22, 6.2, UPPER_SOUTH - 0.22, '#8e8272');
  b.box(4.6, 3.24, -2.6, 6.9, 3.75, -0.7, { colour: '#a79f92', light: LIGHT.few });
  b.box(0.7, 3.24, -3.4, 1.2, 5.6, -1.6, { ...WOOD, light: LIGHT.few });
}

/** The flat roof with its unfinished columns, waiting for the next floor as everywhere in the country. */
function flatRoof(scene: Scene) {
  const b = scene.solid;
  const r = scene.random;
  const slab: Style = { ...CONCRETE, colour: '#8f8b82' };
  b.face([WEST, ROOF, INNER], [EAST - WEST, 0, 0], [0, 0, NORTH - INNER], slab);
  b.face([NOTCH, ROOF, UPPER_SOUTH], [EAST - NOTCH, 0, 0], [0, 0, INNER - UPPER_SOUTH], slab);
  const rail = (x0: number, z0: number, x1: number, z1: number) => parapet(scene, x0, z0, x1, z1, ROOF, 0.7, CREAM);
  rail(NOTCH, UPPER_SOUTH - 0.18, EAST, UPPER_SOUTH);
  rail(EAST - 0.18, NORTH, EAST, UPPER_SOUTH - 0.18);
  rail(NOTCH, INNER - 0.18, NOTCH + 0.18, UPPER_SOUTH - 0.18);
  rail(WEST, INNER - 0.18, NOTCH, INNER);
  rail(WEST, NORTH, WEST + 0.18, INNER - 0.18);
  rail(WEST + 0.18, NORTH, EAST - 0.18, NORTH + 0.18);

  // Corner x and z, top, width and depth.
  const columns = [
    [2.42, 1.72, 9.45, 0.46, 0.36],
    [6.02, 1.72, 9.42, 0.46, 0.36],
    [2.6, -2.3, 9.9, 0.42, 0.38],
    [-3.55, -1.9, 9.35, 0.55, 0.36],
    [-6.95, -1.9, 9.72, 0.55, 0.36],
    [-4.76, -3.7, 9.35, 0.5, 0.36],
    [-5.55, -7.98, 9.7, 0.46, 0.36],
    [-3.2, -7.98, 10.4, 0.36, 0.36],
    [2.05, -7.98, 10.2, 0.36, 0.36],
    [6.72, -7.98, 9.9, 0.46, 0.36],
    [6.72, -2.9, 9.6, 0.46, 0.36],
  ];
  for (const [x, z, top, w, d] of columns) {
    b.box(x, ROOF, z, x + w, top, z + d, CONCRETE, 'y-');
    const underPanels = z > -0.5 && x > 0;
    for (const dx of [0.07, w - 0.07])
      for (const dz of [0.07, d - 0.07]) {
        const lean = r.between(-0.05, 0.05);
        const tall = underPanels ? 0.12 : r.between(0.35, 0.62);
        b.bar([x + dx, top - 0.02, z + dz], [x + dx + lean, top + tall, z + dz + lean * 0.5], 0.016, {
          ...IRON,
          colour: '#4a3a32',
        });
      }
  }
}

function lampsInside(scene: Scene) {
  const b = scene.solid;
  const pendant = (at: Vec, group: number, power: number, glow: number) => {
    b.turned(
      [at[0], at[1] - 0.13, at[2]],
      [
        [0.001, 0],
        [0.1, 0.04],
        [0.14, 0.13],
        [0.1, 0.22],
        [0.03, 0.27],
      ],
      14,
      { colour: '#fff0d6', material: MATERIAL.lamp, extra: group, light: LIGHT.one },
    );
    b.bar([at[0], at[1] + 0.12, at[2]], [at[0], at[1] + 0.9, at[2]], 0.012, IRON);
    scene.light(group, at, power, 0.17, glow);
  };
  pendant([-2.9, 4.6, 1.2], GROUP.living, 26, 1.1);
  pendant([-6.1, 4.6, 1.2], GROUP.living, 20, 1.1);
  pendant([4.3, 5.3, -0.6], GROUP.upstairs, 26, 1);
  pendant([4.6, 5.3, -5.4], GROUP.upstairs, 16, 1);
  pendant([-4.2, 2.35, 8.7], GROUP.ground, 22, 0.9);
  pendant([4.3, 2.35, 8.9], GROUP.ground, 22, 0.9);
  pendant([5, 2.35, 2.4], GROUP.ground, 16, 0.9);
}
