// The west wall in the afternoon. A tangle of cables pulls itself straight into a word, and the lamp of its dot goes on.
import type { Vec } from '../world/math.ts';
import { route } from '../world/lettering/cableRoute.ts';
import { WORDS } from '../world/parts.ts';
import type { Frame } from '../world/render/frame.ts';
import { BOARD, WEST } from '../world/scene/plan.ts';
import { blend, during, ease } from './blend.ts';
import { calm } from './calm.ts';
import { fit } from './framing.ts';
import { afternoon, dusk } from './handover.ts';
import type { Clock, Place } from './place.ts';

/** Corners of a rectangle on the west wall. */
const onWall = (z0: number, y0: number, z1: number, y1: number, x = WEST): Vec[] =>
  [y0, y1].flatMap((y) => [z0, z1].map((z) => [x, y, z]));

const wide = (place: Place) => place.free[2] - place.free[0] > 0 && place.width > place.height * 1.1;

/** The whole wall with everything that hangs on it, seen along the wall from the side of the board. */
function wall(place: Place, clock: Clock, k: number): Frame {
  const word = route(WORDS[place.language].cable).corners;
  const [z0, z1] = [word[0][2], word[1][2]];
  const points = [...word, ...onWall(z0 - 0.5, 5.6, z1 - 3, 5.8)];
  if (wide(place)) points.push(...onWall(BOARD.z, 0.5, BOARD.z + 0.5, 1.6, WEST - 0.2));
  return {
    ...calm(clock),
    ...fit(
      { points, from: [-1, 0.06 - 0.05 * k, wide(place) ? 0.55 + 0.15 * k : 0.7 + 0.15 * k], fov: 50, margin: 0.05 },
      place,
    ),
    exposure: 0.62,
    sun: { height: 26 - 7 * k, azimuth: 230 + 16 * k },
    shadow: { middle: [-9, 2.5, 1.5], reach: 13, blur: 0.03 },
    cable: { pull: 0, current: [0, 0, 0, 0] },
  };
}

function board(place: Place, clock: Clock): Frame {
  const { z, y, width, height, depth } = BOARD;
  const points = onWall(z - width / 2, y, z + width / 2, y + height, WEST - depth);
  return {
    ...calm(clock),
    ...fit({ points, from: [-1, 0.05, 0.02], fov: 30, margin: 0.3, nearest: 1 }, place),
    exposure: 0.8,
    sun: { height: 1, azimuth: 262 },
    shadow: { middle: [-9, 1.5, 8], reach: 5, blur: 0.03 },
    lamps: [0.3, 0.3, 0.2, 0.5],
    cable: { pull: 1, current: [1.2, 0, 0.5, 0] },
    board: 1,
  };
}

export function electrical(t: number, place: Place, clock: Clock): Frame {
  if (t >= 0.95) return dusk(place, clock);
  const pull = during(0.12, 0.45, t);
  const now = wall(place, clock, ease(during(0.1, 0.46, t)));
  const frame = blend(
    blend(afternoon(place, clock), now, ease(during(0, 0.14, t))),
    board(place, clock),
    ease(during(0.6, 0.74, t)),
  );
  return { ...frame, cable: { pull, current: [0, 0, 0, 0] }, board: during(0.56, 0.58, t) };
}
