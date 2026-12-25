/**
 * Which texture unit each picture of the scene lives in. Every graphics card has room for these 16. Most pictures are put
 * into their place once and stay there, so no two of them may share one.
 */
export const UNIT = {
  uSky: 0,
  uLight0: 1,
  uLight1: 2,
  uLight2: 3,
  uNoise: 4,
  uShadow: 5,
  uLeaves: 6,
  uHalo: 7,
  uPath: 8,
  uWord: 9,
  uGrid: 10,
  uGrain: 11,
  uRidges: 12,
  uJoints: 13,
  uBond: 14,
  uGrey: 15,
};
