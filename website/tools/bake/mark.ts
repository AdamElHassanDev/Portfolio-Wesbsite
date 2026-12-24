import { createHash } from 'node:crypto';
import type { Builder } from '../../src/world/builder.ts';
import { LIGHT_WIDTH } from '../../src/world/parts.ts';

/**
 * A short sign for the shapes of the scene. It changes as soon as a surface moves by a centimetre or keeps its light
 * somewhere else, so it tells whether the stored light still belongs to the scene.
 */
export function mark(solid: Builder) {
  const hash = createHash('sha1');
  for (const { x, y, width, height, at } of solid.pack(LIGHT_WIDTH).charts) {
    const places = [...at(0, 0), ...at(1, 1)].flat().map((metres) => Math.round(metres * 100));
    hash.update([x, y, width, height, ...places].join());
  }
  return hash.digest('hex').slice(0, 12);
}
