// The films of our jobs. tools/films.ts writes the list at the end of this file.

/** Lying or upright. */
export type Shape = 'wide' | 'tall';

/** One size of a film. */
export interface Quality {
  /** Its folder. */
  name: string;
  width: number;
  height: number;
  /** Bytes a second where the film needs most. */
  peak: number;
}

export interface Film {
  /** In media/. The end of the name changes with the content, so browsers may keep the files for a year. */
  folder: string;
  seconds: number;
  /** All sizes together. */
  bytes: number;
  /** Smallest first. */
  qualities: Quality[];
}

/** The name of the finished film without its shape: roof-wide.mp4 and roof-tall.mp4 are the film "roof". */
export type FilmName = 'roof' | 'house' | 'battery' | 'cupboard' | 'building' | 'sunset';

export const FILMS: Record<FilmName, Partial<Record<Shape, Film>>> = {
  roof: {},
  house: {},
  battery: {},
  cupboard: {},
  building: {},
  sunset: {},
};
