// The files of a photo: two formats in several widths, and a tiny one to begin with.
import type { ImageMetadata } from 'astro';
import { getImage } from 'astro:assets';
import type { Job } from '../content/jobs.ts';

const FILES = import.meta.glob<{ default: ImageMetadata }>('../assets/jobs/*.webp', { eager: true });

/** Best format first, as the browser takes the first one it understands. Few need the second, so it has fewer widths. */
const FORMATS = [
  { format: 'avif', quality: 52, widths: [480, 720, 1080, 1440, 1920, 2560] },
  { format: 'webp', quality: 76, widths: [720, 1600] },
] as const;

/** Phones show an upright part of a wide photo. */
type Name = Job | `${Job}-upright`;

const find = (name: Name) => FILES[`../assets/jobs/${name}.webp`]?.default;

export function photo(job: Job) {
  const found = find(job);
  if (!found) throw new Error(`There is no photo "${job}" yet. Run: node tools/jobs.ts ${job}`);
  return found;
}

/** Only wide photos have it. */
export const uprightPhoto = (job: Job) => find(`${job}-upright`);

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
