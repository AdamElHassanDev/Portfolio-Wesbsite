// What gives way to the wind: every tree as a whole, and the strings of lamps. The shapes stand still here. How far each
// part of them can move goes to the graphics card with its colour, and render/shaders/wind.ts moves it there.
import { clamp } from '../math.ts';
import type { Tree } from './plants/pine.ts';
import { GROUP, type Scene } from './scene.ts';
import { ground } from './terrain.ts';

/** Strings swing in this rhythm. It is the number of the garden's lamps, because their bulbs hang on them. */
const STRING = GROUP.garden;
/** The rhythms of the trees, so that no two neighbours move alike. */
const TREES = [0, 1, 2, 4, 5, 6, 7];

/** A way of up to one metre as a whole number from 0 to `steps`. Small ways are the most exact. */
export const packed = (way: number, steps: number) => Math.round(Math.sqrt(clamp(way)) * steps);

/** Rhythm and way in the extra number of a corner. */
const extra = (rhythm: number, way: number) => rhythm + 8 * packed(way, 31);

/**
 * Trees whose foot stands still while the top gives way: `give` is how far in a strong gust, as a share of the height.
 * With `stiff` 1 a tree leans like a pole; the higher it is, the more only the tip bends.
 */
export const bending =
  <T extends Tree>(plant: (scene: Scene, tree: T) => void, give: number, stiff: number) =>
  (scene: Scene, tree: T) => {
    const { x, z, tall, seed } = tree;
    const foot = ground(x, z);
    const rhythm = TREES[seed % TREES.length];
    const way = (y: number) => tall * give * clamp((y - foot) / tall) ** stiff;
    const first = scene.cards.length;
    scene.solid.mark(
      () => plant(scene, tree),
      (_, y) => extra(rhythm, way(y)),
    );
    for (let i = first; i < scene.cards.length; i++) {
      const card = scene.cards[i];
      card.rhythm = rhythm;
      card.bend = way(card.at[1]);
    }
  };

/** Everything that `draw` adds swings like a string. `depth` says how far a point hangs below the line between the hooks. */
export function swinging(scene: Scene, depth: (x: number, y: number, z: number) => number, draw: () => void) {
  const way = (hangs: number) => Math.max(0, hangs) * 0.34;
  const first = scene.glows.length;
  scene.solid.mark(draw, (x, y, z) => extra(STRING, way(depth(x, y, z))));
  for (const glow of scene.glows.slice(first)) {
    const [x, y, z] = glow.at;
    glow.bend = way(depth(x, y, z));
  }
}
