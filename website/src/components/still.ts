// The files of a still picture: two shapes, two formats, several widths. The page and its preload link use the same list.
import type { ImageMetadata } from 'astro';
import { getImage } from 'astro:assets';
import type { Service } from '../content/business.ts';
import type { Language } from '../i18n/index.ts';

export type StillName = 'open' | Service;
type Shape = 'tall' | 'wide';

const FILES = import.meta.glob<{ default: ImageMetadata }>('../assets/stills/*.webp', { eager: true });

export const SHAPES: Record<Shape, string> = { tall: '(orientation: portrait)', wide: '(orientation: landscape)' };
const FORMATS = [
  ['avif', 52],
  ['webp', 74],
] as const;

// A picture covers its part of the screen, so the height of the screen can decide how wide it has to be.
const CHAPTER = {
  tall: { widths: [480, 720, 1080], sizes: '100vw' },
  wide: { widths: [720, 1080, 1440, 1800], sizes: 'max(67vw, calc(125vh - 6rem))' },
};
const OPENING = {
  tall: { widths: [480, 720, 1080, 1440], sizes: 'max(100vw, calc(56vh - 4rem))' },
  wide: { widths: [960, 1440, 1920, 2400], sizes: 'max(100vw, calc(178vh - 9rem))' },
};

/** At the top of a service page the window is never taller than wide, so the wide shape is enough. */
const COLUMN = 'max(59vw, min(75vw, 123vh))';
const HEAD = {
  wide: {
    widths: [720, 960, 1200, 1440, 1800],
    sizes: `(min-width: 60rem) ${COLUMN}, (min-width: 40rem) and (orientation: landscape) ${COLUMN}, 113vw`,
  },
};

export function file(name: StillName, shape: Shape, language: Language) {
  const found = FILES[`../assets/stills/${name}-${shape}-${language}.webp`];
  if (!found) throw new Error(`No ${shape} picture of ${name} in ${language}. Run: node tools/stills.ts ${name}`);
  return found.default;
}

/** Best format first, as the browser takes the first one it understands. */
export function sources(name: StillName, language: Language, head = false) {
  const plan: Partial<Record<Shape, { widths: number[]; sizes: string }>> = head
    ? HEAD
    : name === 'open'
      ? OPENING
      : CHAPTER;
  return Promise.all(
    (['tall', 'wide'] as const).flatMap((shape) => {
      const part = plan[shape];
      if (!part) return [];
      const { widths, sizes } = part;
      return FORMATS.map(async ([format, quality]) => {
        const src = file(name, shape, language);
        const images = await Promise.all(widths.map((width) => getImage({ src, width, format, quality })));
        return {
          media: head ? undefined : SHAPES[shape],
          type: `image/${format}`,
          srcset: images.map((image, i) => `${image.src} ${widths[i]}w`).join(', '),
          sizes,
          src: images[1].src,
        };
      });
    }),
  );
}

/** A picture of 32 pixels, shown out of focus until the real one has arrived. */
export const preview = (name: StillName, shape: Shape, language: Language) =>
  getImage({ src: file(name, shape, language), width: 32, format: 'webp', quality: 50 });
