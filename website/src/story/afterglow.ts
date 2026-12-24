// What the Electrical chapter leaves behind: its word goes on glowing on the west wall while the camera moves away.
import { route } from '../world/lettering/cableRoute.ts';
import { clamp, type Vec } from '../world/math.ts';
import { WORDS } from '../world/parts.ts';
import type { Frame } from '../world/render/frame.ts';
import { WEST } from '../world/scene/plan.ts';
import { lampLight, lamps } from './lamps.ts';
import type { Place } from './place.ts';

/** Brightness of the current and its lamps after dark. By day they have to stand against the sun and shine with 1. */
export const AFTER_DARK = 0.42;

/** The cables after dark: pulled straight, with a quiet current in the red one. */
export const LIVE: Frame['cable'] = { pull: 1, current: [1.1, AFTER_DARK, 0.42, 0.22] };

/** The lamps of the word. Nobody sees them any more when the camera looks along the wall. */
export function lampsOfWord(eye: Vec, { language }: Place): Pick<Frame, 'dots' | 'flares'> {
  const inFront = WEST - eye[0];
  if (inFront < 0.4) return { dots: [], flares: [] };
  const way = route(WORDS[language].cable);
  const all = (value: number) => way.dots.map(() => value);
  return { dots: lamps(way, 1, all(1), AFTER_DARK), flares: lampLight(way, eye, all(clamp(inFront / 8))) };
}
