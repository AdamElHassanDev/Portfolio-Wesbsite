import { LIGHT, type Style } from '../builder.ts';
import { add, type Vec } from '../math.ts';
import { CAP, CONCRETE, CREAM, IRON } from './materials.ts';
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

/** Only the inner side and the cap: the outer sides belong to the walls below. */
function parapets(scene: Scene) {
  const rail = (x0: number, z0: number, x1: number, z1: number, outer: string) => {
    scene.solid.box(x0, ROOF, z0, x1, ROOF + RAIL, z1, { ...CREAM, light: LIGHT.map }, `y+y-${outer}`);
    // The ridge of the clay roof covers the southern one.
    if (z1 !== INNER) scene.solid.box(x0 - 0.05, ROOF + RAIL, z0 - 0.05, x1 + 0.05, ROOF + RAIL + 0.07, z1 + 0.05, CAP);
  };
  rail(NOTCH, UPPER_SOUTH - THICK, EAST, UPPER_SOUTH, 'z+');
  rail(EAST - THICK, NORTH, EAST, UPPER_SOUTH - THICK, 'x+');
  rail(NOTCH, INNER - THICK, NOTCH + THICK, UPPER_SOUTH - THICK, 'x-');
  rail(WEST, INNER - THICK, NOTCH, INNER, 'z+x-');
  rail(WEST, NORTH, WEST + THICK, INNER - THICK, 'x-');
  rail(WEST + THICK, NORTH, EAST - THICK, NORTH + THICK, 'z-');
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
