import { LIGHT, type Style } from '../builder.ts';
import { add, type Vec } from '../math.ts';
import { curve } from './curve.ts';
import { CAP, CONCRETE, CREAM, IRON, PLASTIC } from './materials.ts';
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
  hoses(scene);
}

/** Only the inner side and the cap: the outer side belongs to the wall below. */
function parapets(scene: Scene) {
  const rail = (x0: number, z0: number, x1: number, z1: number, outer: string) => {
    scene.solid.box(x0, ROOF, z0, x1, ROOF + RAIL, z1, { ...CREAM, light: LIGHT.map }, `y+y-${outer}`);
    // The ridge of the clay roof covers the southern one.
    if (z1 !== INNER) scene.solid.box(x0 - 0.05, ROOF + RAIL, z0 - 0.05, x1 + 0.05, ROOF + RAIL + 0.07, z1 + 0.05, CAP);
  };
  rail(NOTCH, UPPER_SOUTH - THICK, EAST, UPPER_SOUTH, 'z+');
  rail(EAST - THICK, NORTH, EAST, UPPER_SOUTH - THICK, 'x+');
  rail(NOTCH, INNER - THICK, NOTCH + THICK, UPPER_SOUTH - THICK, 'x-');
  rail(WEST, INNER - THICK, NOTCH, INNER, 'z+');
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

/** Water and power find their way across the roof, and a small pressure tank stands in the corner. */
function hoses(scene: Scene) {
  const b = scene.solid;
  const lying = (points: [number, number][], radius: number, style: Style) =>
    b.tube(
      curve(
        points.map(([x, z]) => [x, ROOF + radius, z]),
        12,
      ),
      radius,
      style,
      5,
    );
  const rubber: Style = { colour: '#26282a' };
  lying(
    [
      [-1.2, -4.6],
      [2.2, -3.4],
      [0.9, 0.6],
      [2.3, 1.6],
    ],
    0.024,
    rubber,
  );
  lying(
    [
      [-1.1, -4.4],
      [3, -3],
      [2, 0.4],
      [6.2, 1.1],
    ],
    0.016,
    rubber,
  );
  lying(
    [
      [1.2, -2.9],
      [2.3, -1.6],
      [3.4, -0.3],
      [5.1, 1.7],
    ],
    0.015,
    { colour: '#5d8394' },
  );
  b.turned(
    [6.35, ROOF, 1.3],
    [
      [0.13, 0],
      [0.17, 0.06],
      [0.17, 0.4],
      [0.12, 0.49],
      [0.02, 0.52],
    ],
    12,
    { ...PLASTIC, colour: '#b4beb8', light: LIGHT.one },
  );
}
