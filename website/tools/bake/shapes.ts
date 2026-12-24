// Everything the light can hit, as plain triangles.
import type { SolidArrays } from '../../src/world/builder.ts';
import { add, mul, type Vec } from '../../src/world/math.ts';
import { MATERIAL } from '../../src/world/scene/materials.ts';
import { SPRITE, type Scene } from '../../src/world/scene/scene.ts';

export interface Shapes {
  /** Nine numbers for every triangle. */
  corners: Float32Array;
  /** For every triangle, how much light it returns, and whether it is a leaf that lets part of it through. */
  info: [number, number][];
}

const bright = (c: ArrayLike<number>) =>
  (c[0] / 255) ** 2.2 * 0.2126 + (c[1] / 255) ** 2.2 * 0.7152 + (c[2] / 255) ** 2.2 * 0.0722;

/** Lamps are left out, so they do not stand in their own light, and grass, so it does not darken the ground. */
export function shapes(scene: Scene, { position, normal, colour, index }: SolidArrays): Shapes {
  const corners: number[] = [];
  const info: [number, number][] = [];
  for (let i = 0; i < index.length; i += 3) {
    const material = normal[index[i] * 4 + 3];
    if (material === MATERIAL.lamp || material === MATERIAL.bulb) continue;
    for (let k = 0; k < 3; k++) corners.push(...position.subarray(index[i + k] * 3, index[i + k] * 3 + 3));
    info.push([Math.min(0.82, bright(colour.subarray(index[i] * 4))), 0]);
  }
  const quad = (a: Vec, b: Vec, c: Vec, d: Vec, light: number, leaf: number) => {
    corners.push(...a, ...b, ...c, ...a, ...c, ...d);
    info.push([light, leaf], [light, leaf]);
  };
  for (const { origin: o, u, v } of scene.panels) quad(o, add(o, u), add(add(o, u), v), add(o, v), 0.04, 0);
  for (const card of scene.cards) {
    if (card.sprite === SPRITE.grass) continue;
    const at = (x: number, y: number) => add(add(card.at, mul(card.right, x)), mul(card.up, y));
    quad(at(-0.8, -0.8), at(0.8, -0.8), at(0.8, 0.8), at(-0.8, 0.8), bright(card.colour), 1);
  }
  return { corners: new Float32Array(corners), info };
}
