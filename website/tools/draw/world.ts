// Builds the scene of the story once more and remembers every shape in it.
import type { Vec } from '../../src/world/math.ts';
import { PARTS } from '../../src/world/scene/index.ts';
import { SPRITE, Scene, type Quad } from '../../src/world/scene/scene.ts';
import { plants, type Puff } from './foliage.ts';
import { Recorder, type Shape } from './record.ts';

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
  return {
    shapes: scene.solid.shapes.map((shape) => ({
      shape,
      faces: Array.from({ length: shape.triangles.length / 3 }, (_, i) =>
        shape.triangles.slice(i * 3, i * 3 + 3).map((k) => points[k]),
      ),
    })),
    glass,
    panels: scene.panels,
    trees: plants(scene.cards.filter((c) => c.sprite !== SPRITE.grass)),
  };
}
