// Which size of a film suits this window and this line. Smooth comes before sharp.
import type { Quality } from '../../content/films.ts';

export interface Box {
  width: number;
  height: number;
}

/** A film uses only this part of the line. Then its first two seconds arrive in one, and the rest is always in time. */
const SHARE = 0.6;
/** Nobody sees more dots than this in a moving picture, but every phone would load them. */
const DENSITY = 1.5;
/** A film may be enlarged a little. */
const ENLARGED = 1.2;

/**
 * The smallest size that fills the box and that the line can carry.
 * @param line bytes a second
 * @param density dots of the screen in one pixel of the page
 */
export function best(qualities: Quality[], box: Box, line: number, density = 1): Quality {
  const dots = Math.min(density, DENSITY) / ENLARGED;
  const large = qualities.findIndex(({ width, height }) => width >= box.width * dots && height >= box.height * dots);
  const light = qualities.findLastIndex(({ peak }) => peak <= line * SHARE);
  return qualities[Math.max(0, Math.min(light, large < 0 ? qualities.length - 1 : large))];
}
