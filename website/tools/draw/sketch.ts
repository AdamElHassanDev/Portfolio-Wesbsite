// The sketch of a chapter: what its still picture shows, in a few lines and very few bytes.
import { viewOf } from '../../src/world/render/renderer.ts';
import type { Look, Model, Weight } from './model.ts';
import type { Motif } from './moments.ts';
import { draw, sizeOf, type Flat, type Picture } from './paper.ts';
import type { Hand } from './pen.ts';
import { addStory } from './story/index.ts';
import { survey } from './survey.ts';
import { growingPath } from './svg.ts';
import { View, type Sheet } from './view.ts';
import type { World } from './world.ts';
import { isWorth, without } from './worth.ts';

/** Bytes of a file before it is compressed. */
const LIMIT = 6000;
const HANDS: Hand[] = [{ gap: 3.5, shortest: 3, smallest: 12 }];
/** The edges of walls often lie on those of other shapes. From this size on, in pixels, a shape hides things in any case. */
const LARGE = 300;

export function sketch(world: World, { frame, sheet, language, anchor }: Motif) {
  const view = new View(viewOf(frame, sheet.width / sheet.height), frame.eye, sheet);
  const { model, flats } = survey(world, view);
  let scene: Scene = { ...model, flats: [...flats, ...addStory(model, view, frame, language)] };
  for (;;) {
    const all = draw(scene, view, HANDS, scene.flats);
    const found = fitting(all, sheet, anchor);
    // What is left out must not hide anything either, so the picture is drawn again without it.
    const rest = remaining(scene, view, all, found);
    if (count(rest) === count(scene)) return found.text;
    scene = rest;
  }
}

interface Scene extends Pick<Model, 'solids' | 'lines'> {
  flats: Flat[];
}
const count = ({ solids, lines, flats }: Scene) => solids.length + lines.length + flats.length;

interface Fitting {
  picture: Picture;
  text: string;
  least: number;
}

/** The lines that say the least go first, until the file is small enough. */
function fitting(all: Picture, sheet: Sheet, anchor: string): Fitting {
  for (let least = 6 * sheet.pixel; ; least *= 1.1) {
    const picture = without(all, least, sheet);
    const text = write(picture, sheet, anchor);
    if (text.length <= LIMIT) return { picture, text, least };
  }
}

/** The scene without what was drawn at first and then left out. */
function remaining({ lines, solids, flats }: Scene, view: View, all: Picture, { picture, least }: Fitting): Scene {
  const stands = (flat: Flat) => !flat.arcs || isWorth(sizeOf(flat.shape, view.sheet), least);
  const fallen = new Set(flats.filter((flat) => !stands(flat)).map((flat) => flat.set));
  const belongs = ({ set }: Look) => set !== undefined && fallen.has(set);
  const [known, drawn] = [all, picture].map((p) => new Set(p.levels.flat().flatMap((stroke) => stroke.solids)));
  return {
    flats: flats.filter(stands),
    lines: lines.filter((line) => !belongs(line)),
    solids: solids.filter((solid) => {
      if (belongs(solid)) return false;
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
