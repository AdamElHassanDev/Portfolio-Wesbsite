// The screens on which the chapters are tried, with the text where the page puts it, and the moments that are looked at.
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

/** A clock for everything that does not depend on it. */
export const CLOCK: Clock = { time: 5, intro: 99, pointer: [0, 0], writing: { text: '', since: 99 } };

/** Moments from one to another, both included, with the same way between them. */
export const steps = (from: number, to: number, count: number) =>
  Array.from({ length: count + 1 }, (_, i) => from + ((to - from) * i) / count);
