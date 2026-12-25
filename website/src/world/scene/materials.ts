import { LIGHT, type Style } from '../builder.ts';

/** Numbers the surface shader knows. Keep in step with render/shaders/surfaces.ts. */
export const MATERIAL = {
  plain: 0,
  plaster: 1,
  concrete: 2,
  tiles: 3,
  roof: 4,
  stone: 5,
  metal: 6,
  ground: 7,
  wood: 8,
  inside: 9,
  lamp: 10,
  farWindow: 11,
  cloth: 12,
  road: 13,
  bulb: 14,
  signal: 15,
  lever: 17,
  /** The walls of the house, whose stones are laid in masonry.ts. The extra number is the side of the house. */
  ashlar: 16,
  /** A single smooth stone: a sill, or the side of an opening. */
  dressed: 18,
} as const;

const M = MATERIAL;

export const CREAM: Style = { colour: '#ddd2bd', material: M.plaster };
export const WHITE: Style = { colour: '#dfdbd2', material: M.plaster };
export const CONCRETE: Style = { colour: '#a5a197', material: M.concrete };
export const CAP: Style = { ...CONCRETE, colour: '#bcb6a8' };
export const FLOOR: Style = { colour: '#8d8f8e', material: M.tiles };
export const PAVING: Style = { colour: '#a19b8c', material: M.tiles, light: LIGHT.map, density: 0.6 };
/** The red paint that seals the edges of a clay roof. */
export const PAINT: Style = { colour: '#8f594a', material: M.plaster };
export const ROOF: Style = { colour: '#a4644a', material: M.roof };
export const ASPHALT: Style = { colour: '#696763', material: M.road };
/** The limestone of the house: rough stones, those of the wall that the cables write on, large ones at the corners, smooth ones. */
export const ASHLAR = { colour: '#d6cbb6', material: M.ashlar } satisfies Style;
export const BLEACHED = { ...ASHLAR, colour: '#dccfb6' } satisfies Style;
export const CORNER_STONE = { ...ASHLAR, colour: '#d2c3a6' } satisfies Style;
export const DRESSED = { colour: '#e2d8c4', material: M.dressed } satisfies Style;
export const STONE: Style = { colour: '#c2b496', material: M.stone };
export const STEEL: Style = { colour: '#9da2a3', material: M.metal, light: LIGHT.one };
export const IRON: Style = { colour: '#1d2023', material: M.metal, light: LIGHT.one };
export const ALUMINIUM: Style = { colour: '#d8dad8', material: M.metal, light: LIGHT.one };
export const INSIDE: Style = { colour: '#efe4d0', material: M.inside, density: 0.55 };
export const WOOD: Style = { colour: '#74563f', material: M.wood };
export const PLASTIC: Style = { colour: '#d3d6d4', material: M.plain };
export const CLAY: Style = { colour: '#94664f', material: M.plain, light: LIGHT.one };
export const BARK: Style = { colour: '#63574b', material: M.wood };
