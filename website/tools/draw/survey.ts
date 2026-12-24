// The world of the story as an architect would draw it: what is drawn fully, what is only hinted at, what is left out.
import type { Vec } from '../../src/world/math.ts';
import { isRoad, ground } from '../../src/world/scene/land.ts';
import { MATERIAL } from '../../src/world/scene/materials.ts';
import { ROOF } from '../../src/world/scene/plan.ts';
import { board } from './board.ts';
import { field, fields, isIn, opening } from './flats.ts';
import { forest } from './foliage.ts';
import { hills } from './hills.ts';
import { Model } from './model.ts';
import type { Flat } from './paper.ts';
import type { Shape } from './record.ts';
import { addShape } from './rules.ts';
import type { View } from './view.ts';
import type { World } from './world.ts';

/** Everything one camera sees, ready to be drawn. */
export function survey({ shapes, glass, panels, trees }: World, view: View): { model: Model; flats: Flat[] } {
  const model = new Model();
  for (const pane of glass) opening(model, pane);
  for (const group of fields(panels)) field(model, group);

  const { crowns, treeOn } = forest(trees, view, 'tree');
  board(model, view);
  for (const { shape, faces } of shapes) {
    if (shape.part === 'switchboard') continue;
    const window = shape.part === 'house' ? glass.findIndex((pane) => isIn(pane, faces.flat())) : -1;
    const tree = shape.part === 'plants' && shape.path ? treeOn(shape.path) : undefined;
    // A trunk without its leaves looks like a post.
    if (tree !== null) addShape(model, shape, faces, view, window < 0 ? (tree ?? together(shape)) : `window ${window}`);
  }
  road(model);
  return { model, flats: [...hills(view), ...crowns] };
}

/** What is drawn completely or not at all: the chairs around the table, a house of the neighbours, the garden beds. */
function together({ thing, part, style, turned }: Shape) {
  if (part === 'neighbours') return `house ${thing}`;
  if (part === 'kitchenGarden') return style.material === MATERIAL.wood ? 'beds' : 'basin';
  // Those on the stair room, not the small one beside the panels.
  if (part === 'roofGear' && turned && turned.centre[1] > ROOF) return 'tanks';
  return thing !== undefined || part === 'strings' ? part : undefined;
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
