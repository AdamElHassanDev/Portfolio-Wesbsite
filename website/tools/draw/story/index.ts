// What the story adds to the world: the words, and what they are made of. Whatever the frame of a chapter has is drawn.
import type { Language } from '../../../src/i18n/languages.ts';
import { transform, type Matrix } from '../../../src/world/math.ts';
import { WORDS } from '../../../src/world/parts.ts';
import type { Frame } from '../../../src/world/render/frame.ts';
import { rounded, type Model } from '../model.ts';
import type { Flat } from '../paper.ts';
import type { View } from '../view.ts';
import { cables } from './cables.ts';
import { front } from './front.ts';
import { shadow, signal } from './light.ts';
import { sign } from './sign.ts';
import { street } from './street.ts';

/** Adds to the model, and returns what is drawn directly on the sheet. */
export function addStory(model: Model, view: View, frame: Frame, language: Language): Flat[] {
  if (frame.word) shadow(model, frame, frame.word, language);
  if (frame.cable) cables(model, frame.eye, WORDS[language].cable);
  if (frame.wave) signal(model, frame, frame.wave, language);
  if (frame.block) front(model, frame.block);
  for (const { matrix } of frame.dots) dot(model, matrix);
  return [
    ...(frame.sign ? sign(model, view, frame.sign.matrix, language) : []),
    ...(frame.block ? street(model, view, frame.block) : []),
  ];
}

/** The dot of the logo: 2.24 wide and 1.4 high. */
function dot(model: Model, matrix: Matrix) {
  const outline = rounded(-1.12, -0.7, 2.24, 1.4, 0.7, 10).map(([x, y]) => transform(matrix, [x, y, 0]).slice(0, 3));
  model.solid([outline], { silent: true });
  model.line([...outline, outline[0]], { round: true, weight: 'outline', rank: 3 });
}
