// Builds the scene of the story once more and remembers every shape in it.
import type { Vec } from '../../src/world/math.ts';
import { garden } from '../../src/world/scene/garden.ts';
import { house } from '../../src/world/scene/house.ts';
import { createScene } from '../../src/world/scene/index.ts';
import { land } from '../../src/world/scene/land.ts';
import { neighbours } from '../../src/world/scene/neighbours.ts';
import { plants } from '../../src/world/scene/plants.ts';
import { roofGear } from '../../src/world/scene/roofGear.ts';
import { SPRITE, Scene, type Quad } from '../../src/world/scene/scene.ts';
import { solar } from '../../src/world/scene/solar.ts';
import { street } from '../../src/world/scene/street.ts';
import { switchboard } from '../../src/world/scene/switchboard.ts';
import { terrace } from '../../src/world/scene/terrace.ts';
import { plants as grouped, puffs, type Puff } from './foliage.ts';
import { Recorder, type Shape } from './record.ts';

const PARTS = { house, solar, roofGear, switchboard, terrace, garden, land, neighbours, plants, street };

class Recorded extends Scene {
  override readonly solid: Recorder = new Recorder(9);
}

export interface World {
  shapes: { shape: Shape; faces: Vec[][] }[];
  /** One pane for each opening in the walls of the house. */
  glass: Quad[];
  panels: Quad[];
  trees: Puff[][];
}

export function createWorld(): World {
  const scene = new Recorded();
  let glass: Quad[] = [];
  for (const [name, build] of Object.entries(PARTS)) {
    scene.solid.part = name;
    build(scene);
    if (name === 'house') glass = [...scene.glass];
  }
  const points = scene.solid.points();
  const complete = createScene().solid.arrays().position.length / 3;
  if (complete !== points.length)
    console.warn('The scene has a part that tools/draw/world.ts does not know. Add it to PARTS.');
  return {
    shapes: scene.solid.shapes.map((shape) => ({
      shape,
      faces: Array.from({ length: shape.triangles.length / 3 }, (_, i) =>
        shape.triangles.slice(i * 3, i * 3 + 3).map((k) => points[k]),
      ),
    })),
    glass,
    panels: scene.panels,
    trees: grouped(puffs(scene.cards.filter((c) => c.sprite !== SPRITE.grass))),
  };
}
