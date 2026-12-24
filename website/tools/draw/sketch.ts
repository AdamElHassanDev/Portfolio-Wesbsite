// The sketch of a chapter: what its still picture shows, in a few lines and very few bytes.
import { viewOf } from '../../src/world/render/renderer.ts';
import type { Look, Model, Weight } from './model.ts';
import type { Motif } from './moments.ts';
import { draw, type Flat, type Picture } from './paper.ts';
import type { Hand } from './pen.ts';
import { addStory } from './story/index.ts';
import { survey } from './survey.ts';
import { growingPath } from './svg.ts';
import { View, type Sheet } from './view.ts';
import type { World } from './world.ts';
import { without } from './worth.ts';

/** Bytes of a file before it is compressed. */
const LIMIT = 6000;
const HANDS: Hand[] = [{ gap: 3.5, shortest: 3, smallest: 12 }];
/** What says less than a line of this length, in pixels, is always left out. */
const SMALLEST = 6;
/** The edges of walls often lie on those of other shapes. From this size on, in pixels, a shape hides in any case. */
const LARGE = 100;

export function sketch(world: World, { frame, sheet, language, anchor }: Motif) {
  const view = new View(viewOf(frame, sheet.width / sheet.height), frame.eye, sheet);
  const { model, flats } = survey(world, view);
  let scene: Scene = { ...model, flats: [...flats, ...addStory(model, view, frame, language)] };
  let all = draw(scene, view, HANDS, scene.flats);
  // Whatever goes makes room for the rest, so in the end far less has to go than it seems at first.
  let least = Math.max(SMALLEST * sheet.pixel, fitting(all, sheet, anchor) / 2);
  for (;;) {
    const picture = without(all, least, sheet);
    const rest = remaining(scene, view, all, picture);
    if (count(rest) < count(scene)) {
      // What is left out must not hide anything either, so the picture is drawn again without it.
      scene = rest;
      all = draw(scene, view, HANDS, scene.flats);
      continue;
    }
    const text = write(picture, sheet, anchor);
    if (text.length <= LIMIT) return text;
    least *= text.length > LIMIT * 1.1 ? 1.08 : 1.02;
  }
}

interface Scene extends Pick<Model, 'solids' | 'lines'> {
  flats: Flat[];
}
const count = ({ solids, lines, flats }: Scene) => solids.length + lines.length + flats.length;

/** How much a line has to say at least, so that the file is small enough. */
function fitting(all: Picture, sheet: Sheet, anchor: string) {
  let least = SMALLEST * sheet.pixel;
  while (write(without(all, least, sheet), sheet, anchor).length > LIMIT) least *= 1.1;
  return least;
}

/** The scene without what was drawn at first and then left out. */
function remaining({ lines, solids, flats }: Scene, view: View, all: Picture, picture: Picture): Scene {
  const [before, after] = [all, picture].map((p) => new Set([...p.levels.flat(), ...p.crowns].map((s) => s.set)));
  const fallen = ({ set }: Look) => set !== undefined && before.has(set) && !after.has(set);
  const [known, drawn] = [all, picture].map((p) => new Set(p.levels.flat().flatMap((stroke) => stroke.solids)));
  return {
    flats: flats.filter((flat) => !flat.arcs || after.has(flat.set)),
    lines: lines.filter((line) => !fallen(line)),
    solids: solids.filter((solid) => {
      if (fallen(solid)) return false;
      return !known.has(solid) || drawn.has(solid) || view.extent(solid.faces.flat()) > LARGE * view.sheet.pixel;
    }),
  };
}

function write({ levels: [strokes], crowns }: Picture, sheet: Sheet, anchor: string) {
  const { width, height, pixel } = sheet;
  const path = (weight: Weight, thick: number) => {
    const lines = growingPath(strokes, weight, sheet, weight === 'detail' ? crowns : []);
    return lines && `<path stroke-width="${+(thick * pixel).toFixed(1)}" ${lines}/>`;
  };
  // The sketch covers its place in the page just as `object-fit: cover` does it with the picture.
  return `<svg xmlns="http://www.w3.org/2000/svg" id="sketch" viewBox="0 0 ${width} ${height}" preserveAspectRatio="${anchor} slice" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">${path('detail', 0.9)}${path('outline', 1.7)}</svg>\n`;
}
