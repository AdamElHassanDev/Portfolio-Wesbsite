// The world of the story as an architect would draw it: what is drawn fully, what is only hinted at, what is left out.
import { cross, dot, len, lerp, norm, sub, type Vec } from '../../src/world/math.ts';
import { garden } from '../../src/world/scene/garden.ts';
import { house } from '../../src/world/scene/house.ts';
import { createScene } from '../../src/world/scene/index.ts';
import { isRoad, ground, land } from '../../src/world/scene/land.ts';
import { MATERIAL } from '../../src/world/scene/materials.ts';
import { neighbours } from '../../src/world/scene/neighbours.ts';
import { plants } from '../../src/world/scene/plants.ts';
import { roofGear } from '../../src/world/scene/roofGear.ts';
import { SPRITE, Scene, type Quad } from '../../src/world/scene/scene.ts';
import { solar } from '../../src/world/scene/solar.ts';
import { street } from '../../src/world/scene/street.ts';
import { switchboard } from '../../src/world/scene/switchboard.ts';
import { terrace } from '../../src/world/scene/terrace.ts';
import { edges } from './edges.ts';
import { crown, plants as grouped, puffs, type Puff } from './foliage.ts';
import { hills } from './hills.ts';
import { Model } from './model.ts';
import { sizeOf, type Flat } from './paper.ts';
import { Recorder, type Shape } from './record.ts';
import type { View } from './view.ts';

const PARTS = { house, solar, roofGear, switchboard, terrace, garden, land, neighbours, plants, street };

class Recorded extends Scene {
  override readonly solid: Recorder = new Recorder(9);
}

export interface World {
  shapes: { shape: Shape; faces: Vec[][] }[];
  glass: Quad[];
  panels: Quad[];
  trees: Puff[][];
}

/** Builds the scene once more and remembers every shape in it. */
export function record(): World {
  const scene = new Recorded();
  for (const [name, build] of Object.entries(PARTS)) {
    scene.solid.part = name;
    build(scene);
  }
  const points = scene.solid.points();
  const complete = createScene().solid.arrays().position.length / 3;
  if (complete !== points.length)
    console.warn('The scene has a part that tools/draw/survey.ts does not know. Add it to PARTS.');
  return {
    shapes: scene.solid.shapes.map((shape) => ({
      shape,
      faces: Array.from({ length: shape.triangles.length / 3 }, (_, i) =>
        shape.triangles.slice(i * 3, i * 3 + 3).map((k) => points[k]),
      ),
    })),
    glass: scene.glass,
    panels: scene.panels,
    trees: grouped(puffs(scene.cards.filter((c) => c.sprite !== SPRITE.grass))),
  };
}

const corners = ({ origin, u, v }: Quad): Vec[] =>
  [
    [0, 0],
    [1, 0],
    [1, 1],
    [0, 1],
  ].map(([s, t]) => origin.map((x, k) => x + u[k] * s + v[k] * t));

/** Panels that lie side by side in one plane. */
function fields(panels: Quad[]): Quad[][] {
  const groups: Quad[][] = [];
  for (const panel of panels) {
    const up = norm(cross(panel.u, panel.v));
    const beside = groups.find(([{ u, v, origin }]) => {
      return dot(norm(cross(u, v)), up) > 0.9999 && Math.abs(dot(sub(origin, panel.origin), up)) < 0.02;
    });
    if (beside) beside.push(panel);
    else groups.push([panel]);
  }
  return groups;
}

/** A field of panels is one surface with a thin line between two panels. */
function field(model: Model, panels: Quad[]) {
  const [{ origin, u, v }] = panels;
  const place = (p: Vec, along: Vec) => dot(sub(p, origin), along) / len(along) ** 2;
  const at = (s: number, t: number): Vec => origin.map((x, k) => x + u[k] * s + v[k] * t);
  const starts = (along: Vec) => {
    const all = panels.map((p) => place(p.origin, along)).sort((a, b) => a - b);
    return all.filter((s, i) => !i || s - all[i - 1] > 0.5);
  };
  const [columns, rows] = [starts(u), starts(v)];
  const [left, right] = [columns[0], columns[columns.length - 1] + 1];
  const [low, high] = [rows[0], rows[rows.length - 1] + 1];
  model.solid([[at(left, low), at(right, low), at(right, high), at(left, high)]]);
  for (const s of columns.slice(1)) model.line([at(s, low), at(s, high)], { rank: 1 });
  for (const t of rows.slice(1)) model.line([at(left, t), at(right, t)], { rank: 1 });
}

/** Everything one camera sees, ready to be drawn. */
export function survey(world: World, view: View): { model: Model; flats: Flat[] } {
  const model = new Model();
  // Nobody looks into the rooms: the glass is an even surface.
  for (const pane of world.glass) model.solid([corners(pane)], { silent: true });
  for (const group of fields(world.panels)) field(model, group);
  for (const { shape, faces } of world.shapes) add(model, shape, faces, view);
  road(model);

  const { pixel } = view.sheet;
  const flats = world.trees.flatMap((tree, i) => {
    const near = Math.max(...tree.map((p) => view.scale(p.middle) * p.radius));
    return crown(tree, view, Math.max(7 * pixel, Math.min(near * 0.7, 24 * pixel)), i + 1) ?? [];
  });
  // A small bush that is not drawn must not hide anything either.
  return { model, flats: [...hills(view), ...flats.filter((f) => sizeOf(f.shape) > 26 * pixel)] };
}

/** The stones of the garden wall and its fence are drawn where a metre is longer than this, in pixels. */
const CLOSE = 32;

function add(model: Model, shape: Shape, faces: Vec[][], view: View) {
  const { part, kind, style, crease, path, thick = 0 } = shape;
  const { inside, bulb, roof, stone, ground: soil, farWindow } = MATERIAL;
  const material = style.material;
  if (material === inside || material === bulb || (part === 'house' && kind === 'surface')) return;
  // The frames of the single panels: the whole field is drawn instead.
  if (part === 'solar' && kind === 'face') return;
  if (part === 'land' || material === soil) return model.solid(faces, { silent: true });
  const size = Math.max(...faces.flat().map((p) => view.scale(p))) / view.sheet.pixel;
  if (material === stone && kind === 'loose') return size > CLOSE ? pebble(model, faces, view) : undefined;
  if (part === 'garden' && path && thick < 0.04 && view.scale(lerp(path[0], path[1], 0.5)) / view.sheet.pixel < CLOSE)
    return;

  const round = (path?.length ?? 0) > 2 || kind === 'turned' || kind === 'surface';
  if (path && thick * size < 4) {
    if (part === 'house' && thick < 0.017) return;
    if (part === 'garden' && thick < 0.02) return bars(model, path);
    return model.line(path, { round, rank: thick < 0.017 && path.length < 5 ? -1 : 0 });
  }
  if (material === roof && part === 'house') return model.solid(faces, { crease, hint: 0.4 });
  if (material === farWindow) return model.solid(faces, { crease, rank: -3 });
  model.solid(faces, { crease, round, rank: part === 'neighbours' || part === 'garden' ? -1 : 0 });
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
  for (const line of sides.values()) if (line.length > 4) model.line(line, { round: true });
}
