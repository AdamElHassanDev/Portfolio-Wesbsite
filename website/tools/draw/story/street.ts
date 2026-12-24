// What stands around the apartment block: its roof, the shops and the street at its foot, cars, trees, small houses.
import { TAU, add, type Vec } from '../../../src/world/math.ts';
import { createBlock } from '../../../src/world/render/block.ts';
import type { Frame } from '../../../src/world/render/frame.ts';
import { KIND } from '../../../src/world/render/storey.ts';
import { forest, type Forest } from '../foliage.ts';
import type { Model } from '../model.ts';
import type { Flat } from '../paper.ts';
import type { View } from '../view.ts';
import { leavesOf, solidsOf, type Found } from './mesh.ts';

/** Adds to the model, and returns the crowns of the trees. */
export function street(model: Model, view: View, { columns, rows, at }: NonNullable<Frame['block']>): Flat[] {
  const { rest, cards } = createBlock(columns, rows, at);
  const trees = forest(leavesOf(cards, at), view, 'street');
  for (const found of solidsOf(rest, at)) place(model, view, found, trees);
  return trees.crowns;
}

/** The hill behind the block has more faces than anything else, and the side of a car more corners. */
const [HILL, CAR] = [200, 9];

function place(model: Model, view: View, { faces, kind, earth }: Found, { treeOn }: Forest) {
  // Cars that drive are somewhere else at every moment.
  if (kind % 8 === KIND.moving) return;
  if (earth) return model.solid(faces, { silent: true });
  if (faces.length > HILL) return model.solid(faces, { crease: 180, round: true, loose: 2, weight: 'detail', rank: 1 });

  const points = faces.flat();
  const [low, high] = [Math.min, Math.max].map((end) => [0, 1, 2].map((k) => end(...points.map((p) => p[k]))));
  const middle = low.map((v, k) => (v + high[k]) / 2);
  if (kind === KIND.lamp) return lamp(model, middle);

  const sizes = high.map((v, axis) => ({ long: v - low[axis], axis }));
  const [thin, wide, long] = sizes.sort((a, b) => a.long - b.long);
  const flat = thin.long < 0.01;
  // The wheels and windows of the cars.
  if (flat && long.long < 3) return;
  // Posts, pillars and trunks are single lines. Those of the same size belong together.
  if (((thin.long + wide.long) * view.scale(middle)) / view.sheet.pixel < 12) {
    const ends = [low, high].map((end) => middle.map((v, axis) => (axis === long.axis ? end[axis] : v)));
    const tree = long.axis === 1 ? treeOn(ends) : undefined;
    if (tree !== null) model.line(ends, { set: tree ?? `posts ${long.long.toFixed(1)}` });
    return;
  }
  // The street itself is an even surface.
  if (flat && thin.axis === 1) return model.solid(faces, { silent: true });
  const side = faces.reduce((a, b) => (b.length > a.length ? b : a));
  if (side.length > CAR) {
    model.solid(faces, { silent: true });
    return model.line([...side, side[0]], { set: 'cars' });
  }
  model.solid(faces, { rank: kind === KIND.house ? -1 : 0 });
}

/** A street lamp shines: a small circle around it. */
function lamp(model: Model, middle: Vec) {
  const ring = Array.from({ length: 13 }, (_, i): Vec => {
    const a = (i / 12) * TAU;
    return add(middle, [Math.cos(a) * 0.75, Math.sin(a) * 0.75, 0]);
  });
  model.line(ring, { round: true, rank: 2, set: 'lamps' });
}
