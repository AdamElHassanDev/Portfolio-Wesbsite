// What somebody has changed in the scene with a finger, in the names the shaders use.
import { BREAKERS } from '../scene/switchboard.ts';
import type { Frame } from './frame.ts';
import type { Value } from './gl.ts';

const LEVERS = BREAKERS.map(() => 0);
const NO_GLEAM = { from: 0, to: 0, place: 0, run: 0, strength: 0 };

/** The things that move also move their shadows. */
export const moved = ({ touched: { moved: list = [] } = {} }: Frame) => ({
  uMoved: list.length,
  ...(list.length && {
    uRooms: list.flatMap(({ room }) => room),
    uPlaces: list.flatMap(({ place }) => place),
  }),
});

export const touched = (frame: Frame): Record<string, Value> => {
  const { levers = LEVERS, rings = [], gleam = NO_GLEAM } = frame.touched ?? {};
  return {
    uLevers: levers,
    uWiped: [gleam.from, gleam.to],
    uGleam: [gleam.place, gleam.run, gleam.strength],
    uSent: rings.length,
    ...(rings.length && { uRings: rings.flat() }),
    ...moved(frame),
  };
};
