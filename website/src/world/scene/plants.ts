import { TAU, add, clamp, cross, mix, mul, noise2, norm, random, sub, type Vec } from '../math.ts';
import { BARK, MATERIAL } from './materials.ts';
import { PLOT } from './plan.ts';
import { ground, isRoad } from './land.ts';
import { HOMES } from './neighbours.ts';
import { SPRITE, type Scene } from './scene.ts';

interface Puff {
  radius: number;
  count: number;
  size: number;
  colour: string;
  sprite: number;
  sway: number;
  /** Leaves point away from here, so light wraps softly around the whole crown. */
  crown: Vec;
  flatten?: number;
}

const near = (x: number, z: number) => Math.hypot(x, z) < 21;
const shade = (colour: string, k: number) =>
  [1, 3, 5].map((i) => clamp(parseInt(colour.slice(i, i + 2), 16) * k, 0, 255));

/** A loose ball of leaf cards. */
function puff(scene: Scene, centre: Vec, { radius, count, size, colour, sprite, sway, crown, flatten = 1 }: Puff) {
  const r = scene.random;
  const any = (): Vec => [r() - 0.5, r() - 0.5, r() - 0.5];
  const chart = scene.solid.single(add(centre, [0, radius * 0.3, 0]));
  for (let i = 0; i < count; i++) {
    const d = norm(any());
    const k = r() ** 0.4;
    const at = add(centre, [d[0] * radius * k, d[1] * radius * k * flatten, d[2] * radius * k]);
    const outward = norm(add(mul(d, 0.6), norm(sub(at, crown))));
    const face = norm(add(outward, any()));
    const side = norm(cross(face, norm(any())));
    const s = size * r.between(0.75, 1.2);
    const normal = norm(add(outward, [0, 0.25, 0]));
    const tone = shade(colour, r.between(0.93, 1.07) * mix(0.8, 1.05, k));
    scene.cards.push({
      at,
      right: mul(side, s),
      up: mul(cross(face, side), s),
      normal,
      colour: tone,
      sprite,
      chart,
      sway,
    });
  }
}

export function bush(scene: Scene, centre: Vec, radius: number, colour: string, count: number) {
  puff(scene, centre, {
    radius,
    count,
    size: radius * 0.5,
    colour,
    sprite: SPRITE.leaves,
    sway: 0.3,
    crown: add(centre, [0, -radius, 0]),
  });
}

/** An umbrella pine: a bare leaning trunk under a flat crown. */
function pine(scene: Scene, x: number, z: number, tall: number, spread: number, seed: number, fine = false) {
  const b = scene.solid;
  const r = random(seed);
  const base = ground(x, z);
  const top: Vec = [x + r.between(-0.9, 0.9), base + tall, z + r.between(-0.9, 0.9)];
  const trunk = Array.from({ length: 7 }, (_, i): Vec => {
    const t = i / 6;
    return [mix(x, top[0], t * t), base - 0.4 + t * tall * 0.84, mix(z, top[2], t * t)];
  });
  b.tube(trunk, 0.22 + tall * 0.008, { ...BARK, probe: [0.6, 0, 0.6] }, 8);
  const crown = add(top, [0, -spread * 0.55, 0]);
  const clumps = Math.round(spread * 9);
  for (let i = 0; i < clumps; i++) {
    const a = i * 2.39996 + r() * 0.4;
    const k = Math.sqrt((i + 0.5) / clumps);
    const c: Vec = [
      top[0] + Math.cos(a) * spread * k,
      top[1] - spread * 0.31 * k * k + r.between(-0.25, 0.25),
      top[2] + Math.sin(a) * spread * k,
    ];
    if (i % 5 === 0)
      b.tube([trunk[5], add(mul(trunk[5], 0.4), mul(c, 0.6)), c], 0.06, { ...BARK, probe: [0, -0.4, 0] });
    const colour = r.pick(['#55633f', '#4c5b3a', '#616f49']);
    puff(scene, c, {
      radius: spread * 0.2,
      count: fine ? 40 : 11,
      size: spread * (fine ? 0.07 : 0.14),
      colour,
      sprite: SPRITE.needles,
      sway: 0.5,
      crown,
      flatten: 0.55,
    });
  }
}

function olive(scene: Scene, x: number, z: number, size: number, seed: number) {
  const b = scene.solid;
  const r = random(seed);
  const base = ground(x, z);
  const bark = { ...BARK, colour: '#7a6f62' };
  const fork: Vec = [x + r.between(-0.2, 0.2), base + size * 0.42, z + r.between(-0.2, 0.2)];
  b.tube(
    [[x, base - 0.2, z], [x + 0.1, base + size * 0.2, z - 0.06], fork],
    0.072 * size,
    { ...bark, probe: [0.4, 0, 0.4] },
    7,
  );
  const close = near(x, z);
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4 + r();
    const reach = r.between(0.2, 0.62) * size * 0.72;
    const c = add(fork, [Math.cos(a) * reach, r.between(0.12, 0.62) * size, Math.sin(a) * reach]);
    if (i % 3 === 0) b.tube([fork, c], 0.045 * size, { ...bark, probe: [0.2, -0.2, 0.2] });
    const colour = r.pick(['#76805f', '#6b7557', '#838d6e']);
    puff(scene, c, {
      radius: size * 0.3,
      count: close ? 42 : 13,
      size: size * (close ? 0.085 : 0.16),
      colour,
      sprite: SPRITE.leaves,
      sway: 0.7,
      crown: fork,
      flatten: 0.8,
    });
  }
}

