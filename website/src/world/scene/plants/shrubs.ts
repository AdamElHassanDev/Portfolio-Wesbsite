import { LIGHT, type Style } from '../../builder.ts';
import { TAU, add, noise2, norm, random, type Random, type Vec } from '../../math.ts';
import { ground } from '../terrain.ts';
import { BARK, MATERIAL } from '../materials.ts';
import { SPRITE, type Scene } from '../scene.ts';
import { bending } from '../wind.ts';
import { across, between, clump, leaf, tint, tones, type Tones } from './foliage.ts';
import type { Tree } from './pine.ts';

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
  const { at, radius, high, count, sprite = SPRITE.broad, size = 0.1 } = s;
  clump(scene, r, {
    centre: add(at, [0, high * 0.42, 0]),
    radius: radius * 0.82,
    high: high * 0.5,
    count,
    twig: { sprite, wide: size * 0.92, tall: size, sway: 0.25 },
    tones: tint(s.tones, r.between(-0.05, 0.05), r.between(0.92, 1.08)),
    crown: add(at, [0, -radius * 0.4, 0]),
    rise: 0.3,
    from: -0.55,
    wild: 2.4,
  });
}

/** Orange and lemon trees: a short stem, a dense round crown of shining leaves, and fruit. */
export const citrus = bending(growCitrus, 0.05, 1.2);

function growCitrus(scene: Scene, { x, z, tall, fruit, seed }: Tree & { fruit: string }) {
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
        [0, -k],
        [k * 0.8, -k * 0.6],
        [k, 0],
        [k * 0.8, k * 0.6],
        [0, k],
      ],
      7,
      { colour: fruit, material: MATERIAL.plain, light: LIGHT.one, chart },
    );
  }
}

/**
 * A bougainvillea on a wall that faces south. It climbs at one end, then runs along the parapet to the right,
 * thinner and thinner, and hangs over its edge. `reach` is how far it goes to the right.
 */
export function bougainvillea(scene: Scene, foot: Vec, tall: number, reach: number, seed: number) {
  const b = scene.solid;
  const r = random(seed);
  const bark: Style = { ...BARK, probe: [0, 0, 0.3] };
  const trunk = [
    foot,
    add(foot, [0.12, tall * 0.35, 0.02]),
    add(foot, [-0.05, tall * 0.7, 0]),
    add(foot, [0.2, tall * 0.9, 0.05]),
  ];
  b.limb(trunk, [0.05, 0.04, 0.032, 0.022], bark, 6);
  for (const [up, along] of [
    [0.96, 0.8],
    [0.86, 0.55],
  ])
    b.limb(
      [trunk[2], add(foot, [0.5, tall * up, 0.06]), add(foot, [reach * along, tall * (up + 0.02), 0.06])],
      [0.026, 0.018, 0.008],
      bark,
      5,
    );

  const green = tones('#3a4630', '#7f8b5a');
  const petals = tones('#5c3c46', '#a0737c');
  const cells = 6;
  const charts = Array.from({ length: cells }, (_, i) =>
    b.single(add(foot, [(i / (cells - 1)) * reach, tall * 0.88, 0.5])),
  );
  for (let i = 0; i < 800; i++) {
    // Few leaves on the stem, most of them in the long cushion above.
    const climbs = i < 160;
    const s = climbs ? 0 : r() ** 1.5;
    const swell = 1 - 0.75 * s;
    const falls = r() ** 2.4 * (0.5 + 0.7 * noise2(s * 9 + seed, 3)) * swell;
    const up = climbs ? r.between(0.12, 0.9) : 0.99 + r.between(-0.05, 0.05) * swell - falls * 0.34;
    const thick = climbs ? r() * 0.14 : r() * 0.3 * swell;
    const over = !climbs && up > 0.97 ? -r() * 0.3 : 0;
    const wide = climbs ? r.between(-0.2, 0.3) * (0.6 + up) : s * reach + r.between(-0.35, 0.12);
    const flower = r() < (climbs ? 0.2 : 0.72);
    const grow = norm([r.between(-0.5, 0.5), r.between(-0.7, 0.45), 0.5 + r() * 0.5]);
    const size = flower ? 0.092 : 0.1;
    leaf(
      scene,
      { sprite: flower ? SPRITE.blossom : SPRITE.broad, wide: size, tall: size, sway: 0.3 },
      {
        at: add(foot, [wide, up * tall, thick + over]),
        grow: flower ? across(grow, r() * TAU) : grow,
        side: across(grow, r() * TAU),
        normal: norm([r.between(-0.3, 0.3), 0.35 + (over ? 0.6 : 0), 1]),
        colour: between(flower ? petals : green, 0.15 + thick * 2 + r() * 0.4, r.between(0.92, 1.08)),
        chart: charts[Math.round(s * (cells - 1))],
        size: r.between(0.8, 1.2),
      },
    );
  }
}
