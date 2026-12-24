// Runs in the page of tools/scene and gives it the pictures for link previews. Each one is a moment of the story,
// seen on a screen of an unusual shape, so a chapter that changes changes its preview too.
import type { Language } from '../../src/i18n/languages.ts';
import { CHAPTERS, type Clock, type Place } from '../../src/story/index.ts';
import { createSign } from '../../src/world/lettering/sign.ts';
import { RAD, transform } from '../../src/world/math.ts';
import type { Frame } from '../../src/world/render/frame.ts';
import { viewOf } from '../../src/world/render/renderer.ts';
import type { Shot } from '../scene/viewer.ts';

/** When the word of every chapter is complete and nothing moves, and what writes this word in the scene. */
const MOMENTS = {
  home: { chapter: 'open', t: 0, writer: 'sign' },
  solar: { chapter: 'solar', t: 0.5, writer: 'word' },
  electrical: { chapter: 'electrical', t: 0.5, writer: 'cable' },
  networks: { chapter: 'networks', t: 0.55, writer: 'wave' },
  software: { chapter: 'software', t: 0.7, writer: 'block' },
} as const;
export type Name = keyof typeof MOMENTS;

const clock: Clock = { time: 5, intro: 99, pointer: [0, 0], writing: { text: '', since: 99 } };

/** Small previews show only the square in the middle, so the word has to fit in there with some air around it. */
const SIDE = (innerHeight / innerWidth) * 0.94;

/**
 * On the page the sign makes room for the text beside it. Here there is no text, so the sign moves to the middle,
 * and the lens gets wider until the whole name fits into the square. The upper edge of the sign stays where it was.
 */
function centred(frame: Frame, language: Language): Frame {
  if (!frame.sign) return frame;
  const { matrix } = frame.sign;
  const { width, height } = createSign(language === 'ar' ? 'arabic' : 'latin');
  const view = viewOf(frame, innerWidth / innerHeight);
  const [[left, top], [right]] = [0, width].map((x) => transform(view, transform(matrix, [x, height, 0])));
  const [across = 0, up = 0] = frame.shift ?? [];
  const smaller = Math.min(1, (2 * SIDE) / (right - left));
  return {
    ...frame,
    fov: (2 * Math.atan(Math.tan((frame.fov * RAD) / 2) / smaller)) / RAD,
    shift: [((left + right) / 2 + across) * smaller, (top + up) * smaller - top],
  };
}

/** In a small picture the rings that write the word need twice the light they have on a large screen. */
function brighter(frame: Frame): Frame {
  if (!frame.wave) return frame;
  const [strength, ...rest] = frame.wave.now;
  return { ...frame, wave: { ...frame.wave, now: [strength * 2, ...rest] } };
}

function preview(name: Name, language: Language): Shot {
  const { chapter, t, writer } = MOMENTS[name];
  const place: Place = { width: innerWidth, height: innerHeight, free: [-SIDE, -0.94, SIDE, 0.94], language };
  const frame = CHAPTERS[chapter](t, place, clock);
  if (!frame[writer]) throw new Error(`The chapter "${chapter}" has no ${writer}, so its picture would have no word.`);
  return { chapter, t, clock, frame: brighter(centred(frame, language)) };
}

Object.assign(window, { preview });