function cypress(scene: Scene, x: number, z: number, tall: number, seed: number) {
  const r = random(seed);
  const base = ground(x, z);
  const w = tall * 0.085;
  const core: [number, number][] = [
    [0.06, 0],
    [0.09, 0.5],
    [w * 0.8, 0.8],
    [w, tall * 0.25],
    [w * 0.86, tall * 0.5],
    [w * 0.55, tall * 0.78],
    [0.05, tall],
  ];
  scene.solid.turned([x, base, z], core, 9, { colour: '#39442b', material: MATERIAL.ground }, [6, 5]);
  const close = near(x, z);
  for (let i = 0; i < 15; i++) {
    const t = i / 14;
    const y = base + 0.4 + t * tall;
    const radius = tall * 0.092 * Math.sin(Math.PI * Math.min(1, 0.22 + t * 0.8)) + 0.06;
    const colour = r.pick(['#56633f', '#606c45', '#4c5a3c']);
    const centre: Vec = [x + r.between(-0.06, 0.06), y, z + r.between(-0.06, 0.06)];
    puff(scene, centre, {
      radius: radius + 0.1,
      count: close ? 60 : 12,
      size: (radius * 0.62 + 0.22) * (close ? 0.36 : 0.9),
      colour,
      sprite: SPRITE.scales,
      sway: 0.4,
      crown: [x, y - 0.6, z],
      flatten: 1.3,
    });
  }
}

export function plants(scene: Scene) {
  pine(scene, -15.5, -14.5, 11, 5.2, 1, true);
  pine(scene, -24, -7, 9.5, 4.4, 2, true);
  pine(scene, 16.4, -20, 12.6, 5.4, 3, true);
  pine(scene, 23, -29, 12, 5, 4, true);
  const cypresses = [
    [9.8, -11.2, 6.2],
    [11.2, -10.4, 7.4],
    [12.4, -9.4, 5.6],
    [-25, -31, 8],
    [-23.6, -30, 7],
    [28, -33, 8],
  ];
  cypresses.forEach(([x, z, tall], i) => cypress(scene, x, z, tall, i + 1));

  const r = random(21);
  const olives = [
    [-13.4, 13.6, 3.1],
    [10.9, 12.4, 2.5],
    [10.7, 1.6, 2.2],
    [-13.2, -10.6, 2.8],
    [-4.6, 15.8, 2],
    [9.4, -21, 3],
    [4.2, -27, 3.4],
    [-6.5, -23, 3.2],
    [12, -34, 3.6],
    [1, -39, 3.4],
    [22.5, -14, 3.4],
    [25.5, -20.5, 3.2],
    [22, -5.5, 3],
  ];
  for (const [x, z, size] of olives) olive(scene, x, z, size, Math.floor(r() * 1e6));

  // The slopes below: olives, some cypresses and pines, never on the road or inside a house.
  for (let i = 0; i < 62; i++) {
    const a = r() * Math.PI * 1.25 + Math.PI * 0.6;
    const d = r.between(24, 130);
    const [x, z] = [Math.cos(a) * d - 6, -Math.sin(a) * d * 0.9 - 6];
    const besidePlot = x > PLOT.x0 - 2 && x < PLOT.x1 + 8 && z > PLOT.z0 - 2 && z < PLOT.z1 + 8;
    if ((x > -4 && z > 12) || besidePlot || isRoad(x, z) || HOMES.some((h) => Math.hypot(h.x - x, h.z - z) < 10))
      continue;
    const kind = r();
    if (kind > 0.82) cypress(scene, x, z, r.between(5, 8), i);
    else if (kind > 0.73) pine(scene, x, z, r.between(8, 12), r.between(3, 4.4), i);
    else olive(scene, x, z, r.between(2.6, 4), i);
  }
  const greens = ['#66714e', '#727c58', '#5a6647'];
  for (let i = 0; i < 22; i++)
    bush(scene, [r.between(-14.4, -10.4), 0.3, r.between(-11, 17)], r.between(0.3, 0.6), r.pick(greens), 24);
  for (let i = 0; i < 14; i++)
    bush(scene, [r.between(9.6, 12.4), 0.3, r.between(-8, 16)], r.between(0.28, 0.5), r.pick(greens), 24);
  grass(scene);
}

/** Dry grass, thick near the house. */
function grass(scene: Scene) {
  const r = random(33);
  const charts = new Map<string, number>();
  for (let i = 0; i < 7600; i++) {
    const a = r() * TAU;
    const d = 10 + r() ** 1.5 * 46;
    const [x, z] = [Math.cos(a) * d, Math.sin(a) * d - 2];
    const paved = x > -9.8 && x < 9.4 && z > -9.4 && z < 14.8;
    const wall = Math.abs(x - PLOT.x1) < 0.9 || Math.abs(z - PLOT.z1) < 0.9;
    if (paved || wall || isRoad(x, z)) continue;
    const y = ground(x, z);
    const dry = noise2(x * 0.05, z * 0.05);
    const s = r.between(0.12, 0.3);
    const turn = r() * TAU;
    const k = r.between(0.86, 1.08);
    const colour = [mix(116, 146, dry) * k, mix(116, 140, dry) * k, mix(84, 104, dry) * k];
    const key = `${Math.round(x / 2.5)},${Math.round(z / 2.5)}`;
    const chart = charts.get(key) ?? scene.solid.single([x, y + 0.25, z], [0, 1, 0]);
    charts.set(key, chart);
    scene.cards.push({
      at: [x, y + s * 0.55, z],
      right: [Math.cos(turn) * s, 0, Math.sin(turn) * s],
      up: [0, s * 0.8, 0],
      normal: [0, 1, 0],
      colour,
      sprite: SPRITE.grass,
      chart,
      sway: 0.25,
    });
  }
}
