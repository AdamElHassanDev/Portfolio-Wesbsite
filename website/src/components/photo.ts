// The files of a photo: two formats, several widths, and a tiny one to begin with.
import type { ImageMetadata } from 'astro';
import { getImage } from 'astro:assets';
import type { Job } from '../content/business.ts';

const FILES = import.meta.glob<{ default: ImageMetadata }>('../assets/jobs/*.webp', { eager: true });
const FORMATS = [
  ['avif', 55],
  ['webp', 78],
] as const;
const WIDTHS = [360, 540, 800, 1200, 1600];

/** The upright version of the first photo, for phones. */
type Photo = Job | 'roof-tall';

export function file(name: Photo) {
  const found = FILES[`../assets/jobs/${name}.webp`];
  if (!found) throw new Error(`There is no photo ${name}. Run: python tools/jobs.py ${name}`);
  return found.default;
}

/** Best format first, as the browser takes the first one it understands. */
export function sources(name: Photo) {
  const src = file(name);
  const widths = [...WIDTHS.filter((width) => width < 0.85 * src.width), src.width];
  return Promise.all(
    FORMATS.map(async ([format, quality]) => {
      const images = await Promise.all(widths.map((width) => getImage({ src, width, format, quality })));
      return {
        type: `image/${format}`,
        srcset: images.map((image, i) => `${image.src} ${widths[i]}w`).join(', '),
        width: src.width,
        height: src.height,
        largest: images.at(-1)!.src,
      };
    }),
  );
}

/** A picture of 32 pixels, shown out of focus until the real one has arrived. */
export const preview = (name: Photo) => getImage({ src: file(name), width: 32, format: 'webp', quality: 50 });
