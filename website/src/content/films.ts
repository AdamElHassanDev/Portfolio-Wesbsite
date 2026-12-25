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

/**
 * The name of the finished film without its shape: roof-wide.mp4 and roof-tall.mp4 are the film "roof". A film with words
 * to read has another one for every language: office-ar-tall.mp4 is the film "office-ar".
 */
export type FilmName =
  'roof' | 'house' | 'battery' | 'cupboard' | 'sunset' | 'village' | 'office' | 'office-ar' | 'office-fr';

/** The folder of every film, in media/. */
export const foldersOfFilms = () =>
  Object.values(FILMS).flatMap((shapes) => Object.values(shapes).map(({ folder }) => folder));

export const FILMS: Record<FilmName, Partial<Record<Shape, Film>>> = {
  roof: {
    wide: {
      folder: 'roof-wide-ef69b88b',
      seconds: 3.34,
      bytes: 2922473,
      qualities: [
        { name: '240', width: 426, height: 240, peak: 28837 },
        { name: '360', width: 640, height: 360, peak: 68962 },
        { name: '540', width: 960, height: 540, peak: 143007 },
        { name: '720', width: 1280, height: 720, peak: 281864 },
        { name: '1080', width: 1920, height: 1080, peak: 563004 },
      ],
    },
    tall: {
      folder: 'roof-tall-b1917617',
      seconds: 3.34,
      bytes: 2482079,
      qualities: [
        { name: '358', width: 286, height: 358, peak: 29175 },
        { name: '538', width: 430, height: 538, peak: 67822 },
        { name: '806', width: 644, height: 806, peak: 145381 },
        { name: '1072', width: 858, height: 1072, peak: 286821 },
        { name: '1350', width: 1080, height: 1350, peak: 399957 },
      ],
    },
  },
  house: {
    wide: {
      folder: 'house-wide-19899675',
      seconds: 5.31,
      bytes: 4507551,
      qualities: [
        { name: '240', width: 426, height: 240, peak: 23624 },
        { name: '360', width: 640, height: 360, peak: 60190 },
        { name: '540', width: 960, height: 540, peak: 126749 },
        { name: '720', width: 1280, height: 720, peak: 271543 },
        { name: '1080', width: 1920, height: 1080, peak: 561182 },
      ],
    },
    tall: {
      folder: 'house-tall-6a6a88ea',
      seconds: 3.87,
      bytes: 2860907,
      qualities: [
        { name: '358', width: 286, height: 358, peak: 23477 },
        { name: '538', width: 430, height: 538, peak: 61912 },
        { name: '806', width: 644, height: 806, peak: 128363 },
        { name: '1072', width: 858, height: 1072, peak: 261652 },
        { name: '1350', width: 1080, height: 1350, peak: 368245 },
      ],
    },
  },
  battery: {
    tall: {
      folder: 'battery-tall-f1330a28',
      seconds: 8.1,
      bytes: 6667741,
      qualities: [
        { name: '426', width: 240, height: 426, peak: 24084 },
        { name: '640', width: 360, height: 640, peak: 53484 },
        { name: '960', width: 540, height: 960, peak: 108897 },
        { name: '1280', width: 720, height: 1280, peak: 222908 },
        { name: '1920', width: 1080, height: 1920, peak: 469414 },
      ],
    },
  },
  cupboard: {
    tall: {
      folder: 'cupboard-tall-44c8dbcf',
      seconds: 5.63,
      bytes: 4097862,
      qualities: [
        { name: '426', width: 240, height: 426, peak: 19866 },
        { name: '640', width: 360, height: 640, peak: 41000 },
        { name: '960', width: 540, height: 960, peak: 100649 },
        { name: '1280', width: 720, height: 1280, peak: 212135 },
        { name: '1920', width: 1080, height: 1920, peak: 414084 },
      ],
    },
  },
  sunset: {
    tall: {
      folder: 'sunset-tall-9023bf93',
      seconds: 6.97,
      bytes: 5419979,
      qualities: [
        { name: '426', width: 240, height: 426, peak: 25935 },
        { name: '640', width: 360, height: 640, peak: 59308 },
        { name: '960', width: 540, height: 960, peak: 129842 },
        { name: '1280', width: 720, height: 1280, peak: 252999 },
        { name: '1920', width: 1080, height: 1920, peak: 501598 },
      ],
    },
  },
  village: {
    wide: {
      folder: 'village-wide-231b62e4',
      seconds: 6.8,
      bytes: 5763279,
      qualities: [
        { name: '240', width: 426, height: 240, peak: 23469 },
        { name: '360', width: 640, height: 360, peak: 54958 },
        { name: '540', width: 960, height: 540, peak: 122690 },
        { name: '720', width: 1280, height: 720, peak: 228099 },
        { name: '1080', width: 1920, height: 1080, peak: 449756 },
      ],
    },
    tall: {
      folder: 'village-tall-3afb6755',
      seconds: 6.8,
      bytes: 4842776,
      qualities: [
        { name: '358', width: 286, height: 358, peak: 24239 },
        { name: '538', width: 430, height: 538, peak: 55671 },
        { name: '806', width: 644, height: 806, peak: 119278 },
        { name: '1072', width: 858, height: 1072, peak: 233591 },
        { name: '1350', width: 1080, height: 1350, peak: 334248 },
      ],
    },
  },
  office: {
    tall: {
      folder: 'office-tall-50123ca9',
      seconds: 9.6,
      bytes: 1953243,
      qualities: [
        { name: '426', width: 240, height: 426, peak: 12265 },
        { name: '640', width: 360, height: 640, peak: 21027 },
        { name: '960', width: 540, height: 960, peak: 35579 },
        { name: '1280', width: 720, height: 1280, peak: 63604 },
        { name: '1920', width: 1080, height: 1920, peak: 100602 },
      ],
    },
  },
  'office-ar': {
    tall: {
      folder: 'office-ar-tall-84b9a9b5',
      seconds: 9.6,
      bytes: 1831514,
      qualities: [
        { name: '426', width: 240, height: 426, peak: 11147 },
        { name: '640', width: 360, height: 640, peak: 20061 },
        { name: '960', width: 540, height: 960, peak: 34243 },
        { name: '1280', width: 720, height: 1280, peak: 59903 },
        { name: '1920', width: 1080, height: 1920, peak: 98798 },
      ],
    },
  },
  'office-fr': {
    tall: {
      folder: 'office-fr-tall-2a8a549a',
      seconds: 9.6,
      bytes: 2166023,
      qualities: [
        { name: '426', width: 240, height: 426, peak: 12567 },
        { name: '640', width: 360, height: 640, peak: 22442 },
        { name: '960', width: 540, height: 960, peak: 40978 },
        { name: '1280', width: 720, height: 1280, peak: 67245 },
        { name: '1920', width: 1080, height: 1920, peak: 108480 },
      ],
    },
  },
};
