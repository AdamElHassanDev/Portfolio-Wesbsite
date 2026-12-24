// Everything the light can hit, as plain triangles.
import type { SolidArrays } from '../../src/world/builder.ts';
import { add, mix, mul, type Vec } from '../../src/world/math.ts';
import { MATERIAL } from '../../src/world/scene/materials.ts';
import { SPRITE, type Scene } from '../../src/world/scene/scene.ts';

export interface Shapes {
  /** Nine numbers for every triangle. */
  corners: Float32Array;
  info: Info[];
}

/** How much light a triangle returns in the evening and at night, how much by day, and whether it is a leaf that lets part of it through. */
interface Info {
  bright: number;
  byDay: number;
  leaf: boolean;
}

const linear = (c: ArrayLike<number>) => [0, 1, 2].map((k) => (c[k] / 255) ** 2.2);
const bright = ([red, green, blue]: number[]) => Math.min(0.82, red * 0.2126 + green * 0.7152 + blue * 0.0722);

/** The full sun changes some colours, just as in render/shaders/surfaces.ts. */
function byDay(material: number, [red, green, blue]: number[]) {
  if (material === MATERIAL.tiles) return [mix(red, 0.5, 0.62), mix(green, 0.455, 0.62), mix(blue, 0.385, 0.62)];
  if (material === MATERIAL.roof) return [red * 1.2, green * 1.4, blue * 1.62];
  return [red, green, blue];
}

/** Lamps are left out, so they do not stand in their own light, and grass, so it does not darken the ground. */
export function shapes(scene: Scene, { position, normal, colour, index }: SolidArrays): Shapes {
  const corners: number[] = [];
  const info: Info[] = [];
  for (let i = 0; i < index.length; i += 3) {
    const material = normal[index[i] * 4 + 3];
    if (material === MATERIAL.lamp || material === MATERIAL.bulb) continue;
    for (let k = 0; k < 3; k++) corners.push(...position.subarray(index[i + k] * 3, index[i + k] * 3 + 3));
    const paint = linear(colour.subarray(index[i] * 4));
    info.push({ bright: bright(paint), byDay: bright(byDay(material, paint)), leaf: false });
  }
  const quad = (a: Vec, b: Vec, c: Vec, d: Vec, light: number, leaf: boolean) => {
    corners.push(...a, ...b, ...c, ...a, ...c, ...d);
    const both: Info = { bright: light, byDay: light, leaf };
    info.push(both, both);
  };
  for (const { origin: o, u, v } of scene.panels) quad(o, add(o, u), add(add(o, u), v), add(o, v), 0.04, false);
  for (const card of scene.cards) {
    if (card.sprite === SPRITE.grass) continue;
    const at = (x: number, y: number) => add(add(card.at, mul(card.right, x)), mul(card.up, y));
    quad(at(-0.8, -0.8), at(0.8, -0.8), at(0.8, 0.8), at(-0.8, 0.8), bright(linear(card.colour)), true);
  }
  return { corners: new Float32Array(corners), info };
}
