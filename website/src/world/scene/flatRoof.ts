import type { Style } from '../builder.ts';
import { add, type Vec } from '../math.ts';
import { CONCRETE, CREAM, IRON } from './materials.ts';
import { parapet } from './parapet.ts';
import { EAST, INNER, NORTH, NOTCH, ROOF, UPPER_SOUTH, WEST } from './plan.ts';
import type { Scene } from './scene.ts';

/** The walls of the upper floor go on above the roof for this much. */
export const RAIL = 0.7;
const THICK = 0.18;

/** The flat roof with its unfinished columns, waiting for the next floor as everywhere in the country. */
export function flatRoof(scene: Scene) {
  const b = scene.solid;
  const slab: Style = { ...CONCRETE, colour: '#8f8b82' };
  b.face([WEST, ROOF, INNER], [EAST - WEST, 0, 0], [0, 0, NORTH - INNER], slab);
  b.face([NOTCH, ROOF, UPPER_SOUTH], [EAST - NOTCH, 0, 0], [0, 0, INNER - UPPER_SOUTH], slab);
  parapets(scene);
  columns(scene);
}

/** The outer sides belong to the walls below. */
function parapets(scene: Scene) {
  const T = THICK;
  for (const [place, below, joined, cap] of [
    [[NOTCH, UPPER_SOUTH - T, EAST, UPPER_SOUTH], 'x-x+z+', ''],
    [[EAST - T, NORTH, EAST, UPPER_SOUTH - T], 'x+z-', 'z+'],
    [[NOTCH, INNER - T, NOTCH + T, UPPER_SOUTH - T], 'x-', 'z+'],
    // The ridge of the clay roof covers this one.
    [[WEST, INNER - T, NOTCH, INNER], 'x-z+', 'x+', false],
    [[WEST, NORTH, WEST + T, INNER - T], 'x-z-', 'z+'],
    [[WEST + T, NORTH, EAST - T, NORTH + T], 'z-', 'x-x+'],
  ] as const)
    parapet(scene, [...place], [ROOF, ROOF + RAIL], CREAM, { below, joined, cap });
}

/** Corner x and z, top, width and depth. */
const COLUMNS = [
  [2.42, 1.72, 9.45, 0.46, 0.36],
  [6.02, 1.72, 9.42, 0.46, 0.36],
  [2.6, -2.3, 9.9, 0.42, 0.38],
  [-3.55, -1.9, 9.35, 0.55, 0.36],
  [-6.95, -1.9, 9.72, 0.55, 0.36],
  [-4.76, -3.7, 9.35, 0.5, 0.36],
  [-5.55, -7.98, 9.7, 0.46, 0.36],
  [-3.2, -7.98, 10.4, 0.36, 0.36],
  [2.05, -7.98, 10.2, 0.36, 0.36],
  [6.72, -7.98, 9.9, 0.46, 0.36],
  [6.72, -2.9, 9.6, 0.46, 0.36],
];

/** Steel sticks out of every column, straight where there is room and bent under the panels. */
function columns(scene: Scene) {
  const b = scene.solid;
  const r = scene.random;
  const steel: Style = { ...IRON, colour: '#5a463b' };
  for (const [x, z, top, w, d] of COLUMNS) {
    b.box(x, ROOF, z, x + w, top, z + d, CONCRETE, 'y-');
    const underPanels = z > -0.5 && x > 0;
    for (const dx of [0.07, w - 0.07])
      for (const dz of [0.07, d - 0.07]) {
        const from: Vec = [x + dx, top - 0.02, z + dz];
        const lean = r.between(-0.05, 0.05);
        if (underPanels) {
          const side = dx < w / 2 ? -1 : 1;
          b.tube(
            [from, add(from, [0, 0.07, 0]), add(from, [side * 0.03, 0.11, 0]), add(from, [side * 0.1, 0.09, 0])],
            0.009,
            steel,
            4,
          );
        } else b.bar(from, add(from, [lean, r.between(0.37, 0.64), lean * 0.5]), 0.016, steel);
      }
  }
}
