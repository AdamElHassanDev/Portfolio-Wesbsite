// The thin letters over the edge of the terrace. Nobody sees them, only the shadow they throw on the floor.
import type { Language } from '../i18n/languages.ts';
import { add, compass, mul, placed, type Matrix, type Vec } from '../world/math.ts';
import { EAST, SOUTH, TERRACE, WEST } from '../world/scene/plan.ts';

/** Edges of the letters in metres at their drawn size, and how large they stand on the terrace. */
interface Letters {
  width: number;
  low: number;
  high: number;
  size: number;
}

export const LETTERS: Record<Language, Letters> = {
  en: { width: 32.02, low: -0.14, high: 7.14, size: 0.335 },
  fr: { width: 42.6, low: -0.14, high: 7.32, size: 0.27 },
  ar: { width: 52.23, low: -2.15, high: 8.22, size: 0.205 },
};

/** The shadow of the parapet and of the flowers on it lies in front of the word, with a strip of light between the two. */
const PARAPET_TOP = TERRACE + 0.93;
const STRIP = 0.32;

const letters = (language: Language) => {
  const { width, low, high, size } = LETTERS[language];
  const base = PARAPET_TOP + STRIP - low * size;
  const west = (WEST + EAST - width * size) / 2;
  return { size, base, west, east: west + width * size, low: base + low * size, high: base + high * size };
};

const PLANE = SOUTH - 0.14;

export function thinLetters(language: Language): Matrix {
  const { west, base, size } = letters(language);
  return placed([west, base, PLANE], 0, size);
}

/** The corners of the shadow on the terrace floor. */
export function shadowOf(language: Language, sun: { height: number; azimuth: number }): Vec[] {
  const { west, east, low, high } = letters(language);
  const towards = compass(sun.azimuth, sun.height);
  return [west, east].flatMap((x) =>
    [low, high].map((y) => add([x, y, PLANE], mul(towards, (TERRACE - y) / towards[1]))),
  );
}
