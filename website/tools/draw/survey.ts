// The world of the story as an architect would draw it: what is drawn fully, what is only hinted at, what is left out.
import { lerp, type Vec } from '../../src/world/math.ts';
import { isRoad, ground } from '../../src/world/scene/land.ts';
import { MATERIAL } from '../../src/world/scene/materials.ts';
import { simple } from './curve.ts';
import { edges } from './edges.ts';
import { field, fields, isIn, opening } from './flats.ts';
import { forest } from './foliage.ts';
import { hills } from './hills.ts';
import { Model } from './model.ts';
import type { Flat } from './paper.ts';
import type { Shape } from './record.ts';
import type { View } from './view.ts';
import type { World } from './world.ts';

/** Everything one camera sees, ready to be drawn. */
export function survey({ shapes, glass, panels, trees }: World, view: View): { model: Model; flats: Flat[] } {
  const model = new Model();
  for (const pane of glass) opening(model, pane);
  for (const group of fields(panels)) field(model, group);

  const { crowns, treeOn } = forest(trees, view, 'tree');
  for (const { shape, faces } of shapes) {
    const window = shape.part === 'house' ? glass.findIndex((pane) => isIn(pane, faces.flat())) : -1;
    const tree = shape.part === 'plants' && shape.path ? treeOn(shape.path) : undefined;
    // A trunk without its leaves looks like a post.
    if (tree !== null) add(model, shape, faces, view, window < 0 ? (tree ?? seat(shape)) : `window ${window}`);
  }
  road(model);
  return { model, flats: [...hills(view), ...crowns] };
}

/** Chairs are placed as wholes, like the houses of the neighbours. */
const seat = ({ placed, part }: Shape) => (placed && part === 'terrace' ? 'chairs' : undefined);

/** The stones of the garden wall and its fence are drawn where a metre is longer than this, in pixels. */
const CLOSE = 32;
/** Ribs and rims of a round thing that stand out less than this, in pixels, are too fine for the pen. */
const FINE = 2.5;
/** What surrounds the house gives way to it. */
const RANK: Record<string, number> = { neighbours: -1, garden: -1 };

function add(model: Model, shape: Shape, faces: Vec[][], view: View, set?: string) {
  const { part, kind, style, crease, path, thick = 0, wall, turned } = shape;
  const { inside, bulb, roof, stone, ground: soil, farWindow } = MATERIAL;
  const material = style.material;
  if (material === inside || material === bulb || (part === 'house' && kind === 'surface')) return;
  // The frames of the single panels: the whole field is drawn instead.
  if (part === 'solar' && kind === 'face') return;
  if (part === 'land' || material === soil || (set && kind === 'face')) return model.solid(faces, { silent: true });
  if (wall) {
    model.solid(faces, { silent: true });
    return wall.forEach((p, i) => model.line([p, wall[(i + 1) % 4]], { edge: true }));
  }
  if (part === 'switchboard') return gear(model, faces, view);

  /** How long a metre is here, in pixels. */
  const metre = Math.max(...faces.flat().map((p) => view.scale(p))) / view.sheet.pixel;
  if (material === stone && kind === 'loose') return metre > CLOSE ? pebble(model, faces, view) : undefined;
  if (part === 'garden' && path && thick < 0.04 && view.scale(lerp(path[0], path[1], 0.5)) / view.sheet.pixel < CLOSE)
    return;

  const round = (path?.length ?? 0) > 2 || !!turned || kind === 'surface';
  if (path && thick * metre < 4) {
    // A branch inside a crown.
    if (part === 'plants') return;
    if (part === 'house' && thick < 0.017) return;
    if (part === 'garden' && thick < 0.02) return bars(model, path);
    return model.line(path, { round, rank: thick < 0.017 && path.length < 5 ? -1 : 0, set });
  }
  if (material === roof && part === 'house') return model.solid(faces, { crease, hint: 0.4 });
  if (material === farWindow) return model.solid(faces, { crease, rank: -3 });
  const look = { crease, round, rank: RANK[part] ?? 0, set };
  if (!turned) return model.solid(faces, look);
  const profile = simple(turned.profile, (FINE * view.sheet.pixel) / view.scale(turned.centre));
  model.turned(turned.centre, profile, look, turned.sides);
}

/** Parts of the breaker box larger than this, in pixels, are all drawn: it is small, but one chapter is about it. */
const GEAR = 8;

function gear(model: Model, faces: Vec[][], view: View) {
  if (view.extent(faces.flat()) > GEAR * view.sheet.pixel) model.solid(faces, { rank: 2, weight: 'detail' });
}

/** One bar of a fence in five. */
function bars(model: Model, path: Vec[]) {
  const [x, , z] = path[0];
  if (Math.round((x + z) / 0.15) % 5 === 0) model.line(path, { rank: -2, hint: 0.8 });
}

/** The field stones of the wall: a few of them, in loose groups. */
function pebble(model: Model, faces: Vec[][], view: View) {
  for (const points of edges(faces, view.eye, 60)) model.line(points, { hint: 0.3, rank: -2 });
}

/** The two sides of each road. */
function road(model: Model) {
  const sides = new Map<string, Vec[]>();
  const walk = (along: number, across: number, at: (s: number, t: number) => [number, number]) => {
    for (let s = -along; s <= along; s += 1)
      for (let t = -across; t < across; t += 0.1) {
        const [here, next] = [at(s, t), at(s, t + 0.1)];
        if (isRoad(...here) === isRoad(...next)) continue;
        const key = `${along},${Math.round(t * 10)}`;
        sides.set(key, [...(sides.get(key) ?? []), [here[0], ground(...here) + 0.03, here[1]]]);
      }
  };
  walk(70, 30, (s, t) => [t, s]);
  walk(60, 31, (s, t) => [s, t]);
  for (const line of sides.values()) if (line.length > 4) model.line(line, { round: true, loose: 2.5 });
}
