// One finished drawing for a service page: the lines, the way of the power or the signal, and the numbers.
import { RAD } from '../../../src/world/math.ts';
import { viewOf } from '../../../src/world/render/renderer.ts';
import type { Model, Point } from '../model.ts';
import { draw, type Flat } from '../paper.ts';
import { flatPath, strokePath } from '../svg.ts';
import { View, type Sheet } from '../view.ts';
import { EYE } from './eye.ts';
import { shorter, split, type Way } from './ways.ts';

/** Something close to us, painted over what was cut: white, or black like it. */
export interface Layer {
  shape: Point[];
  ink?: boolean;
}

export interface Plate {
  model: Model;
  /** The part that is shown, in metres on the paper. The height follows: every drawing is 4 wide and 3 high. */
  frame: { left: number; right: number; bottom: number };
  /** What the saw went through, as outlines on the paper. */
  cuts: Point[][];
  layers?: Layer[];
  /** The way of the power or the signal on the paper. It is drawn over everything else. */
  ways: Way[];
  /** A water pipe, seen as a hollow line. */
  pipe?: Way;
  /** Where the numbers lie on the paper, in their order. */
  dots: Point[];
  flats?: (view: View) => Flat[];
}

/** The page gives its own colour; a file that is opened alone is white. */
const PAPER = 'var(--paper, #fff)';

/** The house stands at the same place in the drawings, with some room for the street on its right. */
export const FRAME = { left: -4.3, right: 8.3, bottom: -0.68 };

const SHEET: Sheet = { width: 1200, height: 900, pixel: 1200 / 900 };
/** On a phone the drawing is 340 pixels wide. What does not fit there is shown on larger screens only. */
const PHONE = SHEET.width / 340 / SHEET.pixel;

/** 1 to 4 in the bold letters of the page (IBM Plex Sans), 88 high, their middle at 0 0. */
const DIGITS = [
  'M33 44H-27V30H-3V-32H-4L-23-9L-33-18L-12-44H14V30H33Z',
  'M31 30V44H-30V29L-2 4Q5-2 8-7Q12-12 12-18V-19Q12-25 8-28Q4-31-1-31Q-8-31-12-27Q-15-23-17-18L-31-24Q-29-29-25-34Q-22-39-15-42Q-9-46 0-46Q9-46 16-42Q22-39 26-33Q29-27 29-19Q29-12 26-6Q23 0 18 5Q13 10 7 15L-12 30Z',
  'M-10-8H-2Q6-8 9-12Q13-15 13-19V-20Q13-26 9-29Q6-32 0-32Q-6-32-10-29Q-15-26-18-21L-29-31Q-26-35-22-38Q-18-42-12-44Q-7-46 0-46Q9-46 16-43Q23-40 27-35Q30-30 30-23Q30-14 25-9Q20-4 13-3V-2Q19-1 23 2Q27 4 29 9Q32 13 32 20Q32 27 28 33Q24 39 16 42Q9 46-1 46Q-9 46-15 43Q-21 41-25 37Q-29 33-32 29L-20 20Q-17 25-12 28Q-8 32-1 32Q7 32 11 28Q15 25 15 19V18Q15 12 10 9Q6 5-2 5H-10Z',
  'M22 44H6V27H-34V13L1-44H22V14H34V27H22ZM5-28-20 14H6V-28Z',
];
/** The lying pebble of the logo. */
const PEBBLE = 'M-42-70h84a70 70 0 0 1 0 140h-84a70 70 0 0 1 0-140z';

export function plate({ model, frame, cuts, layers = [], ways, pipe, dots, flats }: Plate) {
  const wide = frame.right - frame.left;
  const high = wide * 0.75;
  const middle = [(frame.left + frame.right) / 2, frame.bottom + high / 2];
  const camera = {
    eye: EYE,
    target: [EYE[0], EYE[1], 0],
    fov: (2 * Math.atan(high / 2 / EYE[2])) / RAD,
    shift: [((middle[0] - EYE[0]) * 2) / wide, ((middle[1] - EYE[1]) * 2) / high],
  };
  const view = new View(viewOf(camera, 4 / 3), EYE, SHEET);
  const place = ([x, y]: Point): Point => [
    ((x - frame.left) / wide) * SHEET.width,
    (1 - (y - frame.bottom) / high) * SHEET.height,
  ];

  const hands = [
    { gap: 2.6 * PHONE, shortest: 5 * PHONE, smallest: 8 * PHONE },
    { gap: 2.4, shortest: 4 },
  ];
  const { levels, crowns } = draw(model, view, hands, flats?.(view));
  const pen = (id: string, content: string) =>
    `<g id="${id}" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">${content}</g>`;
  const line = (d: string, width: number) =>
    d && `<path vector-effect="non-scaling-stroke" stroke-width="${width}" d="${d}"/>`;
  const level = (i: number) =>
    line(strokePath(levels[i], 'detail', SHEET, i ? [] : crowns), 1) + line(strokePath(levels[i], 'outline', SHEET), 2);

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
  const thick = (d: string, width: number, colour = 'currentColor', cap = 'butt') =>
    d &&
    `<path vector-effect="non-scaling-stroke" stroke-linecap="${cap}" stroke="${colour}" stroke-width="${width}" d="${d}"/>`;
  const water = parts(pipe ? [pipe] : []);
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
  const numbers = dots.map((at, i) => {
    const [x, y] = place(at).map(Math.round);
    return `<g id="n${i + 1}"><path transform="translate(${x} ${y})scale(.3)" d="${PEBBLE}"/><path transform="translate(${x} ${y})scale(.3)" fill="currentColor" d="${DIGITS[i]}"/></g>`;
  });
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${SHEET.width} ${SHEET.height}">`,
    pen('lines', area(cuts) + near + level(0) + hollow),
    pen('fine', level(1)),
    pen('way', cables),
    `<g fill="#8e3b22" color="#fff">${numbers.join('')}</g>`,
    '</svg>\n',
  ].join('');
}
