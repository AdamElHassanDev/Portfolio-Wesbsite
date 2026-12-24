// The moment of each chapter that is shown as a still picture, and the sheets its sketches are drawn on.
import type { Language } from '../../src/i18n/languages.ts';
import { CHAPTERS, type Area, type Clock } from '../../src/story/index.ts';
import type { Frame } from '../../src/world/render/frame.ts';
import type { Sheet } from './view.ts';

export type Chapter = keyof typeof CHAPTERS;
export type Shape = 'wide' | 'tall';

interface Moment {
  /** Progress of the chapter, from 0 to 1. */
  at: number;
  sheet: Record<Shape, Sheet>;
  /** The part of the picture where the word stands. In Arabic it is the other way round. */
  free: Record<Shape, Area>;
}

const SERVICE: Omit<Moment, 'at'> = {
  sheet: { wide: { width: 1500, height: 1000, pixel: 1.5 }, tall: { width: 800, height: 1000, pixel: 1.9 } },
  free: { wide: [-0.74, -0.84, 0.74, 0.84], tall: [-0.98, -0.72, 0.98, 0.72] },
};

/** The same moments as in tools/stills.ts, because a sketch and its picture must lie on top of each other. */
export const MOMENTS: Record<Chapter, Moment> = {
  open: {
    at: 0,
    sheet: { wide: { width: 1920, height: 1080, pixel: 1.4 }, tall: { width: 900, height: 1900, pixel: 2.1 } },
    free: { wide: [-0.28, -1, 1, 1], tall: [-1, -0.16, 1, 1] },
  },
  solar: { at: 0.4, ...SERVICE },
  electrical: { at: 0.5, ...SERVICE },
  networks: { at: 0.55, ...SERVICE },
  software: { at: 0.55, ...SERVICE },
};

const CLOCK: Clock = { time: 5, intro: 99, pointer: [0, 0], writing: { text: '', since: 99 } };

/** What the camera of the story shows at that moment. */
export function frameOf(chapter: Chapter, shape: Shape, language: Language): Frame {
  const { at, sheet, free } = MOMENTS[chapter];
  const { width, height } = sheet[shape];
  const [left, bottom, right, top] = free[shape];
  const area: Area = language === 'ar' ? [-right, bottom, -left, top] : free[shape];
  return CHAPTERS[chapter](at, { width, height, free: area, language }, CLOCK);
}
