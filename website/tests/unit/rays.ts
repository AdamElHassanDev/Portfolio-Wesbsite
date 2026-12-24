// Follows single rays through the set, to find out what a camera sees.
import type { SolidArrays } from '../../src/world/builder.ts';
import { cross, dot, sub, type Vec } from '../../src/world/math.ts';
import { buildTree } from '../../tools/bake/bvh.ts';

/** The first surface on the way: how far away it is, the number of its triangle, and whether one sees its back. */
export interface Hit {
  distance: number;
  triangle: number;
  back: boolean;
}

export function rays({ position, index }: SolidArrays) {
  const corners = Float32Array.from(
    { length: index.length * 3 },
    (_, i) => position[index[Math.floor(i / 3)] * 3 + (i % 3)],
  );
  const { nodes, order } = buildTree(corners);
  const corner = (i: number): Vec => [corners[i * 3], corners[i * 3 + 1], corners[i * 3 + 2]];

  /** Whether the ray comes through the box of a node before it has gone as far as the best surface so far. */
  const passes = (node: number, from: Vec, along: Vec, limit: number) => {
    let near = 0;
    let far = limit;
    for (let k = 0; k < 3; k++) {
      const low = (nodes[node * 8 + k] - from[k]) / along[k];
      const high = (nodes[node * 8 + 4 + k] - from[k]) / along[k];
      near = Math.max(near, Math.min(low, high));
      far = Math.min(far, Math.max(low, high));
    }
    return near <= far;
  };

  const meets = (triangle: number, from: Vec, along: Vec): Hit | null => {
    const a = corner(triangle * 3);
    const [u, v, w] = [sub(corner(triangle * 3 + 1), a), sub(corner(triangle * 3 + 2), a), sub(from, a)];
    const p = cross(along, v);
    const size = dot(u, p);
    if (Math.abs(size) < 1e-12) return null;
    const q = cross(w, u);
    const [s, t, distance] = [dot(w, p) / size, dot(along, q) / size, dot(v, q) / size];
    return s >= 0 && t >= 0 && s + t <= 1 && distance > 1e-4 ? { distance, triangle, back: size < 0 } : null;
  };

  /** What a ray meets first. */
  return (from: Vec, along: Vec): Hit | null => {
    let best: Hit | null = null;
    const open = [0];
    for (let node = open.pop(); node !== undefined; node = open.pop()) {
      if (!passes(node, from, along, best?.distance ?? Infinity)) continue;
      // A branch holds the number of its second child, a leaf its first triangle and their count.
      const [first, count] = [nodes[node * 8 + 3], nodes[node * 8 + 7]];
      if (count === 0) open.push(first, node + 1);
      for (const triangle of order.subarray(first, first + count)) {
        const hit = meets(triangle, from, along);
        if (hit && (!best || hit.distance < best.distance)) best = hit;
      }
    }
    return best;
  };
}
