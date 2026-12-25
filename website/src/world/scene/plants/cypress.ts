import { TAU, add, mix, norm, random, type Vec } from '../../math.ts';
import { ground } from '../terrain.ts';
import { BARK, MATERIAL } from '../materials.ts';
import { SPRITE, type Scene } from '../scene.ts';
import { bending } from '../wind.ts';
import { across, between, leaf, tint, tones, type Twig } from './foliage.ts';
import type { Tree } from './pine.ts';

const SPRAYS = tones('#26321f', '#66734a');

/** A cypress: a narrow flame of upright sprays around a dark core. */
export const cypress = bending(grow, 0.12, 2.3);

function grow(scene: Scene, { x, z, tall, seed, fine = false }: Tree) {
  const b = scene.solid;
  const r = random(seed);
  const base = ground(x, z);
  const widest = tall * r.between(0.075, 0.095);
  const [leanX, leanZ, phase] = [r.between(-0.03, 0.03) * tall, r.between(-0.03, 0.03) * tall, r() * TAU];
  const radius = (t: number) => widest * Math.min(1, 0.45 + t * 3) * (1 - t) ** 0.62;
  const middle = (t: number): Vec => [x + leanX * t * t, base + 0.35 + t * (tall - 0.35), z + leanZ * t * t];

  b.limb([middle(-0.1), middle(0.1)], [0.1, 0.08], { ...BARK, probe: [0.5, 0, 0.5] }, 5);
  const rows = fine ? 7 : 4;
  const core = Array.from({ length: rows + 1 }, (_, i) => (i / rows) * 0.86);
  b.limb(
    core.map(middle),
    core.map((t) => radius(t) * (0.68 - 0.6 * t * t)),
    { colour: '#26301e', material: MATERIAL.ground, probe: [widest * 1.4, 0, 0] },
    fine ? 8 : 5,
  );

  const levels = fine ? 6 : 3;
  const charts = Array.from({ length: levels * 2 }, (_, i) => {
    const [t, side] = [(Math.floor(i / 2) + 0.5) / levels, i % 2 ? 1 : -1];
    return b.single(add(middle(t), [side * radius(t), 0, side * radius(t) * 0.6]));
  });
  const colours = tint(SPRAYS, r.between(-0.04, 0.05), r.between(0.9, 1.1));
  const count = Math.round(tall * (fine ? 85 : 15));
  const twig: Twig = {
    sprite: SPRITE.scales,
    wide: fine ? 0.13 : tall * 0.045,
    tall: fine ? 0.26 : tall * 0.09,
    sway: 0.35,
  };
  // A few sprays close the tip.
  for (let i = 0; i < 7; i++) {
    const t = mix(0.86, 0.97, i / 6);
    const grow = norm([r.between(-0.12, 0.12), 1, r.between(-0.12, 0.12)]);
    leaf(scene, twig, {
      at: middle(t),
      grow,
      side: across(grow, i * 1.3),
      normal: [0, 1, 0],
      colour: between(colours, r.between(0.5, 0.8)),
      chart: charts[levels * 2 - 1],
      size: mix(0.95, 0.6, i / 6),
    });
  }
  for (let i = 0; i < count; i++) {
    // More sprays where the tree is wide.
    const t = 1 - Math.sqrt(1 - r() * 0.985);
    const a = r() * TAU;
    const deep = 1 - 0.4 * r() ** 2;
    const out: Vec = [Math.cos(a), 0, Math.sin(a)];
    const at = add(middle(t), [out[0] * radius(t) * deep, 0, out[2] * radius(t) * deep]);
    const grow = norm([out[0] * 0.16 + (r() - 0.5) * 0.24, 1, out[2] * 0.16 + (r() - 0.5) * 0.24]);
    // Folds run up the tree; the sprays inside them are darker.
    const fold = 0.5 + 0.5 * Math.cos(a * 4 + t * 3 + phase);
    const lit = 0.3 + 0.24 * fold + 0.28 * t - (1 - deep) * 1.2 + r.between(-0.1, 0.1);
    leaf(scene, twig, {
      at,
      grow,
      side: across(grow, r.between(-0.9, 0.9) - a),
      normal: norm(add(out, [0, 0.3, 0])),
      colour: between(colours, lit, r.between(0.9, 1.1)),
      chart: charts[Math.min(levels - 1, Math.floor(t * levels)) * 2 + (out[0] * 0.86 + out[2] * 0.5 > 0 ? 1 : 0)],
      size: mix(1.1, 0.75, t) * r.between(0.85, 1.15),
    });
  }
}
