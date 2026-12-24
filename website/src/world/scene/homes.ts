/** The houses of the neighbours: the middle of each in metres, how far it is turned, its size, and its roof. */
export interface Home {
  x: number;
  z: number;
  angle: number;
  wide: number;
  deep: number;
  floors: number;
  roof: 'red' | 'flat';
}

const home = (
  x: number,
  z: number,
  angle: number,
  wide: number,
  deep: number,
  floors: number,
  roof: 'red' | 'flat',
): Home => ({ x, z, angle, wide, deep, floors, roof });

export const HOMES: Home[] = [
  home(-33, -19, 0.2, 12, 10, 2, 'red'),
  home(-46, 8, -0.15, 13, 10, 2, 'flat'),
  home(-62, -26, 0.35, 12, 11, 3, 'flat'),
  home(-30, -52, 0.1, 13, 10, 2, 'red'),
  home(-84, 2, 0, 14, 10, 3, 'red'),
  home(-70, -66, 0.4, 13, 11, 2, 'red'),
  home(-104, -34, 0.2, 14, 12, 3, 'flat'),
  home(-48, -92, 0.3, 13, 10, 3, 'red'),
  home(-118, -84, 0.5, 14, 12, 2, 'red'),
  home(-90, -122, 0.2, 13, 10, 3, 'flat'),
  home(-136, -20, 0.1, 13, 11, 2, 'red'),
  home(-150, -110, 0.3, 14, 12, 3, 'red'),
  home(-128, -150, 0.6, 14, 11, 2, 'flat'),
  home(-8, -84, -0.1, 13, 11, 3, 'flat'),
  home(-20, -128, 0.2, 14, 11, 2, 'red'),
  home(-66, -168, 0.1, 13, 12, 3, 'red'),
  home(12, -52, -0.25, 12, 10, 2, 'red'),
  home(30, -92, -0.1, 14, 11, 3, 'red'),
  home(37, -40, -0.3, 13, 11, 2, 'red'),
  home(58, -74, -0.2, 14, 11, 3, 'flat'),
  home(16, -150, 0.1, 14, 11, 3, 'flat'),
  home(52, -130, 0, 14, 12, 2, 'red'),
  home(-190, -70, 0.3, 15, 12, 3, 'flat'),
  home(-176, -170, 0.2, 14, 12, 2, 'red'),
  home(66, -30, -0.4, 13, 11, 2, 'flat'),
  home(84, -104, -0.2, 15, 12, 3, 'red'),
];
