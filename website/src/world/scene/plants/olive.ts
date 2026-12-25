import type { Style, Surface } from '../../builder.ts';
import { TAU, add, mix, norm, random, smooth, type Vec } from '../../math.ts';
import { ground } from '../terrain.ts';
import { BARK } from '../materials.ts';
import { SPRITE, type Scene } from '../scene.ts';
import { bending } from '../wind.ts';
import { clump, tint, tones } from './foliage.ts';
import type { Tree } from './pine.ts';

const LEAVES = tones('#3f4a38', '#979f83');
const GREY_BARK: Style = { ...BARK, colour: '#857c6f' };

/** An old olive tree: a short trunk, hollow and turned around itself, under a light crown of silver twigs. */
export const olive = bending(grow, 0.085, 1.2);

function grow(scene: Scene, { x, z, tall: size, seed, fine = false }: Tree) {
  const b = scene.solid;
  const r = random(seed);
  const base = ground(x, z) - 0.15;
  const [phase, twist, leanX, leanZ] = [r() * TAU, r.pick([-1, 1]) * r.between(1.6, 2.6), r() - 0.5, r() - 0.5];
  const high = size * r.between(0.3, 0.38);
  const middle = (t: number): Vec => [
    x + (leanX * t * t + Math.sin(t * 3 + phase) * 0.12) * size * 0.3,
    base + t * high,
    z + (leanZ * t * t + Math.cos(t * 3 + phase) * 0.12) * size * 0.3,
  ];
  const fork = middle(1);

  const trunk: Surface = (u, v) => {
    const a = -u * TAU;
    const turn = 2 * a + v * twist + phase;
    const wide = size * 0.082 * (mix(1.7, 1, smooth(0, 0.4, v)) + 0.3 * smooth(0.65, 1, v));
    const reach = wide * (1 + 0.2 * Math.cos(turn) + 0.11 * Math.cos(2.5 * turn + 1));
    const groove = 0.4 * Math.sin(turn) + 0.5 * Math.sin(2.5 * turn + 1);
    const [c, s] = [Math.cos(a), Math.sin(a)];
    return [add(middle(v), [c * reach, 0, s * reach]), norm([c - s * groove, 0.1, s + c * groove])];
  };
  b.surface(fine ? 14 : 7, fine ? 8 : 4, trunk, GREY_BARK, [4, 4]);

  const reach = size * 0.46;
  const limbs = fine ? 4 : 3;
  for (let i = 0; i < limbs; i++) {
    const a = (i / limbs) * TAU + phase + r.between(-0.4, 0.4);
    const step = (out: number, up: number, side: number): Vec =>
      add(fork, [
        (Math.cos(a) * out - Math.sin(a) * side) * size,
        up * size,
        (Math.sin(a) * out + Math.cos(a) * side) * size,
      ]);
    const kink = r.between(-0.07, 0.07);
    const chart = b.single(step(0.2, 0.1, 0));
    const points = [step(0, -0.06, 0), step(0.1, 0.08, kink), step(0.17, 0.24, -kink), step(0.33, 0.4, kink)];
    b.limb(
      points,
      [0.07, 0.05, 0.034, 0.014].map((k) => k * size),
      { ...GREY_BARK, chart },
      fine ? 6 : 4,
    );
    if (fine)
      for (const side of [-0.2, 0.22])
        b.limb(
          [points[1], step(0.22, 0.14, side * 0.6), step(0.36, 0.26, side)],
          [0.034, 0.022, 0.008].map((k) => k * size),
          { ...GREY_BARK, chart },
          4,
        );
  }

  const colours = tint(LEAVES, r.between(-0.03, 0.06), r.between(0.92, 1.08));
  const crown = add(fork, [0, size * 0.2, 0]);
  const lobes = fine ? 12 : 9;
  // Nobody comes close to the trees further down: they have fewer and larger twigs.
  const [count, wide] = fine ? [52, 0.17] : Math.hypot(x, z) < 58 ? [30, size * 0.058] : [14, size * 0.078];
  for (let i = 0; i < lobes; i++) {
    const a = i * 2.39996 + phase;
    const sine = mix(-0.25, 1, ((i * 5) % lobes) / (lobes - 1)) + r.between(-0.08, 0.08);
    const level = Math.sqrt(Math.max(0, 1 - sine * sine));
    clump(scene, r, {
      centre: add(fork, [Math.cos(a) * level * reach, (0.3 + 0.36 * sine) * size, Math.sin(a) * level * reach]),
      radius: size * r.between(0.2, 0.29),
      high: size * r.between(0.17, 0.22),
      count,
      twig: { sprite: SPRITE.olive, wide, tall: wide * 1.25, sway: 0.7 },
      tones: colours,
      crown,
      rise: -0.12,
      shade: 0.14 * sine + r.between(-0.08, 0.08),
    });
  }
}
