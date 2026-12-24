// The sign with the name: its letters, the steel that carries them, and the hill below.
import type { Language } from '../../../src/i18n/languages.ts';
import { hill } from '../../../src/world/lettering/hill.ts';
import { scaffold } from '../../../src/world/lettering/scaffold.ts';
import { PLATES, createSign } from '../../../src/world/lettering/sign.ts';
import { Letters } from '../../../src/world/lettering/solid.ts';
import { mix, transform, type Matrix, type Vec } from '../../../src/world/math.ts';
import type { Model, Point } from '../model.ts';
import type { Flat } from '../paper.ts';
import type { View } from '../view.ts';
import { letters, type Letter } from './letters.ts';

/** The face of a letter stands so far in front of its back. */
const DEPTH = 1.4;
/** Only the posts and the edge of the walkway are drawn, not the thinner bars between them. */
const THICK = { post: 0.17, walkway: 0.12 };

/** Remembers the bars of the scaffold instead of building them. */
class Bars extends Letters {
  readonly list: { from: Vec; to: Vec; thick: number }[] = [];

  override bar(from: Vec, to: Vec, thick: number) {
    this.list.push({ from, to, thick });
  }
}

export function sign(model: Model, view: View, matrix: Matrix, language: Language): Flat[] {
  const script = language === 'ar' ? 'arabic' : 'latin';
  const place = (p: Vec) => transform(matrix, p).slice(0, 3);
  const list = createSign(script).outlines.map(([path, down]): Letter => [path, 0, down]);
  letters(model, list, ([x, y]) => place([x, y, DEPTH]));

  const plate = PLATES[script];
  const steel = new Bars();
  const ground = hill(steel, plate, script === 'latin' ? 1 : -1);
  scaffold(steel, plate, ground);
  for (const { from, to, thick } of steel.list) {
    if (thick === THICK.walkway) model.line([place(from), place(to)]);
    // Behind the letters the posts would only disturb them.
    if (thick === THICK.post) model.line([place(from), place([to[0], plate.low, to[2]])], { rank: 2, set: 'posts' });
  }
  return crest(view, (x, z) => place([x, ground(x, z), z]), plate.width);
}

/** The line of the hill against the sky, as a shape on the sheet. */
function crest(view: View, at: (x: number, z: number) => Vec, width: number): Flat[] {
  const points: Point[] = [];
  let near = 0;
  for (let x = -60; x <= width + 60; x += 1.5) {
    const slope = Array.from({ length: 24 }, (_, i) => view.spot(at(x, mix(-12, 40, i / 23)))).filter(
      (s) => s !== null,
    );
    if (!slope.length) continue;
    const top = slope.reduce((a, b) => (b[1] < a[1] ? b : a));
    points.push([top[0], top[1]]);
    near = Math.max(near, top[2]);
  }
  if (points.length < 2) return [];
  points.sort((a, b) => a[0] - b[0]);
  const bottom = view.sheet.height * 2;
  const shape: Point[] = [...points, [points[points.length - 1][0], bottom], [points[0][0], bottom]];
  return [{ shape, near, strokes: [points], round: true, loose: 4, rank: 1 }];
}
