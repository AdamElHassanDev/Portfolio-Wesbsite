import type { Shape } from '../render/shapes.ts';

/** Height of the highest surface of a shape at a place, as long as it lies below `under`: where somebody can stand. */
export function standing({ position, index }: Pick<Shape, 'position' | 'index'>, x: number, z: number, under: number) {
  let high = -Infinity;
  // This looks through the whole scene, so nearly every triangle has to go without a list being made for it.
  for (let i = 0; i < index.length; i += 3) {
    const a = index[i] * 3;
    const b = index[i + 1] * 3;
    const c = index[i + 2] * 3;
    const ax = position[a] - x;
    const bx = position[b] - x;
    const cx = position[c] - x;
    if ((ax > 0 && bx > 0 && cx > 0) || (ax < 0 && bx < 0 && cx < 0)) continue;
    const [az, bz, cz] = [position[a + 2] - z, position[b + 2] - z, position[c + 2] - z];
    // The place lies in a triangle when it is on the same side of all three edges.
    const [ofC, ofA, ofB] = [ax * bz - az * bx, bx * cz - bz * cx, cx * az - cz * ax];
    if (Math.min(ofA, ofB, ofC) < 0 && Math.max(ofA, ofB, ofC) > 0) continue;
    const all = ofA + ofB + ofC;
    if (!all) continue;
    const y = (position[a + 1] * ofA + position[b + 1] * ofB + position[c + 1] * ofC) / all;
    if (y < under) high = Math.max(high, y);
  }
  return high;
}
