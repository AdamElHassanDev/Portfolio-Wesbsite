// The apartment block across the valley: where it stands, how many windows it has and how bright they are.
import type { Language } from '../i18n/languages.ts';
import { setText, type WindowText } from '../world/lettering/windows.ts';
import type { Vec } from '../world/math.ts';
import type { Frame } from '../world/render/frame.ts';
import type { Clock, Place } from './place.ts';

/** Columns and rows of windows. */
export type Grid = [columns: number, rows: number];

const NAME: Record<Language, string> = { en: 'Software', ar: 'برمجيات', fr: 'Logiciels' };
/** The lowest floor of the block, in the middle of its front. */
export const AT: Vec = [34, 4, -200];

/** Very wide screens get a longer block. This only depends on the screen, so nothing changes while texts come and go. */
export const windows = ({ width, height }: Place): Grid => (width / height > 2.2 ? [72, 20] : [48, 24]);

/** What a visitor writes, or else the name of the service. */
export const written = (text: string, language: Language, grid: Grid) =>
  setText(text.trim() || NAME[language], ...grid);

/** The block with the lamps in its windows. Neighbours who are still awake have weak ones. */
export function lit(grid: Grid, lamps: Float32Array, { awake }: WindowText): NonNullable<Frame['block']> {
  const light = new Uint8Array(lamps.length);
  // Weak lamps need fine steps, so the picture holds the root of the brightness.
  lamps.forEach((v, i) => (light[i] = Math.round(Math.sqrt(Math.max(v, awake[i] * 0.055)) * 255)));
  return { columns: grid[0], rows: grid[1], at: AT, light };
}

/** The block before anybody writes. */
export function asleep(place: Place, { writing }: Clock) {
  const grid = windows(place);
  return lit(grid, new Float32Array(grid[0] * grid[1]), written(writing.text, place.language, grid));
}
