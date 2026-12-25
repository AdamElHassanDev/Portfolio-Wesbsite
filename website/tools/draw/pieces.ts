// Single things that a page puts together itself. For the small shop to try: its goods, and who stands behind the counter.
// All of them in one file, each as a symbol with its own name.
import { RAD, TAU, type Vec } from '../../src/world/math.ts';
import { viewOf } from '../../src/world/render/renderer.ts';
import { Model, type Point } from './model.ts';
import { draw } from './paper.ts';
import { EYE, behind, seen } from './services/eye.ts';
import { open, soft, standing } from './services/people.ts';
import { loop } from './services/things.ts';
import { strokePath } from './svg.ts';
import { View } from './view.ts';

const EDGE = { weight: 'outline', rank: 3 } as const;
const FINE = { weight: 'detail', rank: 3 } as const;
const SOFT = { ...FINE, round: true } as const;

interface Piece {
  model: Model;
  /** The part of the paper that belongs to it, with some room for the thickness of its lines. */
  frame: { left: number; right: number; bottom: number; top: number };
  /** Its outlines on the paper. They hide what stands behind it. */
  shapes: Point[][];
  /** It stands on a shelf and can be sold. */
  leaves?: boolean;
}

/** A fine line at a place on the paper, in front of everything that is less than `z` metres deep. */
const on = (points: Point[], z: number) => points.map((p) => behind(p, z));

const closed = (points: Point[]) => [...points, points[0]];

const oval = (x: number, y: number, long: number, wide: number, turn: number): Point[] =>
  Array.from({ length: 24 }, (_, i) => {
    const [u, v] = [Math.cos((i / 24) * TAU) * long, Math.sin((i / 24) * TAU) * wide];
    return [x + u * Math.cos(turn) - v * Math.sin(turn), y + u * Math.sin(turn) + v * Math.cos(turn)];
  });

/** A bag of ground coffee: its top is folded, and there is a bean on it. */
function coffee(): Piece {
  const model = new Model(FINE);
  const [w, d, h, t] = [0.31, 0.15, 0.72, 1];
  const ring = (y: number, z: number): Vec[] => [
    [-w, y, z],
    [w, y, z],
    [w, y, -z],
    [-w, y, -z],
  ];
  const [foot, shoulder, fold, top] = [ring(0, d), ring(h, d), ring(0.9, 0.02), ring(t, 0.02)];
  const walls = (low: Vec[], high: Vec[]) => low.map((_, i) => [low[i], low[(i + 1) % 4], high[(i + 1) % 4], high[i]]);
  model.solid([[...foot].reverse(), ...walls(foot, shoulder), ...walls(shoulder, fold), ...walls(fold, top), top], {
    ...EDGE,
    crease: 12,
  });
  model.line(foot.slice(0, 3), EDGE);
  const face = d + 0.004;
  model.line(loop(oval(0, 0.36, 0.15, 0.105, 0.6), face), SOFT);
  const seam = Array.from({ length: 11 }, (_, i): Point => {
    const k = i / 5 - 1;
    const [u, v] = [k * 0.15, Math.sin(k * Math.PI) * 0.03];
    return [u * Math.cos(0.6) - v * Math.sin(0.6), 0.36 + u * Math.sin(0.6) + v * Math.cos(0.6)];
  });
  model.line(
    seam.map(([x, y]) => [x, y, face]),
    SOFT,
  );
  const shape = [foot[0], foot[1], foot[2], shoulder[2], top[2], top[3], shoulder[0]].map(seen);
  return { model, frame: { left: -0.41, right: 0.41, bottom: -0.085, top: 1.05 }, shapes: [shape], leaves: true };
}

/** A bottle of olive oil. */
function oil(): Piece {
  const model = new Model(FINE);
  const side: Point[] = [
    [0.18, 0],
    [0.18, 0.55],
    [0.15, 0.64],
    [0.07, 0.76],
    [0.065, 0.9],
    [0.085, 0.905],
    [0.085, 1],
  ];
  model.turned([0, 0, 0], side, { ...EDGE, crease: 50, round: true }, 40);
  /** The near half of a circle around the bottle, or the far one, from the left to the right. */
  const half = (radius: number, y: number, near: 1 | -1) =>
    Array.from({ length: 21 }, (_, i): Vec => {
      const a = Math.PI * (1 - i / 20);
      return [Math.cos(a) * radius, y, near * Math.sin(a) * radius];
    });
  for (const y of [0.14, 0.46]) model.line(half(0.183, y, 1), SOFT);
  model.line(loop(oval(-0.01, 0.29, 0.055, 0.08, -0.5), 0.19), SOFT);
  const shape = [
    ...half(0.18, 0, 1).map(seen),
    ...side.slice(1, -1),
    ...half(0.085, 1, -1).map(seen).reverse(),
    ...side
      .slice(1, -1)
      .reverse()
      .map(([x, y]): Point => [-x, y]),
  ];
  return { model, frame: { left: -0.22, right: 0.22, bottom: -0.085, top: 1.05 }, shapes: [shape], leaves: true };
}

