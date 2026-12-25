// The files of a picture of our work: two formats in several widths, and a tiny one to begin with.
import type { ImageMetadata } from 'astro';
import { getImage } from 'astro:assets';
import { FILMS, type FilmName, type Shape } from '../content/films.ts';
import { filmOf, type Job } from '../content/jobs.ts';

const FILES = import.meta.glob<{ default: ImageMetadata }>('../assets/jobs/*.webp', { eager: true });
const POSTERS = import.meta.glob<{ default: ImageMetadata }>('../assets/posters/*-last.webp', { eager: true });

/** Best format first, as the browser takes the first one it understands. Few need the second, so it has fewer widths. */
const FORMATS = [
  { format: 'avif', quality: 52, widths: [480, 720, 1080, 1440, 1920, 2560] },
  { format: 'webp', quality: 76, widths: [720, 1600] },
] as const;

export function photo(job: Job) {
  const found = FILES[`../assets/jobs/${job}.webp`]?.default;
  if (!found) throw new Error(`There is no photo "${job}" yet. Run: node tools/jobs.ts ${job}`);
  return found;
}

/** The last picture of a film, which shows the finished work. */
export function poster(film: FilmName, shape: Shape) {
  const found = POSTERS[`../assets/posters/${film}-${shape}-last.webp`]?.default;
  if (!found)
    throw new Error(`There is no picture of the film "${film}" yet. Run: node tools/films.ts --from <folder>`);
  return found;
}

/** The photo of a job, or the last picture of its film. */
export function stillOf(job: Job) {
  const film = filmOf(job);
  return film ? poster(film, FILMS[film].wide ? 'wide' : 'tall') : photo(job);
}

/** Every format with its widths, for a <source>. */
export const sources = (src: ImageMetadata) =>
  Promise.all(
    FORMATS.map(async ({ format, quality, widths }) => {
      const largest = Math.min(src.width, widths.at(-1)!);
      // A width just below the largest would be a second file with nothing new in it.
      const steps = [...widths.filter((width) => width < 0.85 * largest), largest];
      const images = await Promise.all(steps.map((width) => getImage({ src, width, format, quality })));
      return {
        type: `image/${format}`,
        srcset: images.map((image, i) => `${image.src} ${steps[i]}w`).join(', '),
        width: src.width,
        height: src.height,
        largest: images.at(-1)!.src,
      };
    }),
  );

/** A picture of 32 dots, shown out of focus until the real one has arrived. */
export const preview = async (src: ImageMetadata) =>
  (await getImage({ src, width: 32, format: 'webp', quality: 50 })).src;
