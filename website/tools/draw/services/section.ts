// Something that was cut open: the black of the cut, what lies behind it in two weights, and the way of the power, the
// signal or the water through all of it.
import { RAD, type Vec } from '../../../src/world/math.ts';
import { viewOf } from '../../../src/world/render/renderer.ts';
import { Model, type Point } from '../model.ts';
import { draw, type Flat } from '../paper.ts';
import type { Hand } from '../pen.ts';
import { flatPath, strokePath } from '../svg.ts';
import { View, type Sheet } from '../view.ts';
import { EYE } from './eye.ts';
import { shorter, split, type Way } from './ways.ts';

/** Something close to us, painted over what was cut: white, or black like it. */
export interface Layer {
  shape: Point[];
  ink?: boolean;
}

export interface Section {
  model: Model;
  /** The part that is shown, in metres on the paper. Its height follows from the sheet. */
  frame: { left: number; right: number; bottom: number };
  /** What the saw went through, as outlines on the paper. */
  cuts: Point[][];
  layers?: Layer[];
  /** The way of the power or the signal on the paper. It is drawn over everything else. */
  ways: Way[];
  /** Water pipes, seen as hollow lines. */
  pipe?: Way | Way[];
  /** Round lines in space that are only just there. */
  faint?: Vec[][];
  flats?: (view: View) => Flat[];
}

/** The page gives its own colour; a file that is opened alone is white. */
const PAPER = 'var(--paper, #fff)';

const line = (d: string, width: number) =>
  d && `<path vector-effect="non-scaling-stroke" stroke-width="${width}" d="${d}"/>`;

const thick = (d: string, width: number, colour = 'currentColor', cap = 'butt') =>
  d &&
  `<path vector-effect="non-scaling-stroke" stroke-linecap="${cap}" stroke="${colour}" stroke-width="${width}" d="${d}"/>`;

/** A group of lines that the page can use by its name. */
export const pen = (id: string, content: string) =>
  `<g id="${id}" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">${content}</g>`;

/** The first of the `hands` draws what fits on a small screen, the second one adds the rest. */
export function section(
  { model, frame, cuts, layers = [], ways, pipe, faint = [], flats }: Section,
  sheet: Sheet,
  hands: Hand[],
) {
  const wide = frame.right - frame.left;
  const high = (wide * sheet.height) / sheet.width;
  const middle = [(frame.left + frame.right) / 2, frame.bottom + high / 2];
  const camera = {
    eye: EYE,
    target: [EYE[0], EYE[1], 0],
    fov: (2 * Math.atan(high / 2 / EYE[2])) / RAD,
    shift: [((middle[0] - EYE[0]) * 2) / wide, ((middle[1] - EYE[1]) * 2) / high],
  };
  const view = new View(viewOf(camera, sheet.width / sheet.height), EYE, sheet);
  /** Where a place on the paper lies on the sheet. */
  const place = ([x, y]: Point): Point => [
    ((x - frame.left) / wide) * sheet.width,
    (1 - (y - frame.bottom) / high) * sheet.height,
  ];

  const { levels, crowns } = draw(model, view, hands, flats?.(view));
  const level = (i: number) =>
    line(strokePath(levels[i], 'detail', sheet, i ? [] : crowns), 1) + line(strokePath(levels[i], 'outline', sheet), 2);

  const weak = new Model({ weight: 'detail', round: true });
  for (const points of faint) weak.line(points);
  const dashes = strokePath(draw(weak, view, hands.slice(0, 1)).levels[0], 'detail', sheet);
  const dashed =
    dashes && `<path vector-effect="non-scaling-stroke" stroke-width="1" stroke-dasharray="1.5 4" d="${dashes}"/>`;

  const area = (shapes: Point[][], colour = 'currentColor') => {
    const d = shapes.map((shape) => `M${shape.map((p) => place(p).map(Math.round).join(' ')).join('L')}z`);
    return `<path stroke="none" fill="${colour}" d="${d.join('')}"/>`;
  };
  const near = layers.map(({ shape, ink }) => area([shape], ink ? undefined : PAPER)).join('');
  const saw = cuts.map((shape) => shape.map(place));
  const parts = (list: Way[], cut = 0) => {
    const all = list.map((way) => split(shorter({ ...way, points: way.points.map(place) }, cut), saw));
    return { open: flatPath(all.flatMap((w) => w.open)), hidden: flatPath(all.flatMap((w) => w.hidden)) };
  };
  const water = parts(pipe ? [pipe].flat() : []);
  const hollow =
    thick(water.open, 9, PAPER) + thick(water.open, 5) + thick(water.open, 3, PAPER) + thick(water.hidden, 3, PAPER);
  // Black on white, and white on black where it runs inside a wall. A gap keeps other lines away from it, but not the
  // outline of the thing where it ends.
  const way = parts(ways);
  const cables =
    thick(parts(ways, 5).open, 7, PAPER) +
    thick(way.hidden, 5) +
    thick(way.open, 2.5, undefined, 'round') +
    thick(way.hidden, 2.5, PAPER);
  return {
    place,
    lines: area(cuts) + near + level(0) + dashed + hollow,
    fine: hands.length > 1 ? level(1) : '',
    cables,
  };
}
