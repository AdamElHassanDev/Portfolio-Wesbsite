// What somebody has changed in the scene with a finger, in the names the shaders use.
import { BREAKERS } from '../scene/switchboard.ts';
import type { Frame } from './frame.ts';
import type { Value } from './gl.ts';

const LEVERS = BREAKERS.map(() => 0);

export const touched = ({ touched: { levers = LEVERS, rings = [] } = {} }: Frame): Record<string, Value> => ({
  uLevers: levers,
  uSent: rings.length,
  ...(rings.length && { uRings: rings.flat() }),
});
