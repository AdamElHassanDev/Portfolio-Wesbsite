// The screens on which the chapters are tried, with the text where the page puts it, and the moments that are looked at.
import type { Language } from '../../src/i18n/languages.ts';
import { freeAt, type Gap, type Texts } from '../../src/scripts/stage/place.ts';
import type { Area, Clock, Place } from '../../src/story/place.ts';

const LANGUAGES: Language[] = ['en', 'ar', 'fr'];
const SIZES = [
  [1440, 900],
  [1920, 1080],
  [2560, 1080],
  [1024, 768],
  [768, 1024],
  [390, 844],
  [320, 568],
];

/** The text stands beside the picture on wide screens, on the right in Arabic, and below it on tall ones. */
function freeOn(width: number, height: number, language: Language): Area {
  const top = 1 - (2 * (width > 760 ? 88 : 64)) / height;
  if (width <= height) return [-1, -0.02, 1, top];
  const column = (2 * Math.min(width * 0.36, 480)) / width;
  return language === 'ar' ? [-1, -1, 1 - column, top] : [column - 1, -1, 1, top];
}

export const PLACES: Place[] = SIZES.flatMap(([width, height]) =>
  LANGUAGES.map((language) => ({ width, height, language, free: freeOn(width, height, language) })),
);

/** The texts of an upright screen: how high the sheets reach, and when they go and come. */
const sheets = (heights: number[], turns: number[], gaps: Gap[]): Texts => ({
  free: heights.map((height) => [-1, height, 1, 1]),
  open: [-1, -1, 1, 1],
  turns,
  gaps: [...gaps, null],
});

/**
 * Upright screens as the page measures them: a phone, a small one and a tablet. There the texts go and come while the
 * camera flies, so the free part is another one with every picture.
 */
const UPRIGHT: { width: number; height: number; language: Language; texts: Texts }[] = [
  {
    ...{ width: 393, height: 471, language: 'en' },
    texts: sheets(
      [0.074, -0.04, -0.159, -0.159, 0.049, 0.104, 0.104],
      [0.579, 0.79, 0.812, 0.762, 0.762, 0.99],
      [
        [0.4, 0.781, 1],
        [0.684, 0.878, 1],
        [0.717, 0.891, 1],
        [0.642, 0.887, 1],
        [0.642, 0.893, 1],
      ],
    ),
  },
  {
    ...{ width: 375, height: 374, language: 'ar' },
    texts: sheets(
      [0.1, 0.15, -0.005, -0.005, 0.267, 0.337, 0.337],
      [0.602, 0.801, 0.822, 0.775, 0.775, 0.99],
      [
        [0.4, 0.831, 1],
        [0.695, 0.9, 1],
        [0.727, 0.911, 1],
        [0.655, 0.917, 1],
        [0.655, 0.925, 1],
      ],
    ),
  },
  {
    ...{ width: 820, height: 966, language: 'fr' },
    texts: sheets(
      [-0.3, -0.288, -0.288, -0.288, -0.207, -0.114, -0.114],
      [0.486, 0.743, 0.77, 0.709, 0.709, 0.99],
      [
        [0.4, 0.669, 0.48],
        [0.637, 0.835, 1],
        [0.675, 0.852, 1],
        [0.589, 0.824, 1],
        [0.589, 0.838, 1],
      ],
    ),
  },
];

/** The same screens at any moment of the day. */
export const MOVING = UPRIGHT.map(({ texts, ...screen }) => (moment: number): Place => ({
  ...screen,
  free: freeAt(texts, moment),
}));

export const nameOf = ({ width, height, language }: Place) => `${width}x${height} ${language}`;

/** A clock for everything that does not depend on it. */
export const CLOCK: Clock = { time: 5, intro: 99, pointer: [0, 0], writing: { text: '', since: 99 } };

/** Moments from one to another, both included, with the same way between them. */
export const steps = (from: number, to: number, count: number) =>
  Array.from({ length: count + 1 }, (_, i) => from + ((to - from) * i) / count);
