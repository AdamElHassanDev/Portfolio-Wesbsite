import { LIGHT, type Style } from '../builder.ts';
import { CAP } from './materials.ts';
import type { Scene } from './scene.ts';

/** How far the stone on top sticks out. */
const OUT = 0.05;

interface Around {
  /** Sides that belong to the walls below, named as in `Builder.box`. */
  below?: string;
  /** Sides where it runs into another one. */
  joined?: string;
  cap?: boolean;
}

/** A low wall around a roof with a cap of stone. */
export function parapet(
  scene: Scene,
  [x0, z0, x1, z1]: number[],
  [low, high]: number[],
  paint: Style,
  { below = '', joined = '', cap = true }: Around = {},
) {
  scene.solid.box(x0, low, z0, x1, high, z1, { ...paint, light: LIGHT.map }, `y+y-${below}${joined}`);
  if (!cap) return;
  // Where two caps meet, one ends at the edge of the other: two surfaces in one plane would flicker.
  const out = (side: string) => (joined.includes(side) ? -OUT : OUT);
  scene.solid.box(x0 - out('x-'), high, z0 - out('z-'), x1 + out('x+'), high + 0.07, z1 + out('z+'), CAP, joined);
}
