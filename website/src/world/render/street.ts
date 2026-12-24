// What stands around the apartment block: shops and a street at its foot, cars, trees, small houses and the hill behind.
import { mix, noise2, random, smooth, type Random, type Vec } from '../math.ts';
import { ground, isRoad } from '../scene/land.ts';
import { HOMES } from '../scene/neighbours.ts';
import type { Shapes } from './shapes.ts';
import { CELL, CONCRETE, FLATS, KIND, STEEL, TOWER } from './storey.ts';

/** Small pictures that always face the camera: leaves and the glow of lamps. */
export interface Cards {
  /** Middle and size. */
  at: Float32Array<ArrayBuffer>;
  /**
   * What it is, one number of its own, shade, and height for a width of 1.
   * 0: leaves and their turn. 1: glow of a street lamp. 2: a lamp far away. 3: lamp of a moving car (red if the shade is
   * negative) and the car's direction.
   */
  style: Float32Array<ArrayBuffer>;
  count: number;
}

/** Height of the street, seen from the floor of the first flats. */
const STREET = -4.2;
/** Two flats have one lamp in the street. */
const LAMPS = FLATS * CELL[0];
const SHOP = 2 * CELL[0];

const STONE = '#8d8371';

export function createStreet(s: Shapes, [width, height]: [number, number], [atX, atY, atZ]: Vec): Cards {
  const r = random(61);
  const [leaves, lights]: [number[], number[]] = [[], []];
  /** Height of the land with the terraces that carry the street, in the measures of the building. */
  const land = (x: number, z: number) => Math.max(ground(x + atX, z + atZ) - atY, terrace(x, z));
  const half = width / 2;
  const [left, right] = [-half - 22, half + 20];

  shops(s, half);
  const plain = (colour: string) => ({ kind: KIND.plain, colour });
  s.box([left, STREET, 0], [right, STREET + 0.15, 4.4], plain('#8b877f'), ['front', 'top']);
  s.quad([left, STREET, 13.6], [right - left, 0, 0], [0, 0, -9.2], plain('#4c4b49'));
  s.box([left, STREET - 3, 13.6], [right, STREET + 0.95, 13.95], plain(STONE), ['front', 'back', 'top']);
  terraces(s, left - 34, right + 30);
  s.quad([left, STREET, 13.6], [right - left, 0, 0], [0, 0, -40], plain('#5a5650'));

  for (let x = -half + LAMPS / 2; x < half; x += LAMPS) {
    s.box([x - 0.07, STREET, 13.1], [x + 0.07, STREET + 6.1, 13.24], plain(STEEL), ['front', 'left', 'right']);
    s.box([x - 0.04, STREET + 6, 11.5], [x + 0.04, STREET + 6.1, 13.2], plain(STEEL));
    s.box([x - 0.16, STREET + 5.92, 11.1], [x + 0.16, STREET + 6.05, 11.8], { kind: KIND.lamp, colour: '#ffd9a3' }, [
      'front',
      'left',
      'right',
      'bottom',
    ]);
    lights.push(x, STREET + 5.95, 11.6, 3, 1, 0, 0.9, 1);
  }

  // Parked cars on both sides of the street, with gaps.
  for (const z of [5.4, 11.4])
    for (let x = left + 5; x < right - 6; x += r.between(5.1, 6.4))
      if (r() < 0.62) car(s, r, x, z, r() < 0.5 ? 1 : -1, KIND.plain);
  // One in each direction is on its way. The shader moves them.
  for (const [way, z] of [
    [-1, 7.3],
    [1, 9.6],
  ]) {
    car(s, r, 0, z, way, KIND.moving + (way > 0 ? 8 : 0));
    for (const side of [-0.6, 0.6]) {
      lights.push(way * 2.25, STREET + 0.68, z + side, 1.1, 3, way, 1, 1);
      lights.push(way * -2.15, STREET + 0.8, z + side, 0.55, 3, way, -0.5, 1);
    }
  }

  /** Nothing grows on the roads and in the houses of the valley. */
  const open = (x: number, z: number) =>
    !HOMES.some((home) => Math.hypot(home.x - atX - x, home.z - atZ - z) < 12) &&
    ![-2.5, 2.5].some((d) => isRoad(x + atX + d, z + atZ) || isRoad(x + atX, z + atZ + d));
  const taken: [number, number][] = [];
  const free = (x: number, z: number, room: number) => {
    if (taken.some(([a, b]) => Math.hypot(a - x, b - z) < room)) return false;
    taken.push([x, z]);
    return true;
  };
  for (let i = 0; i < 170; i++) {
    const [x, z] = [r.between(left - 45, right + 30), r.between(15.5, 54)];
    const y = land(x, z);
    // Nothing may hide the lowest windows: a tree in front of them stays below the street lamps.
    const beside = Math.abs(x) > half + TOWER + 2;
    const room = (beside ? 9 : STREET + 4.5) - y + z * 0.12;
    if (room < 2.4 || !open(x, z) || !free(x, z, 4.4)) continue;
    const pick = r();
    if (pick < 0.42) pine(s, leaves, r, [x, y, z], Math.min(room, r.between(6, 10)));
    else if (pick < 0.62) cypress(leaves, r, [x, y, z], Math.min(room, r.between(6, 11)));
    else bush(leaves, r, [x, y, z], Math.min(room, r.between(3, 5)));
  }

  // Olive trees stand in rows on the meadow in front, between the houses of the valley.
  for (let z = 62; z < 126; z += 8.5)
    for (let x = -92; x < 52; x += 7.5) {
      const [u, v] = [x + r.between(-1.5, 1.5), z + r.between(-1.5, 1.5)];
      if (r() < 0.65 && open(u, v)) olive(leaves, r, [u, land(u, v), v], r.between(3, 4.4));
    }

  for (const [x, z, wide, deep, floors] of [
    [-half - 34, -6, 13, 10, 3],
    [-half - 52, 14, 11, 9, 2],
    [-half - 30, 34, 10, 9, 2],
    [-half - 72, -12, 12, 11, 3],
    [half + 32, -10, 12, 10, 3],
    [half + 48, 12, 11, 9, 2],
    [half + 66, -8, 13, 10, 4],
  ])
    house(s, [x, land(x, z) - 0.5, z], wide, deep, floors);

  hill(s, lights, r, height);
  // Eight numbers for each card: four for its place and four for its style.
  const cards = [...leaves, ...lights];
  const [at, style] = [new Float32Array(cards.length / 2), new Float32Array(cards.length / 2)];
  for (let i = 0; i < cards.length; i += 8)
    for (let k = 0; k < 4; k++) [at[i / 2 + k], style[i / 2 + k]] = [cards[i + k], cards[i + 4 + k]];
  return { at, style, count: cards.length / 8 };
}

