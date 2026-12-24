import { LIGHT } from '../../builder.ts';
import { TAU, add, mix, norm, random, type Random, type Vec } from '../../math.ts';
import { ground } from '../land.ts';
import { BARK, MATERIAL } from '../materials.ts';
import { SPRITE, type Scene } from '../scene.ts';
import { across, between, clump, leaf, tint, tones, type Tones } from './foliage.ts';

export const GREENS = {
  laurel: tones('#2f3c26', '#74824f'),
  rosemary: tones('#424c3e', '#8b957a'),
  geranium: tones('#36442b', '#839158'),
};

interface Shrub {
  at: Vec;
  radius: number;
  high: number;
  count: number;
  tones: Tones;
  sprite?: number;
  /** Half of the height of one twig. */
  size?: number;
}

/** A low round shrub that stands on the ground, or the plant in a pot. */
export function shrub(scene: Scene, r: Random, s: Shrub) {
  const { at, radius, high, count, sprite = SPRITE.broad, size = 0.12 } = s;
  clump(scene, r, {
    centre: add(at, [0, high * 0.42, 0]),
    radius: radius * 0.82,
    high: high * 0.5,
    count,
    twig: { sprite, wide: size * 0.92, tall: size, sway: 0.25 },
    tones: tint(s.tones, r.between(-0.05, 0.05), r.between(0.92, 1.08)),
    crown: add(at, [0, -radius * 0.4, 0]),
    rise: 0.5,
    from: -0.55,
  });
}

/** Orange and lemon trees: a short stem, a dense round crown of shining leaves, and fruit. */
export function citrus(scene: Scene, [x, z, tall]: number[], fruit: string, seed: number) {
  const b = scene.solid;
  const r = random(seed);
  const base = ground(x, z);
  const radius = tall * 0.37;
  const crown: Vec = [x + r.between(-0.1, 0.1), base + tall - radius * 0.95, z + r.between(-0.1, 0.1)];
  b.limb(
    [[x, base - 0.1, z], [x + 0.05, base + tall * 0.2, z], crown],
    [0.075, 0.055, 0.03],
    { ...BARK, colour: '#6f665a', probe: [0.4, 0, 0.4] },
    7,
  );
  const colours = tint(tones('#22301b', '#6d7f42'), r.between(-0.04, 0.04), r.between(0.95, 1.05));
  for (let i = 0; i < 6; i++) {
    const a = (i / 5) * TAU + seed;
    const out = i < 5 ? radius * 0.42 : 0;
    clump(scene, r, {
      centre: add(crown, [
        Math.cos(a) * out,
        i < 5 ? r.between(-0.22, 0.12) * radius : radius * 0.4,
        Math.sin(a) * out,
      ]),
      radius: radius * 0.6,
      high: radius * 0.55,
      count: 64,
      twig: { sprite: SPRITE.broad, wide: 0.13, tall: 0.13, sway: 0.25 },
      tones: colours,
      crown,
      rise: 0.1,
      shade: i < 5 ? -0.05 : 0.1,
    });
  }
  const chart = b.single(add(crown, [0, -radius * 0.4, radius * 1.1]));
  for (let i = 0; i < 15; i++) {
    const a = i * 2.39996 + seed;
    const sine = r.between(-0.75, 0.45);
    const level = Math.sqrt(1 - sine * sine) * radius * 0.86;
    const at = add(crown, [Math.cos(a) * level, sine * radius * 0.6, Math.sin(a) * level]);
    const k = r.between(0.038, 0.048);
    b.turned(
      at,
      [
        [0, k],
        [k * 0.8, k * 0.6],
        [k, 0],
        [k * 0.8, -k * 0.6],
        [0, -k],
      ],
      7,
      { colour: fruit, material: MATERIAL.plain, light: LIGHT.one, chart },
    );
  }
}

/** A bougainvillea that climbs a wall facing south and hangs over the top of it. */
export function bougainvillea(scene: Scene, foot: Vec, tall: number, wide: number, seed: number) {
  const b = scene.solid;
  const r = random(seed);
  const chart = b.single(add(foot, [0, tall * 0.4, 0.5]));
  const stems = [-0.35, 0.05, 0.4].map((k) => [
    foot,
    add(foot, [k * wide * 0.3, tall * 0.3, -0.03]),
    add(foot, [k * wide * 0.8, tall * 0.62, 0]),
    add(foot, [k * wide, tall * 0.93, -0.02]),
  ]);
  for (const points of stems) b.limb(points, [0.035, 0.028, 0.02, 0.01], { ...BARK, chart }, 5);

  const green = tones('#37442a', '#7d8a55');
  const petals = tones('#733c48', '#b3727c');
  const charts = Array.from({ length: 5 }, (_, i) => b.single(add(foot, [0, tall * (0.2 + i * 0.2), 0.45])));
  for (let i = 0; i < 420; i++) {
    const t = Math.min(1, r() ** 0.62);
    // Narrow at the foot, spread out below the edge of the terrace.
    const half = wide * mix(0.12, 0.62, t ** 1.4);
    const x = (r() + r() - 1) * half;
    const thick = mix(0.1, 0.3, t) * r();
    const at = add(foot, [x, t * tall + r.between(-0.1, 0.14), thick + (t > 0.94 ? -r() * 0.24 : 0)]);
    const flower = r() < mix(0.25, 0.8, t);
    const grow = norm([x * 0.4 + r() - 0.5, r.between(-0.5, 0.6), 0.55 + r() * 0.5]);
    const size = flower ? 0.13 : 0.12;
    leaf(
      scene,
      { sprite: flower ? SPRITE.blossom : SPRITE.broad, wide: size, tall: size, sway: 0.3 },
      {
        at,
        grow: flower ? across(grow, r() * TAU) : grow,
        side: across(grow, r() * TAU),
        normal: norm([x * 0.5, 0.35, 1]),
        colour: between(flower ? petals : green, 0.2 + thick * 2 + r() * 0.35, r.between(0.92, 1.08)),
        chart: charts[Math.min(4, Math.floor(t * 5))],
        size: r.between(0.8, 1.2),
      },
    );
  }
}
