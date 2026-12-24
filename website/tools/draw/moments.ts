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
  /** As wide and high in relation to each other as the picture. */
  sheet: Record<Shape, Sheet>;
  /** The part of the picture where the word stands. In Arabic it is the other way round. */
  free: Record<Shape, Area>;
}

const SERVICE: Omit<Moment, 'at'> = {
  sheet: { wide: { width: 1500, height: 1200, pixel: 1.5 }, tall: { width: 800, height: 800, pixel: 1.9 } },
  free: { wide: [-0.77, -0.6, 0.77, 0.6], tall: [-0.96, -0.64, 0.96, 0.64] },
};

/** A sketch lies exactly on its picture, so moments, shapes and places are the same as in tools/stills.ts. */
export const MOMENTS: Record<Chapter, Moment> = {
  open: {
    at: 0,
    sheet: { wide: { width: 1920, height: 960, pixel: 1.4 }, tall: { width: 900, height: 1600, pixel: 2.1 } },
    free: { wide: [-1, -1, 1, 0.94], tall: [-1, 0.15, 1, 0.95] },
  },
  solar: { at: 0.5, ...SERVICE },
  electrical: { at: 0.6, ...SERVICE },
  networks: { at: 0.6, ...SERVICE },
  software: { at: 0.6, ...SERVICE },
};

const CLOCK: Clock = { time: 5, intro: 99, pointer: [0, 0], writing: { text: '', since: 99 } };

/** What a sketch shows, and how it lies in the page. */
export interface Motif {
  frame: Frame;
  sheet: Sheet;
  language: Language;
  /** Never cut off when the window has another shape: the middle, and in the opening the sign at the top. */
  anchor: string;
}

export function motif(chapter: Chapter, shape: Shape, language: Language): Motif {
  const { at, ...moment } = MOMENTS[chapter];
  const [sheet, free] = [moment.sheet[shape], moment.free[shape]];
  const [left, bottom, right, top] = free;
  const back = language === 'ar';
  const place = { ...sheet, free: back ? ([-right, bottom, -left, top] satisfies Area) : free, language };
  const side = shape === 'tall' ? 'xMid' : back ? 'xMin' : 'xMax';
  return {
    frame: CHAPTERS[chapter](at, place, CLOCK),
    sheet,
    language,
    anchor: chapter === 'open' ? `${side}YMin` : 'xMidYMid',
  };
}
