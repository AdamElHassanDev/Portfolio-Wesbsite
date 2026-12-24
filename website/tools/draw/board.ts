// The breaker box on the west wall. The scene has hundreds of small parts for it, a pen needs two dozen lines.
import type { Vec } from '../../src/world/math.ts';
import { BOARD, WEST } from '../../src/world/scene/plan.ts';
import type { Model } from './model.ts';
import type { View } from './view.ts';

/** The window and the rows of breakers behind it: shares of the width from the left and of the height from below. */
const WINDOW = { from: 0.06, to: 0.94, low: 0.17, high: 0.83 };
const ROWS = [
  { from: 0.24, to: 0.89, low: 0.63, high: 0.75, between: [0.37, 0.5, 0.63, 0.76] },
  { from: 0.24, to: 0.76, low: 0.27, high: 0.4, between: [0.43, 0.5, 0.63] },
];
/** The nuts through which the cables come in: their places, half their width and their height. */
const NUTS = { places: [-0.26, 0, 0.26], half: 0.085, high: 0.06 };

/** A metre is at least this long, in pixels, where the box is drawn, and where one sees every breaker. */
const CLOSE = { box: 30, breaker: 45 };

const LOOK = { weight: 'detail', rank: 3, set: 'board' } as const;

export function board(model: Model, view: View) {
  const { z, y, width, height, depth } = BOARD;
  const metre = view.scale([WEST, y, z]) / view.sheet.pixel;
  if (metre < CLOSE.box) return;
  model.box(WEST - depth, y, z - width / 2, WEST, y + height, z + width / 2, { ...LOOK });
  const at = (across: number, up: number): Vec => [WEST - depth - 0.005, y + height * up, z + width * (across - 0.5)];
  const frame = ({ from, to, low, high }: typeof WINDOW) =>
    model.line([at(from, low), at(to, low), at(to, high), at(from, high), at(from, low)], LOOK);
  frame(WINDOW);
  for (const row of ROWS) frame(row);
  // The nuts stand on this edge and would hide parts of it.
  model.line([at(0, 1), at(1, 1)], LOOK);
  if (metre < CLOSE.breaker) return;
  for (const { low, high, between } of ROWS) for (const s of between) model.line([at(s, low), at(s, high)], LOOK);
  for (const place of NUTS.places) {
    const nut = (side: number, up: number): Vec => [WEST - depth + 0.01, y + height + up, z + place + side * NUTS.half];
    model.solid([[nut(-1, 0), nut(1, 0), nut(1, NUTS.high), nut(-1, NUTS.high)]], LOOK);
  }
}