const STEP = { wide: 3.8, high: 2.4 };
/** Where the edge of a terrace runs. The old walls are not straight. */
const edge = (x: number, k: number) => 13.95 + k * STEP.wide + (k ? (noise2(x * 0.035, k * 3.7) - 0.4) * 3.4 : 0);

/** The slope below the street is held by dry stone walls, as on every hill here. */
function terrace(x: number, z: number) {
  let k = 0;
  while (k < 12 && z > edge(x, k + 1)) k++;
  return STREET - 0.6 - (k + 1) * STEP.high;
}

function terraces(s: Shapes, from: number, to: number) {
  const step = 6;
  for (let x = from; x < to; x += step)
    for (let k = 0; k < 9; k++) {
      const [y, below] = [STREET - 0.6 - k * STEP.high, STREET - 0.6 - (k + 1) * STEP.high];
      const [a, b, c, d] = [edge(x, k), edge(x + step, k), edge(x + step, k + 1), edge(x, k + 1)];
      s.polygon(
        [
          [x, below, a],
          [x + step, below, b],
          [x + step, y, b],
          [x, y, a],
        ],
        { kind: KIND.plain, colour: STONE, extra: 0.5 },
      );
      s.polygon(
        [
          [x, below, d],
          [x + step, below, c],
          [x + step, below, b],
          [x, below, a],
        ],
        { kind: KIND.plain, colour: '#6a6a4c', extra: 0.5 },
      );
    }
}

