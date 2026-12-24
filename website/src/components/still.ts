// The files of a still picture: two shapes, two formats, several widths.
import type { ImageMetadata } from 'astro';
import { getImage } from 'astro:assets';
import type { Service } from '../content/business.ts';
import type { Language } from '../i18n/index.ts';

/** The opening has two pictures: at night the sign is lit, and at sunset its film begins. */
export type StillName = 'open' | 'sunset' | Service;
type Shape = 'tall' | 'wide';
type Plan = Partial<Record<Shape, { media?: string; widths: number[]; sizes: string }>>;

const FILES = import.meta.glob<{ default: ImageMetadata }>('../assets/stills/*.webp', { eager: true });

const FORMATS = [
  ['avif', 52],
  ['webp', 74],
] as const;

// A picture covers its part of the screen, so the height of the screen can decide how wide it has to be.
const CHAPTER: Plan = {
  tall: { media: '(orientation: portrait)', widths: [480, 720, 1080], sizes: '100vw' },
  wide: {
    media: '(orientation: landscape)',
    widths: [720, 1080, 1440, 1800],
    sizes: 'max(67vw, calc(125vh - 6rem))',
  },
};
/** Larger windows that are nearly square still get the tall shape, as in the living scene. Opening.astro knows it too. */
const OPENING = {
  tall: {
    media: '(orientation: portrait), (min-width: 48rem) and (max-aspect-ratio: 11/10)',
    widths: [480, 720, 1080, 1440],
    // Four fifths of its real size: nobody sees more on a phone, and many who get this picture have a poor line.
    sizes: 'max(80vw, calc(45vh - 3.25rem))',
  },
  wide: {
    media: '(orientation: landscape)',
    widths: [960, 1440, 1920, 2400],
    sizes: 'max(100vw, calc(200vh - 10rem))',
  },
};
/** Until the scene goes on from there. On phones it draws two pixels where the screen has three, so less is enough. */
const SUNSET = {
  tall: { ...OPENING.tall, widths: [720, 1080, 1440], sizes: 'max(60vw, calc(33vh - 3.5rem))' },
  wide: { ...OPENING.wide, sizes: 'max(100vw, calc(220vh - 11rem))' },
};

/** At the top of a service page the window is never taller than wide, so the wide shape is enough. */
const COLUMN = 'max(59vw, min(75vw, 123vh))';
const HEAD: Plan = {
  wide: {
    widths: [720, 960, 1200, 1440, 1800],
    sizes: `(min-width: 60rem) ${COLUMN}, (min-width: 40rem) and (orientation: landscape) ${COLUMN}, 113vw`,
  },
};

const planOf = (name: StillName, head: boolean): Plan =>
  head ? HEAD : name === 'open' ? OPENING : name === 'sunset' ? SUNSET : CHAPTER;

export function file(name: StillName, shape: Shape, language: Language) {
  const found = FILES[`../assets/stills/${name}-${shape}-${language}.webp`];
  if (!found) throw new Error(`No ${shape} picture of ${name} in ${language}. Run: node tools/stills.ts ${name}`);
  return found.default;
}

/** The browser takes the first one that suits it: shapes in the order of their plan, and the best format first. */
export function sources(name: StillName, language: Language, head = false) {
  const plan = planOf(name, head);
  return Promise.all(
    (['tall', 'wide'] as const).flatMap((shape) => {
      const part = plan[shape];
      if (!part) return [];
      const { media, widths, sizes } = part;
      return FORMATS.map(async ([format, quality]) => {
        const src = file(name, shape, language);
        const images = await Promise.all(widths.map((width) => getImage({ src, width, format, quality })));
        return {
          media,
          type: `image/${format}`,
          srcset: images.map((image, i) => `${image.src} ${widths[i]}w`).join(', '),
          sizes,
          src: images[1].src,
        };
      });
    }),
  );
}

/** Pictures of 32 pixels, shown out of focus until the real one has arrived. */
export async function previews(name: StillName, language: Language, head = false) {
  const { tall } = planOf(name, head);
  const tiny = (shape: Shape) => getImage({ src: file(name, shape, language), width: 32, format: 'webp', quality: 50 });
  return { wide: await tiny('wide'), tall: tall && { ...(await tiny('tall')), media: tall.media } };
}
