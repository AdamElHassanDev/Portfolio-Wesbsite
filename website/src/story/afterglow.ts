// What the Electrical chapter leaves behind: its word goes on glowing on the west wall while the camera moves away.
import { route } from '../world/lettering/cableRoute.ts';
import { add, clamp, mul, norm, placed, sub, type Vec } from '../world/math.ts';
import { WORDS } from '../world/parts.ts';
import type { Flare, Frame } from '../world/render/frame.ts';
import { WEST } from '../world/scene/plan.ts';
import type { Place } from './place.ts';

/** The cables after dark: pulled straight, with a quiet current in the red one. */
export const LIVE: Frame['cable'] = { pull: 1, current: [1.1, 0.42, 0.42, 0.22] };

/** The lamps that are the dots of the letters. Nobody sees them any more when the camera looks along the wall. */
export function lampsOfWord(eye: Vec, { language }: Place): Pick<Frame, 'dots' | 'flares'> {
  const inFront = WEST - eye[0];
  if (inFront < 0.4) return { dots: [], flares: [] };
  const { dots, size } = route(WORDS[language].cable);
  const strength = clamp(inFront / 8);
  const glow = (at: Vec, reach: number, colour: Vec): Flare => ({
    at: add(at, mul(norm(sub(eye, at)), reach)),
    reach,
    colour: mul(colour, strength),
    horizon: -2,
  });
  return {
    dots: dots.map(([, y, z]) => ({
      matrix: placed([WEST - 0.045 * size, y, z], -Math.PI / 2, 0.15 * size),
      colour: [0.525, 0.063, 0.0168],
      paint: 0,
      horizon: -2,
    })),
    flares: dots.flatMap((at) => [glow(at, size, [0.42, 0.08, 0.025]), glow(at, size * 0.17, [0.3, 0.3, 0.14])]),
  };
}
