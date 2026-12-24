// Walls of field stones, each stone a block of its own with cut edges.
import { LIGHT, type Style } from '../builder.ts';
import { add, clamp, cross, len, mix, mul, norm, random, sub, type Random, type Vec } from '../math.ts';
import { MATERIAL } from './materials.ts';
import type { Scene } from './scene.ts';

/** These stones are real shapes, so they do not take the material that draws stones on a flat wall. */
const STONE: Style = { material: MATERIAL.concrete };

const limestone = (r: Random, light = 1) => {
  const tone = r.between(0.78, 1.02) * light;
  const warm = r.between(-6, 8);
  return [203 * tone + warm, 190 * tone, 163 * tone - warm].map((k) => clamp(k, 0, 255));
};

interface StoneWall {
  /** The two ends of its foot, seen from the front from left to right. Heights are given apart. */
  from: Vec;
  to: Vec;
  /** Where the foot stands at a share of the length, for a wall along a bend. */
  way?: (share: number) => [number, number];
  /** Lower and upper edge at a share of the length. */
  low: (share: number) => number;
  high: (share: number) => number;
  seed: number;
  /** Height of the smallest and the largest stones. */
  size?: [number, number];
}

/** Uneven courses of rounded blocks in front of a dark filling. */
export function stoneWall(scene: Scene, wall: StoneWall) {
  const { from, to, low, high, seed, size = [0.24, 0.42] } = wall;
  const way = wall.way ?? ((share: number) => [mix(from[0], to[0], share), mix(from[2], to[2], share)]);
  const b = scene.solid;
  const r = random(seed);
  const run = sub([to[0], 0, to[2]], [from[0], 0, from[2]]);
  const length = len(run);
  const dir = mul(run, 1 / length);
  const out = norm(cross(dir, [0, 1, 0]));
  const shares = Array.from({ length: 17 }, (_, i) => i / 16);
  const [foot, top] = [Math.min(...shares.map(low)), Math.max(...shares.map(high))];
  const tall = top - foot;
  const at = (s: number, y: number, deep: number): Vec => {
    const [x, z] = way(s / length);
    return [x + out[0] * deep, y, z + out[2] * deep];
  };
  const chart = b.addChart(Math.min(250, Math.ceil(length * 4)), Math.ceil(tall * 5) + 1, (u, v) => [
    at(u * length, mix(foot, top, v), 0.13),
    out,
  ]);
  const corner = (s: number, y: number, deep: number, n: Vec, colour: number[]) =>
    b.vertex(at(s, y, deep), n, { ...STONE, colour }, chart, s / length, (y - foot) / tall);

  let y = foot;
  while (y < top) {
    const course = r.between(...size);
    let end = -r.between(0, 0.4);
    while (end < length) {
      const start = Math.max(0, end);
      end += r.between(size[0] * 1.3, size[1] * 2.1);
      const stop = Math.min(length, end);
      const share = (start + stop) / 2 / length;
      const [bottom, lid] = [Math.max(y, low(share) - 0.1), Math.min(y + course, high(share))];
      if (stop - start < 0.05 || lid - bottom < 0.05) continue;
      const colour = limestone(r);
      const bulge = r.between(0.05, 0.12);
      const tilt = [r.between(-0.12, 0.12), r.between(-0.12, 0.12)];
      const ring = (edge: number, deep: number, round: number) =>
        [
          [0, 0],
          [1, 0],
          [1, 1],
          [0, 1],
        ].map(([u, v]) => {
          const s = u ? stop - edge : start + edge;
          const h = v ? lid - edge : bottom + edge;
          const n = add(add(out, mul(dir, (u - 0.5) * round + tilt[0])), [0, (v - 0.5) * round + tilt[1], 0]);
          return corner(s, h, deep + (edge > 0.02 ? r.between(-0.012, 0.012) : 0), norm(n), colour);
        });
      const cut = Math.min(0.07, (lid - bottom) * 0.3, (stop - start) * 0.3);
      const [outer, inner] = [ring(0.012, 0.01, 1.7), ring(cut, bulge, 0.35)];
      b.quad(inner[0], inner[1], inner[2], inner[3]);
      for (let i = 0; i < 4; i++) b.quad(outer[i], outer[(i + 1) % 4], inner[(i + 1) % 4], inner[i]);
    }
    y += course;
  }
  // The filling goes a little further than the wall, so that no gap is left at a corner between two walls.
  const dark = [111, 102, 86];
  const filling = shares.map((share) => {
    const s = mix(-0.02, length + 0.02, share);
    return [corner(s, low(share) - 0.1, 0.004, out, dark), corner(s, high(share), 0.004, out, dark)];
  });
  for (let i = 1; i < filling.length; i++) b.quad(filling[i - 1][0], filling[i][0], filling[i][1], filling[i - 1][1]);
}

interface CapStones {
  /** The middle of the row at a share of its length. */
  way: (share: number) => Vec;
  length: number;
  deep: number;
  seed: number;
}

/** A row of flat stones along the top of a wall, none of them quite straight. */
export function capStones(scene: Scene, { way, length, deep, seed }: CapStones) {
  const b = scene.solid;
  const r = random(seed);
  for (let s = 0; s < length;) {
    const wide = Math.min(length - s, r.between(0.38, 0.85));
    if (wide < 0.1) return;
    const middle = way((s + wide / 2) / length);
    const run = sub(way((s + wide) / length), way(s / length));
    const angle = Math.atan2(-run[2], run[0]);
    const [half, side, high] = [wide / 2 - 0.012, (deep / 2) * r.between(0.88, 1.1), r.between(0.09, 0.16)];
    b.within(middle, angle + r.between(-0.05, 0.05), () =>
      b.box(-half, -0.03, -side, half, high, side, { ...STONE, colour: limestone(r, 0.98), light: LIGHT.one }, 'y-'),
    );
    s += wide;
  }
}