/** A sack of rice with three grains on it. */
function rice(): Piece {
  const model = new Model(FINE);
  const shape = soft([
    [-0.3, 0.0],
    [-0.37, 0.2],
    [-0.36, 0.5],
    [-0.3, 0.77],
    [-0.36, 0.92],
    [-0.3, 0.945],
    [-0.18, 0.88],
    [0, 0.87],
    [0.18, 0.88],
    [0.3, 0.945],
    [0.36, 0.92],
    [0.3, 0.77],
    [0.36, 0.5],
    [0.37, 0.2],
    [0.3, 0.0],
    [0, -0.03],
  ]);
  model.solid([on(shape, 0)], { ...EDGE, round: true });
  model.line(
    on(
      open([
        [-0.27, 0.76],
        [-0.1, 0.745],
        [0.1, 0.745],
        [0.27, 0.76],
      ]),
      0.01,
    ),
    SOFT,
  );
  // Each begins at its far end, or the pen would join them.
  for (const [x, y, turn] of [
    [-0.1, 0.4, 4.04],
    [0.03, 0.47, 1.5],
    [0.12, 0.36, -0.94],
  ])
    model.line(on(closed(oval(x, y, 0.075, 0.032, turn)), 0.01), SOFT);
  return { model, frame: { left: -0.42, right: 0.42, bottom: -0.085, top: 1.05 }, shapes: [shape], leaves: true };
}

/** Whoever stands behind the counter. */
function person(): Piece {
  const model = new Model({ weight: 'detail' });
  standing(model, [0, 0, 0], 1);
  return { model, frame: { left: -0.2, right: 0.28, bottom: 0, top: 1.72 }, shapes: [] };
}

const PIECES = { coffee, oil, rice, person };

/** Units of the drawing for one metre, and about as many pixels as it has on a phone. */
const [UNITS, PIXELS] = [300, 60];
/** A page that uses a symbol gives it nothing from the file around it. */
const PEN = 'fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"';

function symbol(name: string, { model, frame, shapes, leaves }: Piece) {
  const [wide, high] = [frame.right - frame.left, frame.top - frame.bottom];
  const [x, y] = [(frame.left + frame.right) / 2, (frame.bottom + frame.top) / 2];
  const sheet = { width: wide * UNITS, height: high * UNITS, pixel: UNITS / PIXELS };
  const camera = {
    eye: EYE,
    target: [EYE[0], EYE[1], 0],
    fov: (2 * Math.atan(high / 2 / EYE[2])) / RAD,
    shift: [((x - EYE[0]) * 2) / wide, ((y - EYE[1]) * 2) / high],
  };
  const { levels } = draw(model, new View(viewOf(camera, wide / high), EYE, sheet), [{ gap: 2.2, shortest: 3 }]);
  const place = ([px, py]: Point) => `${Math.round((px - frame.left) * UNITS)} ${Math.round((frame.top - py) * UNITS)}`;
  const area = shapes.map((shape) => `M${shape.map(place).join('L')}z`).join('');
  /** Its width in "rem": it grows with the letters of the page, and not with the drawing. */
  const line = (d: string, width: number) =>
    d && `<path vector-effect="non-scaling-stroke" stroke-width="${width}rem" d="${d}"/>`;
  const box = `0 0 ${Math.round(sheet.width)} ${Math.round(sheet.height)}`;
  const wrap = (id: string, content: string) => `<symbol id="${id}" viewBox="${box}" ${PEN}>${content}</symbol>`;
  const paper = area && `<path stroke="none" fill="var(--paper, #fff)" d="${area}"/>`;
  const drawn =
    line(strokePath(levels[0], 'outline', sheet), 0.11) + line(strokePath(levels[0], 'detail', sheet), 0.0625);
  // Where one has stood that is gone.
  const gone = `<path fill="var(--paper, #fff)" vector-effect="non-scaling-stroke" stroke-width="0.0625rem" stroke-dasharray="0.125rem 0.1875rem" d="${area}"/>`;
  return wrap(name, paper + drawn) + (leaves ? wrap(`${name}-gone`, gone) : '');
}

export const pieces = () =>
  [
    '<svg xmlns="http://www.w3.org/2000/svg">',
    ...Object.entries(PIECES).map(([name, make]) => symbol(name, make())),
    '</svg>\n',
  ].join('');
