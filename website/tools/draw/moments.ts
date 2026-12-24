// The moment of each chapter that is shown as a still picture, and the sheets its sketches are drawn on.
import type { Area, CHAPTERS } from '../../src/story/index.ts';
import type { Sheet } from './view.ts';

export type Chapter = keyof typeof CHAPTERS;
export type Shape = 'wide' | 'tall';

export interface Moment {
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
