// The words that the story writes into the world, wherever the frame of a chapter has one.
import type { Language } from '../../src/i18n/languages.ts';
import { spell } from '../../src/world/lettering/alphabet.ts';
import { createSign } from '../../src/world/lettering/sign.ts';
import { TAU, add, compass, lerp, mul, transform, type Matrix, type Vec } from '../../src/world/math.ts';
import { WORDS } from '../../src/world/parts.ts';
import type { Frame } from '../../src/world/render/frame.ts';
import { ground } from '../../src/world/scene/land.ts';
import { TERRACE } from '../../src/world/scene/plan.ts';
import { around, filled, rings } from './letters.ts';
import type { Model, Point } from './model.ts';

/** An outline and how far it is moved to the right and down. */
type Letter = [path: string, right: number, down: number];

/** The face of a letter on the sign stands so far in front of its back. */
const DEPTH = 1.4;
/** Space between two letters, as in world/parts.ts. */
const GAP = { shadow: 120, rings: 92 };

export function writeWords(model: Model, frame: Frame, language: Language) {
  if (frame.sign) sign(model, frame.sign.matrix, language);
  if (frame.word) shadow(model, frame, frame.word, language);
  if (frame.wave) light(model, frame, frame.wave, language);
}

/** Letters are exact and strong, and hide what is behind them. */
function letters(model: Model, list: Letter[], place: (p: Point) => Vec) {
  const all = list.map(([path, right, down]) => rings(path, right, down));
  for (const letter of all) model.solid([filled(letter).map(place)], { silent: true });
  for (const { points, round } of around(all)) model.line(points.map(place), { round, weight: 'outline', rank: 3 });
}

/** The same place on the sheet, but close to the eye: light and shadow lie on everything, so nothing hides them. */
const upon = (eye: Vec, p: Vec) => lerp(eye, p, 0.05);

const inWorld = (matrix: Matrix, p: Vec): Vec => transform(matrix, p).slice(0, 3);

function sign(model: Model, matrix: Matrix, language: Language) {
  const { outlines } = createSign(language === 'ar' ? 'arabic' : 'latin');
  const list = outlines.map(([path, down]): Letter => [path, 0, down]);
  letters(model, list, ([x, y]) => inWorld(matrix, [x, y, DEPTH]));
}

/** Nobody sees the thin letters themselves, only where the sun throws their shadow. */
function shadow(model: Model, { eye, sun }: Frame, matrix: Matrix, language: Language) {
  const { outlines } = spell(WORDS[language].shadow, GAP.shadow);
  const towards = compass(sun.azimuth, sun.height);
  const list = outlines.map(([path, right]): Letter => [path, right, 0]);
  letters(model, list, ([x, y]) => {
    const letter = inWorld(matrix, [x, y, 0]);
    return upon(eye, add(letter, mul(towards, (TERRACE - letter[1]) / towards[1])));
  });
}

/** The word in the rings of the signal, and a few of the rings themselves around it. */
function light(model: Model, { eye }: Frame, wave: NonNullable<Frame['wave']>, language: Language) {
  const { outlines, width } = spell(WORDS[language].rings, GAP.rings);
  const list = outlines.map(([path, right]): Letter => [path, right, 0]);
  const heights = list.flatMap(([path]) => rings(path).flatMap((ring) => ring.flatMap(({ points }) => points)));
  const [low, high] = [Math.min(...heights.map((p) => p[1])), Math.max(...heights.map((p) => p[1]))];
  const [x, y, halfWidth, halfHeight] = wave.box;
  letters(model, list, (p) => {
    const across = x + ((p[0] * 200) / width - 1) * halfWidth;
    const up = y + (((p[1] - low) / (high - low)) * 2 - 1) * halfHeight;
    return upon(eye, onFloor(wave.view, across, up));
  });
  for (const reach of RINGS) model.line(ring(wave.from, reach), { round: true, rank: 1 });
}

/** The place on the floor of the terrace that a point of the word falls on. */
function onFloor(m: Matrix, across: number, up: number): Vec {
  const row = (i: number, k: number, share: number) => m[k * 4 + i] - share * m[k * 4 + 3];
  const [a, b, c] = [row(0, 0, across), row(0, 2, across), -row(0, 1, across) * TERRACE - row(0, 3, across)];
  const [d, e, f] = [row(1, 0, up), row(1, 2, up), -row(1, 1, up) * TERRACE - row(1, 3, up)];
  const all = a * e - b * d;
  return [(c * e - b * f) / all, TERRACE, (a * f - c * d) / all];
}

/** Metres from the router. */
const RINGS = [15, 19.5, 24, 28.5, 33];

/** Where a ring of the signal meets the ground. */
function ring([x, y, z]: Vec, reach: number): Vec[] {
  return Array.from({ length: 121 }, (_, i) => {
    const angle = (i / 120) * TAU;
    let spot: Vec = [x, 0, z];
    for (let k = 0; k < 4; k++) {
      const wide = Math.sqrt(reach ** 2 - (y - spot[1]) ** 2);
      const [px, pz] = [x + Math.cos(angle) * wide, z + Math.sin(angle) * wide];
      spot = [px, ground(px, pz) + 0.03, pz];
    }
    return spot;
  });
}
