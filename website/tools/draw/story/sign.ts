// The sign with the name on the hill.
import type { Language } from '../../../src/i18n/languages.ts';
import { createSign } from '../../../src/world/lettering/sign.ts';
import { transform, type Matrix } from '../../../src/world/math.ts';
import type { Model } from '../model.ts';
import { letters, type Letter } from './letters.ts';

/** The face of a letter stands so far in front of its back. */
const DEPTH = 1.4;

export function sign(model: Model, matrix: Matrix, language: Language) {
  const { outlines } = createSign(language === 'ar' ? 'arabic' : 'latin');
  const list = outlines.map(([path, down]): Letter => [path, 0, down]);
  letters(model, list, ([x, y]) => transform(matrix, [x, y, DEPTH]).slice(0, 3));
}