function shops(s: Shapes, half: number) {
  const concrete = { kind: KIND.plain, colour: CONCRETE };
  s.quad([-half, STREET, 0.3], [2 * half, 0, 0], [0, -STREET, 0], { kind: KIND.shop, colour: '#8f8a80' });
  s.box([-half, -0.52, 0.3], [half, -0.22, 2.3], concrete, ['front', 'top', 'bottom']);
  for (let x = -half; x <= half + 0.1; x += SHOP)
    s.box([x - 0.24, STREET, 0.3], [x + 0.24, -0.5, 1.3], concrete, ['front', 'left', 'right']);
}

/** `way`: 1 looks to the east, -1 to the west. */
function car(s: Shapes, r: Random, x: number, z: number, way: number, kind: number) {
  const colour = r.pick(['#c9c7c2', '#8e9196', '#2c2f35', '#5b2b26', '#d8d6d0', '#4a5561', '#a49b8a']);
  const [long, tall] = [r.between(0.94, 1.08), r.between(0.95, 1.16)];
  const profile: [number, number][] = [
    [0, 0.3],
    [2.15, 0.32],
    [2.18, 0.78],
    [1.95, 0.9],
    [1.3, 1],
    [0.55, 1.42],
    [-0.95, 1.45],
    [-1.65, 1.02],
    [-2.05, 0.95],
    [-2.12, 0.34],
  ];
  const place = ([a, b]: [number, number]): [number, number] => [x + a * long * way, STREET + b * tall];
  const outline = profile.map(place);
  if (way < 0) outline.reverse();
  s.slab(outline, z - 0.85, z + 0.85, () => ({ kind, colour }));
  const windows = [
    [1.12, 1.02],
    [0.48, 1.35],
    [-0.9, 1.37],
    [-1.45, 1.04],
  ].map(([a, b]) => place([a, b]));
  if (way < 0) windows.reverse();
  s.polygon(
    windows.map(([a, b]) => [a, b, z + 0.87]),
    { kind, colour: '#12161b' },
  );
  for (const wheel of [-1.35, 1.35])
    s.polygon(
      Array.from({ length: 8 }, (_, i) => {
        const a = (i / 8) * Math.PI * 2;
        return [x + wheel * long + Math.cos(a) * 0.33, STREET + 0.33 + Math.sin(a) * 0.33, z + 0.88];
      }),
      { kind, colour: '#0c0c0d' },
    );
}

const leaf = (leaves: number[], r: Random, [x, y, z]: Vec, size: number, shade: number, tall = 1) =>
  leaves.push(x, y, z, size, 0, r() * 6, shade, tall);

/** An umbrella pine: a bare trunk and a flat, wide crown. */
function pine(s: Shapes, leaves: number[], r: Random, [x, y, z]: Vec, tall: number) {
  const reach = tall * r.between(0.36, 0.46);
  s.box([x - 0.16, y - 1, z - 0.16], [x + 0.16, y + tall * 0.8, z + 0.16], { kind: KIND.plain, colour: '#4d3a2c' }, [
    'front',
    'left',
    'right',
  ]);
  for (let i = 0; i < 16; i++) {
    const [a, d] = [r() * Math.PI * 2, Math.sqrt(r())];
    const up = tall * (0.93 - 0.2 * d * d - r() * 0.13);
    const at = [x + Math.cos(a) * d * reach, y + up, z + Math.sin(a) * d * reach];
    leaf(leaves, r, at, tall * r.between(0.13, 0.2), mix(0.55, 1, up / tall), 0.7);
  }
}

function cypress(leaves: number[], r: Random, [x, y, z]: Vec, tall: number) {
  for (let i = 0; i < 12; i++) {
    const k = i / 11;
    const wide = tall * 0.13 * Math.sin(Math.PI * (0.14 + 0.8 * k)) + 0.12;
    leaf(leaves, r, [x + r.between(-0.12, 0.12), y + tall * (0.06 + 0.9 * k), z], wide, 0.6 + 0.4 * k, 1.6);
  }
}

