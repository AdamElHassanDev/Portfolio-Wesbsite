// The moments that the home page shows as still pictures, and the sheets their sketches are drawn on.
import type { Language } from '../../src/i18n/languages.ts';
import { CHAPTERS, type Area, type Clock } from '../../src/story/index.ts';
import type { Frame } from '../../src/world/render/frame.ts';
import type { Sheet } from './view.ts';

/** The opening has two: the lit sign at night, and the sunset with which its film begins. */
export type Name = keyof typeof CHAPTERS | 'sunset';
export type Shape = 'wide' | 'tall';

interface Moment {
  /** Progress of the chapter, from 0 to 1. */
  at: number;
  /** As wide and high in relation to each other as the picture. */
  sheet: Record<Shape, Sheet>;
  /** Width of the window, in pixels of the page. A few things in the story depend on it. */
  window: Record<Shape, number>;
  /** The part of the picture where the word stands. In Arabic it is the other way round. */
  free: Record<Shape, Area>;
}

const SERVICE: Omit<Moment, 'at'> = {
  sheet: { wide: { width: 1500, height: 1200, pixel: 1.5 }, tall: { width: 800, height: 800, pixel: 1.9 } },
  window: { wide: 1800, tall: 1080 },
  free: { wide: [-0.77, -0.6, 0.77, 0.6], tall: [-0.96, -0.64, 0.96, 0.64] },
};

/** A sketch lies exactly on its picture, so moments, shapes and places are the same as in tools/stills.ts. */
export const MOMENTS: Record<Name, Moment> = {
  open: {
    at: 0,
    sheet: { wide: { width: 1920, height: 960, pixel: 1.4 }, tall: { width: 900, height: 1600, pixel: 2.1 } },
    window: { wide: 2400, tall: 1440 },
    free: { wide: [-1, -1, 1, 0.94], tall: [-1, 0.15, 1, 0.95] },
  },
  sunset: {
    at: 0,
    sheet: { wide: { width: 1920, height: 872, pixel: 1.3 }, tall: { width: 900, height: 1600, pixel: 2.1 } },
    window: { wide: 1536, tall: 390 },
    free: { wide: [-1, -1, 1, 1], tall: [-1, 0.2, 1, 1] },
  },
  solar: { at: 0.5, ...SERVICE },
  electrical: { at: 0.6, ...SERVICE },
  networks: { at: 0.6, ...SERVICE },
  software: { at: 0.6, ...SERVICE },
};

export interface Motif {
  frame: Frame;
  sheet: Sheet;
  language: Language;
}

/** What a sketch shows. */
export function motif(name: Name, shape: Shape, language: Language): Motif {
  const moment = MOMENTS[name];
  const [sheet, width, free] = [moment.sheet[shape], moment.window[shape], moment.free[shape]];
  const [left, bottom, right, top] = free;
  const area: Area = language === 'ar' ? [-right, bottom, -left, top] : free;
  const place = { width, height: (width * sheet.height) / sheet.width, free: area, language };
  const [chapter, time, intro] = name === 'sunset' ? (['open', 0, 0] as const) : ([name, 5, 99] as const);
  const clock: Clock = { time, intro, pointer: [0, 0], writing: { text: '', since: 99 } };
  return { frame: CHAPTERS[chapter](moment.at, place, clock), sheet, language };
}
