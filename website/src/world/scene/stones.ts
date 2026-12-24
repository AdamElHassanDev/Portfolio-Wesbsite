// Walls of field stones, each stone a block of its own with cut edges.
import { LIGHT, type Style } from '../builder.ts';
import { add, clamp, cross, len, mix, mul, norm, random, sub, type Random, type Vec } from '../math.ts';
import { MATERIAL } from './materials.ts';
import type { Scene } from './scene.ts';

/** `extra` tells the shader that these stones are real shapes: it need not draw any on them. */
const STONE: Style = { material: MATERIAL.stone, extra: 1 };

const limestone = (r: Random, light = 1) => {
  const tone = r.between(0.78, 1.02) * light;
  const warm = r.between(-6, 8);
  return [203 * tone + warm, 190 * tone, 163 * tone - warm].map((k) => clamp(k, 0, 255));
};

interface StoneWall {
  /** The two ends of its foot, seen from the front from left to right. Heights are given apart. */
  from: Vec;
  to: Vec;
  /** Lower and upper edge at a share of the length. */
  low: (share: number) => number;
  high: (share: number) => number;
  seed: number;
  /** Height of the smallest and the largest stones. */
  size?: [number, number];
}

/** Uneven courses of rounded blocks in front of a dark filling. */
export function stoneWall(scene: Scene, { from, to, low, high, seed, size = [0.24, 0.42] }: StoneWall) {
  const b = scene.solid;
  const r = random(seed);
  const run = sub([to[0], 0, to[2]], [from[0], 0, from[2]]);
  const length = len(run);
  const dir = mul(run, 1 / length);
  const out = norm(cross(dir, [0, 1, 0]));
  const shares = Array.from({ length: 17 }, (_, i) => i / 16);
  const [foot, top] = [Math.min(...shares.map(low)), Math.max(...shares.map(high))];
  const tall = top - foot;
  const at = (s: number, y: number, deep: number): Vec => [
    from[0] + dir[0] * s + out[0] * deep,
    y,
    from[2] + dir[2] * s + out[2] * deep,
  ];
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
  const dark = [111, 102, 86];
  for (let i = 1; i < shares.length; i++) {
    const [a, c] = [shares[i - 1], shares[i]];
    b.quad(
      corner(a * length, low(a) - 0.1, 0.004, out, dark),
      corner(c * length, low(c) - 0.1, 0.004, out, dark),
      corner(c * length, high(c), 0.004, out, dark),
      corner(a * length, high(a), 0.004, out, dark),
    );
  }
}

/** A row of flat stones along the top of a wall, none of them quite straight. */
export function capStones(scene: Scene, from: Vec, to: Vec, deep: number, seed: number) {
  const b = scene.solid;
  const r = random(seed);
  const run = sub(to, from);
  const length = len(run);
  const angle = Math.atan2(-run[2], run[0]);
  for (let s = 0; s < length;) {
    const wide = Math.min(length - s, r.between(0.38, 0.85));
    if (wide < 0.1) return;
    const middle = add(from, mul(run, (s + wide / 2) / length));
    const [half, side, high] = [wide / 2 - 0.012, (deep / 2) * r.between(0.88, 1.1), r.between(0.09, 0.16)];
    b.within([middle[0], middle[1], middle[2]], angle + r.between(-0.05, 0.05), () =>
      b.box(-half, -0.03, -side, half, high, side, { ...STONE, colour: limestone(r, 0.98), light: LIGHT.one }, 'y-'),
    );
    s += wide;
  }
}
