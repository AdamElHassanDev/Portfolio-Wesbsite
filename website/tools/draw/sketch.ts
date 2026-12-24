// The sketch of a chapter: what its still picture shows, in a few lines and very few bytes.
import type { Language } from '../../src/i18n/languages.ts';
import type { Frame } from '../../src/world/render/frame.ts';
import { viewOf } from '../../src/world/render/renderer.ts';
import { lengthOf, type Stroke } from './join.ts';
import type { Weight } from './model.ts';
import { draw, sizeOf, type Picture } from './paper.ts';
import type { Hand } from './pen.ts';
import { survey, type World } from './survey.ts';
import { strokePath } from './svg.ts';
import { View, type Sheet } from './view.ts';
import { writeWords } from './words.ts';

/** Bytes of a file before it is compressed. */
const LIMIT = 6000;
const HANDS: Hand[] = [{ gap: 3.5, shortest: 3, smallest: 12 }];
/** The edges of walls often lie on those of other shapes. From this size on, in pixels, a shape hides things in any case. */
const LARGE = 300;

export function sketch(world: World, frame: Frame, sheet: Sheet, language: Language) {
  const view = new View(viewOf(frame, sheet.width / sheet.height), frame.eye, sheet);
  const { model, flats } = survey(world, view);
  writeWords(model, frame, language);
  const first = fitting(draw(model, view, HANDS, flats), sheet);
  // What is left out must not hide anything either, so the final picture is drawn without it.
  const drawn = new Set(first.picture.levels.flat().flatMap((stroke) => stroke.solids));
  const { lines, solids } = model;
  const rest = solids.filter((s) => s.silent || drawn.has(s) || view.extent(s.faces.flat()) > LARGE * sheet.pixel);
  const seen = flats.filter((f) => !f.arcs || isWorth(sizeOf(f.shape), first.least));
  return fitting(draw({ lines, solids: rest }, view, HANDS, seen), sheet).text;
}

/** The shortest lines say the least, so they go first until the file is small enough. */
function fitting(all: Picture, sheet: Sheet) {
  for (let least = 6 * sheet.pixel; ; least *= 1.1) {
    const picture = without(all, least, sheet);
    const text = write(picture, sheet);
    if (text.length <= LIMIT) return { picture, text, least };
  }
}

/** Whether a tree or bush of this size is drawn. */
const isWorth = (size: number, least: number) => size * 0.5 > least;

/** Shapes up to this size, in pixels, are drawn completely or not at all. */
const SMALL = 70;

/** Long lines say a lot, a short rest of a long line that is hidden elsewhere says nothing. */
function worth(stroke: Stroke, pixel: number) {
  const long = Math.max(lengthOf(stroke), stroke.whole);
  const alone = long * Math.min(1, long / stroke.size) ** 0.3;
  const says = stroke.size < SMALL * pixel ? Math.max(alone, stroke.size * 0.6) : alone;
  return says * (stroke.weight === 'outline' ? 1.4 : 1) * 2 ** stroke.rank;
}

/** Leaves out whatever says less than `least`. */
function without({ levels, crowns }: Picture, least: number, { pixel }: Sheet): Picture {
  return {
    levels: levels.map((strokes) => strokes.filter((s) => worth(s, pixel) > least)),
    crowns: crowns.filter((c) => isWorth(c.size, least)),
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
