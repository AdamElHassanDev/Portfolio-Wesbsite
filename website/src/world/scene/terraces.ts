// What holds the terraces of the old farms: walls of dry stones, and low banks of grass.
import type { Style } from '../builder.ts';
import { add, mix, mul, noise2, norm, random, type Vec } from '../math.ts';
import { MATERIAL } from './materials.ts';
import type { Corner } from './net.ts';
import type { Scene } from './scene.ts';
import { field } from './soil.ts';
import { STEP, terrace } from './terrain.ts';

/** In places the grass has grown over the flat stones on the walls. */
const overgrown = ([x, , z]: Vec) => noise2(x * 0.23, z * 0.23 + 30) > 0.6;

/** Dry-stone walls with flat stones on top hold the terraces. Where a step is low, only a bank of grass is left. */
export function terraces(scene: Scene, cuts: [Corner, Corner][], chart: number) {
  const b = scene.solid;
  const r = random(61);
  for (const [from, to] of cuts) {
    const strength = Math.max(from.strength, to.strength);
    if (strength === 0) continue;
    const length = Math.hypot(to.x - from.x, to.z - from.z);
    if (length < 0.001) continue;
    const along: Vec = [(to.x - from.x) / length, 0, (to.z - from.z) / length];
    const out: Vec = [-along[2], 0, along[0]];
    const level = Math.round(from.y / STEP) - 1;
    const at = (t: number, up: number, deep: number): Vec => [
      mix(from.x, to.x, t) - out[0] * deep,
      mix(terrace(from.y, from.strength, level + up), terrace(to.y, to.strength, level + up), t),
      mix(from.z, to.z, t) - out[2] * deep,
    ];
    const place = (t: number): [number, number] => [mix(from.u, to.u, t), mix(from.v, to.v, t)];
    const corner = (p: Vec, n: Vec, style: Style, t: number) => b.vertex(p, n, style, chart, ...place(t));
    // Every face stands upright and shares its corners with the next one, so no gap opens where the wall bends.
    const face = (n: Vec, style: Style) =>
      b.quad(
        corner(add(at(0, 0, 0), [0, -0.1, 0]), n, style, 0),
        corner(add(at(1, 0, 0), [0, -0.1, 0]), n, style, 1),
        corner(at(1, 1, 0), n, style, 1),
        corner(at(0, 1, 0), n, style, 0),
      );
    if (strength < 0.12) {
      face(norm(add(out, [0, 1, 0])), { colour: field(from.x, from.z, level, strength), material: MATERIAL.ground });
      continue;
    }
    const tone = r.between(0.86, 1.02);
    face(out, { colour: [168 * tone, 156 * tone, 132 * tone], material: MATERIAL.stone });

    const far = Math.hypot(from.x, from.z);
    const near = far < 52;
    const stones = length < 0.05 ? 0 : near ? Math.max(1, Math.round(length / 0.62)) : far < 90 ? 1 : 0;
    for (let i = 0; i < stones; i++) {
      const [s, t] = [(i + r.between(0, 0.04)) / stones, (i + r.between(0.95, 1)) / stones];
      const k = r.between(0.82, 1.1);
      const high = near ? r.between(0.04, 0.19) : r.between(0.02, 0.09);
      const deep = near ? r.between(0.26, 0.46) : 0.4;
      const pale: Style = { colour: [154 * k, 146 * k, 126 * k], material: MATERIAL.stone };
      const covered = (step: number) => overgrown(at((s + t) / 2 + step / stones, 1, 0));
      if (covered(0)) continue;
      const lift: Vec = [0, high, 0];
      const top = [at(s, 1, -0.05), at(t, 1, -0.05), at(t, 1, deep), at(s, 1, deep)].map((p) => add(p, lift));
      const ends = [s, t, t, s];
      const flat = top.map((p, n) => corner(p, norm([out[0] * 0.15, 1, out[2] * 0.15]), pale, ends[n]));
      b.quad(flat[0], flat[1], flat[2], flat[3]);
      const side = (a: number, c: number, n: Vec) =>
        b.quad(
          corner(add(top[a], [0, -high - 0.05, 0]), n, pale, ends[a]),
          corner(add(top[c], [0, -high - 0.05, 0]), n, pale, ends[c]),
          corner(top[c], n, pale, ends[c]),
          corner(top[a], n, pale, ends[a]),
        );
      if (!near) continue;
      side(0, 1, out);
      side(2, 3, mul(out, -1));
      if (covered(-1)) side(3, 0, mul(along, -1));
      if (covered(1)) side(1, 2, along);
    }
  }
}
