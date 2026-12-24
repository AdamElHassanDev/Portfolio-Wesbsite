// The sketch of a chapter: what its still picture shows, in a few lines and very few bytes.
import type { Frame } from '../../src/world/render/frame.ts';
import { viewOf } from '../../src/world/render/renderer.ts';
import { lengthOf, type Stroke } from './join.ts';
import type { Weight } from './model.ts';
import { draw, type Picture } from './paper.ts';
import { survey, type World } from './survey.ts';
import { strokePath } from './svg.ts';
import { View, type Sheet } from './view.ts';

/** Bytes of a file before it is compressed. */
const LIMIT = 6000;

export function sketch(world: World, frame: Frame, sheet: Sheet) {
  const view = new View(viewOf(frame, sheet.width / sheet.height), frame.eye, sheet);
  const { model, flats } = survey(world, view);
  const picture = draw(model, view, [{ gap: 3.5, shortest: 3 }], flats);
  // The shortest lines say the least, so they go first until the file is small enough.
  for (let least = 6; ; least *= 1.15) {
    const text = write(without(picture, least * sheet.pixel), sheet);
    if (text.length <= LIMIT) return text;
  }
}

/** Leaves out whatever says less than `least`. Small things go as a whole, so nothing is left half drawn. */
function without({ levels, crowns }: Picture, least: number): Picture {
  const worth = (s: Stroke) => Math.sqrt(lengthOf(s) * s.size) * (s.weight === 'outline' ? 1.4 : 1) * 2 ** s.rank;
  return {
    levels: levels.map((strokes) => strokes.filter((s) => worth(s) > least)),
    crowns: crowns.filter((c) => c.size * 0.5 > least),
  };
}

function write({ levels: [strokes], crowns }: Picture, sheet: Sheet) {
  const { width, height, pixel } = sheet;
  const path = (weight: Weight, thick: number) => {
    const d = strokePath(strokes, weight, sheet, weight === 'detail' ? crowns : []);
    return d && `<path stroke-width="${+(thick * pixel).toFixed(1)}" d="${d}"/>`;
  };
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">${path('detail', 0.9)}${path('outline', 1.7)}</svg>\n`;
}