function bush(leaves: number[], r: Random, [x, y, z]: Vec, tall: number) {
  for (let i = 0; i < 11; i++) {
    const [a, b] = [r() * Math.PI * 2, r.between(-0.9, 1)];
    const d = Math.sqrt(1 - b * b) * tall * 0.4;
    const at = [x + Math.cos(a) * d, y + tall * (0.55 + 0.36 * b), z + Math.sin(a) * d];
    leaf(leaves, r, at, tall * r.between(0.2, 0.3), mix(0.5, 1, b * 0.5 + 0.5));
  }
}

/** A low, round crown with silvery leaves on top. The first card is the dark ground under it. */
function olive(leaves: number[], r: Random, [x, y, z]: Vec, tall: number) {
  leaf(leaves, r, [x, y + tall * 0.2, z], tall * 0.56, 0.35, 0.36);
  for (let i = 0; i < 8; i++) {
    const [a, up] = [(i / 8 + r() * 0.1) * Math.PI * 5, i / 7];
    const d = tall * 0.27 * (1 - up * up * 0.75);
    const at = [x + Math.cos(a) * d, y + tall * (0.36 + 0.42 * up), z + Math.sin(a) * d];
    leaf(leaves, r, at, tall * r.between(0.3, 0.36), mix(0.7, 1.7, up));
  }
}

/** A family house with a tiled or a flat roof. */
function house(s: Shapes, [x, y, z]: Vec, wide: number, deep: number, floors: number) {
  const top = y + floors * CELL[1] + 0.8;
  const [x0, x1, z0, z1] = [x - wide / 2, x + wide / 2, z - deep / 2, z + deep / 2];
  s.box([x0, y - 6, z0], [x1, top, z1], { kind: KIND.house, colour: '#b7aa95' }, ['front', 'left', 'right']);
  if (floors % 2) {
    s.box([x0 - 0.5, top, z0 - 0.5], [x1 + 0.5, top + 0.7, z1 + 0.5], { kind: KIND.plain, colour: CONCRETE });
    s.tube([x, top + 0.7, z], [x, top + 2.2, z], 0.6, 8, { kind: KIND.plain, colour: '#a9bac4' });
    return;
  }
  const tiles = { kind: KIND.plain, colour: '#7c3a28' };
  const [a, b, c, d] = [
    [x0 - 0.7, top, z1 + 0.7],
    [x1 + 0.7, top, z1 + 0.7],
    [x1 + 0.7, top, z0 - 0.7],
    [x0 - 0.7, top, z0 - 0.7],
  ];
  const [e, f] = [
    [x - wide * 0.16, top + 2.6, z],
    [x + wide * 0.16, top + 2.6, z],
  ];
  s.polygon([a, b, f, e], tiles);
  s.polygon([b, c, f], tiles);
  s.polygon([d, a, e], tiles);
}

/** The hill behind the block rises to the east. Its lamps are far away, so they are only points. */
function hill(s: Shapes, lights: number[], r: Random, height: number) {
  const [across, back] = [36, 9];
  const at = (u: number, v: number): Vec => {
    // In front it runs down below the land of the valley, so there is no gap between the two.
    if (v < 0) return [mix(-420, 460, u), -90, 150];
    const [x, z] = [mix(-420, 460, u), mix(-38, -420, v)];
    const rise = smooth(0, 1, v) * mix(6, height * 0.62, smooth(-160, 260, x));
    const roll = (noise2(x * 0.011 + 3, z * 0.012) - 0.5) * 26 * smooth(0, 0.5, v);
    return [x, mix(-24, -14, smooth(-60, 60, x)) + rise + roll, z];
  };
  for (let j = -1; j < back; j++)
    for (let i = 0; i < across; i++) {
      const corners = [at(i / across, j / back), at((i + 1) / across, j / back)];
      corners.push(at((i + 1) / across, (j + 1) / back), at(i / across, (j + 1) / back));
      s.polygon(corners, { kind: KIND.plain, colour: '#4b4d3a' }, Array<Vec>(4).fill([0, 1, 0]));
    }
  for (let i = 0; i < 110; i++) {
    const p = at(r(), 0.25 + 0.72 * r());
    lights.push(p[0], p[1] + 3, p[2], 0.5, 2, 0, r.between(0.25, 0.9), 1);
  }
}
