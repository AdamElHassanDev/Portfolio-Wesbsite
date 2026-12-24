import { createHash } from 'node:crypto';
import { LIGHT_WIDTH } from '../../src/world/parts.ts';
import type { Scene } from '../../src/world/scene/scene.ts';
import { shapes } from './shapes.ts';
import { texels } from './texels.ts';

/**
 * A short sign for what the light was calculated from: everything it can hit, the places where it was measured, and
 * the lamps. It changes as soon as one of them moves by a centimetre, so it tells whether the stored light still
 * belongs to the scene.
 */
export function mark(scene: Scene) {
  const solid = scene.solid.pack(LIGHT_WIDTH);
  const hash = createHash('sha1');
  const write = (metres: ArrayLike<number>) => hash.update(Int32Array.from(metres, (x) => Math.round(x * 100)));
  write(shapes(scene, solid.arrays()).corners);
  write(texels(solid).at);
  write(scene.lamps.flatMap(({ group, at, radius, power }) => [group, ...at, radius, power]));
  return hash.digest('hex').slice(0, 12);
}
