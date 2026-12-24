import type { Style } from '../../builder.ts';
import type { Vec } from '../../math.ts';
import { MATERIAL } from '../materials.ts';
import type { Scene } from '../scene.ts';
import { AXLES, bonnet, side } from './body.ts';
import { roof, windows } from './cabin.ts';
import { details } from './details.ts';
import { wheel } from './wheel.ts';

/** A small family car. It looks along its own x axis. */
export function car(scene: Scene, at: Vec, angle: number, colour: string) {
  const b = scene.solid;
  b.within(at, angle, () => {
    const paint: Style = { colour, material: MATERIAL.metal };
    b.twice(() => {
      side(b, paint);
      windows(b, paint);
      details(b, paint);
      for (const axle of AXLES) wheel(b, axle);
    });
    bonnet(b, paint);
    roof(b, paint);
  });
}
