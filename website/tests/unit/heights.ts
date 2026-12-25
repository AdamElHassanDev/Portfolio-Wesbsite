// How high everything is that stands in the scene: the land, the house, trees with their leaves, neighbours and wires.
import { add, len, mul, sub, type Vec } from '../../src/world/math.ts';
import { createScene } from '../../src/world/scene/index.ts';

/** Metres between two places that are looked at, and the part of the land that the camera flies over. */
const GRID = 0.5;
const [WEST, NORTH, EAST, SOUTH] = [-130, -190, 110, 100];
const ACROSS = (EAST - WEST) / GRID;

function heights() {
  const field = new Float32Array((ACROSS * (SOUTH - NORTH)) / GRID).fill(-Infinity);
  const put = ([x, y, z]: Vec) => {
    if (x < WEST || x >= EAST || z < NORTH || z >= SOUTH) return;
    const place = Math.floor((z - NORTH) / GRID) * ACROSS + Math.floor((x - WEST) / GRID);
    field[place] = Math.max(field[place], y);
  };
  /** Covers a triangle, or with `most` = 2 a parallelogram, with points. */
  const cover = (corner: Vec, u: Vec, v: Vec, most = 1) => {
    const steps = Math.ceil(Math.max(len(u), len(v)) / GRID) + 1;
    for (let i = 0; i <= steps; i++)
      for (let j = 0; j <= steps && i + j <= most * steps; j++)
        put(add(corner, add(mul(u, i / steps), mul(v, j / steps))));
  };
  const { solid, panels, cards } = createScene();
  const { position, index } = solid.arrays();
  const corner = (i: number): Vec => [...position.subarray(index[i] * 3, index[i] * 3 + 3)];
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [corner(i), corner(i + 1), corner(i + 2)];
    cover(a, sub(b, a), sub(c, a));
  }
  for (const { origin, u, v } of panels) cover(origin, u, v, 2);
  for (const { at, right, up } of cards) cover(sub(at, add(right, up)), mul(right, 2), mul(up, 2), 2);
  return field;
}
const FIELD = heights();

/** The height of the highest thing not further away than so many metres. */
export function highest([x, , z]: Vec, near: number) {
  let height = -Infinity;
  for (let dx = -near; dx <= near; dx += GRID)
    for (let dz = -near; dz <= near; dz += GRID) {
      const [i, j] = [Math.floor((x + dx - WEST) / GRID), Math.floor((z + dz - NORTH) / GRID)];
      if (dx * dx + dz * dz <= near * near) height = Math.max(height, FIELD[j * ACROSS + i] ?? -Infinity);
    }
  return height;
}
