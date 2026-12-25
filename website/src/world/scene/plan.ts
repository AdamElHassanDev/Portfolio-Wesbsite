// The plan of the house, in metres: x points east, y up, z south.

/** Outer edges of the building. The living room under the clay roof reaches less far south than the terrace in front of it. */
export const WEST = -8;
export const EAST = 7.2;
export const NORTH = -8;
export const SOUTH = 11;

/** South faces of the living room and of the rooms beside it. */
export const LIVING_SOUTH = 3.4;
export const UPPER_SOUTH = 2.1;
/** The wall between those two parts, and the back wall of the living room. */
export const NOTCH = 0.4;
export const INNER = -1.6;

/** Heights of the terrace floor and of the flat roof. */
export const TERRACE = 3.2;
export const ROOF = 6.4;

/** So many courses of stone reach from the ground to the ridge, see masonry.ts. */
export const COURSES = 34;
/** The sides of the house that have a plan of their stones. */
export const SIDES = 8;
/** The colour of a stone in a single byte: 16 steps of light and 16 of blue, around the colour of its wall. */
export const SHORT = { dark: 0.64, light: 0.04, warm: -0.24, blue: 0.022, red: -0.44 };

/** The garden inside its stone wall. */
export const PLOT = { x0: -15, x1: 13.4, z0: -13, z1: 18 };

/** The distribution board on the west wall, where the three cables end: its middle and its lower edge. */
export const BOARD = { z: 9.5, y: 0.5, width: 0.86, height: 1.12, depth: 0.2 };
