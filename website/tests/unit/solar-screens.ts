// The screens on which the solar chapter is tried, with the text where the page puts it.
import type { Language } from '../../src/i18n/languages.ts';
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

export const nameOf = ({ width, height, language }: Place) => `${width}x${height} ${language}`;

export const CLOCK: Clock = { time: 5, intro: 99, pointer: [0, 0], writing: { text: '', since: 99 } };
