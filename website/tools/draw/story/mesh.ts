// Puts a finished mesh back together: its triangles become solids again, its cards become trees.
import { add, type Vec } from '../../../src/world/math.ts';
import type { Shape } from '../../../src/world/render/shapes.ts';
import type { Cards } from '../../../src/world/render/street.ts';
import type { Puff } from '../foliage.ts';

export interface Found {
  faces: Vec[][];
  /** As in world/render/storey.ts. */
  kind: number;
  /** Land and dry stone walls. */
  earth: boolean;
}

/** Faces that share a corner belong to the same solid. `at` is where the mesh stands. */
export function solidsOf({ position, normal, colour, index }: Shape, at: Vec): Found[] {
  const corner = (i: number) => add(at, [...position.subarray(i * 3, i * 3 + 3)]);
  const faces: { first: number; corners: Vec[] }[] = [];
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = index.subarray(i, i + 3);
    const last = faces[faces.length - 1];
    // A flat outline was cut into triangles that all start at its first corner.
    if (last?.first === a) last.corners.push(corner(c));
    else faces.push({ first: a, corners: [corner(a), corner(b), corner(c)] });
  }

  const root = faces.map((_, i) => i);
  const find = (i: number): number => (root[i] === i ? i : (root[i] = find(root[i])));
  const known = new Map<string, number>();
  faces.forEach(({ first, corners }, i) => {
    // Something that lies on another thing touches it too, but has another colour.
    const paint = `${normal[first * 4 + 3]},${colour.subarray(first * 4, first * 4 + 4).join()}`;
    for (const p of corners) {
      const key = `${paint}:${p.map((x) => Math.round(x * 1000)).join()}`;
      const other = known.get(key);
      if (other === undefined) known.set(key, i);
      else root[find(i)] = find(other);
    }
  });
  const out = new Map<number, Found>();
  faces.forEach(({ first, corners }, i) => {
    const found = out.get(find(i)) ?? { faces: [], kind: normal[first * 4 + 3], earth: colour[first * 4 + 3] < 255 };
    found.faces.push(corners);
    out.set(find(i), found);
  });
  return [...out.values()];
}

/** The leaves of one tree follow each other in the list, and touch. */
export function leavesOf({ at, style, count }: Cards, origin: Vec): Puff[][] {
  const trees: Puff[][] = [];
  for (let i = 0; i < count; i++) {
    if (style[i * 4] !== 0) continue;
    const [x, y, z, size] = at.subarray(i * 4, i * 4 + 4);
    const puff: Puff = { middle: add(origin, [x, y, z]), radius: size * 0.9, high: size * 0.9 };
    const tree = trees[trees.length - 1];
    const touches = tree?.some(
      ({ middle, radius }) =>
        Math.hypot(...middle.map((v, k) => v - puff.middle[k])) < (radius + puff.radius) * 1.4 + size,
    );
    if (touches) tree.push(puff);
    else trees.push([puff]);
  }
  return trees;
}
