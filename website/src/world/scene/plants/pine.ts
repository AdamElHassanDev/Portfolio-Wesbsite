import { TAU, add, lerp, mix, random, sub, len, type Vec } from '../../math.ts';
import { ground } from '../terrain.ts';
import { BARK } from '../materials.ts';
import { SPRITE, type Scene } from '../scene.ts';
import { bending } from '../wind.ts';
import { clump, tint, tones, type Twig } from './foliage.ts';

export interface Tree {
  x: number;
  z: number;
  tall: number;
  seed: number;
  /** Close to the house: more and smaller twigs. */
  fine?: boolean;
}

const NEEDLES = tones('#27331f', '#6c7850');

/** An umbrella pine: a bare trunk, limbs that open like a hand, and flat cushions of needles on top of them. */
export const pine = bending(grow, 0.062, 1.7);

function grow(scene: Scene, { x, z, tall, spread, seed, fine = false }: Tree & { spread: number }) {
  const b = scene.solid;
  const r = random(seed);
  const base = ground(x, z) - 0.3;
  const [leanX, leanZ, phase] = [r.between(-0.9, 0.9), r.between(-0.9, 0.9), r() * TAU];
  /** The trunk at a share of the height. */
  const stem = (t: number): Vec => [
    x + leanX * t ** 1.6 + Math.sin(t * 5 + phase) * 0.14,
    base + t * (tall + 0.3),
    z + leanZ * t ** 1.6 + Math.cos(t * 4 + phase) * 0.12,
  ];
  const top = stem(1);
  /** The crown is a wide, low dome, a little longer to one side. */
  const dome = (angle: number, k: number, lower = 0): Vec => {
    const reach = spread * k * (1 + 0.12 * Math.cos(2 * angle + phase) + 0.07 * Math.cos(3 * angle));
    return [
      top[0] + Math.cos(angle) * reach,
      top[1] - spread * (0.08 + 0.34 * k ** 2.3 + lower),
      top[2] + Math.sin(angle) * reach,
    ];
  };

  const thick = 0.13 + tall * 0.014;
  /** The foot, in metres above its lowest point, spreads towards the soil. The rest is given in shares of the height. */
  const foot = (fine ? [0, 0.32, 0.6, 1.1] : [0, 0.5]).map((y) => y / (tall + 0.3));
  const heights = [...foot, ...(fine ? [0.2, 0.4, 0.6, 0.78, 0.92] : [0.35, 0.7, 0.92])];
  // The trunk ends in a point, because from above one looks between the needles.
  b.limb(
    [...heights, 0.95].map(stem),
    [...heights.map((t) => thick * (mix(1.1, 0.34, t ** 1.4) + 0.75 * Math.exp((-t * (tall + 0.3)) / 0.35))), 0],
    { ...BARK, probe: [0.6, 0, 0.6] },
    fine ? 9 : 6,
  );

  const hands = fine ? 7 : 4;
  const limbs = Array.from({ length: hands }, (_, i) => {
    const angle = (i / hands) * TAU + phase + r.between(-0.3, 0.3);
    const from = stem(mix(0.54, 0.76, ((i * 3) % hands) / hands));
    const to = dome(angle, r.between(0.5, 0.66), 0.15);
    const bend: Vec = [mix(from[0], to[0], 0.55), mix(from[1], to[1], 0.4), mix(from[2], to[2], 0.55)];
    const points = [0, 0.33, 0.66, 1].map((t) => lerp(lerp(from, bend, t), lerp(bend, to, t), t));
    const chart = b.single(add(points[2], [0, -0.35, 0]));
    b.limb(
      points,
      [0.5, 0.36, 0.26, 0.16].map((k) => thick * k),
      { ...BARK, chart },
      fine ? 6 : 4,
    );
    return { points, chart };
  });

  const size = spread / 5.2;
  const twig = (sprite: number): Twig => ({
    sprite,
    wide: fine ? 0.3 * size : spread * 0.12,
    tall: fine ? 0.3 * size : spread * 0.11,
    sway: 0.5,
  });
  const colours = tint(NEEDLES, r.between(-0.05, 0.07), r.between(0.92, 1.08));
  const cushion = (at: Vec, radius: number) => {
    clump(scene, r, {
      centre: at,
      radius,
      high: radius * r.between(0.34, 0.44),
      count: fine ? 58 : 15,
      twig: twig(SPRITE.needles),
      tones: colours,
      crown: add(top, [0, -spread * 0.6, 0]),
      rise: 0.55,
      from: -0.35,
      lid: { twig: twig(SPRITE.star), share: 0.4 },
      shade: r.between(-0.1, 0.1),
    });
    // A branch from the nearest limb carries every cushion.
    const nodes = limbs.flatMap(({ points, chart }) => points.slice(1).map((point) => ({ point, chart })));
    const near = nodes.reduce((a, c) => (len(sub(c.point, at)) < len(sub(a.point, at)) ? c : a));
    const end = add(at, [0, -radius * 0.2, 0]);
    const bend: Vec = [
      mix(near.point[0], end[0], 0.6),
      mix(near.point[1], end[1], 0.35),
      mix(near.point[2], end[2], 0.6),
    ];
    if (fine) b.limb([near.point, bend, end], [0.055, 0.04, 0.02], { ...BARK, chart: near.chart }, 4);
  };

  const upper = fine ? 21 : 11;
  for (let i = 0; i < upper; i++)
    cushion(dome(i * 2.39996 + r() * 0.5, 0.88 * Math.sqrt((i + 0.35) / upper)), spread * r.between(0.21, 0.31));
  const lower = fine ? 7 : 3;
  for (let i = 0; i < lower; i++)
    cushion(dome((i / lower) * TAU + r(), r.between(0.55, 0.9), r.between(0.14, 0.26)), spread * r.between(0.17, 0.24));
}
